// Μια ολόκληρη σχολική χρονιά για κάθε περσόνα: πόσα προλαβαίνει, πότε δεν φτάνει ο χρόνος, τι ξαναβλέπει.
// Μοντέλο, όχι μέτρηση: δείχνει πώς αντέχουν οι κανόνες της σελίδας σε έναν χρόνο, όχι τι θα ξέρει ένα παιδί.
// Δεδομένα: personas/personas.json, personas/year.json, src/curriculum-config.json. Χωρίς εξαρτήσεις.
// Χρήση (βλ. personas/README.md):
//   node scripts/persona-year.js                         όλες οι περσόνες
//   node scripts/persona-year.js eleni                   μία περσόνα: ανά μάθημα και οι πιο βαριές μέρες
//   node scripts/persona-year.js --window 2-30           άλλο παράθυρο για τη «Μια ματιά πίσω»
//   node scripts/persona-year.js --per-day 2             περισσότερες ενότητες τη μέρα στη «Μια ματιά πίσω»
//   node scripts/persona-year.js --optional --seeds 5    και οι προαιρετικές ενότητες· λιγότερα προγράμματα
const fs = require("fs");
const path = require("path");
const { personas, at, loadUnits, measure, need, min, pct, table, who, die } = require("./persona-check.js");

const root = path.join(__dirname, "..");
const year = JSON.parse(fs.readFileSync(path.join(root, "personas", "year.json"), "utf8"));
const config = JSON.parse(fs.readFileSync(path.join(root, "src", "curriculum-config.json"), "utf8"));

const args = process.argv.slice(2), flag = name => args.includes(name) ? args[args.indexOf(name) + 1] : null;
const persona = personas.find(p => args.includes(p.id));
const seeds = Number(flag("--seeds")) || year.timetable.seeds, withOptional = args.includes("--optional");
// later: «αργότερα» είναι πάντα μετά το σημερινό παράθυρο της σελίδας, για να συγκρίνονται οι δοκιμές μεταξύ τους
const look = { ...year.site.lookBack }, later = year.site.lookBack.to;
if (flag("--window")) { const m = /^(\d+)-(\d+)$/.exec(flag("--window")); if (!m) die("Το --window θέλει δύο αριθμούς, π.χ. --window 2-30"); look.from = +m[1]; look.to = +m[2]; }
if (flag("--per-day")) look.perDay = Number(flag("--per-day")) || die("Το --per-day θέλει αριθμό, π.χ. --per-day 2");
const values = ["--seeds", "--window", "--per-day"].map(flag);
const unknown = args.filter(a => !personas.some(p => p.id === a) && !["--seeds", "--window", "--per-day", "--optional"].includes(a) && !values.includes(a));
if (unknown.length) die(`Δεν καταλαβαίνω το «${unknown[0]}». Περσόνες: ${personas.map(p => p.id).join(", ")}`);

