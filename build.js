// Χτίζει το index.html από το src/template.html και τα αρχεία του content/.
// Χρήση: node build.js   (χωρίς εξαρτήσεις, Node 18+)
const fs = require("fs");
const path = require("path");

const dir = path.join(__dirname, "content");
const curriculum = JSON.parse(fs.readFileSync(path.join(__dirname, "src", "curriculum.json"), "utf8"));
const explanations = JSON.parse(fs.readFileSync(path.join(__dirname, "src", "explanations.json"), "utf8"));
for (const [key, explanation] of Object.entries(explanations)) {
  const [gradeId, subjectId, bookText, sectionText] = key.split("/");
  const grade = curriculum.grades.find(item => item.id === gradeId);
  const subject = grade?.subjects.find(item => item.id === subjectId);
  if (!subject?.books[Number(bookText)]?.sections[Number(sectionText)]) throw new Error(`explanations.json: άγνωστη διαδρομή ${key}`);
  if (!["core", "modified", "optional"].includes(explanation.status)) throw new Error(`explanations.json: ${key} έχει άγνωστο status`);
  for (const field of ["simple", "remember", "example", "syllabusNote"]) if (!explanation[field]) throw new Error(`explanations.json: ${key} θέλει ${field}`);
}
// Δικές μας ενότητες για μαθήματα όπου η τάξη δουλεύει με άλλο βιβλίο από το επίσημο (π.χ. Γερμανικά): src/own-books.json.
// Μπαίνουν ως ένα ακόμα «βιβλίο» του μαθήματος (own: true), πρώτο στη σειρά, με δικούς μας τίτλους και χωρίς σύνδεσμο σε βιβλίο.
const ownFile = path.join(__dirname, "src", "own-books.json");
if (fs.existsSync(ownFile)) for (const [scope, o] of Object.entries(JSON.parse(fs.readFileSync(ownFile, "utf8")))) {
  if (scope.startsWith("_")) continue;
  const [gradeId, subjectId] = scope.split("/");
  const subject = curriculum.grades.find(item => item.id === gradeId)?.subjects.find(item => item.id === subjectId);
  if (!subject || !o.title || !o.sections?.length) throw new Error(`own-books.json: άγνωστο μάθημα ή χωρίς τίτλο και ενότητες: ${scope}`);
  subject.books.push({ id:`own/${subjectId}`, own:true, title:o.title, note:o.note || "", formats:[], sections:o.sections.map(title => ({ title })) });
  subject.bookOrder = [subject.books.length - 1, ...subject.books.map((_, i) => i).slice(0, -1)];
}
const officialContent = {};
for (const file of fs.readdirSync(path.join(__dirname, "src")).filter(name => /^official-lessons(?:-.+)?\.json$/.test(name)).sort()) {
  const entries = JSON.parse(fs.readFileSync(path.join(__dirname, "src", file), "utf8"));
  for (const [key, value] of Object.entries(entries)) {
    if (officialContent[key]) throw new Error(`${file}: διπλό μάθημα ${key}`);
    officialContent[key] = value;
  }
}
// Ενότητες που διδάσκονται σε άλλη τάξη (π.χ. το κεφ. 5-6 του βιβλίου Βιολογίας Α΄ στη Β΄): ίδιο περιεχόμενο, δύο διαδρομές.
const sectionAt = key => {
  const [gradeId, subjectId, bookText, sectionText] = key.split("/");
  const book = curriculum.grades.find(item => item.id === gradeId)?.subjects.find(item => item.id === subjectId)?.books[Number(bookText)];
  return book && book.sections[Number(sectionText)] ? { book, section: book.sections[Number(sectionText)] } : null;
};
const sharedFile = path.join(__dirname, "src", "shared-units.json");
if (fs.existsSync(sharedFile)) {
  for (const [key, from] of Object.entries(JSON.parse(fs.readFileSync(sharedFile, "utf8")).units)) {
    const a = sectionAt(key), b = sectionAt(from);
    if (!a || !b) throw new Error(`shared-units.json: άγνωστη διαδρομή ${!a ? key : from}`);
    if (a.book.id !== b.book.id || a.section.url !== b.section.url) throw new Error(`shared-units.json: το ${key} και το ${from} δεν είναι η ίδια ενότητα του ίδιου βιβλίου`);
    if (officialContent[key]) throw new Error(`shared-units.json: το ${key} έχει ήδη δικό του περιεχόμενο`);
    if (officialContent[from]) officialContent[key] = officialContent[from];
  }
}
// Ο χάρτης της Ευρώπης (src/europe-map.json, από το scripts/build-europe-map.js) μπαίνει στη σελίδα μόνο αν τον χρησιμοποιεί κάποια κάρτα
let usesMap = false, europeMapData = null;
const europeMap = () => europeMapData || (europeMapData = JSON.parse(fs.readFileSync(path.join(__dirname, "src", "europe-map.json"), "utf8")));
// Σχήμα κάρτας ("fig"): τύπος, alt, explain και τα δεδομένα κάθε τύπου (βλ. figure() στο src/catalogue.js)
function checkFig(f, at) {
    if (!f.alt) throw new Error(`${at} θέλει alt (περιγραφή για αναγνώστες οθόνης)`);
    if (!f.explain) throw new Error(`${at} θέλει explain (πώς διαβάζεται το σχήμα, για το κουτί «Στο σχήμα»)`);
    if (f.type === "balance") {
      if (!(f.steps?.length >= 1 && f.steps.length <= 3) || f.steps.some(st => !st.eq || ![st.l, st.r].every(side => Array.isArray(side) && side.length === 2 && Number.isInteger(side[0]) && Number.isInteger(side[1]) && side[0] >= 0 && side[0] <= 3 && side[1] >= 0 && side[1] <= 12 && side[0] + side[1] > 0))) throw new Error(`${at}: θέλει 1–3 βήματα {eq, l:[x, n], r:[x, n]} με x ≤ 3 και n ≤ 12`);
    } else if (f.type === "line") {
      if (!(f.max > f.min)) throw new Error(`${at}: θέλει min < max`);
      for (const v of [...(f.points || []).map(p => p.x), ...(f.arrows || []).flatMap(a => [a.from, a.to])]) if (!(v >= f.min && v <= f.max)) throw new Error(`${at}: το ${v} είναι έξω από τον άξονα`);
    } else if (f.type === "forces") {
      if (!f.forces?.length || f.forces.some(g => !["up", "down", "left", "right"].includes(g.dir) || !(g.len > 0) || !g.label)) throw new Error(`${at}: κάθε δύναμη θέλει dir, len, label`);
    } else if (f.type === "compose") {
      if (!(f.a?.len > 0 && f.b?.len > 0 && f.a.label && f.b.label && f.r)) throw new Error(`${at}: θέλει a, b (len, label) και r`);
    } else if (f.type === "depth") {
      if (!(f.h > 0) || (f.points || []).some(p => !(p.h >= 0 && p.h <= f.h) || !p.label)) throw new Error(`${at}: θέλει h και σημεία με βάθος από 0 έως h`);
    } else if (f.type === "buoy") {
      if (!f.air || !f.water) throw new Error(`${at}: θέλει air και water`);
    } else if (f.type === "press") {
      if (!f.f1 || !f.f2) throw new Error(`${at}: θέλει f1 και f2`);
    } else if (f.type === "scales") {
      if (!f.rows?.length || f.rows.some(r => typeof r.c !== "number" || !r.label)) throw new Error(`${at}: κάθε γραμμή θέλει c (°C) και label`);
    } else if (f.type === "energy") {
      if (!f.cols?.length || f.cols.some(c => !c.label || !(("u" in c) || ("k" in c)) || [c.u, c.k].some(v => v !== undefined && !(v >= 0)))) throw new Error(`${at}: κάθε στήλη θέλει label και u ή k (≥ 0)`);
    } else if (f.type === "chain") {
      if (!(f.steps?.length >= 2)) throw new Error(`${at}: θέλει τουλάχιστον 2 βήματα`);
    } else if (f.type === "split") {
      if (!f.total || !f.parts?.length || f.parts.some(p => !(p.v > 0) || !p.label)) throw new Error(`${at}: θέλει total και μέρη με v > 0 και label`);
    } else if (f.type === "map") {
      usesMap = true;
      const m = europeMap(), views = ["europe", "balkans", "greece", "mediterranean"];
      if (f.view !== undefined && !views.includes(f.view) && !(Array.isArray(f.view) && f.view.length === 4 && f.view[0] < f.view[2] && f.view[1] < f.view[3])) throw new Error(`${at}: view θέλει ένα από ${views.join(", ")} ή [δ, ν, α, β] σε μοίρες`);
      for (const c of [...(f.hl || []).flatMap(g => g.c || []), ...(f.names || [])]) if (!m.countries[c]) throw new Error(`${at}: άγνωστη χώρα ${c} (κωδικοί ADM0_A3 του src/europe-map.json)`);
      for (const r of f.rivers || []) if (!m.rivers[r.r]) throw new Error(`${at}: άγνωστο ποτάμι ${r.r} (υπάρχουν: ${Object.keys(m.rivers).join(", ")})`);
      for (const p of f.points || []) if (!(p.lon >= m.box.w && p.lon <= m.box.e && p.lat >= m.box.s && p.lat <= m.box.n) || !p.label) throw new Error(`${at}: κάθε σημείο θέλει lon, lat μέσα στον χάρτη και label`);
    } else if (f.type !== "vessels") throw new Error(`${at}: άγνωστος τύπος ${f.type}`);
}
// Τα πεδία της κάρτας για τη ροή «μία ιδέα σε κάθε κάρτα»: think («Σκέψου πρώτα»), more (κι άλλα παραδείγματα), alt («Πες το μου αλλιώς»),
// και "topic" στις λυμένες και στις ερωτήσεις (σε ποια κάρτα ανήκουν)
// Η κάρτα της ξενάγησης (src/tour.js) μένει χωρίς «Σκέψου πρώτα», για να ταιριάζουν τα βήματά της
const TOUR_UNIT = "B/geography/0/2", TOUR_CARD = 3;
function checkCards(name, lesson) {
  const n = lesson.summary.length;
  lesson.summary.forEach((card, i) => {
    const at = `${name}: κάρτα ${i + 1}`;
    if (card.fig) checkFig(card.fig, `${at}, σχήμα`);
    if (card.hooks && (!Array.isArray(card.hooks) || !card.hooks.length || card.hooks.length > 3 || card.hooks.some(t => typeof t !== "string" || !t))) throw new Error(`${at}: το hooks θέλει 1-3 κείμενα (κόλπα για να θυμάσαι)`);
    if (card.check !== undefined && (typeof card.check !== "string" || !card.check)) throw new Error(`${at}: το check θέλει ένα κείμενο (τι να ρωτήσει τον καθηγητή)`);
    if (card.check && !card.def) throw new Error(`${at}: το check εμφανίζεται δίπλα στο def, άρα η κάρτα θέλει def`);
    if (card.hooks && !card.def) throw new Error(`${at}: τα hooks εμφανίζονται δίπλα στο def, άρα η κάρτα θέλει def`);
    // more: κείμενα, ή {s, opts, ok, r} για πρόβλεψη («τι γίνεται;» πριν από την απάντηση). Το πρώτο παράδειγμα (ex) είναι πάντα απλό κείμενο.
    if (card.ex !== undefined && typeof card.ex !== "string") throw new Error(`${at}: το ex (το πρώτο παράδειγμα) είναι πάντα κείμενο· η πρόβλεψη μπαίνει στο more`);
    if (card.more && (!Array.isArray(card.more) || card.more.some(t => typeof t === "string" ? !t : !t || typeof t !== "object"))) throw new Error(`${at}: το more θέλει λίστα με κείμενα ή προβλέψεις {s, r}`);
    const preds = (card.more || []).filter(t => typeof t === "object");
    preds.forEach(p => {
      if (typeof p.s !== "string" || !p.s || typeof p.r !== "string" || !p.r) throw new Error(`${at}: η πρόβλεψη στο more θέλει s (η κατάσταση) και r (τι γίνεται)`);
      if (p.opts !== undefined && (!Array.isArray(p.opts) || p.opts.length < 2 || p.opts.length > 3 || p.opts.some(t => typeof t !== "string" || !t) || new Set(p.opts).size !== p.opts.length)) throw new Error(`${at}: τα opts της πρόβλεψης θέλουν 2-3 διαφορετικά κείμενα`);
      if (p.ok !== undefined && !(p.opts && Number.isInteger(p.ok) && p.ok >= 0 && p.ok < p.opts.length)) throw new Error(`${at}: το ok της πρόβλεψης δείχνει σε επιλογή που δεν υπάρχει`);
    });
    if (preds.length > 1) throw new Error(`${at}: το πολύ μία πρόβλεψη σε κάθε κάρτα`);
    if (preds.length && [TOUR_UNIT, TOUR_UNIT.split("/").join("-") + ".json"].includes(name) && i === TOUR_CARD) throw new Error(`${at}: η κάρτα της ξενάγησης δεν παίρνει πρόβλεψη`);
    const th = card.think;
    if (th !== undefined) {
      if (!th || typeof th !== "object" || typeof th.q !== "string" || !th.q || typeof th.then !== "string" || !th.then) throw new Error(`${at}: το think θέλει q και then`);
      if (th.opts !== undefined && (!Array.isArray(th.opts) || th.opts.length < 2 || th.opts.length > 3 || th.opts.some(t => typeof t !== "string" || !t) || new Set(th.opts).size !== th.opts.length)) throw new Error(`${at}: τα opts του think θέλουν 2-3 διαφορετικά κείμενα`);
      if (th.ok !== undefined && !(th.opts && Number.isInteger(th.ok) && th.ok >= 0 && th.ok < th.opts.length)) throw new Error(`${at}: το ok του think δείχνει σε επιλογή που δεν υπάρχει`);
      if ([TOUR_UNIT, TOUR_UNIT.split("/").join("-") + ".json"].includes(name) && i === TOUR_CARD) throw new Error(`${at}: η κάρτα της ξενάγησης δεν παίρνει think`);
    }
    const a = card.alt;
    if (a) {
      if (!a.t) throw new Error(`${at}: το alt θέλει t (η άλλη ματιά)`);
      if (a.q && (!a.q.q || !a.q.c || a.q.w?.length !== 3 || !a.q.why || a.q.w.includes(a.q.c))) throw new Error(`${at}: η ερώτηση του alt θέλει q, c, 3 διαφορετικές λάθος απαντήσεις και why`);
    }
  });
  lesson.ex.forEach((x, i) => {
    if ("seq" in x && typeof x.seq !== "boolean") throw new Error(`${name}: η άσκηση ${i + 1}: το seq θέλει true ή false («Με τη σειρά» ναι ή όχι)`);
  });
  for (const [list, what] of [[lesson.quiz, "ερώτηση"], [lesson.ex, "άσκηση"]]) list.forEach((x, i) => {
    if (typeof x.topic === "number" && !(Number.isInteger(x.topic) && x.topic >= 0 && x.topic < n)) throw new Error(`${name}: η ${what} ${i + 1} δείχνει σε κάρτα ${x.topic} που δεν υπάρχει`);
  });
}
for (const [key, lesson] of Object.entries(officialContent)) {
  const [gradeId, subjectId, bookText, sectionText] = key.split("/");
  const grade = curriculum.grades.find(item => item.id === gradeId);
  const subject = grade?.subjects.find(item => item.id === subjectId);
  const section = subject?.books[Number(bookText)]?.sections[Number(sectionText)];
  if (!section) throw new Error(`official-lessons.json: άγνωστη διαδρομή ${key}`);
  if (lesson.editorialStatus === 'source-checked') {
    const review = lesson.sourceReview;
    if (!review || review.key !== key || review.sourceUrl !== section.url || lesson.sourceUrl !== section.url ||
        !/^https:\/\/www\.iep\.edu\.gr\//.test(review.guidanceUrl || '') ||
        !review.guidanceDocument || !/^[a-f0-9]{64}$/.test(review.sourceSha256 || '') ||
        !/^[a-f0-9]{64}$/.test(review.guidanceArchiveSha256 || '') ||
        !['core','modified'].includes(review.syllabusStatus) || !review.scopeNote || !lesson.reviewNote) {
      throw new Error(`${key}: ελλιπής ή λανθασμένη αντιστοίχιση επίσημης πηγής και ετήσιας ύλης`);
    }
  }
  for (const field of ["title", "summary", "vocab", "quiz", "exTitle", "ex"]) {
    if (!lesson[field]?.length) throw new Error(`official-lessons.json: ${key} θέλει ${field}`);
  }
  lesson.summary.forEach((card, index) => {
    for (const field of ["h", "t", "ex", "def"]) if (!card[field]) throw new Error(`${key}: η κάρτα ${index + 1} θέλει ${field}`);
  });
  checkCards(key, lesson);
  if (lesson.grammar) {
    if (!lesson.grammar.length) throw new Error(`${key}: το grammar δεν μπορεί να είναι κενό`);
    lesson.grammar.forEach((card, index) => {
      for (const field of ["h", "t", "ex", "def"]) if (!card[field]) throw new Error(`${key}: η κάρτα γραμματικής ${index + 1} θέλει ${field}`);
    });
  }
  lesson.quiz.forEach((question, index) => {
    if (!question.q || !question.c || question.w?.length !== 3 || !question.why) throw new Error(`${key}: η ερώτηση ${index + 1} θέλει q, c, 3 λάθος απαντήσεις και why`);
  });
  lesson.ex.forEach((exercise, index) => {
    if (!exercise.q || !exercise.ans || !exercise.steps?.length || ![1,2,3].includes(exercise.lvl)) throw new Error(`${key}: η άσκηση ${index + 1} δεν είναι πλήρης`);
  });
}
const { validateCurriculum } = require("./scripts/validate-curriculum");
validateCurriculum(curriculum);
// School structure is separate from the verified Gymnasium textbook import.
const schoolLevels = JSON.parse(fs.readFileSync(path.join(__dirname, 'src', 'school-levels.json'), 'utf8'));
const lyceumCatalogue = JSON.parse(fs.readFileSync(path.join(__dirname, 'src', 'lyceum-catalogue.json'), 'utf8'));
const {validateLyceum} = require('./scripts/validate-lyceum');
validateLyceum(lyceumCatalogue);
const gradeIds = new Set(curriculum.grades.map(grade => grade.id));
for (const grade of schoolLevels.grades) {
  if (!/^[A-Z]+-[ABC]$/.test(grade.id) || gradeIds.has(grade.id) || !grade.label || !Array.isArray(grade.subjects)) throw new Error(`Invalid school grade: ${grade.id}`);
  gradeIds.add(grade.id);
  curriculum.grades.push({...grade, ...lyceumCatalogue.grades.find(item => item.id === grade.id)});
}
const assignedGrades = new Set();
for (const level of schoolLevels.levels) {
  for (const id of level.grades) {
    const grade = curriculum.grades.find(grade => grade.id === id);
    if (!grade || assignedGrades.has(id) || (grade.level && grade.level !== level.id)) throw new Error(`Invalid school level assignment: ${id}`);
    grade.level = level.id;
    assignedGrades.add(id);
  }
}
if (assignedGrades.size !== gradeIds.size) throw new Error('Every grade needs a school level');
curriculum.levels = schoolLevels.levels;
const {createGuides,addExtraSubjects,packGuides} = require('./scripts/build-lesson-guides');
addExtraSubjects(curriculum);
// Τίτλοι και σειρά βιβλίων μόνο για την προβολή (shared-units.json → books). Οι δείκτες των βιβλίων μένουν ίδιοι.
if (fs.existsSync(sharedFile)) {
  for (const [scope, o] of Object.entries(JSON.parse(fs.readFileSync(sharedFile, "utf8")).books || {})) {
    if (scope.startsWith("_")) continue;
    const [gradeId, subjectId] = scope.split("/");
    const subject = curriculum.grades.find(item => item.id === gradeId)?.subjects.find(item => item.id === subjectId);
    if (!subject) throw new Error(`shared-units.json: άγνωστο μάθημα ${scope}`);
    for (const [id, title] of Object.entries(o.titles || {})) {
      const book = subject.books.find(item => item.id === id);
      if (!book) throw new Error(`shared-units.json: το ${scope} δεν έχει βιβλίο ${id}`);
      book.title = title;
    }
    if (o.order) {
      const first = o.order.map(id => { const i = subject.books.findIndex(item => item.id === id); if (i < 0) throw new Error(`shared-units.json: το ${scope} δεν έχει βιβλίο ${id}`); return i; });
      subject.bookOrder = [...first, ...subject.books.map((_, i) => i).filter(i => !first.includes(i))];
    }
  }
}

