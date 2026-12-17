// Notes and todos with reminder times. Type "Call mom at 6pm" to give an item a time.
const M = Modifier, P = ColorProvider;
const K = { ground: P("#F3D350", "#2F2601"), ink: P("#261F01", "#F7F2DF"), soft: P("#564802", "#C4BDA1"), muted: P("#5B4C02", "#B1AA8A"), box: P("#E6C103", "#403400"),
  line: P("#9B862E", "#7B7455"), accent: P("#564700", "#E2C65B"), onAccent: P("#FFFFFF", "#2F2601"), track: P("#C8AD3F", "#5F5736") };

// SYSTEM
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const label = (K, text, icon, m = M) => Row(m, { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(6) }, icon ? Icon(icon, M.size(20), { tint: K.ink }) : null, say(text, 15, FontWeight.Normal, K.soft));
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
const midnights =(now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
// The offset of a zone at a moment, in ms, and a wall clock time of a day in that zone as ms.
const offsetAt = (t, zone) => { const p = {}; for (const { type, value } of formatOf("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(new Date(t))) p[type] = +value; return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute) - Math.floor(t / 60000) * 60000; };
const wallTime = (day, h, min, zone) => { const guess = day * DAY + (h * 60 + min) * 60000; const first = guess - offsetAt(guess, zone); return guess - offsetAt(first, zone); };

// "Call mom at 6pm", "Pay rent tomorrow at 9", "Gym @ 18:30" -> words and a time
const TIME = /\s+(?:(tomorrow|tmrw)\s+)?(?:at|@)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?\s*$/i;
const parse = (text, ctx) => {
  const m = text.match(TIME);
  if (!m) return { words: text.trim(), at: null };
  let h = +m[2]; const min = +(m[3] ?? 0), ap = (m[4] ?? "").toLowerCase().replace(/\./g, "");
  if (h > 23 || min > 59 || (ap && (h < 1 || h > 12))) return { words: text.trim(), at: null };
  if (ap === "pm" && h < 12) h += 12;
  if (ap === "am" && h === 12) h = 0;
  const today = dayOf(ctx.now, ctx.timeZone), words = text.slice(0, m.index).trim() || text.trim();
  if (m[1]) return { words, at: wallTime(today + 1, h, min, ctx.timeZone) };
  const tries = [];
  for (const d of [today, today + 1]) { tries.push(wallTime(d, h, min, ctx.timeZone)); if (!ap && h >= 1 && h < 12) tries.push(wallTime(d, h + 12, min, ctx.timeZone)); }
  return { words, at: tries.filter(t => t > ctx.now).sort((a, b) => a - b)[0] };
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

widget = {
  initialState: { items: [], next: 1 },
  refreshMinutes: 60,
  actions: {
    add(ctx, a) {
      if (isFull(ctx.state)) throw new Error("The list is full");
      let text = String(a?.text ?? "").trim(), note = false;
      if (/^note:\s*/i.test(text)) { note = true; text = text.replace(/^note:\s*/i, ""); }
      if (!text) throw new Error("Type a task or a note");
      const { words, at } = parse(text, ctx);
      ctx.state.items = [...ctx.state.items, { id: ctx.state.next++, words, note, at: at ?? null, done: false }];
    },
    toggle(ctx, a) { ctx.state.items = ctx.state.items.map(i => (i.id === a.id ? { ...i, done: !i.done } : i)); },
    remove(ctx, a) { ctx.state.items = ctx.state.items.filter(i => i.id !== a.id); },
    clear(ctx) { ctx.state.items = ctx.state.items.filter(i => !i.done); },
  },
  timeline(ctx) {
    // Pictures with many rows are large: only the next 3 moments that change the look (a reminder comes due, a new day) within 3 hours.
    const soon = ctx.state.items.filter(i => !i.done && i.at && i.at > ctx.now && i.at < ctx.now + 3 * 3600000).map(i => ({ at: i.at, state: {} }));
    return [...soon, ...midnights(ctx.now, 1).filter(e => e.at < ctx.now + 3 * 3600000)].sort((a, b) => a.at - b.at).filter((e, i, l) => !i || e.at !== l[i - 1].at).slice(0, 3);
  },
  leftOut: { small: ["clear"] },
  render(ctx) {
    const W = ctx.width, H = ctx.height, E = edge(ctx), size = ctx.size, small = size === "small", flat = H < 160 && size === "wide";
    const all = order(ctx.state.items), full = isFull(ctx.state), now = ctx.now;
    const todos = all.filter(i => !i.note), left = todos.filter(i => !i.done).length, notes = all.length - todos.length, anyDone = todos.some(i => i.done);
    const nextAt = Math.min(...all.filter(i => !i.done && !i.note && i.at && i.at > now).map(i => i.at));
    const isDue = i => !i.done && i.at && i.at <= now, isLit = i => isDue(i) || (!i.done && i.at === nextAt);
    const value = left ? left + " to do" : notes && !todos.length ? count(notes, "note") : todos.length ? "All done" : "All clear";
    const add = disc("add", full ? "Full" : "Add", action("add"), K.accent, K.onAccent, M, 40, !full);
    const clear = IconButton(M.size(40), { onClick: action("clear"), enabled: anyDone }, Icon("broom", M.size(20), { tint: anyDone ? K.ink : K.muted, contentDescription: "Clear done" }));
    const headW = size === "wide" ? (W >= 340 ? Math.round(W * 0.42) : 120) : W;
    const listW = flat ? W - 2 * E - 96 : size === "wide" ? W - headW - E : W - 2 * E, roomy = listW >= 220, narrow = W - 2 * E < 140;
    const tagW = Math.round(92 * Math.min(ctx.fontScale, 1.3));

    const row = (i, k) => {
      const lit = isLit(i), due = isDue(i), t = i.at ? (due ? "Due " + when(i.at, ctx) : when(i.at, ctx)) : null;
      const mark = i.note ? Box(M.size(22), { contentAlignment: Alignment.Center }, Icon("note", M.size(20), { tint: K.soft, contentDescription: "Note" }))
        : tick(i.done, K.soft, K.accent, K.onAccent, (i.done ? "Done" : "Not done") + ", " + (all.indexOf(i) + 1) + " of " + all.length);
      const words = say(i.words, 15, due ? FontWeight.SemiBold : FontWeight.Medium, i.done ? K.soft : K.ink, M, { maxLines: 2, textDecoration: i.done ? TextDecoration.LineThrough : TextDecoration.None });
      const body = roomy || !t ? Column(M.weight(1), words) : Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(2) }, words,
        say(t, 13, lit ? FontWeight.Bold : FontWeight.Normal, lit ? K.accent : K.muted));
      const end = [roomy && t ? tag(K, t, tagW, lit && !i.done) : null,
        i.note ? IconButton(M.size(36), { onClick: action("remove", { id: i.id }) }, Icon("x", M.size(20), { tint: K.soft, contentDescription: "Delete note" })) : null];
      const base = M.fillMaxWidth().fillParentMaxHeight(1 / k);
      return Row(i.note ? base : base.toggleable(i.done, action("toggle", { id: i.id })), { horizontalArrangement: Arrangement.spacedBy(10), verticalAlignment: Alignment.CenterVertically }, mark, body, end);
    };
    const pitch = roomy ? 52 : 72;
    const list = (m, room) => { const k = fits(room, pitch, ctx); return LazyColumn(m, items(all, { key: i => i.id }, i => row(i, k))); };
    const today = sayDay(dayOf(now, ctx.timeZone), ctx.locale);
    const empty = (m, roomH) => small ? Box(m.fillMaxWidth(), { contentAlignment: Alignment.CenterStart }, Icon("alarm", M.fillMaxHeight().aspectRatio(1), { tint: K.soft, contentDescription: "No reminders" })) : well(K, m, { verticalArrangement: Arrangement.Center, horizontalAlignment: Alignment.CenterHorizontally },
      roomH > 120 ? Icon("alarm", M.weight(1).fillMaxWidth(), { tint: K.ink }) : null, roomH > 120 ? Spacer(M.height(8)) : null,
      say("No reminders", flat || narrow || listW < 140 ? 13 : 15, FontWeight.SemiBold, K.ink, M, { maxLines: 2, textAlign: TextAlign.Center }));
    const body = (m, room) => (all.length ? list(m, room) : empty(m, room));
    const nextItem = all.find(i => !i.done && !i.note && (i.at === nextAt || isDue(i)));
    const nextTime = nextItem ? (isDue(nextItem) ? "Due" : when(nextItem.at, ctx)) : null;

    if (flat) return Surface({ color: K.ground, contentColor: K.ink }, Row(M.fillMaxSize().padding({ horizontal: E, vertical: 8 }), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(8) },
      body(M.weight(1).fillMaxHeight(), H - 16), clear, add));

    const hs = heroSize(value, headW - 2 * E, 34);
    const heroT = say(value, hs, FontWeight.Bold, K.ink, M, { maxLines: 1 });
    const doneN = todos.length - left, metaText = [today, notes && todos.length ? count(notes, "note") : null, doneN ? doneN + " done" : null].filter(Boolean).join(" · ");
    const meta = !small && metaText ? say(metaText, 13, FontWeight.Normal, K.soft, M.padding({ top: 2 }), { maxLines: 2 }) : null;
    if (size === "wide") {
      const head = Column(M.width(headW).fillMaxHeight().padding({ start: E, top: E, bottom: 16, end: 8 }), label(K, "Notes", "checklist"), Spacer(M.height(4)), heroT, meta,
        Spacer(M.weight(1)), nextItem && H >= 190 && headW - E - 16 - tagW >= 60 * ctx.fontScale ? Row(M.fillMaxWidth().padding({ bottom: 8 }), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(8) },
          tag(K, nextTime, tagW), say(nextItem.words, 13, FontWeight.SemiBold, K.ink, M.weight(1), { maxLines: 2 })) : null, Row({ horizontalArrangement: Arrangement.spacedBy(8), verticalAlignment: Alignment.CenterVertically }, add, clear));
      return Surface({ color: K.ground, contentColor: K.ink }, Row(M.fillMaxSize(), head,
        body(M.weight(1).fillMaxHeight().padding({ end: E, top: 16, bottom: 16 }), H - 32)));
    }
    const top = Row(M.fillMaxWidth().height(40), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(4) },
      W >= 150 ? label(K, "Notes", W >= 250 ? "checklist" : null, M.weight(1)) : Spacer(M.weight(1)), add);
    const foot = small ? null : Row(M.fillMaxWidth().padding({ top: 8 }), OutlinedButton(M.height(36), { onClick: action("clear"), enabled: anyDone, shape: CircleShape, border: BorderStroke(1, anyDone ? K.line : K.track),
      colors: ButtonDefaults.outlinedButtonColors({ contentColor: K.ink, disabledContentColor: K.muted }), contentPadding: PaddingValues({ horizontal: 12 }) },
      narrow ? null : Icon("broom", M.size(20)), narrow ? null : Spacer(M.width(6)), say(narrow ? "Clear" : "Clear done", 15, FontWeight.Medium)));
    // The slot of the next reminder is always there in roomy sizes, so a tick never moves the rows.
    const showNext = !small && H >= 300 && W - 2 * E >= tagW + 80 * ctx.fontScale;
    const next = showNext ? Row(M.fillMaxWidth().height(52).padding({ top: 8 }).alpha(nextItem ? 1 : 0), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(10) },
      tag(K, nextTime ?? "", tagW, true, 15), say(nextItem?.words ?? "", 15, FontWeight.SemiBold, K.ink, M.weight(1))) : null;
    const headH = 40 + hs * 1.2 + (showNext ? 44 : 0) + (meta ? 20 : 0) + (foot ? 44 : 0);
    return Surface({ color: K.ground, contentColor: K.ink }, Column(M.fillMaxSize().padding({ horizontal: E, top: E - 4, bottom: E - 4 }), top, heroT, meta, next,
      Spacer(M.height(8)), body(M.weight(1).fillMaxWidth(), H - 2 * E - headH), foot));
  },
};

const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);
