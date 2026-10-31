/* eslint-disable @typescript-eslint/no-explicit-any */
// "What am I looking at?" and "How we count". Plain, honest, and marked for scholarly review where it touches worship.
import { PRAYER_COLORS, PRAYER_NAMES } from '../globe/globe.ts';
import { ENTER_WINDOW } from '../live.ts';
import { clock } from '../clock.ts';

export function explainHTML(A: any) {
  const m = A.masjids;
  const legend = PRAYER_NAMES.map((n, i) => `<span class="sw" style="background:${PRAYER_COLORS[i]}"></span><span>${n}</span>`).join('');
  return `
  <h3>What you’re looking at</h3>
  <p>The Earth right now: the real position of the sun, day and night, and every masjid mapped in OpenStreetMap${m ? ` (${m.n.toLocaleString()} places)` : ''}. Each light brightens as its <strong>calculated</strong> prayer time begins.</p>
  <h4>The five colours</h4>
  <div class="legend">${legend}</div>
  <p>The bands of light are an illustration of where each prayer time is beginning. They move west, because the sun does: places further east reach each prayer first. They bend because the length of day changes with latitude and season.</p>
  <h4>Calculated, not observed</h4>
  <p>We calculate when each prayer time begins from the sun’s position, using the method most used in each country. A masjid’s own adhān may be called later, and its timetable may differ by a few minutes. <strong>For your prayer, follow your local masjid.</strong></p>
  <p>Nothing here shows that anyone is actually calling the adhān or praying at a given moment. We can’t see that, and we don’t claim it.</p>
  <h4>The adhān</h4>
  <p>The adhān is the call to prayer. It declares that God is the Greatest, bears witness that there is no god but God and that Muḥammad is His Messenger, and calls people to prayer and to success. Before dawn it adds: “Prayer is better than sleep.”</p>
  <p class="review">Explanatory wording pending scholarly review.</p>
  <h4>Is it really endless?</h4>
  <p id="gapLine">We checked every minute of 2027 against the map.</p>
  <h4>Gaps on the map</h4>
  <p>Some places look empty because they’re thinly mapped in OpenStreetMap, not because there are no Muslims there. Turn on <em>Coverage</em> to see this. You can add a missing masjid on openstreetmap.org; it will appear here after our next data refresh.</p>
  <h4 id="credits">Credits and data</h4>
  <p>Masjid locations © OpenStreetMap contributors, available under the Open Database License (ODbL); extracted via QLever (University of Freiburg). The derived masjid database is published under the ODbL: <a href="/data/odbl/masjids.csv" download>download the CSV</a> (<a href="/data/odbl/README.txt" target="_blank">about</a>).</p>
  <p>Earth imagery: NASA Visible Earth, Blue Marble Next Generation (a 2004 composite, used as a seasonal backdrop) and Black Marble 2016 night lights. Clouds: © EUMETSAT ${new Date().getFullYear()}, geostationary infrared mosaic, refreshed every 3 hours; they fade out when you look far from the time they were observed. Country borders: Natural Earth (public domain). Cities: GeoNames (CC BY 4.0).</p>
  <p>Prayer-time calculation: our own engine, checked against adhan-js (MIT) and a brute-force solar model.</p>
  <p>Voice: the adhān as called at Masjid an-Nabawī in Madinah, recorded in the masjid by ejaz215 (Freesound, CC BY 3.0). It plays as a sample voice for every masjid until masjids share their own muezzins’ recordings.</p>
  <p>Landmark photos: Wikimedia Commons, credited on each card. Landmark selection: Wikidata (CC0).</p>
  <p>From <a href="https://inheritingislam.com" target="_blank" rel="noopener">Inheriting Islam</a>.</p>`;
}

export function countHTML(A: any) {
  const live = A.live;
  let by = '';
  if (live) {
    const nowMin = (clock.now() - live.dayMs) / 60000;
    by = live.enteringByPrayer(nowMin).map((n: number, p: number) => `<span class="sw" style="background:${PRAYER_COLORS[p]}"></span><span>${PRAYER_NAMES[p]}: ${n.toLocaleString()}</span>`).join('');
  }
  return `
  <h3>How we count</h3>
  <p>The number is how many distinct mapped places of worship entered a prayer time within the last ${ENTER_WINDOW} minutes. Where an official authority publishes a timetable we use it (JAKIM in Malaysia, MUIS in Singapore, the Ministry of Habous in Morocco, the London Unified Prayer Timetable); everywhere else the time is <strong>calculated</strong> from the sun with the country’s usual method. Each masjid card says which.</p>
  <div class="legend">${by}</div>
  <h4>What it includes</h4>
  <p>Every place tagged in OpenStreetMap as a Muslim place of worship, plus buildings mapped as mosques whose current use isn’t confirmed (shown dimmer). Duplicates are merged where a point and a building clearly describe the same masjid; uncertain pairs are kept and listed for review.</p>
  <h4>What it doesn’t mean</h4>
  <p>It doesn’t count adhāns actually being called or people praying. Masjids often call the adhān at their own scheduled time. The count is the same whatever you’re looking at: it is computed from the full dataset, not from what’s drawn on screen.</p>
  <h4>How times are calculated</h4>
  <p>From the sun’s position for each masjid’s location, using a country preset (for example Umm al-Qura in Saudi Arabia, Diyanet in Türkiye, JAKIM in Malaysia, ISNA in North America). Near the poles, where twilight never ends in summer, a high-latitude rule applies. Official timetables replace the presets where we have them (Malaysia, Singapore, Morocco, London so far; Türkiye and Algeria next).</p>`;
}