// Οι σελίδες των βιβλίων της Α΄ και της Β΄ (src/book-pages.json): ο τίτλος όπως στο βιβλίο, και ποιες δεν είναι μαθήματα.
// section.kind = "head" (επικεφαλίδα ενότητας) ή "info" (εξώφυλλο, περιεχόμενα, γλωσσάρι κ.λπ.)· book.reference για τα λεξικά.
// Ο ηλεκτρονικός πίνακας περιεχομένων γράφει συχνά λατινικά A, B, H, O αντί για ελληνικά: τα διορθώνουμε.
const LATIN_GREEK = { A:"Α", B:"Β", E:"Ε", H:"Η", I:"Ι", K:"Κ", M:"Μ", N:"Ν", O:"Ο", P:"Ρ", T:"Τ", X:"Χ", Y:"Υ", Z:"Ζ", o:"ο" };
const GREEK_CHAR = /[Ͱ-Ͽἀ-῿]/;
const greekFix = s => s.replace(/[ABEHIKMNOPTXYZo]/g, (ch, i) => {
  const prev = s[i - 1] || "", next = s[i + 1] || "", word = (s.slice(i).match(/^\S+/) || [""])[0];
  const greekNear = GREEK_CHAR.test(prev) || GREEK_CHAR.test(next) || /^\d/.test(next);
  const lone = word.length === 1 && (GREEK_CHAR.test(s.slice(i + 1).trim()[0] || "") || GREEK_CHAR.test(s.slice(0, i).trim().slice(-1)));
  return greekNear || lone ? LATIN_GREEK[ch] : ch;
}).replace(/(\S)s$/, "$1");
const pagesFile = path.join(__dirname, "src", "book-pages.json");
if (fs.existsSync(pagesFile)) {
  const P = JSON.parse(fs.readFileSync(pagesFile, "utf8")), info = new RegExp(P.info, "i");
  for (const key of [...Object.keys(P.titles), ...P.lesson]) if (!sectionAt(key)) throw new Error(`book-pages.json: άγνωστη σελίδα ${key}`);
  for (const grade of curriculum.grades.filter(item => item.id === "A" || item.id === "B")) for (const subject of grade.subjects) subject.books.forEach((book, bi) => {
    if (book.own || (grade.id === "A" && subject.id !== "translated")) return;
    const scope = `${grade.id}/${subject.id}/${bi}`, head = P.head[scope] && new RegExp(P.head[scope]);
    if (P.reference.includes(scope)) book.reference = true;
    book.sections.forEach((sec, si) => {
      const key = `${scope}/${si}`;
      sec.title = P.titles[key] || (["english", "french", "german", "italian"].includes(subject.id) ? sec.title : greekFix(sec.title));
      if (P.lesson.includes(key)) return;
      if (book.reference || si === 0 || info.test(sec.title)) sec.kind = "info";
      else if (head && head.test(sec.title)) { sec.kind = "head"; const t = sec.title.replace(/:\s*Ε(ισαγωγή)?\s*$/, ""); if (t !== sec.title) sec.head = t; }
    });
  });
}

