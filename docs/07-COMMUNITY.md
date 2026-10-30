# 07 · Community

What turns a beautiful page into something that grows: masjids making it theirs.

**Timing (revised after the Codex review):** Release 1 has **no self-serve writes**. About 20 masjids are onboarded by hand: we enter their times and recordings in an admin form. Everything below ships in Release 2 (08).

## Masjid claims

**Flow:**
1. On a masjid's page, "This is my masjid" → a short form: role (imam, board member, administrator, volunteer), name, email, phone, and one proof (masjid email domain, a link to their website or social page that mentions them, or a callback number listed publicly).
2. Turnstile check; email verification.
3. Goes to the moderation queue (Access-protected admin page). A human approves or rejects. Target: within 72 hours.
4. On approval, the claimer gets a magic-link login (no passwords) to edit their masjid's extras.

**What a claimed masjid can set** (stored in our D1, separate from the OSM-derived data):
- Calculation method and ʿAṣr school (or "we follow the official timetable").
- Iqāmah times (fixed, or offsets from adhān), Jumuʿah times (first adhān, khuṭbah, iqāmah).
- Their muezzin's recording(s).
- A short description, website, and donation link (link only; we don't take payments).
- Wall-screen settings (language, theme, which panels).

**What they can't change here:** the location and name. Those live in OpenStreetMap. Their page explains how to fix them in OSM (with a link to the OSM editor at that spot), and our weekly build picks the change up.

**Adding a masjid that isn't on the map:** goes to OSM too, with a step-by-step guide. We don't keep a private list of masjids. That keeps the data honest and gives back to OSM.

## Voice uploads

1. A claimed masjid uploads a recording (WAV, M4A, MP3; max 60 MB, so a 6-minute WAV master fits) through a presigned upload to R2.
2. They confirm: the muezzin's name (or chosen credit), that the muezzin personally consents, and the release in 06 (a non-exclusive licence covering streaming, spatial placement, phrase-boundary starts, regional-sample use and promotion, **revocable** for the site within 24 h; they keep ownership).
3. A job (container/Action with FFmpeg, not a Worker) checks the file (1–6 min, not silent, not clipped), normalises loudness and true peak, and transcodes Opus + AAC.
4. Moderation: a human listens to the whole recording before approval. Checklist: it is an adhān, complete, not altered, no music, no unrelated speech, audible quality.
5. The moderator marks phrase timings in the timing tool (waveform view; one key press per phrase start). This also becomes a small, ever-growing dataset of phrase-timed adhān recordings (only used for the site; any other use would need new permission).
6. Published. The masjid gets an email with a share card: *"Your muezzin's voice is now part of the Endless Adhān."*

Removal: a masjid can withdraw a recording at any time; it is removed from the site within 24 hours.

## Wall screens

- `/m/<id>/screen` works without a login for any masjid (R1); claimed masjids get their iqāmah times and settings on it.
- **Silent and calm by default.** A screen in a prayer space must not distract, so the masjid chooses the animation level (still / gentle / full) and whether Listen is ever enabled.
- Built for a TV with a cheap stick (Fire TV, Chromecast, an old laptop in kiosk mode, or a Raspberry Pi). A setup guide covers each.
- Readable from 10 m: the next prayer and countdown dominate; the globe is the backdrop.
- Offline-tolerant: a service worker caches the app and the masjid's data; it runs from cache if the network drops and resyncs when it's back.
- **One reliability contract:** it runs ≥ 72 h with no reload. A watchdog reloads only on a detected fault (frozen frame, device loss, memory over budget), never on a fixed timer. ("ʿIshāʾ + 2 h" doesn't work in Ramadan or at high latitudes.)
- Hardware: test and list only the sticks/boxes we have actually soak-tested.
- Ties into MasjidBuilder: a MasjidBuilder site can embed the same screen and times.

## Live presence

- Each session sends a heartbeat every 30 s with only a coarse H3 cell (03).
- The globe shows faint glows for cells with ≥ 10 sessions (rounded), and a total: "About 3,100 sessions open right now." These are sessions, not verified people.
- Optional "make du'ā for the person who…" or chat features are **out of scope**: they would need full moderation.

## Moderation and admin

- One admin area behind Cloudflare Access (the team and named moderators).
- Queues: claims, voice uploads, reports.
- Every public page has "Report a problem" (wrong location, wrong time, inappropriate audio); reports go to the queue.
- An audit log of every admin action.

## Embeds and API

- **Embed:** `<iframe src="…/embed?lat&lon">` for masjid and Islamic-school websites: a small globe with the next prayer. Free; carries attribution.
- **Public read API:** no. The OSM-derived database is published as a download (ODbL), but there is no live times API at launch. That avoids competing with AlAdhan on an API we would have to support.

## Abuse cases planned for

| Case | Response |
|---|---|
| Someone claims a masjid that isn't theirs | Human review with proof; the real masjid can dispute; claims can be revoked |
| An upload with music, mockery, or a non-adhān | Human review before anything is published |
| Spam claims or uploads | Turnstile, rate limits per IP and email, email verification |
| A politically or sectarian-charged report (including Ahmadiyya listings) | A published **geographic inclusion policy**: we show what OpenStreetMap maps as a Muslim place of worship, and **inclusion is not endorsement**. Removal only on factual grounds (closed, duplicate, not a place of worship at all), never on theological grounds. Denomination is never inferred. A named person adjudicates disputes |
| A masjid reports its times are wrong | Fast correction: verified fixes ship within 24 h; the point is marked "under review" meanwhile |
