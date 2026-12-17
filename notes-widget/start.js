// ICONS. `Icon(name)` draws Claude's own line icons, in 1 color (`tint`), 24 dp unless `Modifier.size` says more, heavier with `bold: true`. No Material or SF names. The drawing is smaller than its square: give all of a widget 1 size, 20. A name with * also has a filled twin: starFilled.
// Actions: add minus x check checkDouble addCircle xCircle checkCircle* circle stop* (a box) play* pause* playCircle* stopCircle fastforward shuffle arrowClockwise (refresh) arrowCounterClockwise (reset) arrowBendUpLeft (undo) arrowsClockwise (swap) edit* trash copy share download upload search filter sort sliders settings link press dotsHorizontal
// Arrows: arrowUp arrowDown arrowLeft arrowRight arrowUpRight arrowDownRight arrowUpLeft arrowDownLeft arrowUpCircle arrowDownCircle arrowLeftCircle arrowRightCircle arrowOutSquare caretUp caretDown caretLeft caretRight caretUpDown
// State: warning warningCircle info help prohibit verified trust lock lockOpen eye eyeSlash notification notificationSlash cloudSlash (offline) star* heart flag bookmark* pin* thumbsUp* thumbsDown* smiley pro (a crown) goal lightning lightbulb
// Time, sky, place: clock timer alarm history calendar sun* sunHorizon sunset moon* moonStars cloud* temperature globe orbit location locationSlash mapPin signpost home organization bank
// Things: email chat* chats* phone user users id hand handWave handHeart book bookClosed library graduationCap note file folder* clipboard checklist listBullet grid box archive gift ticket key coffeeCup concierge (a dish) creditCard dollarSign percentSign token (a coin) chart chartLine activity usageGaugeHigh scale ruler camera image recording microphone* speaker voice computer laptop* mobilePhone paperPlane bullhorn palette* brush hammer wrench* broom beaker atom dna memory (a brain) bug owl ghost* binoculars quote code gitBranch. All names: `check.mjs --icons`.
// What they lack is in parts.js: `glyph` (drop flame leaf sparkle meal paw die trophy car plane bag note pill umbrella weight bike bed walk wave wind snow fish ball cake heart) and `skyGlyph` (partly cloudy, fog, rain, snow, storm). Else draw the thing, say it in a word, or leave it out: no icon of another meaning, no emoji in its place. A thin icon over 48 dp is no hero: draw it.

// COLORS. Take K.
const K = { ground: ColorProvider("#F3D350", "#2F2601"), ink: ColorProvider("#261F01", "#F7F2DF"), soft: ColorProvider("#564802", "#C4BDA1"), muted: ColorProvider("#5B4C02", "#B1AA8A"), box: ColorProvider("#E6C103", "#403400"), line: ColorProvider("#9B862E", "#7B7455"), accent: ColorProvider("#564700", "#E2C65B"), onAccent: ColorProvider("#FFFFFF", "#2F2601"), track: ColorProvider("#C8AD3F", "#5F5736"), band: ColorProvider("#FAEBB0", "#564700"), onBand: ColorProvider("#261F01", "#F7F2DF"), softOnBand: ColorProvider("#615832", "#CAC2A1"), markOnBand: ColorProvider("#564700", "#E2C65B"), paper: ColorProvider("#FFFFFF", "#EDEDED"), mate: ColorProvider("#FFFFFF", "#A5DDFE"), mate2: ColorProvider("#74C6F4", "#FFBFDC"), onMate: ColorProvider("#261F01", "#2F2601") };   // light yellow

