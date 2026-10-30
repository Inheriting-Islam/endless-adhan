# 09 · Risks and decisions

## Risks

| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R1 | **Times visibly wrong** in a well-known city (someone in Istanbul sees Maghrib 6 minutes off) | Medium | Severe: trust gone on day one | Official-timetable tests per country, per-country offsets, "calculated, follow your masjid" labelling, claimed masjids override |
| R2 | **The opening claim is false** (there are minutes with no adhān anywhere in our data) | Low–medium | Embarrassing | Gap analysis in CI; the copy follows the data |
| R3 | **WebGPU path immature** in Three.js or Safari; bugs on some GPUs | Medium | High: broken first impression | WebGL2 path is first-class, not an afterthought; renderer chosen by capability test, not user agent; screenshot tests on both |
| R4 | **Google 3D tiles cost or terms** make the dive unaffordable or not allowed as designed | Medium | Medium: the dive is one of five moments | Per-visitor caps, monthly budget flag, imagery-over-terrain fallback that still looks good |
| R5 | **Recordings**: not enough consenting, good-quality voices by launch | Medium | High: the chorus is the signature | Start week 1; personal network first; 60-voice minimum; fall back to fewer voices per region rather than unlicensed ones |
| R6 | **Adab objections**: someone of standing says playing many adhāns at once, or as a spectacle, is inappropriate | Medium | High in the community | Scholar review before launch; no autoplay, no alteration, no music; wave mode's chorus specifically reviewed; respectful copy; a clear channel for feedback |
| R7 | **OSM gaps** make some Muslim regions look empty, and people read it as a statement | High | Medium | Explain it, link to OSM editing, optional population-estimate underglow, never fake points |
| R8 | **Sect or political disputes** over which masjids appear or how they're labelled | Medium | Medium | Show OSM as is; no sect labels; Iran's method used only for its formula; written moderation policy |
| R9 | **Viral spike** overwhelms presence or card rendering | Low–medium | Medium | Static-first design; presence sharded and degradable (counter can switch to estimated); cards cached at the CDN |
| R10 | **Scope**: "fullest version from the get-go" is ~14 weeks while Hamza runs other arms (Qur'an classes start 7 Nov, Musayyir sales) | High | High: missing Ramadan | Milestones end in working software; if M3 slips, cut in this order: presence → phone qibla mode → embeds → the 3D-tiles dive (keep imagery dive). Never cut accuracy, audio adab, or the gap analysis |
| R11 | **Privacy**: presence or share cards leak where someone is | Low | Severe | Coarse cells only, threshold of 10, nothing stored; city chosen by user on cards |
| R12 | **Abuse** via uploads or claims | Medium | Medium | Human moderation before anything is public |
| R13 | **Security**: admin, uploads, and magic links | Low | High | Access in front of admin; presigned uploads with type/size limits; short-lived single-use links; dependency scanning (Hamza's security background makes this a showcase too) |

## Decisions Hamza needs to make

| # | Decision | Recommendation |
|---|---|---|
| D1 | **Name and domain.** "The Endless Adhān" or something else; which domain | Keep the name; check `endlessadhan.com` / `.org` and an Arabic-friendly short domain. Don't buy until the name is settled |
| D2 | **Reviewing scholar** for the explain layer, the methods table and the listening etiquette | Someone already connected to Inheriting Qur'an, named publicly at launch |
| D3 | **Is a light shared reverb on the chorus acceptable?** | Default off; ask the scholar |
| D4 | **Monthly cost ceiling** (Google tiles + Cloudflare) | Set a hard cap, e.g. $150/month, with the dive degrading to imagery above it |
| D5 | **Branding**: an Inheriting Islam product with a small footer link, or more prominent | Small, tasteful "From Inheriting Islam" mark plus links in the explain panel |
| D6 | **Sponsorship** (e.g. a Ramadan sponsor for wall screens) | Not at launch; revisit after Ramadan under the sponsorship compliance rules |
| D7 | **Launch date** | ~28 Jan 2027, about 10 days before Ramadan |
| D8 | **Shīʿa adhān variant** (with *ḥayya ʿalā khayr al-ʿamal* and the different Maghrib) | Support it: masjids tagged or claimed as such get the matching captions and timing method. Needs scholar input on presentation |
