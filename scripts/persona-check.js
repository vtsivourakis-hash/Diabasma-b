// Οι περσόνες δοκιμής σε αριθμούς: πόση ώρα θέλει μια ενότητα για κάθε περσόνα και πού θα κολλήσει.
// Διαβάζει τις πηγές (src/official-lessons*.json, content/), όχι το index.html. Χωρίς εξαρτήσεις, Node 18+.
// Χρήση (βλ. personas/README.md):
//   node scripts/persona-check.js                         όλες οι περσόνες, όλες οι ενότητες της τάξης τους
//   node scripts/persona-check.js B/physics               όλες οι περσόνες, ένα μάθημα
//   node scripts/persona-check.js B/physics stelios       μία περσόνα, ενότητα προς ενότητα (--all: όλες οι γραμμές)
//   node scripts/persona-check.js B/physics/0/4 stelios   μία περσόνα, μία ενότητα, κάρτα προς κάρτα
//   node scripts/persona-check.js orestis --by-group      μία περσόνα (ή όλες) ανά ομάδα μαθημάτων
//   node scripts/persona-check.js --since origin/main     τι άλλαξε για κάθε περσόνα από ό,τι είναι δημοσιευμένο
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const root = path.join(__dirname, "..");
const config = JSON.parse(fs.readFileSync(path.join(root, "personas", "personas.json"), "utf8")), { model, personas } = config;
const subjectGroups = Object.fromEntries(Object.entries(config.subjectGroups || {}).filter(([, g]) => g && Array.isArray(g.subjects)));
// Η περσόνα όπως είναι σε μια ενότητα: το bySubject της ομάδας του μαθήματος αλλάζει τους αριθμούς της
const groupOf = key => Object.keys(subjectGroups).find(g => subjectGroups[g].subjects.includes(key.split("/")[1])) || "";
const at = (p, key) => ({ ...p, ...((p.bySubject || {})[groupOf(key)] || {}) });

// Οι ενότητες όπως τις φορτώνει το build.js. Με ref διαβάζει από το git και όχι από τον δίσκο.
function loadUnits(ref) {
  const git = args => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 30 });
  const list = dir => ref ? git(["ls-tree", "--name-only", ref, dir + "/"]).split("\n").filter(Boolean).map(f => path.basename(f)) : fs.readdirSync(path.join(root, dir));
  const read = file => {
    const raw = ref ? git(["show", `${ref}:${file}`]) : fs.readFileSync(path.join(root, file), "utf8");
    try { return JSON.parse(raw); } catch (e) { throw new Error(`${file}: δεν είναι σωστό JSON (${e.message})`); }
  };
  const units = {};
  for (const f of list("src").filter(f => /^official-lessons(?:-.+)?\.json$/.test(f)).sort()) Object.assign(units, read("src/" + f));
  if (list("src").includes("shared-units.json")) {
    for (const [key, from] of Object.entries(read("src/shared-units.json").units || {})) if (units[from] && !units[key]) units[key] = units[from];
  }
  for (const f of list("content").filter(f => f.endsWith(".json") && !f.startsWith("_")).sort()) units[f.replace(/\.json$/, "").split("-").join("/")] = read("content/" + f);
  return units;
}

const words = s => typeof s !== "string" ? 0 : (s.replace(/\{\{([^|}]+)\|[^}]+\}\}/g, "$1").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").match(/[\p{L}\p{N}]+/gu) || []).length;
const sum = (...xs) => xs.flat(Infinity).reduce((n, x) => n + words(x), 0);
const exWords = e => sum(e.h, e.q, e.steps, e.ans, e.learn);
const qWords = q => sum(q.q, q.c, q.w, q.why);

