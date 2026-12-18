// Three cities: name, live time, date, offset from the phone's own time, and a lane of the city's 24 hours with a dot at its hour now.
// A flip at the top swaps to the 6 US time zones and back.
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
let H12 = false;   // set by render from ctx.units.hours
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
const clock = (c, size) => TextClock({ format24Hour: "HH:mm", format12Hour: "h:mm a", timeZone: c.zone, fontSize: size, fontWeight: FontWeight.Bold, color: K.ink });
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

// The flip: a title for the view in sight, and a button that names the other view.
// The globe opens a live day and night map of the world in the browser.
const MAP_URL = "https://www.timeanddate.com/worldclock/sunearth.html";
const HEAD = 36, FLIP = 72, GLOBE = 36;
const globe = IconButton(M.size(GLOBE), { onClick: openUrl(MAP_URL) }, Icon("globe", M.size(20), { tint: K.accent, contentDescription: "Open world day and night map" }));
// In the narrowest cells the globe gives way, so the flip keeps a full-size tap area.
const head = (us, roomW) => { const title = us ? (roomW >= 200 ? "US time zones" : "US zones") : "World", hasGlobe = roomW >= FLIP + GLOBE + 4;
  return Row(M.fillMaxWidth().height(HEAD), { verticalAlignment: Alignment.CenterVertically },
  wOf(title, 12) <= roomW - FLIP - (hasGlobe ? GLOBE : 0) - 4 ? say(title, 12, FontWeight.SemiBold, K.soft, M.weight(1)) : Spacer(M.weight(1)),
  hasGlobe ? globe : null,
  Row(M.size(FLIP, HEAD).clip(RoundedCornerShape(18)).clickable(action("flip")).semantics({ contentDescription: us ? "Show world clocks" : "Show US time zones" }).padding({ horizontal: 8 }),
    { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(4, Alignment.End) },
    say(us ? "World" : "US", 12, FontWeight.SemiBold, K.accent), Icon("arrowsClockwise", M.size(18), { tint: K.accent }))); };

// The US view: 6 rows that scroll when they do not all fit. Wide rows put the time at the end; narrow rows put it under the name.
const usList = (ctx, roomW, room) => {
  const zones = US.map(c => info(c, ctx)), stack = roomW < 200, pitch = stack ? 48 : 40;
  const k = Math.min(zones.length, Math.max(1, Math.floor(room / (pitch * Math.max(1, ctx.fontScale)))));
  const meta = c => (c.zone === ctx.timeZone ? "You" : offsetText(c.diff, true));
  // Wide rows keep the name and the time whole; the date, the offset and the sun or moon come only with room to spare.
  const nameW = widest(US.map(c => c.name), 15) + 4, left = roomW - nameW - timeW(20) - 10;
  const full = c => c.dateShort + " \u00b7 " + meta(c), metaOf = widest(zones.map(full), 13) + 10 <= left ? full : widest(zones.map(meta), 13) + 10 <= left ? meta : null;
  const showSky = left - (metaOf ? widest(zones.map(metaOf), 13) + 10 : 0) >= 30;
  return LazyColumn(M.weight(1).fillMaxWidth(), items(zones, { key: c => c.zone }, c => stack
    ? Column(M.fillMaxWidth().fillParentMaxHeight(1 / k), { verticalArrangement: Arrangement.Center },
        Row(M.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(6) },
          say(c.name, 13, FontWeight.SemiBold, K.ink, M.weight(1)), say(meta(c), 13, FontWeight.Normal, K.soft)),
        clock(c, 17))
    : Row(M.fillMaxWidth().fillParentMaxHeight(1 / k), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(10) },
        showSky ? sky(c) : null, say(c.name, 15, FontWeight.SemiBold, K.ink, M.weight(1)),
        metaOf ? say(metaOf(c), 13, FontWeight.Normal, K.soft) : null,
        Box(M.width(timeW(20)), { contentAlignment: Alignment.CenterEnd }, clock(c, 20)))));
};

widget = {
  initialState: {},
  refreshMinutes: 720,
  actions: {
    flip(ctx) { ctx.state.us = !ctx.state.us; },
  },
  // A picture each hour (the dot moves), one at each city's midnight (the date turns), and one at each sunrise and sunset (sun and moon swap).
  timeline(ctx) {
    const HOUR = 3600000, HALF = 1800000, STEP = 300000, first = Math.ceil(ctx.now / HOUR) * HOUR, end = first + 13 * HOUR, at = new Set();   // refreshMinutes is 12 hours, so 13 hours of pictures always reach the next run
    for (let t = first; t < end; t += HOUR) at.add(t + 1000);
    for (const c of [...CITIES, ...US]) { let was = isDay(c, ctx.now); for (let t = Math.ceil(ctx.now / STEP) * STEP; t < end; t += STEP) { const d = isDay(c, t); if (d !== was) at.add(t + 1000); was = d; } }
    for (const c of [...CITIES, ...US]) for (let t = Math.ceil(ctx.now / HALF) * HALF; t < end; t += HALF) { const p = partsAt(t, c.zone); if (p.hour % 24 === 0 && p.minute === 0) at.add(t + 1000); }
    return [...at].sort((a, b) => a - b).map(t => ({ at: t, state: {} }));
  },
  render(ctx) {
    H12 = ctx.units?.hours === 12;
    const us = !!ctx.state.us;
    const W = ctx.width, H = ctx.height, E = edge(ctx), flat = H < 160, cities = CITIES.map(c => info(c, ctx)), roomW = W - 2 * E;
    const pad = flat ? { horizontal: E, top: 4, bottom: 12 } : { horizontal: E, top: E - 8, bottom: E };
    const inner = H - pad.top - pad.bottom - HEAD;
    if (us) return Surface({ color: K.ground, contentColor: K.ink }, Column(M.fillMaxSize().padding(pad), head(true, roomW), usList(ctx, roomW, inner)));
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
      head(false, roomW), body, pitch ? Spacer(M.weight(1)) : null, extra ? work(cities, ctx, more) : null));
  },
};