require("./scripts/normalize-ancient-pages.cjs")(curriculum);
require("./scripts/normalize-biology-pages.cjs")(curriculum);
require("./scripts/normalize-math-pages.cjs")(curriculum);
require("./scripts/normalize-physics-pages.cjs")(curriculum);
require("./scripts/normalize-language-pages.cjs")(curriculum);
require("./scripts/normalize-translated-pages.cjs")(curriculum);

// Πίνακες γραμματικής (κλίσεις, συζυγίες). Στα κείμενα μια λέξη γίνεται «κουμπί» γραμματικής με {{τύπος|κλειδί}}.
const G = JSON.parse(fs.readFileSync(path.join(dir, "_grammar.json"), "utf8"));
for (const [k, g] of Object.entries(G)) {
  if (!g.lemma || !g.book) throw new Error(`_grammar.json: το "${k}" θέλει lemma και book`);
  if (!g.tenses && !(g.sg && g.pl)) throw new Error(`_grammar.json: το "${k}" θέλει tenses (ρήμα) ή sg/pl (όνομα)`);
  for (const t of g.tenses || []) for (const [m, f] of t.moods) if (f.length !== 6) throw new Error(`_grammar.json: ${k}, ${t.n}, ${m}: θέλει 6 πρόσωπα`);
  for (const n of ["sg", "pl"]) if (g[n] && g[n].length !== 5) throw new Error(`_grammar.json: ${k}.${n}: θέλει 5 πτώσεις`);
}