// Οι κάρτες μιας ενότητας με τα μέρη τους, όπως το deckOf() του src/plan.js, σε λέξεις
function deck(u) {
  const n = (u.summary || []).length, has = x => Number.isInteger(x.topic) && x.topic >= 0 && x.topic < n;
  const allEx = u.ex || [], allQs = (u.quiz || []).filter(q => !q.xp);
  const cards = (u.summary || []).map((b, i) => ({
    h: (b.h || "").replace(/<[^>]+>/g, ""),
    screens: { "Σκέψου πρώτα": b.think ? sum(b.think.q, b.think.opts, b.think.then) : 0, "Εξήγηση": sum(b.h, b.t, b.f, b.quote), "Παράδειγμα": words(b.ex), "Να θυμάσαι": sum(b.def, b.hooks) },
    fig: b.fig ? sum(b.fig.explain) : 0,
    extra: sum([].concat(b.more || []).map(m => typeof m === "string" ? m : [m.s, m.opts, m.r])) + (b.alt ? sum(b.alt.t, b.alt.mistake) + (b.alt.q ? qWords(b.alt.q) : 0) : 0),
    extraQs: b.alt && b.alt.q ? 1 : 0,
    ex: allEx.filter(e => has(e) && e.topic === i), qs: allQs.filter(q => has(q) && q.topic === i)
  }));
  // Το λεξιλόγιο είναι λίστα, όχι παράγραφος: μετρά στον χρόνο (list), όχι στα μεγάλα κείμενα
  if (u.vocab && u.vocab.length) cards.push({ h: "Λεξιλόγιο", screens: {}, list: sum(u.vocab), fig: 0, extra: 0, extraQs: 0, ex: [], qs: [] });
  const ex = allEx.filter(e => !has(e)), qs = allQs.filter(q => !has(q));
  if (ex.length || qs.length) cards.push({ h: "Τελική εξάσκηση", screens: {}, fig: 0, extra: 0, extraQs: 0, ex, qs });
  return { cards, quiz: allQs };
}

// Λεπτά για μια κάρτα και για τον έλεγχο της ενότητας, με ταχύτητα ανάγνωσης wpm
function cardMinutes(c, p, wpm) {
  const all = p.reads === "all", shown = Object.values(c.screens).filter(Boolean);
  const read = shown.reduce((a, b) => a + b, 0) + (c.list || 0) + c.fig + (all ? c.extra : 0);
  const work = c.ex.reduce((a, e) => a + exWords(e), 0) * model.solveFactor + c.qs.reduce((a, q) => a + qWords(q), 0);
  const answers = c.qs.length + (c.screens["Σκέψου πρώτα"] ? 1 : 0) + (all ? c.extraQs : 0);
  const taps = shown.length + (c.list ? 1 : 0) + (c.fig ? 1 : 0) + c.ex.length + c.qs.length;
  return ((read + work) / wpm * 60 + answers * model.answerSec + taps * model.tapSec) / 60;
}
const checkMinutes = (d, wpm) => (d.quiz.reduce((a, q) => a + qWords(q), 0) / wpm * 60 + d.quiz.length * (model.answerSec + model.tapSec)) / 60;

function measure(u, p) {
  const d = deck(u), byCards = p.route !== "check";
  const time = wpm => (byCards ? d.cards.reduce((a, c) => a + cardMinutes(c, p, wpm), 0) : 0) + checkMinutes(d, wpm);
  const longScreens = byCards ? d.cards.flatMap((c, i) => Object.entries(c.screens).filter(([, w]) => w > p.cardWords).map(([name, w]) => ({ card: i, name, w }))) : [];
  const longEx = byCards ? d.cards.flatMap((c, i) => c.ex.filter(e => (e.steps || []).length > p.steps).map(e => ({ card: i, steps: e.steps.length }))) : [];
  return { d, total: time(p.wpm), voice: p.voice ? time(model.voiceWpm) : null, check: checkMinutes(d, p.wpm), longScreens, longEx, nCards: d.cards.length, nEx: d.cards.reduce((a, c) => a + c.ex.length, 0) };
}
// Με φωνή μετρά ο χρόνος της φωνής: η περσόνα που ακούει δεν διαβάζει κιόλας
const need = m => m.voice === null ? m.total : m.voice;

const min = x => `${Math.round(x)}΄`;
const pct = (a, b) => b ? `${Math.round(a / b * 100)}%` : "–";
const cell = (s, n) => { s = String(s); const len = [...s].length; return len > n ? [...s].slice(0, n - 1).join("") + "…" : s + " ".repeat(n - len); };
const table = (head, rows) => { const all = [head, ...rows], w = head.map((_, i) => Math.min(46, Math.max(...all.map(r => [...String(r[i])].length)))); for (const r of all) console.log(r.map((x, i) => cell(x, w[i])).join("  ").trimEnd()); };
const who = p => `${p.name}, ${p.label}`;
const routeName = p => p.route === "check" ? "μόνο έλεγχος" : p.reads === "all" ? "κάρτες + όλα τα επιπλέον" : "κάρτες";

const die = message => { console.error(message); process.exit(1); };

