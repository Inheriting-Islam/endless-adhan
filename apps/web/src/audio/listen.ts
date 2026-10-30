// Listening (06): one complete voice, from the beginning, never altered in speed or pitch.
// Sound starts only on a press. Captions follow the actual playhead.
import { adhanPhrases, type Phrase } from './adhan.ts';

export interface Voice {
  id: string;
  src: string;           // Opus/Ogg
  srcAac?: string;       // AAC fallback (WebKit)
  credit: string;        // e.g. "Hamza Abdul-Tawwaab"
  sample: boolean;       // true = regional sample voice, not this masjid's own muezzin
  licence: string;
  fajr: boolean;
  /** Phrase start times (s). If absent or mismatched, captions show the phrase list without timing. */
  phrases?: number[];
}

/** Voices registered by pipeline/add_voice.mjs (apps/web/public/audio/voices.json). */
let voices: Voice[] = [];
export async function loadVoices() {
  try { voices = await (await fetch('/audio/voices.json')).json(); } catch { voices = []; }
  return voices;
}
/** Prefer a named (non-sample) voice; use a Fajr recording for Fajr when one exists. */
export function pickVoice(isFajr: boolean): Voice | null {
  const pool = voices.filter((v) => v.fajr === isFajr);
  const any = pool.length ? pool : voices.filter((v) => !v.fajr);
  return any.find((v) => !v.sample) ?? any[0] ?? voices[0] ?? null;
}

export class Listener {
  private ctx: AudioContext | null = null;
  private el: HTMLAudioElement | null = null;
  private analyser: AnalyserNode | null = null;
  private gain: GainNode | null = null;
  playing = false;
  private stopTimer = 0;
  voice: Voice | null = null;
  phrases: Phrase[] = [];
  onState: (playing: boolean) => void = () => {};
  onEnd: () => void = () => {};

  private ensure() {
    if (this.ctx) return;
    this.ctx = new AudioContext();
    this.el = new Audio();
    this.el.crossOrigin = 'anonymous';
    this.el.preload = 'auto';
    const src = this.ctx.createMediaElementSource(this.el);
    this.gain = this.ctx.createGain();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    src.connect(this.gain).connect(this.analyser).connect(this.ctx.destination);
    this.el.addEventListener('ended', () => { this.playing = false; this.onState(false); this.onEnd(); });
    this.el.addEventListener('pause', () => { if (this.playing && !this.el!.ended) { this.playing = false; this.onState(false); } });
  }

  /** WebKit: serve AAC (WebKit bug 276813 ignores gain on WebM Opus through MediaElementSource). */
  private pickSrc(v: Voice) {
    const isWebKit = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|Firefox/.test(navigator.userAgent);
    if (isWebKit && v.srcAac) return v.srcAac;
    const can = this.el!.canPlayType('audio/ogg; codecs="opus"') || this.el!.canPlayType('audio/ogg; codecs="vorbis"');
    return can ? v.src : (v.srcAac ?? v.src);
  }

  async play(v: Voice, isFajr: boolean) {
    clearTimeout(this.stopTimer); // a pending stop must not pause the new recording
    this.ensure();
    await this.ctx!.resume();
    this.voice = v;
    this.phrases = adhanPhrases(isFajr && v.fajr);
    this.el!.src = this.pickSrc(v);
    this.el!.currentTime = 0;
    this.gain!.gain.cancelScheduledValues(this.ctx!.currentTime);
    this.gain!.gain.setValueAtTime(0, this.ctx!.currentTime);
    this.gain!.gain.linearRampToValueAtTime(1, this.ctx!.currentTime + 0.6);
    await this.el!.play();
    this.playing = true;
    this.onState(true);
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: 'The Endless Adhān', artist: v.credit });
      navigator.mediaSession.setActionHandler('pause', () => this.stop());
    }
  }

  stop() {
    if (!this.ctx || !this.el) return;
    const t = this.ctx.currentTime;
    this.gain!.gain.cancelScheduledValues(t);
    this.gain!.gain.setValueAtTime(this.gain!.gain.value, t);
    this.gain!.gain.linearRampToValueAtTime(0, t + 1.2);
    this.playing = false;
    this.onState(false);
    this.stopTimer = window.setTimeout(() => { if (!this.playing) this.el?.pause(); }, 1250);
  }

  /** Current phrase index by timing, or -1 when untimed. */
  phraseIndex(): number {
    const v = this.voice, el = this.el;
    if (!v || !el || !v.phrases || v.phrases.length !== this.phrases.length) return -1;
    const t = el.currentTime;
    let i = 0;
    while (i + 1 < v.phrases.length && v.phrases[i + 1]! <= t) i++;
    return i;
  }

  progress() { return this.el && this.el.duration ? this.el.currentTime / this.el.duration : 0; }

  levels(out: Uint8Array<ArrayBuffer>) { this.analyser?.getByteTimeDomainData(out); }
}