// Όροι γραμματικής και συντακτικού (content/_terms.json): κάθε όρος γίνεται κουμπί στο «λέξη λέξη» και στη σύνταξη.
const TERMS = JSON.parse(fs.readFileSync(path.join(dir, "_terms.json"), "utf8"));
for (const [k, t] of Object.entries(TERMS)) {
  if (!t.h || !t.t || !t.match?.length) throw new Error(`_terms.json: ο όρος "${k}" θέλει h, t και match`);
}

// Ο πίνακας περιεχομένων του βιβλίου των Αρχαίων (src/ancient-toc.json) και το "book" κάθε κάρτας: πού ανήκει στο βιβλίο,
// στη Γραμματική ή στο Συντακτικό. Έτσι η σελίδα της ενότητας και το «Φτιάξε το μάθημά σου» ακολουθούν το βιβλίο.
const ANCIENT_TOC = JSON.parse(fs.readFileSync(path.join(__dirname, "src", "ancient-toc.json"), "utf8"));
function checkBookLoc(f, at, locs, grade) {
  const t = ANCIENT_TOC[grade];
  if (!t) return;
  if (!Array.isArray(locs) || !locs.length) throw new Error(`${f}: ${at} θέλει "book": ["u:<ενότητα>:<τμήμα>" ή "g:<κεφάλαιο>" ή "y:<κεφάλαιο>"]`);
  for (const loc of locs) {
    const [k, a, b] = loc.split(":");
    const ok = k === "u" ? (t.units[a] || []).some(([c]) => c === b) : k === "g" ? !!sectionAt(`${grade}/ancient/${t.grammar}/${a}`) : k === "y" ? !!sectionAt(`${grade}/ancient/${t.syntax}/${a}`) : false;
    if (!ok) throw new Error(`${f}: ${at}: άγνωστη θέση βιβλίου «${loc}»`);
  }
}

