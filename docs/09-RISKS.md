# 09 · Risks and decisions

Revised after the Codex review.

## Risks

| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R1 | **The product claims what it can't know** (calculated entry ≠ actual adhān ≠ people praying) | Was certain; now designed out | Severe | The five-event model in 04; counter wording "entering their calculated prayer time"; no claims of observed worship or fasting |
| R2 | **Times visibly wrong** in a well-known city | Medium | Severe | Timetable profiles for the authorities that publish (JAKIM, MUIS, Diyanet, Habous, Algeria); masjid overrides; "how we know" panel; a fast-correction path (fix shipped within 24 h of a credible report) |
| R3 | **WebGPU / renderer immaturity** (Three.js still calls it experimental; tiles plugins incompatible) | Medium | High | Node materials only; separate dive canvas; capability + benchmark tiering; 2D mode built first; spikes S1–S2 |
| R4 | **Google 3D tiles: terms or cost** (the "near a non-Google map" clause; $6 per 1,000 roots after 1,000 free) | Medium | Medium | Written query to Google; Google-only dive frames; session reuse; quota hard stop; non-Google fallback |
| R5 | **Recordings**: not enough complete, consenting voices | Medium | High | Commission 6–12 from Hamza's network starting week 1; Journey/Relay modes need few voices |
| R6 | **Adab objections** to overlapping calls or spectacle | Medium | High | Single complete voice by default; chorus only if approved after hearing it; no adhān for ʿĪd/Tarāwīḥ; silent wall screens |
| R7 | **OSM gaps** read as a statement | High | Medium | Coverage view + explanation + OSM editing guide; no fake points. **The population-estimate underglow is dropped**: Codex rightly notes it implies where Muslims are and what they're doing, which the data can't support |
| R8 | **Sect, Ahmadiyya and political disputes** | Medium | High | A published **geographic inclusion policy** (we show what OSM maps as a Muslim place of worship; inclusion is not endorsement); named adjudicator; "not a masjid" removals only for factual reasons (closed, duplicate, not a place of worship), never theological; no inferred denomination |
| R9 | **Disputed territories** | Medium | Medium | Calculation follows local timetable practice where known, independent of drawn borders; neutral place labels |
| R10 | **Scope vs. time** | Was high | High | Two releases on one build (08); first-10-day spikes; feature freeze 10 Jan |
| R11 | **Privacy**: presence differencing, spoofed counts, Google receives requests | Low | High | Coarse cells, ≥ 10 sessions, rounding, 30 s cadence; privacy page scoped honestly |
| R12 | **Abuse** of claims/uploads | Medium | Medium | Human moderation; Release 1 has no self-serve writes at all |
| R13 | **Security** | Low | High | Access for admin; presigned uploads with limits; single-use links; dependency scanning |
| R14 | **Imagery licensing**: EOX 2018+ is non-commercial; Esri/Mapbox need paid licences | Medium | Medium | Use NASA (credited per product) + Google only; no EOX/Esri/Mapbox unless licensed |
| R15 | **Calendar disagreements** (Ramadan/ʿĪd start differs by country) | High | Medium | Per-profile calendar basis; different Hijri dates shown in different places at once; "expected" until announced |

## Decisions for Hamza

| # | Decision | Recommendation |
|---|---|---|
| D1 | **Name and domain** | Keep "The Endless Adhān" as a poetic title, with honest copy beside it (04, gap analysis). Check domains; buy nothing until decided |
| D2 | **Reviewing scholar**: must approve the listening behaviour, calendar transitions and worship-adjacent copy *before* Release 1 | Someone connected to Inheriting Qur'an, named publicly |
| D3 | **Chorus mode**: ship or not | Build it behind a flag; the scholar decides after hearing it. Default: not shipped |
| D4 | **Monthly cost ceiling** | $150/month all-in at first (≈ 20k Google roots after Cloudflare costs), enforced by a Google quota |
| D5 | **Branding** | Small "From Inheriting Islam" mark + explain-panel links |
| D6 | **Sponsorship** | Not before Release 2; under the sponsorship compliance rules |
| D7 | **Release plan**: (a) two releases, Ramadan + ʿArafah (recommended), or (b) everything at once, launching around ʿArafah (May 2027) and skipping a Ramadan launch | (a): Ramadan is the strongest launch moment, and Release 1 is already the complete experience |
| D8 | **Shīʿa adhān and practice** | Support it properly: an approved caption variant, the right profile (not just Tehran), combined-prayer scheduling where a masjid says so. Only where a masjid is tagged or claimed as such; never inferred |
| D9 | **Wall-screen audio** | Silent by default; masjids may switch on Listen at their own choice |

| D10 | **Timetable permissions** (31 Oct 2026). Ingested: JAKIM (no stated licence, "Hak Cipta Terpelihara"), Habous (© only), London Unified Prayer Timetable (londonsalahtimes.com, no licence) — all need a written OK before public launch; MUIS is Singapore Open Data Licence (attribution only, fine). Blocked: Diyanet (needs a registered API account), Algeria (site unreachable) | Hamza sends three short permission emails (I can draft them); register for the Diyanet API. Until permission arrives, launch can fall back to the formula for those countries with a single flag |
| D11 | **EUMETSAT cloud imagery terms** | Confirm reuse terms with EUMETSAT before launch; otherwise switch clouds off (one flag) |