// Ίδιοι τυχαίοι αριθμοί σε κάθε εκτέλεση: η διαφορά ανάμεσα σε δύο εκτελέσεις έρχεται από τη σελίδα, όχι από την τύχη
function random(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Το ημερολόγιο: όλες οι μέρες από την πρώτη ως την τελευταία μέρα μαθημάτων, και ποιες έχουν σχολείο
const day = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
const first = day(year.calendar.start), last = day(year.calendar.end), termEnd = day(year.calendar.termEnd) - first;
const off = new Set(year.calendar.holidays.flatMap(h => { const [a, b] = [].concat(h); const out = []; for (let d = day(a); d <= day(b || a); d++) out.push(d); return out; }));
const weekday = i => new Date((first + i) * 864e5).getUTCDay();
const dateText = i => new Date((first + i) * 864e5).toISOString().slice(0, 10);
const school = Array.from({ length: last - first + 1 }, (_, i) => weekday(i) >= 1 && weekday(i) <= 5 && !off.has(first + i));
const nextSchool = i => { for (let j = i + 1; j < school.length; j++) if (school[j]) return j; return -1; };

const units = loadUnits();
const GRADE = ["A", "B", "C"];
// Πόση ώρα θέλει μια ενότητα για μια περσόνα (από το persona-check.js), μία φορά για όλα τα προγράμματα
const costs = new Map();
function costOf(p, key) {
  const id = p.id + " " + key;
  if (!costs.has(id)) { const q = at(p, key), m = measure(units[key], q); costs.set(id, { cost: need(m), check: m.check, cards: q.route !== "check" }); }
  return costs.get(id);
}

// Μία χρονιά μιας περσόνας με ένα εβδομαδιαίο πρόγραμμα
function simulate(p, seed) {
  const rnd = random(seed), taughtOf = year.taught[p.grade], gi = GRADE.indexOf(p.grade);
  // Το πρόγραμμα: οι ώρες κάθε μαθήματος σε διαφορετικές μέρες, πρώτα στις πιο άδειες
  const week = [[], [], [], [], []], load = [0, 0, 0, 0, 0];
  const subjects = config.subjects.filter(s => s.hours[gi] > 0 && !year.timetable.skip.includes(s.id)).map(s => ({ s, r: rnd() })).sort((a, b) => a.r - b.r).map(x => x.s);
  for (const s of subjects) {
    const order = [0, 1, 2, 3, 4].map(d => ({ d, r: rnd() })).sort((a, b) => load[a.d] - load[b.d] || a.r - b.r).map(x => x.d);
    for (let h = 0; h < s.hours[gi]; h++) { const d = order[h % 5]; if (!week[d].includes(s.id)) week[d].push(s.id); load[d]++; }
  }
  const has = (i, sid) => school[i] && week[weekday(i) - 1].includes(sid);
  // Η τάξη: οι ενότητες κάθε μαθήματος μοιράζονται ίσα στις ώρες του μέσα στη χρονιά
  const all = [], tests = [];
  for (const [sid, t] of Object.entries(taughtOf)) {
    const keys = [...t.keys, ...(withOptional ? t.optional || [] : [])].filter(k => units[k]).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
    const sessions = school.map((_, i) => i).filter(i => has(i, sid));
    if (!keys.length || !sessions.length) continue;
    const list = keys.map((key, n) => {
      const c = costOf(p, key);
      return { key, sid, taught: sessions[Math.floor(n * sessions.length / keys.length)], cost: c.cost, left: c.cost, check: c.check, cards: c.cards, first: -1, forDay: -1, done: -1, looks: 0, late: false, ready: null };
    });
    all.push(...list);
    let from = -1;
    for (const term of [sessions.filter(i => i <= termEnd), sessions.filter(i => i > termEnd)]) {
      if (!term.length) continue;
      const when = term[Math.min(term.length - 1, Math.floor(term.length * (1 - year.tests.lastShare + rnd() * year.tests.lastShare)))];
      const scope = list.filter(u => u.taught > from && u.taught < when);
      if (scope.length) tests.push({ sid, day: when, scope });
      from = when - 1;
    }
  }
  const days = [];
  let yesterday = null;
  for (let i = 0; i < school.length; i++) {
    const next = nextSchool(i);
    if (next < 0) break;
    // Διαβάζει το απόγευμα κάθε σχολικής μέρας και την παραμονή της επιστροφής (Κυριακή, τέλος διακοπών)
    if (!school[i] && next !== i + 1) continue;
    const tomorrow = week[weekday(next) - 1], items = [];
    for (const sid of tomorrow) {
      const mine = all.filter(u => u.sid === sid);
      const test = tests.find(t => t.sid === sid && t.day === next);
      // Παραμονή διαγωνίσματος: όλη η ύλη του. Ό,τι έχει τελειώσει το ξαναπερνά μία φορά με τον έλεγχο.
      if (test) for (const u of test.scope) if (u.left > 0 || u.prepped !== next) items.push({ u, prep: true });
      const current = mine.filter(u => u.taught <= i).pop();
      if (p.pattern !== "night-before" && current && current.left > 0 && !items.some(x => x.u === current)) items.push({ u: current });
    }
    let budget = p.day, wanted = 0;
    for (const { u, prep } of items) {
      const cost = u.left > 0 ? u.left : u.check;
      wanted += cost;
      const spend = Math.min(cost, budget);
      if (spend <= 0) continue;
      budget -= spend;
      if (u.first >= 0 && i - u.first > later && spend >= cost) u.late = true;
      if (u.first < 0) { u.first = i; u.forDay = next; }
      if (u.left > 0) { u.left -= spend; if (u.left < 0.01) { u.left = 0; u.done = i; } }
      else if (prep && spend >= cost) u.prepped = next;
    }
    for (const t of tests.filter(t => t.day === next)) for (const u of t.scope) u.ready = u.left === 0;
    // «Μια ματιά πίσω», όπως το pickLookBack(): ενότητα με ανοιγμένες κάρτες, from–to μέρες πίσω, όχι από μάθημα που έχει αύριο, πρώτα η παλαιότερη, όχι η ίδια δύο μέρες στη σειρά
    if (p.pattern !== "night-before") {
      let pool = all.filter(u => u.cards && u.first >= 0 && i - u.forDay >= look.from && i - u.forDay <= look.to && !tomorrow.includes(u.sid)).sort((a, b) => a.forDay - b.forDay);
      if (pool.length > look.perDay && yesterday) pool = pool.filter(u => u !== yesterday);
      const picked = pool.slice(0, look.perDay).filter(() => { if (budget < look.minutes) return false; budget -= look.minutes; return true; });
      for (const u of picked) u.looks++;
      yesterday = picked[0] || null;
    }
    if (wanted > 0 || budget < p.day) days.push({ i, wanted, used: p.day - budget, subjects: items.map(x => x.u.sid).filter((s, n, a) => a.indexOf(s) === n) });
  }
  const opened = all.filter(u => u.first >= 0), viaCards = opened.filter(u => u.cards), tested = all.filter(u => u.ready !== null);
  return {
    all, days, week,
    n: all.length, done: all.filter(u => u.left === 0).length, half: opened.filter(u => u.left > 0).length, closed: all.length - opened.length,
    over: days.filter(d => d.wanted > p.day + 0.5).length, studyDays: days.length, worst: days.reduce((a, d) => d.wanted > a.wanted ? d : a, { wanted: 0, i: 0, subjects: [] }),
    used: days.reduce((a, d) => a + d.used, 0), looked: viaCards.filter(u => u.looks > 0).length, viaCards: viaCards.length, late: opened.filter(u => u.late).length, opened: opened.length,
    never: opened.filter(u => !u.late && !u.looks).length,
    ready: tested.filter(u => u.ready).length, tested: tested.length
  };
}

const mean = (runs, f) => runs.reduce((a, r) => a + f(r), 0) / runs.length;
const share = (runs, a, b) => { const d = mean(runs, b); return d ? `${Math.round(mean(runs, a) / d * 100)}%` : "–"; };
const lookText = `«Μια ματιά πίσω»: ${look.from}–${look.to} μέρες πίσω, ${look.perDay} τη μέρα${look.from === year.site.lookBack.from && look.to === year.site.lookBack.to && look.perDay === year.site.lookBack.perDay ? " (όπως στη σελίδα σήμερα)" : " (ΔΟΚΙΜΗ, όχι όπως στη σελίδα)"}`;
const schoolDays = school.filter(Boolean).length;

if (!persona) {
  console.log(`Σχολική χρονιά ${year.calendar.start} – ${year.calendar.end}: ${schoolDays} μέρες μαθημάτων, ${seeds} εβδομαδιαία προγράμματα${withOptional ? ", μαζί με τις προαιρετικές ενότητες" : ""}\n${lookText}\n`);
  table(["περσόνα", "λεπτά τη μέρα", "ενότητες", "τελείωσε", "στη μέση", "δεν άνοιξε", "μέρες που δεν έφτασε ο χρόνος", "ματιά πίσω", "ξανά πριν από διαγώνισμα", "δεν ξαναήρθε ποτέ", "έτοιμες στο διαγώνισμα"], personas.map(p => {
    if (!year.taught[p.grade]) return [who(p), min(p.day), "–", "–", "–", "–", `δεν υπάρχει ύλη για την τάξη ${p.grade} στο year.json`, "–", "–", "–", "–"];
    const runs = Array.from({ length: seeds }, (_, s) => simulate(p, s + 1));
    return [who(p), min(p.day), Math.round(mean(runs, r => r.n)), share(runs, r => r.done, r => r.n), share(runs, r => r.half, r => r.n), share(runs, r => r.closed, r => r.n),
      `${share(runs, r => r.over, r => r.studyDays)} (ως ${Math.max(...runs.map(r => r.over))} μέρες)`, share(runs, r => r.looked, r => r.viaCards), share(runs, r => r.late, r => r.opened), share(runs, r => r.never, r => r.opened), share(runs, r => r.ready, r => r.tested)];
  }));
  console.log(`\nτελείωσε: κάρτες και έλεγχος (ή μόνο έλεγχος) ως το τέλος · στη μέση: την άνοιξε και δεν την τελείωσε · ματιά πίσω: από όσες διάβασε με κάρτες, πόσες του ξαναήρθαν έστω μία φορά · ξανά πριν από διαγώνισμα: από όσες άνοιξε, πόσες ξανάπιασε μετά από ${later} μέρες (η σελίδα τις φέρνει πίσω μόνο τότε) · δεν ξαναήρθε ποτέ: ούτε στη ματιά πίσω ούτε πριν από διαγώνισμα`);
} else {
  const p = persona;
  if (!year.taught[p.grade]) die(`Δεν υπάρχει ύλη για την τάξη ${p.grade} στο personas/year.json`);
  const runs = Array.from({ length: seeds }, (_, s) => simulate(p, s + 1)), one = runs[0];
  console.log(`${who(p)}: ${min(p.day)} τη μέρα · ${schoolDays} μέρες μαθημάτων, ${seeds} εβδομαδιαία προγράμματα\n${lookText}\n`);
  const names = Object.fromEntries(config.subjects.map(s => [s.id, s.name]));
  table(["μάθημα", "ενότητες", "τελείωσε", "στη μέση", "δεν άνοιξε", "ματιά πίσω", "ώρες στη σελίδα", ""], Object.keys(year.taught[p.grade]).filter(sid => one.all.some(u => u.sid === sid)).map(sid => {
    const of = r => r.all.filter(u => u.sid === sid), t = year.taught[p.grade][sid];
    return [names[sid] || sid, of(one).length, share(runs, r => of(r).filter(u => u.left === 0).length, r => of(r).length), share(runs, r => of(r).filter(u => u.first >= 0 && u.left > 0).length, r => of(r).length),
      share(runs, r => of(r).filter(u => u.first < 0).length, r => of(r).length), share(runs, r => of(r).filter(u => u.cards && u.looks > 0).length, r => of(r).filter(u => u.cards && u.first >= 0).length),
      (mean(runs, r => of(r).reduce((a, u) => a + u.cost - u.left, 0)) / 60).toFixed(1), t.partial ? "μερική ύλη" : ""];
  }));
  console.log(`\nΣύνολο: ${(mean(runs, r => r.used) / 60).toFixed(0)} ώρες στη σελίδα τη χρονιά. Δεν έφτασε ο χρόνος σε ${share(runs, r => r.over, r => r.studyDays)} των ημερών που είχε κάτι να διαβάσει.`);
  console.log(`\nΟι πέντε πιο βαριές μέρες στο πρόγραμμα 1 (για περίπατο στον browser):`);
  table(["μέρα", "χρειαζόταν", "είχε", "μαθήματα για την επόμενη"], [...one.days].sort((a, b) => b.wanted - a.wanted).slice(0, 5).map(d => [dateText(d.i), min(d.wanted), min(p.day), d.subjects.map(s => names[s] || s).join(", ")]));
  console.log(`\nΠρόγραμμα 1: ${["Δε", "Τρ", "Τε", "Πε", "Πα"].map((d, n) => `${d}: ${one.week[n].map(s => names[s] || s).join(", ")}`).join("\n             ")}`);
}