const C = {};
for (const f of fs.readdirSync(dir).filter(f => f.endsWith(".json") && !f.startsWith("_")).sort()) {
  // Το όνομα του αρχείου είναι η ενότητα του βιβλίου: B-math-0-2.json -> "B/math/0/2"
  const key = f.replace(/\.json$/, "").split("-").join("/");
  const raw = fs.readFileSync(path.join(dir, f), "utf8");
  const data = JSON.parse(raw);
  // "also": άλλες ενότητες του ίδιου βιβλίου που καλύπτει η ίδια ενότητα (π.χ. η ραψωδία Α σε τρία κομμάτια)
  for (const k of [key, ...(data.also || [])]) {
    if (!sectionAt(k)) throw new Error(`${f}: άγνωστη ενότητα βιβλίου ${k}`);
    if (officialContent[k]) throw new Error(`${f}: το ${k} έχει ήδη περιεχόμενο στα official-lessons`);
  }
  for (const field of ["title", "exTitle", "summary", "quiz", "ex"]) {
    if (!(field in data)) throw new Error(`${f}: λείπει το πεδίο "${field}"`);
  }
  data.quiz.forEach((q, i) => {
    if (!q.q || !q.c || !Array.isArray(q.w) || q.w.length < 2) throw new Error(`${f}: η ερώτηση ${i + 1} θέλει q, c και τουλάχιστον 2 λάθος απαντήσεις στο w`);
    if (q.w.includes(q.c)) throw new Error(`${f}: στην ερώτηση ${i + 1} η σωστή απάντηση υπάρχει και στις λάθος`);
  });
  for (const [i, v] of (data.vocab || []).entries()) {
    if (!Array.isArray(v) || v.length !== 3) throw new Error(`${f}: η λέξη ${i + 1} του vocab θέλει [λέξη, σημασία, λέξεις των νέων ελληνικών]`);
  }
  data.ex.forEach((e, i) => {
    if ("topic" in e && !(e.topic >= 0 && e.topic < data.summary.length)) throw new Error(`${f}: η άσκηση ${i + 1} δείχνει σε θέμα ${e.topic} που δεν υπάρχει`);
    if (![1, 2, 3].includes(e.lvl)) throw new Error(`${f}: η άσκηση ${i + 1} θέλει "lvl": 1 (Εύκολη), 2 (Μέτρια) ή 3 (Δύσκολη)`);
  });
  checkCards(f, data);
  // Στα Αρχαία κάθε κάρτα έχει είδος, για το «Φτιάξε το μάθημά σου»: text, lex, gram, synt
  if (key.split("/")[1] === "ancient") data.summary.forEach((c, i) => {
    if (!["text", "lex", "gram", "synt"].includes(c.part)) throw new Error(`${f}: η κάρτα ${i + 1} («${c.h}») θέλει "part": text, lex, gram ή synt`);
    checkBookLoc(f, `η κάρτα ${i + 1} («${c.h}»)`, c.book, key[0]);
  });
  if (key.split("/")[1] === "ancient") for (const e of data.explain || []) checkBookLoc(f, `explain ${e.id}`, e.book, key[0]);
  // "text": το αρχαίο κείμενο σε κομμάτια, λέξη λέξη (#study/<κλειδί>/text). Κάθε λέξη του w πρέπει να υπάρχει στο κομμάτι.
  if (data.text) {
    if (!data.text.src || !data.text.parts?.length) throw new Error(`${f}: το text θέλει src και parts`);
    data.text.parts.forEach((p, i) => {
      if (!p.gr || !p.tr || !p.w?.length) throw new Error(`${f}: το κομμάτι ${i + 1} του text θέλει gr, w και tr`);
      const words = p.gr.normalize("NFC").split(/[\s,.;·:«»!?–\[\]…]+/);
      for (const [gr, mean] of p.w) {
        if (!mean) throw new Error(`${f}: text ${i + 1}: «${gr}» χωρίς σημασία`);
        for (const t of gr.normalize("NFC").split(/[\s,.;·:«»!?–\[\]…]+/).filter(Boolean)) if (!words.includes(t)) throw new Error(`${f}: text ${i + 1}: το «${t}» δεν είναι στο κομμάτι`);
      }
      // "syn": η σύνταξη του κομματιού, [ρόλος, λέξεις του κομματιού, εξήγηση]· ό,τι είναι σε παρένθεση εννοείται
      for (const [role, gr, note] of p.syn || []) {
        if (!role || !gr || !note) throw new Error(`${f}: text ${i + 1}: κάθε γραμμή του syn θέλει [ρόλος, λέξεις, εξήγηση]`);
        for (const t of gr.normalize("NFC").replace(/\([^)]*\)/g, " ").split(/[\s,.;·:«»!?–\[\]…\/]+/).filter(Boolean)) if (!words.includes(t)) throw new Error(`${f}: text ${i + 1}, syn: το «${t}» δεν είναι στο κομμάτι`);
      }
    });
  }
  for (const m of raw.matchAll(/\{\{[^|}]+\|([^}]+)\}\}/g)) {
    if (!G[m[1]]) throw new Error(`${f}: η λέξη γραμματικής "${m[0]}" δείχνει σε "${m[1]}", που δεν υπάρχει στο _grammar.json`);
  }
  // «Βήμα βήμα» (explain): εξηγήσεις γραμματικής, συντακτικού, λεξιλογικών και ρημάτων, και οι ερωτήσεις κατανόησης του κειμένου (text.tq).
  // Οι ερωτήσεις τους μπαίνουν στο τέλος του quiz με "xp" (δεν ανήκουν σε κάρτα)· το qi κρατά τις θέσεις τους.
  const addQs = (list, xp, at) => list.map((q, i) => {
    if (!q.q || !q.c || !Array.isArray(q.w) || q.w.length !== 3 || q.w.includes(q.c) || !q.why) throw new Error(`${f}: ${at}, ερώτηση ${i + 1}: θέλει q, c, 3 λάθος στο w και why`);
    data.quiz.push({ ...q, xp }); return data.quiz.length - 1;
  });
  for (const e of data.explain || []) {
    if (!e.id || !["lex", "gram", "synt", "verb"].includes(e.kind) || !e.h || !e.steps?.length || !e.quiz?.length) throw new Error(`${f}: explain «${e.id}» θέλει id, kind (lex/gram/synt/verb), h, steps και quiz`);
    if ((data.explain).filter(x => x.id === e.id).length > 1) throw new Error(`${f}: διπλό explain ${e.id}`);
    e.steps.forEach((st, i) => { if (!st.h || !(st.t || st.rows?.length)) throw new Error(`${f}: explain ${e.id}, βήμα ${i + 1}: θέλει h και t ή rows`); });
    e.qi = addQs(e.quiz, e.id, `explain ${e.id}`); delete e.quiz;
  }
  if (data.text?.tq) { data.text.tqi = addQs(data.text.tq, "tq", "text.tq"); delete data.text.tq; }
  C[key] = data;
}