// 1. FUNCTIONS. Copy into widget.js only those that you use, as they are, with those that they call. x, y, w, h, d, r are dp from the top left. A part goes into scene(w, h, ...), one Canvas. Nodes go over it with pin(at(x, y, node)).
// SCENE PARTS. Copy the ones that you need, as they are. x, y, w, h, d, r are dp from the top left of the scene. A part is no node: all parts go into scene(w, h, ...), which is ONE Canvas, far ones first. Words and nodes go over it: Box(scene(...), pin(at(x, y, node))).
const M = Modifier;
const hero = (K, value, room, m = M, most = 34) => say(value, heroSize(value, room, most), FontWeight.Bold, K.ink, m, { maxLines: 2 });
const pair = (K, title, meta, size = 15, m = M, lines = 1) => Column(m, { verticalArrangement: Arrangement.spacedBy(size > 13 ? 6 : 4) }, say(title, size, FontWeight.SemiBold, K.ink, M, { maxLines: lines }), meta ? say(meta, size, FontWeight.Normal, K.soft) : null);
const well = (K, m, ...kids) => Column(m.background(K.box, RoundedCornerShape(16)).padding({ horizontal: 14, vertical: 12 }), ...kids);
const tile = (K, icon) => Box(M.size(36).background(K.box, RoundedCornerShape(12)), { contentAlignment: Alignment.Center }, Icon(icon, M.size(20), { tint: K.ink }));
const pill = (text, onClick, fill, ink, m = M, high = 40, icon, enabled = true) => Button(m.height(high), { onClick, enabled, shape: CircleShape, colors: ButtonDefaults.buttonColors({ containerColor: fill, contentColor: ink }), contentPadding: PaddingValues({ start: icon ? 12 : 14, end: icon ? 16 : 14 }) }, icon ? [Icon(icon, M.size(20), { bold: true }), Spacer(M.width(6))] : null, say(text, 15, FontWeight.SemiBold));
const quiet = (K, text, onClick, size = 15, m = M, high = 32) => OutlinedButton(m.height(high), { onClick, shape: CircleShape, border: BorderStroke(1, K.line), colors: ButtonDefaults.outlinedButtonColors({ contentColor: K.ink }), contentPadding: PaddingValues({ horizontal: 12 }) }, say(text, size, FontWeight.Medium));
// DRAWING.
const paint = (d, parts) => parts.flat(20).forEach(part => part && part(d));
const scene = (w, h, ...parts) => Canvas(M.size(w, h), d => paint(d, parts));
const box = (x, y, ...parts) => d => d.translate(x, y, () => paint(d, parts));   // parts with their own top left corner
const pin = (...nodes) => CompositionLocalProvider(LocalLayoutDirection.provides(LayoutDirection.Ltr), Box(M.fillMaxSize(), nodes));   // nodes that stand on the scene, in every language at the same place
const at = (x, y, ...nodes) => Box(M.absoluteOffset(x, y), nodes);
const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;   // the same chance at each render
const fade = (color, alpha) => (typeof color === "string" ? Color(color) : color).copy({ alpha });
const draw = (steps, w, h, color, more) => d => d.drawPath({ path: Path(steps.map(([k, ...v]) => k + v.map((n, i) => Math.round(n * (i % 2 ? h : w) * 100) / 100).join(" ")).join("")), color, ...more });   // steps: ["M",x,y] ["L",x,y] ["Q",..4] ["C",..6] ["Z"], from 0 to 1 in w x h
const oval = (x, y, w, h, color, more) => d => d.drawOval({ color, topLeft: Offset(x, y), size: Size(w, h), ...more });
const rect = (x, y, w, h, color, r = 0, more) => d => d.drawRoundRect({ color, topLeft: Offset(x, y), size: Size(w, h), cornerRadius: CornerRadius(Math.min(r, w / 2, h / 2)), ...more });   // r 99: a pill
const line = (width = 2, dash, cap = StrokeCap.Round) => ({ style: Stroke({ width, cap, ...(dash ? { pathEffect: PathEffect.dashPathEffect(dash) } : {}) }) });   // the last argument of draw, oval and rect: a line in place of a fill
const tag = (K, text, width, lit = true, size = 15) => Box(M.width(width).heightIn({ min: size > 13 ? 36 : 30 }).background(lit ? K.accent : K.box, RoundedCornerShape(10)), { contentAlignment: Alignment.Center }, say(text, size, FontWeight.Bold, lit ? K.onAccent : K.ink));   // 1 width for all rows, x ctx.fontScale
// GLYPHS: small signs that the icons lack, in their manner, s dp wide as an Icon. Plain nodes. Keep only the lines of GLYPHS that you use.
const GLYPHS = {
  drop: "M10 2.6C10 2.6 4.6 8.2 4.6 12.2C4.6 15.2 7 17.4 10 17.4C13 17.4 15.4 15.2 15.4 12.2C15.4 8.2 10 2.6 10 2.6Z",
  flame: "M10.4 2.6C11 6 15.6 8 15.6 12.2C15.6 15.2 13.1 17.4 10 17.4C6.9 17.4 4.4 15.2 4.4 12.2C4.4 10.2 5.4 8.6 6.6 7.4C6.9 8.6 7.5 9.3 8.3 9.6C8.1 6.8 8.9 4.4 10.4 2.6Z",
  leaf: "M16.6 3.4C17.2 11.4 13.6 15.6 9 15.6C6.2 15.6 4.4 13.8 4.4 11C4.4 6.4 8.6 2.8 16.6 3.4ZM3 17L11.4 8.6",
  sparkle: "M9 4C9.6 8.2 11.3 9.9 15.5 10.5C11.3 11.1 9.6 12.8 9 17C8.4 12.8 6.7 11.1 2.5 10.5C6.7 9.9 8.4 8.2 9 4ZM15.4 2.6L15.4 6.2M13.6 4.4L17.2 4.4",
  meal: "M4 3L4 7C4 8.4 5.1 9.4 6.5 9.4C7.9 9.4 9 8.4 9 7L9 3M6.5 3L6.5 17M15.6 17L15.6 3C13.2 4.4 12 7.4 12 12L15.6 12",
  paw: "M10 10C12.4 10 14.6 12.8 14.6 15C14.6 16.6 13.2 17.2 11.8 16.8C10.6 16.4 9.4 16.4 8.2 16.8C6.8 17.2 5.4 16.6 5.4 15C5.4 12.8 7.6 10 10 10ZM5.3 8.9A1.4 1.4 0 1 1 2.5 8.9A1.4 1.4 0 1 1 5.3 8.9ZM9 5.1A1.4 1.4 0 1 1 6.2 5.1A1.4 1.4 0 1 1 9 5.1ZM13.8 5.1A1.4 1.4 0 1 1 11 5.1A1.4 1.4 0 1 1 13.8 5.1ZM17.5 8.9A1.4 1.4 0 1 1 14.7 8.9A1.4 1.4 0 1 1 17.5 8.9Z",
  die: "M6 3.2L14 3.2Q16.8 3.2 16.8 6L16.8 14Q16.8 16.8 14 16.8L6 16.8Q3.2 16.8 3.2 14L3.2 6Q3.2 3.2 6 3.2ZM6.8 7L7.2 7M7 6.8L7 7.2M12.8 7L13.2 7M13 6.8L13 7.2M9.8 10L10.2 10M10 9.8L10 10.2M6.8 13L7.2 13M7 12.8L7 13.2M12.8 13L13.2 13M13 12.8L13 13.2",
  trophy: "M6 3.2L14 3.2L14 8.4C14 10.8 12.2 12.6 10 12.6C7.8 12.6 6 10.8 6 8.4ZM6 4.8L3 4.8C3 7.6 4.2 9.2 6.1 9.4M14 4.8L17 4.8C17 7.6 15.8 9.2 13.9 9.4M10 12.6L10 16.8M6.8 16.8L13.2 16.8",
  car: "M3 10L4.8 5.4Q5.3 4.2 6.6 4.2L13.4 4.2Q14.7 4.2 15.2 5.4L17 10L17 16L14 16L14 14.4L6 14.4L6 16L3 16ZM2 10L18 10M5.8 12.2L6.6 12.2M13.4 12.2L14.2 12.2",
  plane: "M10 2.6C10.9 2.6 11.4 3.4 11.4 4.4L11.4 7.8L17.4 11.2L17.4 13L11.4 11.4L11.4 14.4L13 15.8L13 17.4L10 16.6L7 17.4L7 15.8L8.6 14.4L8.6 11.4L2.6 13L2.6 11.2L8.6 7.8L8.6 4.4C8.6 3.4 9.1 2.6 10 2.6Z",
  bag: "M4.4 6.8L15.6 6.8L16.6 17L3.4 17ZM7 9L7 5.8C7 4.1 8.3 2.8 10 2.8C11.7 2.8 13 4.1 13 5.8L13 9",
  note: "M7.6 14.6A2.3 2.3 0 1 1 3 14.6A2.3 2.3 0 1 1 7.6 14.6ZM16.6 12.6A2.3 2.3 0 1 1 12 12.6A2.3 2.3 0 1 1 16.6 12.6ZM7.6 14.6L7.6 5L16.6 3L16.6 12.6M7.6 8.4L16.6 6.4",
  pill: "M4 11L11 4C12.4 2.6 14.6 2.6 16 4C17.4 5.4 17.4 7.6 16 9L9 16C7.6 17.4 5.4 17.4 4 16C2.6 14.6 2.6 12.4 4 11ZM7.5 7.5L12.5 12.5",
  umbrella: "M2.8 10.4C3 6.2 6 3.2 10 3.2C14 3.2 17 6.2 17.2 10.4ZM10 10.4L10 15.2C10 16.3 10.8 17 11.8 17C12.8 17 13.6 16.3 13.6 15.2",
  weight: "M4.6 5.6L7 5.6L7 14.4L4.6 14.4ZM13 5.6L15.4 5.6L15.4 14.4L13 14.4ZM7 10L13 10M2.4 8L2.4 12M17.6 8L17.6 12",
  bike: "M7.8 13.4A2.9 2.9 0 1 1 2 13.4A2.9 2.9 0 1 1 7.8 13.4ZM18 13.4A2.9 2.9 0 1 1 12.2 13.4A2.9 2.9 0 1 1 18 13.4ZM4.9 13.4L8 7.8L13.3 7.8L9.9 13.4ZM9.9 13.4L7.2 5.8M6 5.8L8.6 5.8M15.1 13.4L12.4 4.6L14.6 4.6",
  bed: "M2.8 4.4L2.8 16M2.8 13.4L17.2 13.4M17.2 16L17.2 10C17.2 8.6 16.2 7.6 14.8 7.6L9.2 7.6L9.2 13.4M7.4 9.6A1.4 1.4 0 1 1 4.6 9.6A1.4 1.4 0 1 1 7.4 9.6Z",
  walk: "M12.4 3.6A1.2 1.2 0 1 1 10 3.6A1.2 1.2 0 1 1 12.4 3.6ZM5.6 10.4L7 7.6L10.2 6.8L12.2 9.6L14.6 10.4M10.2 6.8L9 11.4L11.8 13.6L12.4 17.4M9 11.4L8.2 14.4L6 17.2",
  wave: "M2.6 7C4.6 4.6 7 4.6 10 6.4C13 8.2 15.4 8.2 17.4 5.8M2.6 11C4.6 8.6 7 8.6 10 10.4C13 12.2 15.4 12.2 17.4 9.8M2.6 15C4.6 12.6 7 12.6 10 14.4C13 16.2 15.4 16.2 17.4 13.8",
  wind: "M2.6 8L12 8C13.4 8 14.4 7 14.4 5.6C14.4 4.2 13.4 3.2 12 3.2C11 3.2 10.2 3.8 9.8 4.6M2.6 11L15 11C16.4 11 17.4 12 17.4 13.4C17.4 14.8 16.4 15.8 15 15.8C14.2 15.8 13.6 15.4 13.2 14.8M2.6 14L8 14C9 14 9.8 14.8 9.8 15.6C9.8 16.6 9 17.2 8.2 17.2",
  snow: "M10 2.6L10 17.4M3.6 6.3L16.4 13.7M3.6 13.7L16.4 6.3M8 3.8L10 5.6L12 3.8M8 16.2L10 14.4L12 16.2M3.6 8.6L6.2 7.8L5.6 5.2M14.4 14.8L13.8 12.2L16.4 11.4M5.6 14.8L6.2 12.2L3.6 11.4M16.4 8.6L13.8 7.8L14.4 5.2",
  fish: "M2.6 10C4.6 6.6 7.4 5 10 5C12.4 5 14 7.4 14.6 10C14 12.6 12.4 15 10 15C7.4 15 4.6 13.4 2.6 10ZM14.6 10L17.4 6.6L17.4 13.4ZM6.2 9.2L6.6 9.2M6.4 9L6.4 9.4",
  ball: "M17.2 10A7.2 7.2 0 1 1 2.8 10A7.2 7.2 0 1 1 17.2 10ZM4.6 5.2C7.2 7.8 7.2 12.2 4.6 14.8M15.4 5.2C12.8 7.8 12.8 12.2 15.4 14.8",
  cake: "M3.4 17L3.4 11C3.4 9.8 4.2 9 5.4 9L14.6 9C15.8 9 16.6 9.8 16.6 11L16.6 17ZM3.4 12.6C5.6 14.2 7.8 14.2 10 12.6C12.2 14.2 14.4 14.2 16.6 12.6M10 9L10 6.4M10 3L10 3.8",
  heart: "M10 16.8C10 16.8 2.8 12.8 2.8 7.8C2.8 5.6 4.5 3.8 6.7 3.8C8.1 3.8 9.3 4.6 10 5.8C10.7 4.6 11.9 3.8 13.3 3.8C15.5 3.8 17.2 5.6 17.2 7.8C17.2 12.8 10 16.8 10 16.8Z",
};
const glyph = (name, s, color, filled = false, modifier = M) => Canvas(modifier.size(s), { viewport: [20, 20] }, d => { const path = Path(GLYPHS[name]); if (filled) d.drawPath({ path, color }); d.drawPath({ path, color, ...line(s / 13) }); });   // filled: for drop, flame, heart, leaf, paw, plane, sparkle. Its name for TalkBack: M.semantics({ contentDescription })
// All in parts.js: rocket bag book cup car train bell drop envelope box tree gift cake balloon heart rings star pumpkin egg candle cap plane suitcase mountain ball trophy sun snowflake leaf flower paw note
// A theme's symbol, flat. tones: [main, second, lit part]. Copy only the lines that you use. Name it for TalkBack only if no word does.
const SYMBOLS = {
  note: [[0,"M17 10l21-5v26h-3V13l-15 3.6V35h-3zM7 36a6 4.6 0 1 0 12 0a6 4.6 0 1 0-12 0M26 31a6 4.6 0 1 0 12 0a6 4.6 0 1 0-12 0"]],
};
const symbol = (name, s, tones, modifier = M) => Canvas(modifier.size(s), { viewport: [48, 48] }, d => (SYMBOLS[name] ?? []).forEach(([t, p]) => d.drawPath({ path: Path(p), color: tones[t] })));
// DATES AND COUNTS. Do not work out a date, a count of days, a streak or the moon anew: copy these, as they are. The first 5 (DAY, dayAt, FORMATS and formatOf, dayOf, partsOf) go with each of the others.
// A day is a whole number here: the count of calendar days since Jan 1 1970. Days add and subtract as numbers, with no hours, no zone and no change of the clocks between them. dayAt, dayOf, nextOccurrence and nextWeekday give such a day.
// now is ctx.now and zone is ctx.timeZone, each time. when: ms, seconds (as many APIs send them), a Date, a day, or a text of an API ("2026-11-30", "2026-11-30T18:00": the day as it stands there. With "Z" or "+01:00" at its end: that moment, in the zone).
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;                                           // month: 1 to 12. dayAt(2026, 11, 31) is Dec 1
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };   // each format is made 1 time: to make one is slow
const dayOf = (when, zone) => {   // NaN when there is no date: null, "", a text that is no date. Guard it, and show a dash
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;   // a day already
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};   // 1e9 to 4e9 are the seconds of 2001 to 2096. As ms they would be 5 weeks of 1970
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };   // weekday: 0 is Sunday
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));   // the weekday and the date from 1 number: "Sat, Nov 14"
const daysUntil = (when, now, zone) => dayOf(when, zone) - dayOf(now, zone);                                        // calendar days: 0 is today, 1 is tomorrow, below 0 is past
const sayIn = n => (n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 0 ? "in " + n + " days" : -n + " days ago");
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);                                       // "1 day", "2 days", "0 days"
const nextOccurrence = (month, n, now, zone) => { const today = dayOf(now, zone), year = partsOf(today).year; for (let y = year; y <= year + 8; y++) { const day = dayAt(y, +month, +n); if (day >= today && partsOf(day).n === +n) return day; } return undefined; };   // a birthday, a holiday: today counts. Feb 29 waits for a leap year. Feb 30: undefined
const nextWeekday = (weekday, now, zone) => { const today = dayOf(now, zone); return today + (weekday - partsOf(today).weekday + 7) % 7; };   // today counts
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);                                      // a forecast: daysFrom(dayOf(now, zone), 5)
// For `timeline`: 1 picture ahead at the start of each of the next n days, by the phone's own clock and zone. No code runs by itself at midnight. With `refreshMinutes: 720` the list is made anew long before it ends, and each entry costs memory and time, so 3 are enough: timeline(ctx) { return midnights(ctx.now); }
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);         // the 7 days of the week that holds the day. firstWeekday: 0 Sunday, 1 Monday
const weekNumber = day => { const thursday = day - (partsOf(day).weekday + 6) % 7 + 3; return 1 + Math.floor((thursday - dayAt(partsOf(thursday).year, 1, 1)) / 7); };   // ISO 8601
const dayOfYear = day => day - dayAt(partsOf(day).year, 1, 1) + 1;
const daysInMonth = (year, month) => partsOf(dayAt(year, month + 1, 0)).n;
const monthGrid = (year, month, firstWeekday = 0) => { const first = weekOf(dayAt(year, month, 1), firstWeekday)[0], weeks = Math.ceil((dayAt(year, month + 1, 1) - first) / 7); return Array.from({ length: weeks }, (_, w) => daysFrom(first + w * 7, 7).map(day => ({ day, n: partsOf(day).n, inMonth: partsOf(day).month === (month + 11) % 12 + 1 }))); };   // rows of 7 cells. Leave a cell empty, or faint, when inMonth is false
const weekdayLabels = (locale, firstWeekday = 0, width = "narrow") => daysFrom(3 + firstWeekday, 7).map(day => sayDay(day, locale, { weekday: width }));   // the head of the grid, in the same order
// markOf(day): true (or 1, or a time) when the day is done, false when it has failed, undefined when it has no mark. Today with no mark is still open and does not end the streak. Today failed gives 0. The count stops at the first day that is not done, and after 10 years.
const streak = (markOf, today) => { if (markOf(today) === false) return 0; let n = 0; for (let day = markOf(today) ? today : today - 1; markOf(day) && n < 3660; day--) n++; return n; };
const bestStreak = (markOf, first, today) => { let best = 0, run = 0; for (let day = first; day <= today; day++) { run = markOf(day) ? run + 1 : 0; best = Math.max(best, run); } return best; };
const share = (part, whole) => (!(whole > 0) || !(part > 0) ? 0 : part >= whole ? 100 : Math.min(Math.max(Math.round(part / whole * 100), 1), 99));   // the % for the words, rounded. 100 only when all is done, 0 only when nothing is. The bar takes part / whole

