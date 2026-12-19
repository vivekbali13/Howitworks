// Three cities: name, live time, date, offset from the phone's own time, and a lane of the city's 24 hours with a dot at its hour now.
// A flip at the top swaps to the 6 US time zones and back; the globe lists the time in cities around the world;
// the clock button converts a time asked in words ("Sydney at 8pm BST").
// To change a city: edit CITIES (name and IANA time zone).
const CITIES = [
  { name: "London", zone: "Europe/London", lat: 51.51, lon: -0.13 },
  { name: "Hyderabad", zone: "Asia/Kolkata", lat: 17.39, lon: 78.49 },
  { name: "New York", zone: "America/New_York", lat: 40.71, lon: -74.0 },
];
// The 6 US zones. Each clock follows its own daylight saving (Hawaii has none).
const US = [
  // The sun is judged at the zone's main city: New York, Chicago, Denver, Los Angeles, Anchorage, Honolulu.
  { name: "Eastern", zone: "America/New_York", lat: 40.71, lon: -74.0 },
  { name: "Central", zone: "America/Chicago", lat: 41.88, lon: -87.63 },
  { name: "Mountain", zone: "America/Denver", lat: 39.74, lon: -104.99 },
  { name: "Pacific", zone: "America/Los_Angeles", lat: 34.05, lon: -118.24 },
  { name: "Alaska", zone: "America/Anchorage", lat: 61.22, lon: -149.9 },
  { name: "Hawaii", zone: "Pacific/Honolulu", lat: 21.31, lon: -157.86 },
];

const M = Modifier, C = MaterialTheme.colorScheme;
// The phone's own theme colours (Material You): they follow the wallpaper, in light and dark mode.
const K = { ground: C.widgetBackground, ink: C.onSurface, soft: C.onSurfaceVariant, muted: C.onSurfaceVariant, accent: C.primary, track: C.outlineVariant };
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };

// Width of a text in dp, roughly: capitals 0.7, digits 0.6, other letters 0.55 of the font size.
const wOf = (s, size) => [...String(s)].reduce((w, c) => w + (/[A-Z]/.test(c) ? 0.7 : /[0-9]/.test(c) ? 0.6 : c === " " ? 0.3 : 0.55), 0) * size * 1.06;
let H12 = false;   // set by render: the person's choice, else the phone's own setting (ctx.units.hours)
const is12 = ctx => (ctx.state.fmt ? ctx.state.fmt === "12" : ctx.units?.hours === 12);
const timeW = s => (H12 ? 4.7 : 3.1) * s * 1.05;   // "23:29" or "11:29 PM"
const widest = (list, size) => Math.max(...list.map(s => wOf(s, size)));