require("./scripts/append-translated-analysis.cjs")(C, officialContent, JSON.parse(fs.readFileSync(path.join(__dirname,"src/translated-analysis.json"),"utf8")), sectionAt);

// Ο τίτλος κάθε ενότητας της Β΄ με κάρτες είναι ο τίτλος του βιβλίου. Σε σελίδες που δεν είναι μαθήματα δεν μπαίνει περιεχόμενο.

for (const [key, unit] of [...Object.entries(officialContent), ...Object.entries(C)]) {
  if (!key.startsWith("A/") && !key.startsWith("B/")) continue;
  const { section } = sectionAt(key);
  if (section.kind) throw new Error(`${key}: η σελίδα «${section.title}» είναι ${section.kind === "head" ? "επικεφαλίδα" : "σελίδα πληροφοριών"}, όχι μάθημα· δεν παίρνει κάρτες`);
  if (key.startsWith("A/") && !key.startsWith("A/translated/")) continue;
  if (officialContent[key] === unit) officialContent[key] = { ...unit, title: section.title }; else unit.title = section.title;
}

// Βοήθεια για τις ασκήσεις του βιβλίου (src/book-help-*.json): κλειδί ενότητας -> λίστα ασκήσεων.
// Κάθε άσκηση: ref (πού είναι στο βιβλίο), lvl, topic (θέμα της περίληψης), hints (βοήθειες {h,t} ή επιλογή {q,c,w[2],why}), result.
const bookHelp = {};
for (const file of fs.readdirSync(path.join(__dirname, "src")).filter(name => /^book-help-.+\.json$/.test(name)).sort()) {
  for (const [key, items] of Object.entries(JSON.parse(fs.readFileSync(path.join(__dirname, "src", file), "utf8")))) {
    const unit = C[key] || officialContent[key];
    if (!unit) throw new Error(`${file}: άγνωστη ενότητα ${key}`);
    if (bookHelp[key]) throw new Error(`${file}: διπλή ενότητα ${key}`);
    if (!items.length) throw new Error(`${file}: ${key} χωρίς ασκήσεις`);
    items.forEach((it, i) => {
      const at = `${file}: ${key}, άσκηση ${i + 1}`;
      if (!it.ref || !it.result) throw new Error(`${at} θέλει ref και result`);
      if (![1, 2, 3].includes(it.lvl)) throw new Error(`${at} θέλει lvl 1, 2 ή 3`);
      if (!(Number.isInteger(it.topic) && it.topic >= 0 && it.topic < unit.summary.length)) throw new Error(`${at}: το topic ${it.topic} δεν υπάρχει`);
      if (!Array.isArray(it.hints) || it.hints.length < 3) throw new Error(`${at} θέλει τουλάχιστον 3 βοήθειες`);
      if (!it.hints.some(h => h.q)) throw new Error(`${at} θέλει τουλάχιστον μία βοήθεια-επιλογή (q, c, w, why)`);
      it.hints.forEach((h, j) => {
        if (h.q ? !(h.c && h.why && Array.isArray(h.w) && h.w.length === 2 && !h.w.includes(h.c)) : !(h.h && h.t)) throw new Error(`${at}, βοήθεια ${j + 1}: θέλει h και t, ή q, c, 2 λάθος στο w και why`);
      });
    });
    bookHelp[key] = items;
  }
}

