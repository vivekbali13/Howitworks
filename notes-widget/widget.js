// Lists of notes and todos with reminder times. Type "Call mom at 6pm" to give an item a time, "/list Trip: tickets, bag" for a numbered list that folds.
const M = Modifier, P = ColorProvider;
// THEMES: [day, night] for each part. The settings choose 1, and how solid its ground is.
const US_ZONES = [["Eastern", "America/New_York"], ["Central", "America/Chicago"], ["Mountain", "America/Denver"], ["Pacific", "America/Los_Angeles"], ["Alaska", "America/Anchorage"], ["Hawaii", "Pacific/Honolulu"]];
const THEMES = {
  Yellow: { ground: ["#F3D350", "#2F2601"], ink: ["#261F01", "#F7F2DF"], soft: ["#564802", "#C4BDA1"], muted: ["#5B4C02", "#B1AA8A"], box: ["#E6C103", "#403400"], line: ["#9B862E", "#7B7455"], accent: ["#564700", "#E2C65B"], onAccent: ["#FFFFFF", "#2F2601"], track: ["#C8AD3F", "#5F5736"] },
  Blue: { ground: ["#CFE3FF", "#10233F"], ink: ["#0B1B33", "#EAF1FF"], soft: ["#2C4468", "#B6C6E0"], muted: ["#2F4A70", "#A3B4CF"], box: ["#B5D2FB", "#1B3457"], line: ["#5E7DA8", "#6A80A3"], accent: ["#1D4F91", "#9CC3FF"], onAccent: ["#FFFFFF", "#10233F"], track: ["#8FB2E3", "#3A5173"] },
  Green: { ground: ["#D4F0DC", "#102A1A"], ink: ["#0E2617", "#E6F5EA"], soft: ["#2E5A3C", "#B3D1BC"], muted: ["#335F41", "#A2C2AB"], box: ["#B5E3C3", "#1A3D27"], line: ["#5F8F6D", "#5F8A6C"], accent: ["#1E6B3A", "#8FDCA6"], onAccent: ["#FFFFFF", "#102A1A"], track: ["#8CC9A0", "#355A41"] },
  Pink: { ground: ["#FBDDE6", "#3A1420"], ink: ["#2E0C17", "#FBE9EF"], soft: ["#6A2E40", "#E0B6C3"], muted: ["#6E3245", "#D2A5B3"], box: ["#F5BFD0", "#55202F"], line: ["#A8697D", "#9C6676"], accent: ["#9A2149", "#FFB0C8"], onAccent: ["#FFFFFF", "#3A1420"], track: ["#E59AB3", "#6E3647"] },
};
// SHADE: Android paints its own solid layer behind every widget, so a see-through ground shows that layer, not the wallpaper.
// In its place the ground fades toward white by day and toward black by night.
const THEME_NAMES = Object.keys(THEMES), SHADES = { Full: 0, Light: 0.45, Lighter: 0.75 }, SHADE_NAMES = Object.keys(SHADES), DENSITY = ["Standard", "Cosy", "Roomy"];
const lookOf = s => ({ theme: THEMES[s.look?.theme] ? s.look.theme : "Yellow", shade: SHADES[s.look?.shade] !== undefined ? s.look.shade : "Full", density: DENSITY.includes(s.look?.density) ? s.look.density : "Standard" });
const mix = (hex, to, f) => "#" + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - f) + to * f).toString(16).padStart(2, "0")).join("").toUpperCase();
const makeK = look => { const t = THEMES[look.theme], f = SHADES[look.shade], o = {}; for (const [k, [d, n]] of Object.entries(t)) o[k] = k === "ground" && f ? P(mix(d, 255, f), mix(n, 0, f * 0.6)) : P(d, n); return o; };
let K = makeK(lookOf({}));

// SYSTEM
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const heroSize = (value, room, most = 34) => [48, 34, 28].find(s => s <= most && [...String(value)].reduce((w, c) => w + (/[a-z .,:]/.test(c) ? 0.52 : c > '\u2E7F' ? 1 : 0.6), 0) * s <= room * 0.92) ?? 20;
const disc = (icon, says, onClick, fill, ink, m = M, size = 40, enabled = true) => FilledIconButton(m.size(size), { onClick, enabled, colors: IconButtonDefaults.filledIconButtonColors({ containerColor: fill, contentColor: ink }) }, Icon(icon, M.size(20), { bold: true, contentDescription: says }));
const tick = (done, ring, fill, mark, says) => Box((done ? M.size(22).background(fill, CircleShape) : M.size(22).border(2, ring, CircleShape)).semantics({ contentDescription: says }), { contentAlignment: Alignment.Center }, done ? Icon("check", M.size(14), { tint: mark, bold: true }) : null);
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));
const tag = (K, text, width, lit = true, size = 13) => Box(M.width(width).heightIn({ min: size > 13 ? 36 : 30 }).background(lit ? K.accent : K.box, RoundedCornerShape(10)), { contentAlignment: Alignment.Center }, say(text, size, FontWeight.Bold, lit ? K.onAccent : K.ink));
const well = (K, m, ...kids) => Column(m.background(K.box, RoundedCornerShape(16)).padding({ horizontal: 14, vertical: 12 }), ...kids);