const partsAt = (t, zone) => { const p = {}; for (const { type, value } of formatOf("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(new Date(t))) p[type] = +value; return p; };
const stamp = p => Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute);
const offsetText = (diff, short) => { if (diff === 0) return short ? "Local" : "Same as local"; const a = Math.abs(diff); return (diff > 0 ? "+" : "\u2212") + Math.floor(a / 60) + "h" + (a % 60 ? " " + (a % 60) + "m" : ""); };
// Day or night by the real sun: the point where the sun stands overhead now (NOAA's formulas), and
// whether it is above the city's horizon (−0.833°, as sunrise and sunset are counted, with the air's bending).
const sunAt = t => {
  const d = new Date(t), day = (t - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5, g = 2 * Math.PI / 365 * (day - 1 + (d.getUTCHours() - 12) / 24);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const utcMin = d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60;
  return { lon: -(utcMin + eq - 720) / 4, decl };
};
const isDay = (c, t) => { const s = sunAt(t), R = Math.PI / 180, lat = c.lat * R;
  return Math.sin(lat) * Math.sin(s.decl) + Math.cos(lat) * Math.cos(s.decl) * Math.cos((c.lon - s.lon) * R) > Math.sin(-0.833 * R); };
const info = (c, ctx) => {
  const p = partsAt(ctx.now, c.zone), here = partsAt(ctx.now, ctx.timeZone), at = new Date(ctx.now);
  return { ...c, hour: (p.hour % 24) + p.minute / 60, day: isDay(c, ctx.now), diff: Math.round((stamp(p) - stamp(here)) / 60000),
    date: formatOf(ctx.locale, { timeZone: c.zone, weekday: "short", day: "numeric", month: "short" }).format(at),
    dateShort: formatOf(ctx.locale, { timeZone: c.zone, weekday: "short" }).format(at) + " " + p.day };
};

const sky = c => Icon(c.day ? "sunFilled" : "moonFilled", M.size(20), { tint: c.day ? K.accent : K.soft, contentDescription: (c.day ? "Day in " : "Night in ") + c.name });
// Both formats are set to the chosen one, so the clocks follow the 24h / 12h button and not only the phone.
const clock = (c, size) => TextClock({ format24Hour: H12 ? "h:mm a" : "HH:mm", format12Hour: H12 ? "h:mm a" : "HH:mm", timeZone: c.zone, fontSize: size, fontWeight: FontWeight.Bold, color: K.ink });
const fitTime = (room, high, sizes) => sizes.find(s => timeW(s) <= room && s * 1.2 <= high) ?? sizes[sizes.length - 1];

// The lane: the city's day from midnight to midnight, filled up to now, with a dot at its hour.
const lane = (c, m = M) => { const f = Math.min(0.999, Math.max(0.001, c.hour / 24));
  return Box(m.height(12), { contentAlignment: Alignment.CenterStart },
    Box(M.fillMaxWidth().height(6).clip(CircleShape).background(K.track)),
    Row(M.fillMaxWidth().height(12), { verticalAlignment: Alignment.CenterVertically },
      Box(M.weight(f).height(6).background(K.accent, RoundedCornerShape({ topStart: 3, bottomStart: 3 }))),
      Box(M.size(12).background(K.accent, CircleShape)), Spacer(M.weight(1 - f)))); };
const divider = HorizontalDivider({ thickness: 1, color: K.track });
// pitch: a fixed row height (large with room to spare), else the rows share the height.
const rows = (cities, one, pitch) => Column(pitch ? M.fillMaxWidth() : M.weight(1).fillMaxWidth(), cities.map((c, i) => [i ? divider : null, Box((pitch ? M.height(pitch) : M.weight(1)).fillMaxWidth().padding({ top: i ? 8 : 0 }), { contentAlignment: Alignment.TopStart }, one(c))]));

// Large: the working day (9 to 18) of each city on 1 line of your own 24 hours, with now marked.
const workLane = (c, nowH) => Canvas(M.weight(1).height(10).clip(CircleShape), { viewport: [24, 1], contentScale: ContentScale.FillBounds }, d => {
  d.drawRect({ color: K.track, topLeft: Offset(0, 0), size: Size(24, 1) });
  const a = ((9 - c.diff / 60) % 24 + 24) % 24, b = a + 9;
  d.drawRect({ color: K.accent, topLeft: Offset(a, 0), size: Size(Math.min(24, b) - a, 1) });
  if (b > 24) d.drawRect({ color: K.accent, topLeft: Offset(0, 0), size: Size(b - 24, 1) });
});
const workH = more => 18 + 8 + 3 * (more ? 40 : 22) + 4 + 16;
const hhmm = m => { m = ((m % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mm = String(m % 60).padStart(2, "0"); return H12 ? (h % 12 || 12) + ":" + mm + (h < 12 ? " AM" : " PM") : String(h).padStart(2, "0") + ":" + mm; };
const work = (cities, ctx, more) => {
  const nowH = 0;
  return Column(M.fillMaxWidth(),
    say("Work hours, your time", 15, FontWeight.Normal, K.soft, M.padding({ bottom: 8 })),
    cities.map(c => Column(M.fillMaxWidth().height(more ? 40 : 22), { verticalArrangement: Arrangement.Center },
      Row(M.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(8) },
        say(c.name, 13, FontWeight.SemiBold, K.ink, M.width(80)), workLane(c, nowH)),
      more ? (t => say(t, 13, FontWeight.Normal, K.muted, M.padding({ start: wOf(t, 13) <= ctx.width - 40 - 92 ? 88 : 0, top: 2 })))(hhmm(9 * 60 - c.diff) + "\u2013" + hhmm(18 * 60 - c.diff)) : null)),
    Row(M.fillMaxWidth().padding({ start: 88, top: 4 }), { horizontalArrangement: Arrangement.SpaceBetween }, ["00", "06", "12", "18", "24"].map(t => say(t, 13, FontWeight.Normal, K.muted, M, { fontFeatureSettings: "tnum" }))));
};

// Around the world: one city for each main time zone, listed from west to east by their time now.
const GLOBE_CITIES = [
  { name: "Honolulu", zone: "Pacific/Honolulu", lat: 21.31, lon: -157.86 },
  { name: "Anchorage", zone: "America/Anchorage", lat: 61.22, lon: -149.9 },
  { name: "Los Angeles", zone: "America/Los_Angeles", lat: 34.05, lon: -118.24 },
  { name: "Denver", zone: "America/Denver", lat: 39.74, lon: -104.99 },
  { name: "Mexico City", zone: "America/Mexico_City", lat: 19.43, lon: -99.13 },
  { name: "Chicago", zone: "America/Chicago", lat: 41.88, lon: -87.63 },
  { name: "New York", zone: "America/New_York", lat: 40.71, lon: -74.0 },
  { name: "São Paulo", zone: "America/Sao_Paulo", lat: -23.55, lon: -46.63 },
  { name: "Buenos Aires", zone: "America/Argentina/Buenos_Aires", lat: -34.6, lon: -58.38 },
  { name: "Reykjavík", zone: "Atlantic/Reykjavik", lat: 64.15, lon: -21.94 },
  { name: "London", zone: "Europe/London", lat: 51.51, lon: -0.13 },
  { name: "Lagos", zone: "Africa/Lagos", lat: 6.52, lon: 3.38 },
  { name: "Paris", zone: "Europe/Paris", lat: 48.86, lon: 2.35 },
  { name: "Cairo", zone: "Africa/Cairo", lat: 30.04, lon: 31.24 },
  { name: "Johannesburg", zone: "Africa/Johannesburg", lat: -26.2, lon: 28.05 },
  { name: "Istanbul", zone: "Europe/Istanbul", lat: 41.01, lon: 28.98 },
  { name: "Moscow", zone: "Europe/Moscow", lat: 55.76, lon: 37.62 },
  { name: "Nairobi", zone: "Africa/Nairobi", lat: -1.29, lon: 36.82 },
  { name: "Dubai", zone: "Asia/Dubai", lat: 25.2, lon: 55.27 },
  { name: "Karachi", zone: "Asia/Karachi", lat: 24.86, lon: 67.0 },
  { name: "Hyderabad", zone: "Asia/Kolkata", lat: 17.39, lon: 78.49 },
  { name: "Kathmandu", zone: "Asia/Kathmandu", lat: 27.72, lon: 85.32 },
  { name: "Dhaka", zone: "Asia/Dhaka", lat: 23.81, lon: 90.41 },
  { name: "Bangkok", zone: "Asia/Bangkok", lat: 13.76, lon: 100.5 },
  { name: "Singapore", zone: "Asia/Singapore", lat: 1.35, lon: 103.82 },
  { name: "Hong Kong", zone: "Asia/Hong_Kong", lat: 22.32, lon: 114.17 },
  { name: "Tokyo", zone: "Asia/Tokyo", lat: 35.69, lon: 139.69 },
  { name: "Sydney", zone: "Australia/Sydney", lat: -33.87, lon: 151.21 },
  { name: "Auckland", zone: "Pacific/Auckland", lat: -36.85, lon: 174.76 },
];
const viewOf = s => (s.answer ? "answer" : s.globe ? "globe" : s.us ? "us" : "home");

// CONVERT: "Sydney at 8pm BST" -> what time it is in Sydney when it is 8 PM in the UK.
// Places by name (longest first, so "new york" wins over "york"), then zone codes.
const PLACES = [
  ...[...CITIES, ...US, ...GLOBE_CITIES].filter(c => !US.includes(c)).map(c => [c.name.toLowerCase(), c.name, c.zone]),
  ["sao paulo", "São Paulo", "America/Sao_Paulo"], ["reykjavik", "Reykjavík", "Atlantic/Reykjavik"],
  ["uk", "UK", "Europe/London"], ["britain", "UK", "Europe/London"], ["england", "UK", "Europe/London"], ["manchester", "Manchester", "Europe/London"],
  ["dublin", "Dublin", "Europe/Dublin"], ["berlin", "Berlin", "Europe/Berlin"], ["rome", "Rome", "Europe/Rome"], ["madrid", "Madrid", "Europe/Madrid"],
  ["amsterdam", "Amsterdam", "Europe/Amsterdam"], ["zurich", "Zurich", "Europe/Zurich"], ["athens", "Athens", "Europe/Athens"],
  ["india", "India", "Asia/Kolkata"], ["delhi", "Delhi", "Asia/Kolkata"], ["mumbai", "Mumbai", "Asia/Kolkata"], ["bangalore", "Bangalore", "Asia/Kolkata"],
  ["bengaluru", "Bengaluru", "Asia/Kolkata"], ["chennai", "Chennai", "Asia/Kolkata"], ["kolkata", "Kolkata", "Asia/Kolkata"], ["pune", "Pune", "Asia/Kolkata"],
  ["pakistan", "Pakistan", "Asia/Karachi"], ["nepal", "Nepal", "Asia/Kathmandu"], ["bangladesh", "Bangladesh", "Asia/Dhaka"],
  ["japan", "Japan", "Asia/Tokyo"], ["china", "China", "Asia/Shanghai"], ["beijing", "Beijing", "Asia/Shanghai"], ["shanghai", "Shanghai", "Asia/Shanghai"],
  ["seoul", "Seoul", "Asia/Seoul"], ["manila", "Manila", "Asia/Manila"], ["jakarta", "Jakarta", "Asia/Jakarta"], ["kuala lumpur", "Kuala Lumpur", "Asia/Kuala_Lumpur"],
  ["abu dhabi", "Abu Dhabi", "Asia/Dubai"], ["riyadh", "Riyadh", "Asia/Riyadh"], ["doha", "Doha", "Asia/Qatar"], ["tel aviv", "Tel Aviv", "Asia/Jerusalem"],
  ["melbourne", "Melbourne", "Australia/Melbourne"], ["brisbane", "Brisbane", "Australia/Brisbane"], ["perth", "Perth", "Australia/Perth"], ["adelaide", "Adelaide", "Australia/Adelaide"],
  ["australia", "Sydney", "Australia/Sydney"], ["new zealand", "New Zealand", "Pacific/Auckland"], ["wellington", "Wellington", "Pacific/Auckland"],
  ["nyc", "New York", "America/New_York"], ["boston", "Boston", "America/New_York"], ["washington", "Washington", "America/New_York"], ["miami", "Miami", "America/New_York"],
  ["atlanta", "Atlanta", "America/New_York"], ["toronto", "Toronto", "America/Toronto"], ["montreal", "Montreal", "America/Toronto"],
  ["dallas", "Dallas", "America/Chicago"], ["houston", "Houston", "America/Chicago"], ["austin", "Austin", "America/Chicago"], ["phoenix", "Phoenix", "America/Phoenix"],
  ["arizona", "Arizona", "America/Phoenix"], ["san francisco", "San Francisco", "America/Los_Angeles"], ["seattle", "Seattle", "America/Los_Angeles"],
  ["vancouver", "Vancouver", "America/Vancouver"], ["las vegas", "Las Vegas", "America/Los_Angeles"], ["california", "California", "America/Los_Angeles"],
  ["eastern", "US Eastern", "America/New_York"], ["central", "US Central", "America/Chicago"], ["mountain", "US Mountain", "America/Denver"], ["pacific", "US Pacific", "America/Los_Angeles"],
  // Countries with one main clock (a country with several, like Russia or Brazil, goes by its capital or largest city).
  ...[["morocco", "Africa/Casablanca"], ["algeria", "Africa/Algiers"], ["tunisia", "Africa/Tunis"], ["egypt", "Africa/Cairo"], ["nigeria", "Africa/Lagos"],
    ["ghana", "Africa/Accra"], ["kenya", "Africa/Nairobi"], ["ethiopia", "Africa/Addis_Ababa"], ["tanzania", "Africa/Dar_es_Salaam"], ["uganda", "Africa/Kampala"],
    ["south africa", "Africa/Johannesburg"], ["senegal", "Africa/Dakar"], ["ivory coast", "Africa/Abidjan"], ["cameroon", "Africa/Douala"], ["zimbabwe", "Africa/Harare"],
    ["zambia", "Africa/Lusaka"], ["rwanda", "Africa/Kigali"], ["angola", "Africa/Luanda"], ["sudan", "Africa/Khartoum"], ["libya", "Africa/Tripoli"],
    ["france", "Europe/Paris"], ["germany", "Europe/Berlin"], ["italy", "Europe/Rome"], ["spain", "Europe/Madrid"], ["portugal", "Europe/Lisbon"],
    ["netherlands", "Europe/Amsterdam"], ["holland", "Europe/Amsterdam"], ["belgium", "Europe/Brussels"], ["switzerland", "Europe/Zurich"], ["austria", "Europe/Vienna"],
    ["ireland", "Europe/Dublin"], ["scotland", "Europe/London"], ["wales", "Europe/London"], ["sweden", "Europe/Stockholm"], ["norway", "Europe/Oslo"],
    ["denmark", "Europe/Copenhagen"], ["finland", "Europe/Helsinki"], ["iceland", "Atlantic/Reykjavik"], ["poland", "Europe/Warsaw"], ["czechia", "Europe/Prague"],
    ["czech republic", "Europe/Prague"], ["hungary", "Europe/Budapest"], ["romania", "Europe/Bucharest"], ["bulgaria", "Europe/Sofia"], ["greece", "Europe/Athens"],
    ["turkey", "Europe/Istanbul"], ["ukraine", "Europe/Kyiv"], ["russia", "Europe/Moscow"], ["serbia", "Europe/Belgrade"], ["croatia", "Europe/Zagreb"],
    ["israel", "Asia/Jerusalem"], ["jordan", "Asia/Amman"], ["lebanon", "Asia/Beirut"], ["saudi arabia", "Asia/Riyadh"], ["saudi", "Asia/Riyadh"],
    ["uae", "Asia/Dubai"], ["emirates", "Asia/Dubai"], ["qatar", "Asia/Qatar"], ["kuwait", "Asia/Kuwait"], ["bahrain", "Asia/Bahrain"], ["oman", "Asia/Muscat"],
    ["iran", "Asia/Tehran"], ["iraq", "Asia/Baghdad"], ["afghanistan", "Asia/Kabul"], ["sri lanka", "Asia/Colombo"], ["maldives", "Indian/Maldives"],
    ["thailand", "Asia/Bangkok"], ["vietnam", "Asia/Ho_Chi_Minh"], ["malaysia", "Asia/Kuala_Lumpur"], ["indonesia", "Asia/Jakarta"], ["philippines", "Asia/Manila"],
    ["korea", "Asia/Seoul"], ["south korea", "Asia/Seoul"], ["taiwan", "Asia/Taipei"], ["myanmar", "Asia/Yangon"], ["cambodia", "Asia/Phnom_Penh"],
    ["mongolia", "Asia/Ulaanbaatar"], ["kazakhstan", "Asia/Almaty"], ["uzbekistan", "Asia/Tashkent"], ["fiji", "Pacific/Fiji"],
    ["canada", "America/Toronto"], ["mexico", "America/Mexico_City"], ["brazil", "America/Sao_Paulo"], ["argentina", "America/Argentina/Buenos_Aires"],
    ["chile", "America/Santiago"], ["peru", "America/Lima"], ["colombia", "America/Bogota"], ["venezuela", "America/Caracas"], ["ecuador", "America/Guayaquil"],
    ["bolivia", "America/La_Paz"], ["uruguay", "America/Montevideo"], ["paraguay", "America/Asuncion"], ["cuba", "America/Havana"], ["jamaica", "America/Jamaica"],
    ["puerto rico", "America/Puerto_Rico"], ["panama", "America/Panama"], ["costa rica", "America/Costa_Rica"], ["guatemala", "America/Guatemala"],
    ["usa", "America/New_York"], ["america", "America/New_York"], ["united states", "America/New_York"]]
    .map(([k, z]) => [k, k.replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/^(Uae|Usa)$/, s => s.toUpperCase()), z]),
  // Every city that names a clock in the phone's own list (about 400: Casablanca, Lisbon, Lima, Kyiv ...).
  ...(() => { try { return Intl.supportedValuesOf("timeZone").filter(z => /^(Africa|America|Asia|Atlantic|Australia|Europe|Indian|Pacific)\//.test(z))
    .map(z => { const name = z.split("/").pop().replace(/_/g, " "); return [name.toLowerCase(), name, z]; }); } catch { return []; } })(),
  ["alaska", "Alaska", "America/Anchorage"], ["hawaii", "Hawaii", "Pacific/Honolulu"],
].sort((a, b) => b[0].length - a[0].length);
// Codes stand for the place's clock, summer or winter: EST in July is read as New York time. GMT and UTC are fixed.
// BST is British Summer Time here, not Bangladesh (write Dhaka for that). 2-letter codes count only in capitals.
const CODES = { BST: ["UK time", "Europe/London"], GMT: ["GMT", "Etc/UTC"], UTC: ["UTC", "Etc/UTC"], WET: ["Lisbon", "Europe/Lisbon"],
  CET: ["Central Europe", "Europe/Paris"], CEST: ["Central Europe", "Europe/Paris"], EET: ["Eastern Europe", "Europe/Athens"], EEST: ["Eastern Europe", "Europe/Athens"],
  EST: ["US Eastern", "America/New_York"], EDT: ["US Eastern", "America/New_York"], ET: ["US Eastern", "America/New_York"],
  CST: ["US Central", "America/Chicago"], CDT: ["US Central", "America/Chicago"], CT: ["US Central", "America/Chicago"],
  MST: ["US Mountain", "America/Denver"], MDT: ["US Mountain", "America/Denver"], MT: ["US Mountain", "America/Denver"],
  PST: ["US Pacific", "America/Los_Angeles"], PDT: ["US Pacific", "America/Los_Angeles"], PT: ["US Pacific", "America/Los_Angeles"],
  AKST: ["Alaska", "America/Anchorage"], AKDT: ["Alaska", "America/Anchorage"], HST: ["Hawaii", "Pacific/Honolulu"],
  IST: ["India", "Asia/Kolkata"], PKT: ["Pakistan", "Asia/Karachi"], GST: ["Dubai", "Asia/Dubai"], SGT: ["Singapore", "Asia/Singapore"], HKT: ["Hong Kong", "Asia/Hong_Kong"],
  JST: ["Japan", "Asia/Tokyo"], KST: ["Korea", "Asia/Seoul"], AEST: ["Sydney", "Australia/Sydney"], AEDT: ["Sydney", "Australia/Sydney"],
  NZST: ["New Zealand", "Pacific/Auckland"], NZDT: ["New Zealand", "Pacific/Auckland"], LA: ["Los Angeles", "America/Los_Angeles"], SF: ["San Francisco", "America/Los_Angeles"] };
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

// The moment when a wall clock in `zone` shows y-m-d h:mi (two steps settle any daylight saving gap).
const wallToInstant = (zone, y, mo, d, h, mi) => { const want = Date.UTC(y, mo, d, h, mi); let t = want; for (let i = 0; i < 3; i++) t -= stamp(partsAt(t, zone)) - want; return t; };

// Read the text into { from, to, at }. Throws an Error with a hint when it cannot.
const readAsk = (text, now, here) => {
  const raw = String(text).replace(/\s+/g, " ").trim(), low = raw.toLowerCase().replace(/[.,?!]/g, " ").replace(/[’']/g, "'");
  const found = [];   // { label, zone, start, end, code }
  const taken = i => found.some(f => i >= f.start && i < f.end);
  for (const [key, label, zone] of PLACES) { const re = new RegExp("(^|[^a-z])" + key.replace(/ /g, "\\s+") + "(?![a-z])", "g"); let m;
    while ((m = re.exec(low))) { const s = m.index + m[1].length; if (!taken(s)) found.push({ label, zone, start: s, end: s + m[0].length - m[1].length }); } }
  for (const m of raw.matchAll(/\b([A-Za-z]{2,4})\b/g)) { const c = m[1].toUpperCase(), hit = CODES[c];
    if (hit && (m[1] === c || (m[1].length > 2 && c !== "WET")) && !taken(m.index)) found.push({ label: hit[0], zone: hit[1], start: m.index, end: m.index + m[1].length, code: c }); }
  for (const m of low.matchAll(/\b(my time|my local time|local time|here|local)\b/g)) if (!taken(m.index)) found.push({ label: "Your time", zone: here, start: m.index, end: m.index + m[0].length, mine: true });
  found.sort((a, b) => a.start - b.start);
  // The time: 8pm, 8:30 pm, 20:00, 8 o'clock, noon, midnight. A bare number only after "at".
  let time = null;
  const tm = [...low.matchAll(/(\d{1,2})(?:[:.](\d{2}))?\s*(a\s?m|p\s?m|o'clock|hrs|h\b)?/g)].find(m => m[2] || m[3] || /\bat\s*$/.test(low.slice(0, m.index)));
  if (tm) { let h = +tm[1], mi = +(tm[2] || 0); const ap = tm[3] && tm[3][0];
    if (ap === "p" && h < 12) h += 12; if (ap === "a" && h === 12) h = 0;
    if (h > 23 || mi > 59) throw new Error("That time does not exist. Try: Sydney at 8pm BST");
    time = { h, mi, start: tm.index, end: tm.index + tm[0].length }; }
  else { const w = low.match(/\b(noon|midday|midnight)\b/); if (w) time = { h: w[1] === "midnight" ? 0 : 12, mi: 0, start: w.index, end: w.index + w[0].length }; }
  // Which place is asked about (to) and whose clock the time is on (from).
  const before = f => low.slice(0, f.start).trim().split(" ").pop();
  // A place right after the time ("8pm BST", "8pm London") is the time's own clock. "8pm in London" is too, when another place is
  // asked about with in/to/for ("8pm in London, what time in Tokyo"); else it is the place asked about ("LA 3pm in India").
  const gap = f => (time && f.start >= time.end ? low.slice(time.end, f.start).trim() : null);
  const ask = f => ["in", "to", "into", "for"].includes(before(f));
  const right = found.find(f => gap(f) === ""), inRight = found.find(f => gap(f) === "in");
  let to = found.find(f => ask(f) && f !== right && f !== inRight);
  let from = right ?? found.find(f => f !== to && before(f) === "from") ?? (to ? inRight : undefined);
  if (!to && inRight && inRight !== from) to = inRight;
  const rest = found.filter(f => f !== to && f !== from);
  if (!to) to = rest.shift();
  if (!from) from = rest.find(f => f !== to);
  // Only the time's own clock named ("3pm EST", as shared from another app): the answer is in your time.
  if (!to && from && !from.mine) to = { label: "Your time", zone: here, mine: true };
  if (!to) throw new Error("Name a place. Try: Sydney at 8pm BST");
  if (!from) from = { label: "Your time", zone: here, mine: true };
  if (from.zone === to.zone && found.length > 1 && !to.mine) { const other = found.find(f => f.zone !== to.zone); if (other) from = other; }
  // The day: today on the source clock, or tomorrow, a weekday, or a date like 15 April / April 15.
  const today = partsAt(now, from.zone);
  let y = today.year, mo = today.month - 1, d = today.day;
  const md = low.match(new RegExp("\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(" + MONTHS.join("|") + ")[a-z]*|\\b(" + MONTHS.join("|") + ")[a-z]*\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b"));
  if (md) { d = +(md[1] || md[4]); mo = MONTHS.indexOf((md[2] || md[3]).slice(0, 3)); if (Date.UTC(y, mo, d) < Date.UTC(today.year, today.month - 1, today.day)) y += 1; }
  else if (/\btomorrow\b/.test(low)) { const t = new Date(Date.UTC(y, mo, d + 1)); y = t.getUTCFullYear(); mo = t.getUTCMonth(); d = t.getUTCDate(); }
  else { const wd = low.match(new RegExp("\\b(" + DAYS.join("|") + ")[a-z]*\\b")); if (wd) { const dow = new Date(Date.UTC(y, mo, d)).getUTCDay(), add = (DAYS.indexOf(wd[1]) - dow + 7) % 7; const t = new Date(Date.UTC(y, mo, d + add)); y = t.getUTCFullYear(); mo = t.getUTCMonth(); d = t.getUTCDate(); } }
  const at = time ? wallToInstant(from.zone, y, mo, d, time.h, time.mi) : now;
  const clean = f => ({ label: f.label, zone: f.zone, ...(f.code ? { code: f.code } : {}), ...(f.mine ? { mine: true } : {}) });
  return { from: clean(from), to: clean(to), at, asked: raw.slice(0, 80) };
};

// The strip, right to left: the flip between World and US, the ask button (it opens the text box), the globe (the list around
// the world; on an answer it closes the answer in the same place), and the 24h / 12h button. Each needs room; the ask and flip are always there.
const HEAD = 36, FLIP = 72, FLIP_S = 56, ASK = 36, GLOBE = 36, FMT = 40;
const iconBox = (name, act, label, open) => Box(M.size(GLOBE, HEAD).clip(CircleShape).background(open ? C.primary : Color.Transparent).clickable(act)
  .semantics({ contentDescription: label }), { contentAlignment: Alignment.Center }, Icon(name, M.size(20), { tint: open ? C.onPrimary : K.accent }));
const head = (view, roomW) => {
  const us = view === "us", answer = view === "answer", flipW = roomW >= 200 ? FLIP : FLIP_S;
  const title = answer ? "Converter" : view === "globe" ? (roomW >= 200 ? "Around the world" : "World list") : us ? (roomW >= 200 ? "US time zones" : "US zones") : "World";
  const hasGlobe = roomW >= flipW + ASK + GLOBE + 4, hasFmt = roomW >= flipW + ASK + GLOBE + FMT + 8;
  const used = flipW + ASK + (hasGlobe ? GLOBE : 0) + (hasFmt ? FMT : 0);
  return Row(M.fillMaxWidth().height(HEAD), { verticalAlignment: Alignment.CenterVertically },
  wOf(title, 12) <= roomW - used - 4 ? say(title, 12, FontWeight.SemiBold, K.soft, M.weight(1)) : Spacer(M.weight(1)),
  hasFmt ? Box(M.size(FMT, HEAD).clip(RoundedCornerShape(18)).clickable(action("fmt")).semantics({ contentDescription: H12 ? "Switch to 24 hour time" : "Switch to AM PM time" }), { contentAlignment: Alignment.Center },
    say(H12 ? "12h" : "24h", 12, FontWeight.SemiBold, K.accent)) : null,
  hasGlobe ? (answer ? iconBox("x", action("close"), "Close the answer", false) : iconBox("globe", action("globe"), view === "globe" ? "Close time around the world" : "Show time around the world", view === "globe")) : null,
  iconBox("clock", action("ask"), "Convert a time, like Sydney at 8pm BST", false),
  Row(M.size(flipW, HEAD).clip(RoundedCornerShape(18)).clickable(action("flip")).semantics({ contentDescription: us ? "Show world clocks" : "Show US time zones" }).padding({ horizontal: 8 }),
    { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(4, Alignment.End) },
    say(us ? "World" : "US", 12, FontWeight.SemiBold, K.accent), flipW === FLIP ? Icon("arrowsClockwise", M.size(18), { tint: K.accent }) : null)); };

// The answer: the time asked about on its own clock, and what the other place's clock shows then. Worked out again at each
// render from the saved moment, so the 24h / 12h choice applies. Big and in full where there is room, else on fewer lines.
const answerView = (ctx, roomW, room) => {
  const a = ctx.state.answer, tf = (t, z) => formatOf(ctx.locale, { timeZone: z, hour: "numeric", minute: "2-digit", hourCycle: H12 ? "h12" : "h23" }).format(t);
  const df = (t, z) => formatOf(ctx.locale, { timeZone: z, weekday: "short", day: "numeric", month: "short" }).format(t);
  const gapMin = Math.round((stamp(partsAt(a.at, a.to.zone)) - stamp(partsAt(a.at, a.from.zone))) / 60000), gapText = gapMin ? offsetText(gapMin, true) : "same time";
  const notes = [];
  if (a.from.code === "BST" && stamp(partsAt(a.at, "Europe/London")) === stamp(partsAt(a.at, "Etc/UTC"))) notes.push("UK is on GMT then, not BST");
  if (!a.from.mine && !a.to.mine && a.from.zone !== ctx.timeZone && a.to.zone !== ctx.timeZone) notes.push("You: " + tf(a.at, ctx.timeZone) + ", " + df(a.at, ctx.timeZone));
  const fromLine = a.from.label + " · " + df(a.at, a.from.zone), toLine = a.to.label + " · " + df(a.at, a.to.zone) + " · " + gapText;
  // Small lines may take 2 lines; the room each needs is counted before the layout is chosen, so nothing is cut.
  const lines = (t, size) => (wOf(t, size) * 1.1 <= roomW ? 1 : 2);
  const fit = (t, size) => say(t, size, FontWeight.Normal, K.soft, M.fillMaxWidth(), { maxLines: 2 });
  const big = Math.min(34, Math.floor(roomW / (H12 ? 5.2 : 3.5))), mid = Math.min(24, big);
  const needFull = lines(fromLine, 13) * 18 + 22 * 1.3 + 22 + lines(toLine, 13) * 18 + big * 1.3 + notes.reduce((s, n) => s + lines(n, 12) * 17, 0);
  if (needFull <= room) return Column(M.weight(1).fillMaxWidth(), { verticalArrangement: Arrangement.Center },
    fit(fromLine, 13), say(tf(a.at, a.from.zone), 22, FontWeight.Bold, K.ink),
    Icon("arrowDown", M.size(18).padding({ vertical: 2 }), { tint: K.soft }),
    fit(toLine, 13), say(tf(a.at, a.to.zone), big, FontWeight.Bold, K.accent),
    notes.map(n => fit(n, 12)));
  const lead = tf(a.at, a.from.zone) + " " + a.from.label + " is";
  if (lines(lead, 12) * 17 + mid * 1.3 + lines(toLine, 12) * 17 <= room) return Column(M.weight(1).fillMaxWidth(), { verticalArrangement: Arrangement.Center },
    fit(lead, 12), say(tf(a.at, a.to.zone), mid, FontWeight.Bold, K.accent), fit(toLine, 12));
  return Column(M.weight(1).fillMaxWidth(), { verticalArrangement: Arrangement.Center },
    fit(tf(a.at, a.to.zone) + " " + a.to.label, 13));
};

// A list of zones (the 6 US ones, or the cities around the world) that scrolls when they do not all fit.
// Wide rows put the time at the end; narrow rows put it under the name.
const zoneList = (list, ctx, roomW, room, byTime) => {
  const zones = list.map(c => info(c, ctx)), stack = roomW < 200, pitch = stack ? 48 : 40;
  if (byTime) zones.sort((a, b) => a.diff - b.diff);
  const k = Math.min(zones.length, Math.max(1, Math.floor(room / (pitch * Math.max(1, ctx.fontScale)))));
  const meta = c => (c.zone === ctx.timeZone ? "You" : offsetText(c.diff, true));
  // Wide rows keep the name and the time whole; the date, the offset and the sun or moon come only with room to spare.
  const nameW = widest(zones.map(c => c.name), 15) + 4, left = roomW - nameW - timeW(20) - 10;
  const full = c => c.dateShort + " \u00b7 " + meta(c), metaOf = widest(zones.map(full), 13) + 10 <= left ? full : widest(zones.map(meta), 13) + 10 <= left ? meta : null;
  const showSky = left - (metaOf ? widest(zones.map(metaOf), 13) + 10 : 0) >= 30;
  return LazyColumn(M.weight(1).fillMaxWidth(), items(zones, { key: c => c.name }, c => stack
    ? Column(M.fillMaxWidth().fillParentMaxHeight(1 / k), { verticalArrangement: Arrangement.Center },
        // Narrow: the name on a line of its own (it shrinks to fit), then the time, with the gap beside it only when it fits whole.
        say(c.name, 13, FontWeight.SemiBold, K.ink, M.fillMaxWidth(), { autoSize: TextAutoSize.StepBased({ minFontSize: 9, maxFontSize: 13 }) }),
        Row(M.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(6) },
          clock(c, 17), wOf(meta(c), 12) + 6 <= roomW - timeW(17) ? say(meta(c), 12, FontWeight.Normal, K.soft) : null))
    : Row(M.fillMaxWidth().fillParentMaxHeight(1 / k), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(10) },
        showSky ? sky(c) : null, say(c.name, 15, FontWeight.SemiBold, K.ink, M.weight(1)),
        metaOf ? say(metaOf(c), 13, FontWeight.Normal, K.soft) : null,
        Box(M.width(timeW(20)), { contentAlignment: Alignment.CenterEnd }, clock(c, 20)))));
};

widget = {
  initialState: {},
  // Narrow sizes have no room for the format button: they follow the choice made in a wider one, else the phone's setting.
  leftOut: { small: ["fmt"], tall: ["fmt"] },
  refreshMinutes: 720,
  actions: {
    // From the list around the world or an answer, the flip (it reads "US" there) goes to the US; else it swaps World and US.
    flip(ctx) { const s = ctx.state; s.us = s.globe || s.answer ? true : !s.us; s.globe = false; s.answer = null; },
    globe(ctx) { ctx.state.globe = !ctx.state.globe; ctx.state.answer = null; },
    // The text box sends the question; a text that names no place keeps the box open, with a hint.
    ask(ctx, args) { if (!args?.text) return; ctx.state.answer = readAsk(args.text, ctx.now ?? Date.now(), ctx.timeZone); },
    close(ctx) { ctx.state.answer = null; },
    fmt(ctx) { ctx.state.fmt = is12(ctx) ? "24" : "12"; },
  },
  // A picture each hour (the dot moves), one at each city's midnight (the date turns), and one at each sunrise and sunset (sun and moon swap).
  // The list around the world has too many cities for a picture at each sunrise: there its sun and moon move on the hour.
  timeline(ctx) {
    const HOUR = 3600000, HALF = 1800000, STEP = 300000, first = Math.ceil(ctx.now / HOUR) * HOUR, end = first + 13 * HOUR, at = new Set();   // refreshMinutes is 12 hours, so 13 hours of pictures always reach the next run
    const view = viewOf(ctx.state), suns = view === "globe" || view === "answer" ? [] : view === "us" ? US : CITIES;
    // The list around the world is a large picture: 10 hourly ones only. Its times tick live; only a sun or moon can wait for the next run.
    if (view === "globe") return Array.from({ length: 10 }, (_, i) => ({ at: first + i * HOUR + 1000, state: {} }));
    for (let t = first; t < end; t += HOUR) at.add(t + 1000);
    for (const c of suns) { let was = isDay(c, ctx.now); for (let t = Math.ceil(ctx.now / STEP) * STEP; t < end; t += STEP) { const d = isDay(c, t); if (d !== was) at.add(t + 1000); was = d; } }
    for (const c of [...CITIES, ...US]) for (let t = Math.ceil(ctx.now / HALF) * HALF; t < end; t += HALF) { const p = partsAt(t, c.zone); if (p.hour % 24 === 0 && p.minute === 0) at.add(t + 1000); }
    return [...at].sort((a, b) => a - b).map(t => ({ at: t, state: {} }));
  },
  render(ctx) {
    H12 = is12(ctx);
    const view = viewOf(ctx.state);
    const W = ctx.width, H = ctx.height, E = edge(ctx), flat = H < 160, cities = CITIES.map(c => info(c, ctx)), roomW = W - 2 * E;
    // The strip's buttons keep 8 dp or more from the top edge, with their tap area.
    const pad = flat ? { horizontal: E, top: 10, bottom: 12 } : { horizontal: E, top: Math.max(10, E - 8), bottom: E };
    const inner = H - pad.top - pad.bottom - HEAD;
    if (view !== "home") return Surface({ color: K.ground, contentColor: K.ink }, Column(M.fillMaxSize().padding(pad), head(view, roomW),
      view === "answer" ? answerView(ctx, roomW, inner) : view === "us" ? zoneList(US, ctx, roomW, inner, false) : zoneList(GLOBE_CITIES, ctx, roomW, inner, true)));
    const extra = ctx.size === "large" && inner >= 300, more = extra && inner >= 420, roomH = inner - (extra ? workH(more) + 16 : 0);
    // In a flat cell fewer cities show, so each keeps a whole row.
    const wideN = (roomH - 18) / 3 >= 26 ? 3 : Math.max(1, Math.min(3, Math.floor((roomH + 9) / 35))), r = (roomH - (wideN - 1) * 9) / wideN;
    const names = cities.map(c => c.name), pitch = 0;
    let body;
    if (roomW >= 200) {
      // Wide rows: city and date, the lane, then the time and the offset.
      const longMeta = c => c.dateShort + " \u00b7 " + offsetText(c.diff, true), shortMeta = c => c.dateShort;
      const nameOf = f => Math.max(widest(names, 15), f ? widest(cities.map(f), 13) : 0) + 4;
      const sizeFor = room => [34, 28, 20].find(s => timeW(s) <= room && s * 1.2 <= r);
      // Keep the date and offset, and a lane of 40 or more, before a larger time; drop the lane only when nothing else fits.
      let fmt = r < 38 ? null : longMeta, nameW = nameOf(fmt), time = sizeFor(Math.min(roomW * 0.42, roomW - nameW - 24 - 40));
      if (!time && fmt) { fmt = shortMeta; nameW = nameOf(fmt); time = sizeFor(Math.min(roomW * 0.42, roomW - nameW - 24 - 40)); }
      if (!time) time = fitTime(roomW - nameW - 12, r, [28, 20, 17]);
      const timeCol = timeW(time), laneRoom = roomW - nameW - timeCol - 24, showLane = laneRoom >= 40, icon = laneRoom - 26 >= 60;
      body = rows(cities.slice(0, wideN), c => Row(M.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(12) },
        Column(M.width(nameW), say(c.name, 15, FontWeight.SemiBold, K.ink), fmt ? say(fmt(c), 13, FontWeight.Normal, K.soft, M.padding({ top: 4 })) : null),
        Row(M.weight(1), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(6) }, icon ? sky(c) : null, showLane ? lane(c, M.weight(1)) : null),
        Box(M.width(timeCol), { contentAlignment: Alignment.CenterEnd }, clock(c, time))), pitch);
    } else if (r >= 70) {
      // Tall: city, the time large, the lane, then the date and offset.
      const city = widest(names, 15) <= roomW - 26 ? 15 : 13, rest = r - 20 - 18;
      const time = fitTime(roomW, rest - 16, [34, 28, 20]), left = rest - time * 1.2;
      const meta = left >= 20 ? c => (wOf(c.date + " \u00b7 " + offsetText(c.diff, true), 13) <= roomW ? c.date + " \u00b7 " + offsetText(c.diff, true) : wOf(c.dateShort + " \u00b7 " + offsetText(c.diff, true), 13) <= roomW ? c.dateShort + " \u00b7 " + offsetText(c.diff, true) : c.dateShort) : null;
      body = rows(cities, c => Column(M.fillMaxWidth(),
        Row(M.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically }, say(c.name, city, FontWeight.SemiBold, K.ink, M.weight(1)), sky(c)),
        clock(c, time), lane(c, M.fillMaxWidth().padding({ top: 4 })), meta ? say(meta(c), 13, FontWeight.Normal, K.soft, M.padding({ top: 4 })) : null));
    } else {
      // Small: city, then the time beside its lane.
      // Fewer cities when the 3 do not fit: each needs its name and a time of 17.
      const city = widest(names, 15) <= roomW ? 15 : 13, n = Math.max(1, Math.min(3, Math.floor((roomH + 9) / (city * 1.2 + 17 * 1.2 + 12))));
      const rn = (roomH - (n - 1) * 9) / n, time = fitTime(roomW - 48, rn - city * 1.2, [28, 20, 17]), showLane = roomW - timeW(time) - 8 >= 40;
      body = rows(cities.slice(0, n), c => Column(M.fillMaxWidth(), say(c.name, city, FontWeight.SemiBold, K.ink),
        Row(M.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(8) }, clock(c, time), showLane ? lane(c, M.weight(1)) : null)));
    }
    return Surface({ color: K.ground, contentColor: K.ink }, Column(M.fillMaxSize().padding(pad), { verticalArrangement: Arrangement.spacedBy(extra ? 16 : 0) },
      head("home", roomW), body, pitch ? Spacer(M.weight(1)) : null, extra ? work(cities, ctx, more) : null));
  },
};
