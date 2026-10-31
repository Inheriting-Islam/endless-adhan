/* eslint-disable @typescript-eslint/no-explicit-any */
// Find a city or landmark masjid, then pick any masjid in that city from a list. Gives keyboard and
// screen-reader users access to every mapped masjid (Codex review #10), and is useful for everyone.
import { dataUrl } from '../data.ts';
import { t } from './i18n.ts';

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export function initSearch(A: any, openMasjid: (i: number, lm?: any) => void, flyTo: (lat: number, lon: number, d: number) => void) {
  const box = document.createElement('div');
  box.className = 'search panel';
  box.innerHTML = `<label class="sr-only" for="searchInput">Find a city or masjid</label>
    <input id="searchInput" type="search" placeholder="Find a city or masjid" autocomplete="off" />
    <ul id="searchResults" role="listbox" hidden></ul>`;
  document.body.appendChild(box);
  const input = box.querySelector('input') as HTMLInputElement;
  input.placeholder = t().search;
  const list = box.querySelector('ul') as HTMLUListElement;
  let byCity: Map<number, number[]> | null = null;

  const show = (items: { label: string; sub: string; act: () => void }[]) => {
    list.innerHTML = '';
    list.hidden = !items.length;
    for (const it of items.slice(0, 12)) {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = `<span>${esc(it.label)}</span><small>${esc(it.sub)}</small>`;
      b.onclick = it.act;
      li.appendChild(b);
      list.appendChild(li);
    }
  };

  const cityMasjids = async (ci: number) => {
    if (!byCity) {
      byCity = new Map();
      const c = A.masjids.city as Int32Array;
      for (let i = 0; i < c.length; i++) if (c[i]! >= 0) (byCity.get(c[i]!) ?? byCity.set(c[i]!, []).get(c[i]!)!).push(i);
    }
    const idx = (byCity.get(ci) ?? []).slice(0, 120);
    const shards = new Map<number, any[]>();
    for (const i of idx) {
      const k = Math.floor(i / 4096);
      if (!shards.has(k)) shards.set(k, await fetch(dataUrl(`meta/${k}.json`)).then((r) => r.json()));
    }
    // Named masjids first; unnamed ones are numbered so they can still be told apart.
    let u = 0;
    return idx.map((i) => ({ i, name: (shards.get(Math.floor(i / 4096))![i % 4096]?.[0] as string) || '' }))
      .sort((a, b) => Number(!a.name) - Number(!b.name) || a.name.localeCompare(b.name))
      .map((m) => ({ ...m, name: m.name || `Masjid ${++u} (unnamed in OpenStreetMap)` }));
  };

  input.addEventListener('input', () => {
    const q = norm(input.value.trim());
    if (q.length < 2) { show([]); return; }
    const lms = (A.landmarks?.list ?? []).filter((l: any) => norm(l.name).includes(q) || (l.nameAr && l.nameAr.includes(input.value.trim())))
      .slice(0, 5).map((l: any) => ({ label: l.name, sub: 'Landmark masjid', act: () => { show([]); openMasjid(l.idx, l); } }));
    const cities = (A.cities as any[]).map((c, ci) => ({ c, ci })).filter(({ c }) => norm(c.name).startsWith(q))
      .sort((a, b) => b.c.n - a.c.n).slice(0, 8)
      .map(({ c, ci }) => ({
        label: `${c.name}, ${c.country}`,
        sub: `${c.n} mapped masjid${c.n === 1 ? '' : 's'}`,
        act: async () => {
          flyTo(c.lat, c.lon, 1.35);
          const ms = await cityMasjids(ci);
          show(ms.map((m) => ({ label: m.name, sub: c.name, act: () => { show([]); openMasjid(m.i); } })));
          (list.querySelector('button') as HTMLButtonElement | null)?.focus();
        },
      }));
    show([...lms, ...cities]);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); (list.querySelector('button') as HTMLButtonElement | null)?.focus(); }
    if (e.key === 'Escape') { input.value = ''; show([]); }
  });
  list.addEventListener('keydown', (e) => {
    const btns = [...list.querySelectorAll('button')] as HTMLButtonElement[];
    const i = btns.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown' && i < btns.length - 1) { e.preventDefault(); btns[i + 1]!.focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? btns[i - 1]! : input).focus(); }
  });
}