// Σελίδες για ένα διαγώνισμα (src/tests.json, #test/<id>): η ύλη του, ως ενότητες ή κάρτες ενοτήτων.
// Κάθε διαγώνισμα: id, g, sid, date, title, parts [{key, what, cards?}]. Χωρίς cards μετρά όλη η ενότητα.
const tests = JSON.parse(fs.readFileSync(path.join(__dirname, "src", "tests.json"), "utf8"));
tests.forEach(t => {
  const at = `tests.json: ${t.id}`;
  if (!t.id || !t.g || !t.sid || !/^\d{4}-\d\d-\d\d$/.test(t.date || "") || !t.title || !t.parts?.length) throw new Error(`${at} θέλει id, g, sid, date, title και parts`);
  if (tests.filter(x => x.id === t.id).length > 1) throw new Error(`${at}: διπλό id`);
  t.parts.forEach(p => {
    const unit = C[p.key] || officialContent[p.key];
    if (!unit || !p.key.startsWith(`${t.g}/${t.sid}/`)) throw new Error(`${at}: άγνωστη ενότητα ${p.key}`);
    if (!p.what) throw new Error(`${at}: ${p.key} θέλει what`);
    if (p.cards && !(p.cards.length && p.cards.every(i => Number.isInteger(i) && i >= 0 && i < unit.summary.length))) throw new Error(`${at}: ${p.key} έχει κάρτα που δεν υπάρχει`);
    if (p.cards && !unit.quiz.some(q => p.cards.includes(q.topic))) throw new Error(`${at}: ${p.key} χωρίς ερωτήσεις για τις κάρτες ${p.cards}`);
    for (const x of p.explain || []) if (!(unit.explain || []).some(e => e.id === x)) throw new Error(`${at}: ${p.key} δεν έχει explain ${x}`);
  });
});