function main() {
const args = process.argv.slice(2), since = args.includes("--since") ? args[args.indexOf("--since") + 1] : null, showAll = args.includes("--all"), byGroup = args.includes("--by-group");
const plain = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--since");
const persona = personas.find(p => plain.includes(p.id)), prefix = plain.find(a => a !== (persona && persona.id)) || "";
if (args.includes("--since") && !since) die("Το --since θέλει ένα git ref, π.χ. --since origin/main");
if (plain.length > (persona ? 1 : 0) + (prefix ? 1 : 0)) die(`Άγνωστη περσόνα. Υπάρχουν: ${personas.map(p => p.id).join(", ")}`);

const units = loadUnits();
const pick = (all, p) => Object.keys(all).filter(k => k === prefix || k.startsWith(prefix ? prefix.replace(/\/?$/, "/") : p.grade + "/")).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
const group = persona ? [persona] : personas;
if (!group.some(p => pick(units, p).length)) die(`Δεν βρέθηκε ενότητα «${prefix}». Παράδειγμα: B/physics ή B/physics/0/4`);

// Μία γραμμή σύνοψης: η περσόνα p σε μια λίστα ενοτήτων (one: η λίστα έχει μία ενότητα)
const head = (first, one) => [first, "πώς διαβάζει", "κάθισμα", one ? "λεπτά" : "μέση ώρα", one ? "καθίσματα" : "χωράνε", "μεγάλα κείμενα", "μεγάλες λύσεις"];
function summary(label, p, keys, one) {
  const rows = keys.map(k => { const q = at(p, k); return { q, m: measure(units[k], q) }; });
  if (!rows.length) return [label, "–", "–", "–", "–", "–", "–"];
  const t = rows.map(r => need(r.m)).sort((a, b) => a - b), byCards = rows.filter(r => r.q.route !== "check");
  const cards = byCards.reduce((a, r) => a + r.m.nCards, 0), ex = byCards.reduce((a, r) => a + r.m.nEx, 0);
  const long = byCards.reduce((a, r) => a + new Set(r.m.longScreens.map(x => x.card)).size, 0), longEx = byCards.reduce((a, r) => a + r.m.longEx.length, 0);
  const same = f => new Set(rows.map(r => f(r.q))).size === 1 ? f(rows[0].q) : "ανά μάθημα";
  return [label, same(routeName), same(q => min(q.sitting)), min(t[Math.floor(t.length / 2)]) + (p.voice ? " με φωνή" : ""),
    one ? Math.max(1, Math.ceil(t[0] / rows[0].q.sitting)) : `${pct(rows.filter(r => need(r.m) <= r.q.sitting).length, rows.length)} από ${rows.length}`,
    !byCards.length ? "–" : one ? `${long} από ${cards} κάρτες` : pct(long, cards) + " των καρτών", !byCards.length ? "–" : one ? `${longEx} από ${ex} ασκήσεις` : pct(longEx, ex) + " των ασκήσεων"];
}

if (since) {
  let old;
  try { old = loadUnits(since); } catch (e) { die(`Δεν διαβάστηκε το «${since}» από το git: ${String(e.message).split("\n")[0]}`); }
  console.log(`Τι άλλαξε από το ${since}${prefix ? ` στο ${prefix}` : ""} (χωράει = βγαίνει σε ένα κάθισμα της περσόνας)\n`);
  for (const p of group) {
    const lines = [];
    for (const k of pick(units, p)) {
      const q = at(p, k), now = measure(units[k], q), was = old[k] && measure(old[k], q), fits = need(now) <= q.sitting;
      if (!was) { if (!fits) lines.push(`  νέα, δεν χωράει: ${k} (${min(need(now))})`); continue; }
      if (fits !== (need(was) <= q.sitting)) lines.push(`  ${fits ? "χωράει τώρα" : "δεν χωράει πια"}: ${k} (${min(need(was))} → ${min(need(now))})`);
      else if (now.longScreens.length > was.longScreens.length) lines.push(`  περισσότερα μεγάλα κείμενα: ${k} (${was.longScreens.length} → ${now.longScreens.length})`);
      else if (now.longEx.length > was.longEx.length) lines.push(`  περισσότερες μεγάλες λύσεις: ${k} (${was.longEx.length} → ${now.longEx.length})`);
    }
    console.log(`${who(p)}: ${lines.length ? lines.length + " αλλαγές" : "καμία αλλαγή"}`);
    for (const l of showAll ? lines : lines.slice(0, 12)) console.log(l);
    if (!showAll && lines.length > 12) console.log(`  … και ${lines.length - 12} ακόμα (--all)`);
  }
} else if (byGroup) {
  console.log(`Ανά ομάδα μαθημάτων${prefix ? ` στο ${prefix}` : ""} · χωράει = η ενότητα βγαίνει σε ένα κάθισμα της περσόνας\n`);
  const names = [...Object.entries(subjectGroups).map(([id, g]) => [id, g.title]), ["", "Άλλα μαθήματα"]];
  for (const p of group) {
    const keys = pick(units, p), rows = names.map(([id, title]) => [title, keys.filter(k => groupOf(k) === id)]).filter(([, ks]) => ks.length);
    if (!rows.length) continue;
    table(head(who(p)), rows.map(([title, ks]) => summary(title, p, ks)));
    console.log("");
  }
} else if (persona && pick(units, persona).length === 1 && pick(units, persona)[0] === prefix) {
  const p = at(persona, prefix), u = units[prefix], m = measure(u, p), wpm = p.voice ? model.voiceWpm : p.wpm, g = subjectGroups[groupOf(prefix)];
  console.log(`${prefix} · ${u.title}\n${who(p)}${persona.bySubject && g ? ` (ομάδα: ${g.title})` : ""}: ${p.voice ? `ακούει τη φωνή (${wpm} λέξεις το λεπτό· μόνος του διαβάζει ${p.wpm})` : `${p.wpm} λέξεις το λεπτό`}, ${routeName(p)}, κάθισμα ${p.sitting}΄\n`);
  let clock = 0, cut = false;
  const rows = [];
  const mark = () => { if (!cut && clock > p.sitting) { cut = true; rows.push([`── εδώ τελειώνουν τα ${p.sitting}΄ ──`, "", "", ""]); } };
  if (p.route !== "check") m.d.cards.forEach((c, i) => {
    const notes = [...m.longScreens.filter(x => x.card === i).map(x => `${x.name}: ${x.w} λέξεις (αντέχει ${p.cardWords})`), ...m.longEx.filter(x => x.card === i).map(x => `λύση με ${x.steps} βήματα (κρατά ${p.steps})`)];
    clock += cardMinutes(c, p, wpm); mark();
    rows.push([`${i + 1}. ${c.h}`, min(cardMinutes(c, p, wpm)), min(clock), notes.join(" · ")]);
  });
  clock += checkMinutes(m.d, wpm); mark();
  rows.push([`Έλεγχος ενότητας (${m.d.quiz.length} ερωτήσεις)`, min(checkMinutes(m.d, wpm)), min(clock), ""]);
  table(["κάρτα", "λεπτά", "σύνολο", "πού κολλάει"], rows);
  console.log(`\n${clock <= p.sitting ? "Χωράει σε ένα κάθισμα." : `Θέλει ${Math.ceil(clock / p.sitting)} καθίσματα των ${p.sitting}΄.`}${p.voice ? ` Χωρίς τη φωνή: ${min(m.total)}.` : ""}`);
} else if (persona) {
  const p = persona, keys = pick(units, p), rows = keys.map(k => { const q = at(p, k); return { k, q, m: measure(units[k], q) }; }).sort((a, b) => need(b.m) - need(a.m));
  console.log(`${who(p)}${p.bySubject ? " (οι αριθμοί αλλάζουν ανά ομάδα μαθημάτων)" : `: ${routeName(p)}, κάθισμα ${p.sitting}΄`} · ${keys.length} ενότητες, πρώτα όσες θέλουν περισσότερη ώρα\n`);
  table(["ενότητα", "τίτλος", "λεπτά", "καθίσματα", "μεγάλα κείμενα", "μεγάλες λύσεις"], (showAll ? rows : rows.slice(0, 30)).map(({ k, q, m }) => [k, units[k].title, min(need(m)), Math.max(1, Math.ceil(need(m) / q.sitting)), m.longScreens.length || "", m.longEx.length || ""]));
  if (!showAll && rows.length > 30) console.log(`… και ${rows.length - 30} ακόμα (--all)`);
} else {
  const one = !!(prefix && units[prefix]);
  console.log(one ? `${prefix} · ${units[prefix].title}\n` : `${prefix || "Κάθε περσόνα στην τάξη της"} · χωράει = η ενότητα βγαίνει σε ένα κάθισμα της περσόνας\n`);
  table(head("περσόνα", one), personas.map(p => summary(who(p), p, pick(units, p), one)));
}
}

if (require.main === module) main();
else module.exports = { model, personas, subjectGroups, groupOf, at, loadUnits, measure, need, min, pct, table, who, die };