// 2. THE EXAMPLE for your build, a whole widget that passed these checks. Take its build, type and spacing, not its colors or shape. Its head holds more of the functions.
// EXAMPLE, level 3. Build: a list to tick off. The request: "grocery list I can tick off: milk, eggs, bread, butter, tomatoes, cheese, coffee"
// Level 3: a count over a segment per item, then the rows to tick: in 1 box in wide, on the ground else. Learn: the whole row is the tick; k rows fill it.
// widget.json: "updates": []
// look: {"level":3,"idea":"What is still to buy","hero":"The count over a segment per item","verdict":"7 to get / All in the bag","archetype":"color-coded list","palette":"lime","type":"Bold count, Medium rows"}
const ITEMS = ["Milk", "Eggs", "Bread", "Butter", "Tomatoes", "Cheese", "Coffee"];
const M = Modifier, P = ColorProvider;
const K = { ground: P("#CBE86A", "#28360F"), ink: P("#1B2600", "#FFFFFF"), soft: P("#536422", "#BABFB2"), accent: P("#1B2600", "#CBE86A"), onAccent: P("#CBE86A", "#28360F"),
  track: P("#ADC758", "#4D5838"), box: P("#E6F5B4", "#3B4F17") };
// SYSTEM. K: the colors. E = edge(ctx).
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const label = (K, text, icon, m = M) => Row(m, { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(6) }, icon ? Icon(icon, M.size(20), { tint: K.ink }) : null, say(text, 15, FontWeight.Normal, K.soft));
const heroSize = (value, room, most = 34) => [48, 34, 28].find(s => s <= most && [...String(value)].reduce((w, c) => w + (/[a-z .,:]/.test(c) ? 0.52 : c > '\u2E7F' ? 1 : 0.6), 0) * s <= room * 0.92) ?? 20;
const disc = (icon, says, onClick, fill, ink, m = M, size = 40, enabled = true) => FilledIconButton(m.size(size), { onClick, enabled, colors: IconButtonDefaults.filledIconButtonColors({ containerColor: fill, contentColor: ink }) }, Icon(icon, M.size(20), { bold: true, contentDescription: says }));
const tick = (done, ring, fill, mark, says) => Box((done ? M.size(22).background(fill, CircleShape) : M.size(22).border(2, ring, CircleShape)).semantics({ contentDescription: says }), { contentAlignment: Alignment.Center }, done ? Icon("check", M.size(14), { tint: mark, bold: true }) : null);   // in a toggleable row
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));   // how many rows show whole in about this room. pitch: 36 to 40 for 1 line, 48 to 52 for 2. These have room for large text