// DATES
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
// The offset of a zone at a moment, in ms, and a wall clock time of a day in that zone as ms.
const offsetAt = (t, zone) => { const p = {}; for (const { type, value } of formatOf("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(new Date(t))) p[type] = +value; return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute) - Math.floor(t / 60000) * 60000; };
const wallTime = (day, h, min, zone) => { const guess = day * DAY + (h * 60 + min) * 60000; const first = guess - offsetAt(guess, zone); return guess - offsetAt(first, zone); };

// TIMES IN WORDS -> the words and a time. "Call mom at 6pm", "remind me to call at 3 o'clock", "bank in 30 minutes",
// "pay rent tomorrow at 9", "dinner tonight at 8", "gym on Friday 7am", "lunch at noon", "Gym @ 18:30". With no time: no reminder.
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const END = "(?=[\\s,.!?])";
const RE_REL = new RegExp("\\s(?:in|after)\\s+(half an|an?|\\d+(?:\\.\\d+)?)\\s*(minutes?|mins?|hours?|hrs?)" + END, "i");
const RE_DAY = new RegExp("\\s(?:on\\s+)?(today|tonight|tomorrow|tmrw|this\\s+(?:morning|afternoon|evening)|" + WEEKDAYS.join("|") + ")" + END, "i");
const RE_NOON = new RegExp("\\s(?:at\\s+)?(noon|midday|midnight)" + END, "i");
const RE_TIME = new RegExp("\\s(?:(?:at|@|by)\\s*(\\d{1,2})(?:[:.](\\d{2}))?\\s*(a\\.?m\\.?|p\\.?m\\.?|o'?clock)?|(\\d{1,2})(?:[:.](\\d{2}))?\\s*(a\\.?m\\.?|p\\.?m\\.?|o'?clock)|(\\d{1,2})[:.](\\d{2}))" + END, "i");
const parse = (text, ctx) => {
  const orig = text.trim(), lead = orig.replace(/^(?:please\s+)?(?:remind me(?:\s+to)?|reminder(?:\s+to)?|don'?t forget(?:\s+to)?)\s+/i, "");
  let t = " " + lead + " ";
  const cut = re => { const m = t.match(re); if (m) t = t.slice(0, m.index) + " " + t.slice(m.index + m[0].length); return m; };
  const tidy = () => t.replace(/\s+/g, " ").trim().replace(/(?:\s+(?:at|on|by|for|in))+$/i, "").replace(/^[,.\s]+|[,.\s]+$/g, "") || lead || orig;
  const now = ctx.now, zone = ctx.timeZone, today = dayOf(now, zone);
  const rel = cut(RE_REL);
  if (rel) {
    const n = /^half/i.test(rel[1]) ? 0.5 : /^an?$/i.test(rel[1]) ? 1 : +rel[1], unit = /^h/i.test(rel[2]) ? 3600000 : 60000;
    return { words: tidy(), at: Math.ceil((now + n * unit) / 60000) * 60000 };
  }
  const d = cut(RE_DAY), noon = cut(RE_NOON), tm = noon ? null : cut(RE_TIME);
  if (!noon && !tm) return { words: lead || orig, at: null };
  let h, min, ap = "";
  if (noon) { h = /midnight/i.test(noon[1]) ? 0 : 12; min = 0; ap = "set"; }
  else {
    h = +(tm[1] ?? tm[4] ?? tm[7]); min = +(tm[2] ?? tm[5] ?? tm[8] ?? 0);
    const raw = (tm[3] ?? tm[6] ?? "").toLowerCase().replace(/[.\s]/g, "");
    ap = raw.startsWith("a") ? "am" : raw.startsWith("p") ? "pm" : "";
    if (h > 23 || min > 59 || (ap && (h < 1 || h > 12))) return { words: lead || orig, at: null };
    const word = (d?.[1] ?? "").toLowerCase();
    if (!ap && h >= 1 && h < 12 && /tonight|afternoon|evening/.test(word)) ap = "pm";
    if (!ap && /morning/.test(word)) ap = "am";
    if (ap === "pm" && h < 12) h += 12;
    if (ap === "am" && h === 12) h = 0;
  }
  const word = (d?.[1] ?? "").toLowerCase(), wd = WEEKDAYS.indexOf(word), weekdayToday = new Date(today * DAY).getUTCDay();
  const days = !d ? [today, today + 1] : /tomorrow|tmrw/.test(word) ? [today + 1] : wd >= 0 ? [today + (wd - weekdayToday + 7) % 7, today + (wd - weekdayToday + 7) % 7 + 7] : [today];
  // With no am or pm: 1 to 6 is afternoon (nobody means 3 am), 7 to 11 is the next of morning or evening, or morning when a day is named.
  const hours = ap || h === 0 || h >= 12 ? [h] : h < 7 ? [h + 12] : d ? [h] : [h, h + 12];
  const tries = days.flatMap(day => hours.map(hh => wallTime(day, hh, min, zone))).filter(x => x > now).sort((a, b) => a - b);
  return { words: tidy(), at: tries[0] ?? null };
};

const sizeOf = s => unescape(encodeURIComponent(JSON.stringify(s))).length;
const isFull = s => s.items.length >= 100 || sizeOf(s) > 60000;
const order = list => [...list].sort((a, b) => (a.at ?? 9e15) - (b.at ?? 9e15) || b.id - a.id);
const when = (at, ctx) => {
  const days = dayOf(at, ctx.timeZone) - dayOf(ctx.now, ctx.timeZone), h12 = ctx.units.hours === 12, round = new Date(at).getUTCMinutes() === 0 && h12;
  const t = formatOf(ctx.locale, { timeZone: ctx.timeZone, hour: "numeric", ...(round ? {} : { minute: "2-digit" }), hour12: h12 }).format(new Date(at));
  if (days === 0) return t;
  if (days === 1) return "Tmrw " + t;
  return formatOf(ctx.locale, { timeZone: ctx.timeZone, weekday: "short" }).format(new Date(at)) + " " + t;
};
// LISTS. Items without a list belong to the first one, "Notes", so the items of the first version stay.
const listsOf = s => s.lists ?? [{ id: 0, name: "Notes" }];
const curOf = s => listsOf(s).find(l => l.id === s.cur) ?? listsOf(s)[0];
const inList = (s, id) => s.items.filter(i => (i.list ?? 0) === id);
const NAME_MAX = 20;
// NUMBERED LISTS. A group item ({group: true, open}) holds items with {parent: its id}, numbered in the order they came.
const splitKids = text => text.split(/\s*,\s*|\s+and\s+/i).map(t => t.trim().replace(/[.!?]+$/, "")).filter(Boolean);
// SPOKEN WORDS. The keyboard's microphone types what is said: "remove milk", "new list Packing with socks and charger", "add eggs to Grocery".
const norm = t => String(t).toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim();
const findItem = (items, name) => { const n = norm(name), m = n.replace(/ list$/, ""); const all = items.filter(i => norm(i.words)); return all.find(i => norm(i.words) === n || norm(i.words) === m) ?? (m.length >= 3 ? all.find(i => norm(i.words).startsWith(m)) ?? all.find(i => norm(i.words).includes(m)) : undefined); };
const kidsOf = (items, g) => items.filter(k => k.parent === g.id).sort((a, b) => a.id - b.id);

widget = {
  initialState: { items: [], next: 1, lists: null, cur: 0 },
  refreshMinutes: 60,
  actions: {
    add(ctx, a) {
      const s = ctx.state;
      let text = String(a?.text ?? "").trim();
      if (a?.list) {   // the sheet of the list name: open a list by its name, or make a new one
        if (!text) throw new Error("Type a list name");
        if ([...text].length > NAME_MAX) throw new Error("Use " + NAME_MAX + " letters or fewer");
        const lists = listsOf(s), found = lists.find(l => l.name.toLowerCase() === text.toLowerCase());
        if (found) { s.cur = found.id; return; }
        if (lists.length >= 12) throw new Error("12 lists at most");
        const id = Math.max(...lists.map(l => l.id)) + 1;
        s.lists = [...lists, { id, name: text }]; s.cur = id; return;
      }
      if (a?.edit) {   // the sheet of an item: what is typed replaces it
        if (!text) throw new Error("Type the new text");
        const target = s.items.find(i => i.id === a.edit);
        if (!target) throw new Error("That item is gone");
        text = text.replace(/^note:\s*/i, "");
        const { words, at } = target.parent || target.group ? { words: text, at: null } : parse(text, ctx);
        s.items = s.items.map(i => (i.id === a.edit ? { ...i, words, at: at ?? null } : i)); return;
      }
      const said = text.replace(/[.!?]+$/, "").trim(), cur = curOf(s), here = s.items.filter(i => (i.list ?? 0) === cur.id);
      const rm = !a?.into && said.match(/^(?:remove|delete|erase)\s+(?:the\s+)?(.+)$/i);
      if (rm) {   // "remove milk", "delete milk and eggs", "remove the packing list". With no match the words are added as they are.
        const hits = splitKids(rm[1]).map(n => findItem(here, n)).filter(Boolean);
        if (hits.length) { const ids = new Set(hits.map(i => i.id)); s.items = s.items.filter(i => !ids.has(i.id) && !ids.has(i.parent)); return; }
      }
      if (isFull(s)) throw new Error("The lists are full");
      const to = !a?.into && said.match(/^add\s+(.+?)\s+(?:to|in|into)\s+(?:the\s+|my\s+)?(.+?)(?:\s+list)?$/i);
      if (to) {   // "add eggs to Grocery": a numbered list here, or a list of that name
        const kids = splitKids(to[1]), g = here.find(i => i.group && norm(i.words) === norm(to[2])), other = listsOf(s).find(l => norm(l.name) === norm(to[2]));
        if (kids.length && s.items.length + kids.length <= 100 && (g || other)) {
          if (g) s.items = [...s.items.map(i => (i.id === g.id ? { ...i, open: true } : i)), ...kids.map(words => ({ id: s.next++, words, parent: g.id, done: false, at: null, list: cur.id }))];
          else { s.items = [...s.items, ...kids.map(words => ({ id: s.next++, words, note: false, at: null, done: false, list: other.id }))]; s.cur = other.id; }
          return;
        }
      }
      if (a?.into) {   // the + of a numbered list: 1 item, or several split by commas
        const g = s.items.find(i => i.id === a.into);
        if (!g) throw new Error("That list is gone");
        const kids = splitKids(text);
        if (!kids.length) throw new Error("Type an item");
        s.items = [...s.items.map(i => (i.id === g.id ? { ...i, open: true } : i)), ...kids.map(words => ({ id: s.next++, words, parent: g.id, done: false, at: null, list: g.list ?? 0 }))];
        return;
      }
      const lm = said.match(/^(?:\/\s*list|slash list|(?:new|create(?: a)?|make(?: a)?|start(?: a)?) (?:numbered )?list)(?![\p{L}])[\s:,-]*(?:called |named )?([\s\S]*)$/iu);
      if (lm) {   // "/list Trip: tickets, bag", "new list Trip with tickets, bag and charger"
        const at = lm[1].search(/:|\s+with\s+/i), cut = at < 0 ? -1 : at, rest = cut < 0 ? "" : lm[1].slice(cut).replace(/^(:|\s+with\s+)/i, "");
        const name = (cut < 0 ? lm[1] : lm[1].slice(0, cut)).trim().replace(/[.,]+$/, "") || "List", kids = cut < 0 ? [] : splitKids(rest);
        if (s.items.length + 1 + kids.length > 100) throw new Error("The lists are full");
        const gid = s.next++, list = curOf(s).id;
        s.items = [...s.items, { id: gid, words: name, group: true, open: true, done: false, at: null, list }, ...kids.map(words => ({ id: s.next++, words, parent: gid, done: false, at: null, list }))];
        return;
      }
      let note = false;
      if (/^note:\s*/i.test(text)) { note = true; text = text.replace(/^note:\s*/i, ""); }
      if (!text) throw new Error("Type a task or a note");
      const { words, at } = parse(text, ctx);
      s.items = [...s.items, { id: s.next++, words, note, at: at ?? null, done: false, list: curOf(s).id }];
    },
    toggle(ctx, a) { ctx.state.items = ctx.state.items.map(i => (i.id === a.id ? { ...i, done: !i.done } : i)); },
    fold(ctx, a) { ctx.state.items = ctx.state.items.map(i => (i.id === a.id ? { ...i, open: !i.open } : i)); },
    remove(ctx, a) { ctx.state.items = ctx.state.items.filter(i => i.id !== a.id && i.parent !== a.id); },
    clear(ctx) {   // takes away the ticked items of this list and numbered lists left empty; an empty list that is not the only one goes itself
      const s = ctx.state, cur = curOf(s), mine = i => (i.list ?? 0) === cur.id;
      let items = s.items.filter(i => !(mine(i) && i.done && !i.group));
      items = items.filter(i => !(mine(i) && i.group && !items.some(k => k.parent === i.id)));
      if (items.length !== s.items.length) { s.items = items; return; }
      const lists = listsOf(s);
      if (!s.items.some(mine) && lists.length > 1) { const rest = lists.filter(l => l.id !== cur.id); s.lists = rest; s.cur = rest[Math.max(0, lists.indexOf(cur) - 1)].id; }
    },
    // SETTINGS: open for the size that was tapped; each button moves to the next choice.
    settings(ctx) { const open = ctx.state.settingsFor === ctx.size || ctx.state.clocksFor === ctx.size; ctx.state.settingsFor = open ? null : ctx.size; ctx.state.clocksFor = null; },
    // US CLOCKS: opened from settings; the gear closes them again.
    clocks(ctx) { ctx.state.clocksFor = ctx.size; ctx.state.settingsFor = null; },
    setTheme(ctx) { const l = lookOf(ctx.state); ctx.state.look = { ...l, theme: THEME_NAMES[(THEME_NAMES.indexOf(l.theme) + 1) % THEME_NAMES.length] }; },
    setShade(ctx) { const l = lookOf(ctx.state); ctx.state.look = { ...l, shade: SHADE_NAMES[(SHADE_NAMES.indexOf(l.shade) + 1) % SHADE_NAMES.length] }; },
    setDensity(ctx) { const l = lookOf(ctx.state); ctx.state.look = { ...l, density: DENSITY[(DENSITY.indexOf(l.density) + 1) % DENSITY.length] }; },
    nextList(ctx) { const lists = listsOf(ctx.state), i = lists.indexOf(curOf(ctx.state)); ctx.state.cur = lists[(i + 1) % lists.length].id; },
  },
  timeline(ctx) {
    // Pictures with many rows are large: only the next 3 moments that change the look (a reminder comes due, a new day) within 3 hours.
    const soon = ctx.state.items.filter(i => !i.done && i.at && i.at > ctx.now && i.at < ctx.now + 3 * 3600000).map(i => ({ at: i.at, state: {} }));
    return [...soon, ...midnights(ctx.now, 1).filter(e => e.at < ctx.now + 3 * 3600000)].sort((a, b) => a.at - b.at).filter((e, i, l) => !i || e.at !== l[i - 1].at).slice(0, 3);
  },
  leftOut: { small: ["clear", "nextList", "settings", "setTheme", "setShade", "setDensity", "clocks"], tall: ["nextList"], wide: ["nextList", "settings", "setTheme", "setShade", "setDensity", "clocks"] },
  render(ctx) {
    const W = ctx.width, H = ctx.height, E = edge(ctx), size = ctx.size, small = size === "small", flat = H < 160 && size === "wide";
    const s = ctx.state, lists = listsOf(s), cur = curOf(s), many = lists.length > 1, look = lookOf(s);
    K = makeK(look);
    const clockOpen = s.clocksFor === size && !small, setOpen = (s.settingsFor === size || clockOpen) && !small;
    const mine = inList(s, cur.id), full = isFull(s), now = ctx.now;
    // The rows in view: items and numbered lists in order, and the items of each open numbered list under it.
    const rows = order(mine.filter(i => !i.parent)).flatMap(i => (i.group ? [{ i, kind: "head" }, ...(i.open ? kidsOf(mine, i).map((k, n) => ({ i: k, kind: "kid", n: n + 1 })) : [])] : [{ i, kind: "item" }]));
    const todos = mine.filter(i => !i.note && !i.group), left = todos.filter(i => !i.done).length, notes = mine.filter(i => i.note).length, anyDone = todos.some(i => i.done);
    const emptyGroup = mine.some(g => g.group && !mine.some(k => k.parent === g.id));
    const dropList = !mine.length && many, canClear = anyDone || emptyGroup || dropList;
    const plain = mine.filter(i => !i.group && !i.parent);
    const nextAt = Math.min(...plain.filter(i => !i.done && !i.note && i.at && i.at > now).map(i => i.at));
    const isDue = i => !i.done && i.at && i.at <= now, isLit = i => isDue(i) || (!i.done && i.at === nextAt);
    const dueN = plain.filter(i => !i.note && isDue(i)).length;   // the widget's own alert: a reminder that has come shows on top
    const value = full ? "Full" : dueN ? dueN + " due now" : left ? left + " to do" : notes && !todos.length ? count(notes, "note") : todos.length ? "All done" : "All clear";
    const add = disc("add", full ? "Full" : "Add", action("add"), K.accent, K.onAccent, M, 40, !full);
    const clear = IconButton(M.size(40), { onClick: action("clear"), enabled: canClear }, Icon(dropList ? "trash" : "broom", M.size(20), { tint: canClear ? K.ink : K.muted, contentDescription: dropList ? "Delete list" : "Clear done" }));
    const headW = size === "wide" ? (W >= 340 ? Math.round(W * 0.42) : 120) : W;
    const listW = flat ? W - 2 * E - 96 : size === "wide" ? W - headW - E : W - 2 * E, roomy = listW >= 220, narrow = W - 2 * E < 140;
    const tagW = Math.round(92 * Math.min(ctx.fontScale, 1.3));
    // The list's name: a tap opens the sheet, where a name opens that list or makes a new one.
    const chip = (m, fs) => Row(m.height(36).clip(RoundedCornerShape(8)).clickable(action("add", { list: true })), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(4) },
      say(cur.name, fs, FontWeight.SemiBold, K.soft, M.weight(1, false), { maxLines: 2, autoSize: TextAutoSize.StepBased({ minFontSize: 11, maxFontSize: fs }) }), Icon("caretDown", M.size(16), { tint: K.soft, contentDescription: "Lists" }));
    const cycle = IconButton(M.size(40), { onClick: action("nextList"), enabled: many }, Icon("arrowsClockwise", M.size(20), { tint: many ? K.ink : K.muted, contentDescription: "Next list" }));

    const headRow = (g, k, pos) => {
      const kids = kidsOf(mine, g), got = kids.filter(x => x.done).length;
      return Row(M.fillMaxWidth().fillParentMaxHeight(1 / k), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(4) },
        Row(M.weight(1).fillMaxHeight().clickable(action("fold", { id: g.id })).semantics({ contentDescription: (g.open ? "Collapse" : "Expand") + ", row " + pos }),
          { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(6) },
          Box(M.size(26, markH), { contentAlignment: Alignment.CenterStart }, Icon(g.open ? "caretDown" : "caretRight", M.size(20), { tint: K.ink, bold: true })),
          say(g.words, 15, FontWeight.Bold, K.ink, M.weight(1), { maxLines: 2 }),
          kids.length ? say(got + "/" + kids.length, 13, FontWeight.Normal, K.soft, M, { fontFeatureSettings: "tnum" }) : null),
        IconButton(M.size(btnS), { onClick: action("add", { into: g.id }), enabled: !full }, Icon("add", M.size(20), { tint: K.ink, contentDescription: "Add to row " + pos })));
    };
    const row = (r, k, pos) => {
      if (r.kind === "head") return headRow(r.i, k, pos);
      const i = r.i, kid = r.kind === "kid", lit = !kid && isLit(i), due = !kid && isDue(i), t = !kid && i.at ? (due ? "Due " + when(i.at, ctx) : when(i.at, ctx)) : null;
      const mark = i.note ? Box(M.size(32, markH), { contentAlignment: Alignment.CenterStart }, Icon("note", M.size(20), { tint: K.soft, contentDescription: "Note" }))
        : Box(M.size(32, markH).toggleable(i.done, action("toggle", { id: i.id })), { contentAlignment: Alignment.CenterStart },
          tick(i.done, K.soft, K.accent, K.onAccent, (i.done ? "Done" : "Not done") + ", row " + pos + " of " + rows.length));
      const words = say((kid ? r.n + ". " : "") + i.words, cosy ? 13 : 15, due ? FontWeight.SemiBold : FontWeight.Medium, i.done ? K.soft : K.ink, M, { maxLines: 2, textDecoration: i.done ? TextDecoration.LineThrough : TextDecoration.None });
      const tap = M.weight(1).fillMaxHeight().clickable(action("add", { edit: i.id })).semantics({ contentDescription: "Edit row " + pos + " of " + rows.length });
      const body = roomy || !t ? Column(tap, { verticalArrangement: Arrangement.Center }, words) : Column(tap, { verticalArrangement: Arrangement.spacedBy(2, Alignment.CenterVertically) }, words,
        say(t, 13, lit ? FontWeight.Bold : FontWeight.Normal, lit ? K.accent : K.muted, M, { autoSize: TextAutoSize.StepBased({ minFontSize: 10, maxFontSize: 13 }) }));
      const end = [roomy && t ? tag(K, t, tagW, lit && !i.done) : null,
        i.note ? IconButton(M.size(Math.min(36, btnS)), { onClick: action("remove", { id: i.id }) }, Icon("x", M.size(20), { tint: K.soft, contentDescription: "Delete note" })) : null];
      return Row(M.fillMaxWidth().fillParentMaxHeight(1 / k).padding({ start: kid && !narrow ? 12 : 0 }), { horizontalArrangement: Arrangement.spacedBy(6), verticalAlignment: Alignment.CenterVertically }, mark, body, end);
    };
    // SPACING: rows closer together (Cosy) or further apart (Roomy). Cosy counts large text in full so nothing is cut.
    // Each step is one closer than before: Roomy is the old Standard, Standard the old Cosy, Cosy tighter with 13 sp text.
    const cosy = look.density === "Cosy", pitch = { Cosy: roomy ? 38 : 52, Standard: roomy ? 44 : 60, Roomy: roomy ? 52 : 72 }[look.density];
    const markH = Math.min(44, pitch - 2), btnS = pitch < 44 ? 34 : 40;   // tap areas that fit in the row
    const rowsIn = room => Math.max(1, Math.floor(room / (pitch * Math.max(1, ctx.fontScale))));
    const list = (m, room) => { const k = rowsIn(room); return LazyColumn(m, itemsIndexed(rows, { key: (n, r) => r.i.id }, (n, r) => row(r, k, n + 1))); };
    const gear = IconButton(M.size(40).background(setOpen ? K.accent : Color.Transparent, CircleShape), { onClick: action("settings") },
      Icon("settings", M.size(20), { tint: setOpen ? K.onAccent : K.ink, contentDescription: setOpen ? "Close settings" : "Settings" }));
    const choices = [["Color", look.theme, "setTheme"], ["Shade", look.shade, "setShade"], ["Spacing", look.density, "setDensity"], ["US clocks", "Show", "clocks"]];
    const panel = (m, room) => { const k = Math.min(4, fits(room, 56, ctx)); return LazyColumn(m, items(choices, { key: c => c[0] }, ([name, value, act]) =>
      Box(M.fillMaxWidth().fillParentMaxHeight(1 / k).padding({ vertical: 4 }), { contentAlignment: Alignment.Center },
        Row(M.fillMaxSize().clip(RoundedCornerShape(12)).background(K.box).clickable(action(act)).padding({ horizontal: 12 }), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(8) },
          Column(M.weight(1), say(name, 13, FontWeight.Normal, K.soft), say(value, listW < 150 ? 13 : 15, FontWeight.SemiBold, K.ink, M, { autoSize: TextAutoSize.StepBased({ minFontSize: 11, maxFontSize: listW < 150 ? 13 : 15 }) })),
          listW < 150 ? null : act === "setTheme" ? Box(M.size(20).background(K.accent, CircleShape)) : Icon("caretRight", M.size(16), { tint: K.ink }))))); };
    const today = sayDay(dayOf(now, ctx.timeZone), ctx.locale);
    const empty = (m, roomH) => small ? Box(m.fillMaxWidth(), { contentAlignment: Alignment.CenterStart }, Icon("checklist", M.fillMaxHeight().aspectRatio(1), { tint: K.soft, contentDescription: "Empty list" })) : well(K, m, { verticalArrangement: roomH > 300 ? Arrangement.SpaceEvenly : Arrangement.Center, horizontalAlignment: Alignment.CenterHorizontally },
      roomH > 120 ? Icon("checklist", roomH > 300 ? M.size(48) : M.weight(1).fillMaxWidth(), { tint: K.ink }) : null, roomH > 120 && roomH <= 300 ? Spacer(M.height(8)) : null,
      say("Empty list", flat || narrow || listW < 140 ? 13 : 15, FontWeight.SemiBold, K.ink, M, { maxLines: 2, textAlign: TextAlign.Center }),
      roomH > 300 ? say(count(lists.length, "list"), 13, FontWeight.Normal, K.soft, M, { textAlign: TextAlign.Center }) : null);
    // The 6 US zones, each a live clock that follows its own daylight saving.
    const stack = listW < 200, clockPitch = stack ? 44 : 36;
    const clockPanel = (m, room) => { const k = Math.min(US_ZONES.length, Math.max(1, Math.floor(room / (clockPitch * Math.max(1, ctx.fontScale))))); return LazyColumn(m, items(US_ZONES, { key: z => z[1] }, ([name, tz]) => {
      const you = tz === ctx.timeZone;
      const label = say(name + (you ? " · you" : ""), stack ? 13 : 15, you ? FontWeight.Bold : FontWeight.Medium, K.soft, M, { maxLines: 1, autoSize: TextAutoSize.StepBased({ minFontSize: 10, maxFontSize: stack ? 13 : 15 }) });
      const time = TextClock({ format12Hour: "h:mm a", format24Hour: "H:mm", timeZone: tz, color: K.ink, fontSize: stack ? 15 : 17, fontWeight: FontWeight.SemiBold });
      return stack ? Column(M.fillMaxWidth().fillParentMaxHeight(1 / k), { verticalArrangement: Arrangement.Center }, label, time)
        : Row(M.fillMaxWidth().fillParentMaxHeight(1 / k), { verticalAlignment: Alignment.CenterVertically }, Box(M.weight(1), {}, label), time);
    })); };
    const body = (m, room) => (clockOpen ? clockPanel(m, room) : setOpen ? panel(m, room) : rows.length ? list(m, room) : empty(m, room));
    const nextItem = plain.find(i => !i.done && !i.note && (i.at === nextAt || isDue(i)));
    const nextTime = nextItem ? (isDue(nextItem) ? "Due" : when(nextItem.at, ctx)) : null;

    if (flat) return Surface({ color: K.ground, contentColor: K.ink }, Row(M.fillMaxSize().padding({ horizontal: E, vertical: 8 }), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(8) },
      body(M.weight(1).fillMaxHeight(), H - 16), clear, add));

    const doneN = todos.length - left, metaText = [today, notes && todos.length ? count(notes, "note") : null, doneN ? doneN + " done" : null].filter(Boolean).join(" · ");
    const meta = !small && metaText ? say(metaText, 13, FontWeight.Normal, K.soft, M.padding({ top: 2 }), { maxLines: 2 }) : null;
    if (size === "wide") {
      const hsW = heroSize(value, headW - E - 8, 34), roomyHead = headW - E - 8 >= 140;
      const head = Column(M.width(headW).fillMaxHeight().padding({ start: E, top: 14, bottom: 16, end: 8 }), chip(M.fillMaxWidth(), roomyHead ? 15 : 13), say(value, hsW, FontWeight.Bold, K.ink, M, { autoSize: TextAutoSize.StepBased({ minFontSize: 13, maxFontSize: hsW }) }), H >= 200 ? meta : null,
        Spacer(M.weight(1)), nextItem && H >= 200 && headW - E - 16 - tagW >= 60 * ctx.fontScale ? Row(M.fillMaxWidth().padding({ bottom: 8 }), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(8) },
          tag(K, nextTime, tagW), say(nextItem.words, 13, FontWeight.SemiBold, K.ink, M.weight(1), { maxLines: 2 })) : null,
        Row({ horizontalArrangement: Arrangement.spacedBy(4), verticalAlignment: Alignment.CenterVertically }, add, clear, headW - E - 8 >= 128 ? gear : null));
      return Surface({ color: K.ground, contentColor: K.ink }, Row(M.fillMaxSize(), head,
        body(M.weight(1).fillMaxHeight().padding({ end: E, top: 16, bottom: 16 }), H - 32)));
    }
    const hs = heroSize(value, W - 2 * E - 44, 34);
    const wideTop = W - 2 * E >= 200;
    const top = Row(M.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(4) }, chip(M.weight(1), narrow ? 13 : 15), wideTop ? cycle : null);
    const heroRow = Row(M.fillMaxWidth().height(44), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(4) },
      say(value, hs, FontWeight.Bold, K.ink, M.weight(1), { autoSize: TextAutoSize.StepBased({ minFontSize: 13, maxFontSize: hs }) }), add);
    const foot = small ? null : Row(M.fillMaxWidth().padding({ top: 4 }), { verticalAlignment: Alignment.CenterVertically }, OutlinedButton((narrow ? M.weight(1) : M.width(Math.round(150 * Math.min(ctx.fontScale, 1.3)))).height(36), { onClick: action("clear"), enabled: canClear, shape: CircleShape, border: BorderStroke(1, canClear ? K.line : K.track),
      colors: ButtonDefaults.outlinedButtonColors({ contentColor: K.ink, disabledContentColor: K.muted }), contentPadding: PaddingValues({ horizontal: 12 }) },
      Icon(dropList ? "trash" : "broom", M.size(20), narrow ? { contentDescription: dropList ? "Delete list" : "Clear done" } : {}), narrow ? null : Spacer(M.width(6)), narrow ? null : say(dropList ? "Delete list" : "Clear done", 15, FontWeight.Medium)),
      narrow ? Spacer(M.width(4)) : Spacer(M.weight(1)), gear);
    // The slot of the next reminder is always there in roomy sizes, so a tick never moves the rows.
    const showNext = !small && H >= 300 && W - 2 * E >= tagW + 80 * ctx.fontScale;
    const next = showNext ? Row(M.fillMaxWidth().height(52).padding({ top: 8 }).alpha(nextItem ? 1 : 0), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(10) },
      tag(K, nextTime ?? "", tagW, true, 15), say(nextItem?.words ?? "", 15, FontWeight.SemiBold, K.ink, M.weight(1))) : null;
    const headH = (wideTop ? 40 : 36) + 44 + (showNext ? 52 : 0) + (meta ? 20 : 0) + (foot ? 44 : 0);
    return Surface({ color: K.ground, contentColor: K.ink }, Column(M.fillMaxSize().padding({ horizontal: E, top: E - 8, bottom: E - 4 }), top, heroRow, meta, next,
      Spacer(M.height(6)), body(M.weight(1).fillMaxWidth(), H - 2 * E - headH), foot));
  },
};

const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);