const template = fs.readFileSync(path.join(__dirname, "src", "template.html"), "utf8");
for (const mark of ["/*__DATA__*/", "/*__GRAMMAR__*/", "/*__TERMS__*/", "/*__ANCIENT_TOC__*/", "/*__BOOK_HELP__*/", "/*__TESTS__*/", "/*__CATALOGUE_JS__*/", "/*__CATALOGUE_CSS__*/", "/*__PLAN_JS__*/", "/*__PLAN_CSS__*/", "/*__TOUR_JS__*/", "/*__TOUR_CSS__*/"]) {
  if (!template.includes(mark)) throw new Error(`Το template δεν έχει το ${mark}`);
}
const json = value => JSON.stringify(value).replace(/</g, "\\u003c");
const lessonGuides=createGuides(curriculum,C,officialContent,explanations,Object.fromEntries(Object.entries(C).flatMap(([key,c])=>(c.also||[]).map(a=>[a,key]))));
const catalogueJS = fs.readFileSync(path.join(__dirname,"src","catalogue.js"),"utf8")
  .replace("/*__CURRICULUM__*/", () => json(curriculum))
  .replace("/*__OFFICIAL_CONTENT__*/", () => json(officialContent))
  .replace("/*__EXPLANATIONS__*/", () => json(explanations))
  .replace("/*__LESSON_GUIDES__*/", () => json(packGuides(lessonGuides)))
  .replace("/*__EUROPE_MAP__*/", () => usesMap ? fs.readFileSync(path.join(__dirname, "src", "europe-map.json"), "utf8").trim() : "null");
const html = template.replace("/*__DATA__*/", () => json(C)).replace("/*__GRAMMAR__*/", () => json(G)).replace("/*__TERMS__*/", () => json(TERMS)).replace("/*__ANCIENT_TOC__*/", () => json(ANCIENT_TOC)).replace("/*__BOOK_HELP__*/", () => json(bookHelp)).replace("/*__TESTS__*/", () => json(tests))
  .replace("/*__CATALOGUE_JS__*/", () => catalogueJS)
  .replace("/*__CATALOGUE_CSS__*/", () => fs.readFileSync(path.join(__dirname,"src","catalogue.css"),"utf8"))
  .replace("/*__APP_CSS__*/", () => fs.readFileSync(path.join(__dirname,"src","app.css"),"utf8"))
  .replace("/*__APP_JS__*/", () => fs.readFileSync(path.join(__dirname,"src","app.js"),"utf8"))
  .replace("/*__PLAN_CSS__*/", () => fs.readFileSync(path.join(__dirname,"src","plan.css"),"utf8"))
  .replace("/*__PLAN_JS__*/", () => fs.readFileSync(path.join(__dirname,"src","plan.js"),"utf8"))
  .replace("/*__TOUR_CSS__*/", () => fs.readFileSync(path.join(__dirname,"src","tour.css"),"utf8"))
  .replace("/*__INTERFACE_CSS__*/", () => fs.readFileSync(path.join(__dirname,"src","interface.css"),"utf8"))
  .replace("/*__TOUR_JS__*/", () => fs.readFileSync(path.join(__dirname,"src","tour.js"),"utf8"));

// Έλεγχος ότι κάθε <script> της σελίδας είναι συντακτικά σωστό
for (const s of html.split("<script>").slice(1)) new Function(s.split("</script>")[0]);

fs.writeFileSync(path.join(__dirname, "index.html"), html);
console.log(`OK: ${Object.keys(officialContent).length + Object.keys(C).length} μαθήματα (${Object.keys(C).length} με κάρτες από το content/), ${Object.keys(G).length} πίνακες γραμματικής -> index.html (${html.length} bytes)`);