widget = {
  initialState: { done: {} },
  actions: { toggle(ctx, a) { const d = { ...ctx.state.done }; if (d[a.name]) delete d[a.name]; else d[a.name] = 1; ctx.state.done = d; }, reset(ctx) { ctx.state.done = {}; } },
  render(ctx) {
    const W = ctx.width, H = ctx.height, E = edge(ctx), wide = ctx.size === "wide", flat = H < 160, done = ctx.state.done;
    const got = ITEMS.filter(n => done[n]).length, left = ITEMS.length - got, boxed = wide && W >= 300, headW = wide ? (boxed ? Math.round(W * 0.45) : 136) : W;
    const hs = heroSize("7 to get", headW - 2 * E), room = headW - 2 * E - 40, fit = t => t.length * 0.58 * hs <= room * 0.92;
    const value = left ? left + " to get" : ["All in the bag", "All got"].find(fit) ?? "Done";
    const top = label(K, "Groceries");
    const heroRow = Row(M.fillMaxWidth().height(42), { verticalAlignment: Alignment.CenterVertically }, say(value, hs, FontWeight.Bold, K.ink, M.weight(1)),
      left ? null : disc("arrowCounterClockwise", "New list", action("reset"), K.accent, K.onAccent, M, 40));
    const bar = Row(M.fillMaxWidth().height(12), { horizontalArrangement: Arrangement.spacedBy(4) }, ITEMS.map((_, i) =>
      Box(M.weight(1).fillMaxHeight().alpha(i === got ? 0.5 : 1).background(i <= got ? K.accent : K.track, RoundedCornerShape(6)))));
    const rest = H - 2 * E - 18 - 4 - 42 - 24, seg = !flat && (wide || rest >= 60);
    const narrow = (wide ? W - headW - (boxed ? 46 : E) : W - 2 * E) < 120, rs = narrow ? 13 : 15;
    const row = (n, k) => { const on = !!done[n]; return Row(M.fillMaxWidth().fillParentMaxHeight(1 / k).toggleable(on, action("toggle", { name: n })), { horizontalArrangement: Arrangement.spacedBy(narrow ? 8 : 12), verticalAlignment: Alignment.CenterVertically },
      tick(on, K.soft, K.accent, K.onAccent, on ? "Got" : "To get"), say(n, rs, FontWeight.Medium, on ? K.soft : K.ink, M.weight(1))); };
    const list = (m, inner) => { const k = Math.min(ITEMS.length, fits(inner, 40, ctx)); return LazyColumn(m, items(ITEMS, { key: n => n }, n => row(n, k))); };
    const headCol = Column((wide ? M.fillMaxHeight() : M.fillMaxWidth()).width(headW).padding({ horizontal: E, top: E, bottom: wide ? E : 0 }), top, Spacer(M.height(4)), heroRow,
      seg ? [Spacer(wide ? M.weight(1) : M.height(12)), bar] : null);
    if (wide) return Surface({ color: K.ground, contentColor: K.ink }, Row(M.fillMaxSize(), headCol,
      list(boxed ? M.weight(1).fillMaxHeight().padding({ end: 16, vertical: 16 }).background(K.box, RoundedCornerShape(16)).padding({ horizontal: 14, vertical: 4 }) : M.weight(1).fillMaxHeight().padding({ end: E, vertical: 12 }), H - (boxed ? 40 : 24))));
    return Surface({ color: K.ground, contentColor: K.ink }, Column(M.fillMaxSize(), headCol,
      list(M.weight(1).padding({ horizontal: E, top: 8, bottom: E - 8 }), H - E - 22 - 42 - (seg ? 24 : 0) - E)));
  },
};
