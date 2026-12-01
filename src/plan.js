/* «Αύριο» (#tomorrow): το διάβασμα της επόμενης σχολικής μέρας.
   Τα μαθήματα βγαίνουν από το πρόγραμμα (diab-schedule) και από τις δικές σου αλλαγές (diab-plan):
   διάβασμα ή διαγώνισμα σε μια μέρα, ή «δεν το έχουμε». Ο μαθητής διαλέγει ενότητες (#plan/<μάθημα>)
   και κάθε ενότητα ανοίγει ως κάρτες (#study/<κλειδί>), μία ιδέα σε κάθε κάρτα, σε όλη την οθόνη (#study/<κλειδί>/c/<αριθμός>).
   Για διαγώνισμα υπάρχει ένας γύρος ερωτήσεων από όλες τις ενότητες (#prep/<μάθημα>).
   Όλα μένουν μόνο σε αυτή τη συσκευή. Χωρίς βαθμούς και χωρίς σύγκριση με άλλους. */
const PL = { sel:{}, add:null, u:{}, prep:null, mock:null, check:null, calDay:null, queue:[], fc:null, fromFeed:null, testFrom:null, run:null, build:null };
const WEEK = ["Κυριακή", "Δευτέρα", "Τρίτη", "Τετάρτη", "Πέμπτη", "Παρασκευή", "Σάββατο"];
const WEEK_ACC = ["την Κυριακή", "τη Δευτέρα", "την Τρίτη", "την Τετάρτη", "την Πέμπτη", "την Παρασκευή", "το Σάββατο"];
const MONTHS = ["Ιανουαρίου", "Φεβρουαρίου", "Μαρτίου", "Απριλίου", "Μαΐου", "Ιουνίου", "Ιουλίου", "Αυγούστου", "Σεπτεμβρίου", "Οκτωβρίου", "Νοεμβρίου", "Δεκεμβρίου"];
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dayAt = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const daysTo = s => Math.round((dayAt(s) - dayAt(ymd(new Date()))) / 864e5);
const dayName = s => { const d = dayAt(s); return `${WEEK[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const whenText = s => { const n = daysTo(s); return n <= 0 ? "σήμερα" : n === 1 ? "αύριο" : `σε ${n} μέρες`; };
function nextSchoolDay(){ const d = new Date(); do d.setDate(d.getDate() + 1); while(d.getDay() === 0 || d.getDay() === 6); return ymd(d); }

/* Οι αλλαγές στο πρόγραμμα: {kind:"study"|"test"|"skip", sid, date}. Όσες πέρασαν σβήνονται. */
function loadPlan(){
  const today = ymd(new Date()), list = store.get("diab-plan", []);
  return Array.isArray(list) ? list.filter(e => e && ["study", "test", "skip"].includes(e.kind) && gradeSubject(selectedGrade, e.sid) && /^\d{4}-\d\d-\d\d$/.test(e.date) && e.date >= today) : [];
}
const savePlan = list => store.set("diab-plan", list);
/* Τα μαθήματα μιας μέρας: από το πρόγραμμα, μαζί με τις προσθήκες, χωρίς όσα σημείωσες ότι δεν έχετε */
function dayPlan(date){
  const s = loadSchedule(), wd = dayAt(date).getDay(), plan = loadPlan().filter(e => e.date === date), fromWeek = [];
  if(s && s.g === selectedGrade && wd >= 1 && wd <= 5) s.d[wd - 1].forEach(v => { if(v && !v.startsWith("~") && !fromWeek.includes(v)) fromWeek.push(v); });
  const skip = plan.filter(e => e.kind === "skip").map(e => e.sid), ids = fromWeek.filter(id => !skip.includes(id));
  plan.filter(e => e.kind !== "skip").forEach(e => { if(!ids.includes(e.sid)) ids.push(e.sid); });
  return { ids, fromWeek, skipped:skip.filter(id => fromWeek.includes(id)), tests:plan.filter(e => e.kind === "test").map(e => e.sid) };
}

/* Οι ενότητες ενός μαθήματος με κάρτες και ερωτήσεις, ανά κεφάλαιο, με τη σειρά του βιβλίου */
let plGroups = null;
const groupsOf = () => plGroups && plGroups.g === selectedGrade ? plGroups.v : (plGroups = { g:selectedGrade, v:scopeGroups(selectedGrade) }).v;
const subjectGroup = sid => groupsOf().find(s => s.id === sid);
const unitsOf = sid => (subjectGroup(sid)?.chapters || []).flatMap(c => c.keys);
const lastUnit = sid => store.get("diab-last-unit", {})[sid];
function suggestUnit(sid){
  const keys = unitsOf(sid), i = keys.indexOf(lastUnit(sid));
  return i < 0 ? keys[0] : keys[i + 1] || keys[i];
}

const unitLabel = key => `${unitNum(key)}${unitTitle(key)}`;

function renderPlanRoute(p, parts){
  keyNav = null;
  if(p === "tomorrow") renderTomorrow();
  else if(p === "plan") renderChooser(parts[1]);
  else if(p === "study") renderStudy(parts.slice(1, 5).join("/"), parts.slice(5));
  else if(p === "prep") renderPrep(parts[1]);
  else if(p === "mock") renderMock(parts[1]);
  else if(p === "check") renderCheck(parts.slice(1, 5).join("/"));
  else if(p === "calendar") renderCalendar(parts[1]);
  else if(p === "day") renderDay(parts[1]);
  else if(p === "test") renderTest(parts[1], parts[2]);
  else if(p === "build") renderBuild(parts[1], parts[2]);
  else if(p === "les") renderLesson(parts[1], parts[2]);
}

/* «Μια ματιά πίσω»: 3 ερωτήσεις από μια ενότητα που διάβασες πριν από 2–10 μέρες (από το diab-days), όχι από μάθημα
   που έχεις αύριο. Πρώτα η παλαιότερη· όχι η ίδια δύο μέρες στη σειρά, αν υπάρχει άλλη. Η επιλογή της μέρας μένει στο
   diab-back ({date, key, done}), για να μην αλλάζει μέσα στη μέρα. Χωρίς βαθμό και χωρίς σερί. */
const daysAgo = date => Math.round((dayAt(ymd(new Date())) - dayAt(date)) / 864e5);
function lookBackFrom(key){ return Object.entries(store.get("diab-days", {})).filter(([d, m]) => /^\d{4}-\d\d-\d\d$/.test(d) && daysAgo(d) >= 2 && daysAgo(d) <= 10 && Object.values(m || {}).includes(key)).map(([d]) => d).sort()[0]; }
function pickLookBack(){
  const today = ymd(new Date()), y = new Date(); y.setDate(y.getDate() - 1);
  const saved = store.get("diab-back", null), back = saved && typeof saved.key === "string" && saved.key[0] === selectedGrade && unitData(saved.key) ? saved : null;
  if(back && back.date === today) return back;
  const next = dayPlan(nextSchoolDay()).ids;
  const fits = key => typeof key === "string" && key[0] === selectedGrade && unitData(key)?.quiz?.length >= 3 && Object.keys(cardMarks(key)).length > 0 && !next.includes(key.split("/")[1]);
  let list = [...new Set(Object.values(store.get("diab-days", {})).flatMap(m => Object.values(m || {})))].filter(k => fits(k) && lookBackFrom(k)).sort((a, b) => lookBackFrom(a).localeCompare(lookBackFrom(b)));
  if(back && back.date === ymd(y) && list.length > 1) list = list.filter(k => k !== back.key);
  if(!list.length) return null;
  const pick = { date:today, key:list[0], done:false };
  store.set("diab-back", pick);
  return pick;
}
/* Οι 3 ερωτήσεις: πρώτα όσες ανήκουν σε κάρτα ↻, μετά όσες βγήκαν λάθος, μετά τυχαίες */
function lookBackItems(key){
  const quiz = unitData(key).quiz, m = cardMarks(key), mis = store.get("diab-mistakes", {})[key] || [], pick = [];
  const add = list => list.forEach(oi => { if(pick.length < 3 && quiz[oi] && !pick.includes(oi)) pick.push(oi); });
  add(quiz.map((q, oi) => oi).filter(oi => Number.isInteger(quiz[oi].topic) && m[quiz[oi].topic] === 2));
  add(mis);
  add(shuffle(quiz.map((q, oi) => oi)));
  return pick.map(oi => ({key, oi}));
}
function lookBackHtml(){
  const lb = pickLookBack();
  if(!lb) return "";
  const key = lb.key, sid = key.split("/")[1], z = PL.back && PL.back.key === key && PL.back.date === lb.date ? PL.back : null;
  if(!z){
    if(lb.done) return "";
    const from = lookBackFrom(key), d = from ? dayAt(from) : null;
    if(d) d.setDate(d.getDate() - 1);
    const when = !d ? "πριν από λίγες μέρες" : d.getDay() === 0 || d.getDay() === 6 ? "το Σαββατοκύριακο" : WEEK_ACC[d.getDay()];
    return `<section class="sheet pl-back" aria-label="Μια ματιά πίσω"><span class="fc-k k-back">Μια ματιά πίσω</span>
      <a class="pl-row" href="#study/${key}">${subjectIcon(sid)}<span class="pl-t"><b>${unitLabel(key)}</b><small>Το διάβασες ${when}. 3 ερωτήσεις, ένα λεπτό.</small></span></a>
      <button class="btn" data-back-go>Πάμε</button></section>`;
  }
  if(z.fin) return `<section class="sheet pl-back" aria-label="Μια ματιά πίσω"><span class="fc-k k-back">Μια ματιά πίσω</span>
      <p class="pl-back-end">Αυτό ήταν για σήμερα.</p>
      ${z.wrong.length ? `<div class="fd-list">${z.wrong.map(t => `<a class="fd-row" href="#study/${key}/c/${t}"><span class="fd-num">${t + 1}</span><span class="pl-t"><b>Δες την κάρτα ${t + 1}</b><small>${cardTitle(key, deckOf(key)[t])}</small></span><span aria-hidden="true">›</span></a>`).join("")}</div>` : ""}
      <a class="btn ghost" href="#study/${key}">Δες την ενότητα ξανά</a></section>`;
  const q = z.z.qs[z.qi], p = z.z.picked[z.qi], has = p !== undefined;
  return `<section class="sheet pl-back" aria-label="Μια ματιά πίσω"><span class="fc-k k-back">Μια ματιά πίσω · ${z.qi + 1} από 3</span><small class="pl-back-u">${unitLabel(key)}</small>
    <h3 class="fc-qh">${rich(q.q)}</h3>
    ${q.opts.map((o, j) => `<button class="opt${!has ? "" : o.ok ? " right" + (j === p ? " picked" : "") : j === p ? " wrong picked" : " dim"}" data-back-opt="${j}"${has ? " disabled" : ""}><span class="l" aria-hidden="true">${has && o.ok ? "✓" : has && j === p ? "✕" : LETTERS[j]}</span><span>${plain(o.t)}</span></button>`).join("")}
    <div aria-live="polite">${has ? `<div class="why">${q.opts[p].ok ? `<b class="y">Σωστά</b>` : `<b class="n">Όχι ακριβώς</b>`}${rich(q.why)}</div>` : ""}</div>
    ${has ? `<button class="btn" data-back-next>${z.qi < z.z.qs.length - 1 ? "Επόμενη" : "Τέλος"}</button>` : ""}</section>`;
}
function bindLookBack(el){
  const go = $("[data-back-go]", el);
  if(go) go.onclick = () => { const lb = pickLookBack(); PL.back = { key:lb.key, date:lb.date, z:newQuiz(lookBackItems(lb.key), "back"), qi:0, wrong:[], fin:false }; renderTomorrow(); $(".pl-back .fc-qh").scrollIntoView({block:"nearest"}); };
  el.querySelectorAll("[data-back-opt]").forEach(b => b.onclick = () => {
    const z = PL.back, q = z.z.qs[z.qi], j = +b.dataset.backOpt, ok = q.opts[j].ok, t = unitData(z.key).quiz[q.oi].topic;
    z.z.picked[z.qi] = j; markAnswer(z.key, q.oi, ok);
    if(!ok && Number.isInteger(t) && t < deckOf(z.key).length && !z.wrong.includes(t)) z.wrong.push(t);
    if(z.qi === z.z.qs.length - 1) store.set("diab-back", { date:z.date, key:z.key, done:true });
    renderTomorrow();
    const w = $(".pl-back .why"); if(w) w.scrollIntoView({block:"nearest"});
  });
  const nx = $("[data-back-next]", el);
  if(nx) nx.onclick = () => { const z = PL.back; if(z.qi < z.z.qs.length - 1) z.qi++; else z.fin = true; renderTomorrow(); };
}

/* «Συνέχισε»: το τελευταίο μάθημα που άνοιξε ο μαθητής στον κατάλογο (diab-last-lesson), κάτω από τον τίτλο του «Αύριο» */
function resumeHtml(){
  const last = lastLesson();
  if(!last) return "";
  const sid = last.hash.split("/")[2];
  return `<a class="pl-row pl-resume" href="${esc(last.hash)}">${subjectIcon(sid)}<span class="pl-t"><small>Συνέχισε</small><b>${esc(last.title)}</b></span><span class="pl-go" aria-hidden="true">›</span></a>`;

}

/* Η αρχική: τι έχεις την επόμενη σχολική μέρα και ποια διαγωνίσματα έρχονται */
function renderTomorrow(){
  PL.testFrom = null; PL.run = null;
  const el = $("#plan"), date = nextSchoolDay(), wd = dayAt(date).getDay(), soon = daysTo(date) === 1, day = dayPlan(date), sched = loadSchedule();
  const tests = loadPlan().filter(e => e.kind === "test").sort((a, b) => a.date.localeCompare(b.date));
  const row = (sid, skip = true) => {
    const s = gradeSubject(selectedGrade, sid), keys = unitsOf(sid), sug = keys.length ? suggestUnit(sid) : null, test = day.tests.includes(sid);
    const sub = sug ? `${lastUnit(sid) ? "Συνέχεια" : "Ξεκίνα"}: ${unitLabel(sug)}` : "Άνοιξε το βιβλίο του μαθήματος";
    return `<li class="pl-item"><a class="pl-row" href="${keys.length ? "#plan/" + sid : courseHref(selectedGrade, sid)}">${subjectIcon(sid)}<span class="pl-t"><b>${esc(s.name)}${test ? ` <span class="pl-badge">Διαγώνισμα</span>` : ""}</b><small>${sub}</small></span><span class="pl-go" aria-hidden="true">${UI_ICONS.next}</span></a>${skip ? `<button class="pl-x" data-pl-skip="${sid}" aria-label="Δεν το έχουμε ${soon ? "αύριο" : WEEK_ACC[wd]}: ${esc(s.name)}">✕</button>` : ""}</li>`;

  };
  const n = day.ids.length;
  /* Χωρίς πρόγραμμα και χωρίς τίποτα για αύριο (π.χ. πρώτη επίσκεψη): τα μαθήματα της τάξης που έχουν κάρτες, με τη σειρά των βιβλίων */
  const first = !sched && !n, all = first ? groupsOf().map(g => g.id).filter(sid => unitsOf(sid).length) : [];
  const lead = n ? `Έχεις ${n === 1 ? "1 μάθημα" : n + " μαθήματα"}. Διάλεξε από πού θα ξεκινήσεις. Λίγο κάθε μέρα φτάνει.`
    : sched ? "Δεν έχεις μαθήματα στο πρόγραμμα για αυτή τη μέρα. Πρόσθεσε κάτι αν χρειάζεται." : "Διάλεξε ένα μάθημα και ξεκίνα. Αν γράψεις το πρόγραμμα της τάξης σου, εδώ θα βλέπεις κάθε μέρα τι έχεις.";
  const subjects = getGrade(selectedGrade).subjects.filter(s => !INFO_ONLY[s.id] || s.books.some(b => b.own));
  const form = !subjects.length ? `<p class="pnote">Τα μαθήματα της τάξης σου ετοιμάζονται. Μπορείς να γράψεις το πρόγραμμά σου με την επιλογή «Άλλο…».</p>` : PL.add ? `<form class="sheet pl-form" id="pl-form">
      <h3 class="pl-h">Κάτι άλλο</h3>
      <div class="seg" role="group" aria-label="Τι έχεις"><button type="button" data-pl-kind="study" aria-pressed="${PL.add.kind === "study"}">Διάβασμα</button><button type="button" data-pl-kind="test" aria-pressed="${PL.add.kind === "test"}">Διαγώνισμα</button></div>
      <label class="pl-field"><span>Μάθημα</span><select id="pl-sid">${subjects.map(s => `<option value="${s.id}"${s.id === PL.add.sid ? " selected" : ""}>${esc(s.name)}</option>`).join("")}</select></label>
      <label class="pl-field"><span>Πότε</span><input type="date" id="pl-date" min="${ymd(new Date())}" value="${PL.add.date}" required></label>
      <div class="row"><button class="btn" type="submit">Πρόσθεσε</button><button class="btn ghost" type="button" data-pl-cancel>Άκυρο</button></div>
    </form>` : `<button class="pl-add" data-pl-add>+ Προσθήκη μαθήματος ή διαγωνίσματος</button>`;
  const icon = (paths,cls='') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
  const bookIcon = icon('<path d="M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14"/>');
  el.innerHTML = `<div class="home-heading"><div><h2>Το διάβασμα, σε τάξη.</h2><p>Μικρά βήματα. Καθαρό μυαλό. Ο δικός σου ρυθμός.</p></div><span class="date-pill">${dayName(date)}</span></div>
    <div class="home-layout"><div class="home-main">
    <section class="home-focus"><span class="eyebrow">${soon ? 'Το πλάνο για αύριο' : 'Το επόμενο σχολικό σου βήμα'}</span>${icon('<path d="m12 3 2.6 5.3 5.9.9-4.3 4.2 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.2 5.9-.9Z"/>','focus-symbol')}
      <h3>${n ? 'Έτοιμος για ' + (soon?'αύριο;':WEEK_ACC[wd]+';') : sched ? 'Χώρος για μια ανάσα.' : 'Κάθε καλή αρχή<br>θέλει ένα πλάνο.'}</h3><p>${lead}</p>
      <a class="btn" href="${n ? (unitsOf(day.ids[0]).length ? '#plan/'+day.ids[0] : courseHref(selectedGrade,day.ids[0])) : sched ? '#class/'+selectedGrade : '#schedule'}">${n?'Ξεκίνα το διάβασμα':sched?'Βρες ένα μάθημα':'Φτιάξε το πρόγραμμά σου'}</a>
    </section>
    ${upcomingTests().map(t => `<ul class="pl-list"><li class="pl-item"><a class="pl-row" href="#test/${t.id}">${subjectIcon(t.sid)}<span class="pl-t"><b>${esc(gradeSubject(t.g, t.sid).name)} <span class="pl-badge">Διαγώνισμα</span></b><small>${esc(t.title)} · ${dayName(t.date)} · ${whenText(t.date)}</small></span><span class="pl-go" aria-hidden="true">›</span></a></li></ul>`).join("")}
    ${resumeHtml()}
    ${lookBackHtml()}
    <div class="home-section-head"><h3>${soon ? 'Τα μαθήματα για αύριο' : 'Τα επόμενα μαθήματα'}</h3><span>${n ? n+' μαθήματα' : 'Το δικό σου πλάνο'}</span></div>
    ${n ? `<ul class="pl-list">${day.ids.map(sid => row(sid)).join("")}</ul>` : `<div class="home-empty">${bookIcon}<h3>${sched?'Δεν έχεις προσθέσει μαθήματα.':'Τα μαθήματά σου θα εμφανίζονται εδώ.'}</h3><p>${sched?'Πρόσθεσε ένα μάθημα ή διάλεξε κάτι για επανάληψη.':'Συμπλήρωσε το εβδομαδιαίο πρόγραμμα ή πρόσθεσε ένα μάθημα παρακάτω.'}</p></div>`}
    ${all.length ? `<h3 class="pl-h">Μαθήματα της ${getGrade(selectedGrade).label.split(" ")[0]}</h3><ul class="pl-list">${all.map(sid => row(sid, false)).join("")}</ul>` : ""}

    ${day.skipped.length ? `<p class="pnote">Κρυμμένα για αυτή τη μέρα: ${day.skipped.map(id => esc(gradeSubject(selectedGrade, id).name)).join(", ")}. <button class="linkbtn" data-pl-unskip>Φέρ' τα πίσω</button></p>` : ""}
    ${form}
    </div><aside class="home-aside"><section class="aside-card"><h3>Συγκέντρωση για 25′</h3><p>Ένα μάθημα τη φορά. Βάλε χρονόμετρο και κράτα λίγο χρόνο για διάλειμμα.</p><a class="btn ghost" href="#timer">Άνοιγμα χρονομέτρου</a></section>
    <section class="aside-card"><h3>Με ένα πάτημα</h3><div class="quick-links"><a href="#class/${selectedGrade}">${bookIcon}Όλα τα μαθήματα</a><a href="#practice">${icon('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/>')}Δημιουργία quiz</a><a href="#calendar">${icon('<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4m8-4v4M4 10h16"/>')}Ημερολόγιο</a><a href="#schedule">${icon('<path d="M8 5h12M8 12h12M8 19h12M3 5h1M3 12h1M3 19h1"/>')}Το πρόγραμμά μου</a></div></section>
    ${tests.length ? `<section class="aside-card"><h3>Επόμενα διαγωνίσματα</h3><ul class="pl-list">${tests.map(e => {
      const s = gradeSubject(selectedGrade, e.sid), has = unitsOf(e.sid).length;
      return `<li class="pl-item"><a class="pl-row" href="${has ? "#plan/" + e.sid : courseHref(selectedGrade, e.sid)}">${subjectIcon(e.sid)}<span class="pl-t"><b>${esc(s.name)}</b><small>Διαγώνισμα · ${dayName(e.date)} · ${whenText(e.date)}</small></span><span class="pl-when">${Math.max(0, daysTo(e.date))}<small>${daysTo(e.date) === 1 ? "μέρα" : "μέρες"}</small></span></a><button class="pl-x" data-pl-del="${e.sid}|${e.date}" aria-label="Αφαίρεση του διαγωνίσματος: ${esc(s.name)}">✕</button></li>`;
    }).join("")}</ul></section>` : ""}
    <a class="btn ghost" href="#day">Η μέρα μου</a></aside></div><div class="home-footnote"><span>Το πλάνο σου αποθηκεύεται σε αυτή τη συσκευή.</span><button class="linkbtn" type="button" data-tour-start>Πώς λειτουργεί;</button></div>`;


  bindLookBack(el);
  const plan = loadPlan();
  el.querySelectorAll("[data-pl-skip]").forEach(b => b.onclick = () => {
    const sid = b.dataset.plSkip, rest = plan.filter(e => !(e.date === date && e.sid === sid && e.kind === "study"));
    if(day.fromWeek.includes(sid)) rest.push({kind:"skip", sid, date});
    savePlan(rest); renderTomorrow();
  });
  el.querySelectorAll("[data-pl-unskip]").forEach(b => b.onclick = () => { savePlan(plan.filter(e => !(e.date === date && e.kind === "skip"))); renderTomorrow(); });
  el.querySelectorAll("[data-pl-del]").forEach(b => b.onclick = () => { const [sid, d] = b.dataset.plDel.split("|"); savePlan(plan.filter(e => !(e.kind === "test" && e.sid === sid && e.date === d))); renderTomorrow(); });
  el.querySelectorAll("[data-pl-add]").forEach(b => b.onclick = () => { PL.add = { kind:"study", sid:(groupsOf()[0] || subjects[0]).id, date }; renderTomorrow(); $("#pl-sid").focus(); });
  el.querySelectorAll("[data-pl-cancel]").forEach(b => b.onclick = () => { PL.add = null; renderTomorrow(); });
  el.querySelectorAll("[data-pl-kind]").forEach(b => b.onclick = () => { PL.add.kind = b.dataset.plKind; PL.add.sid = $("#pl-sid").value; PL.add.date = $("#pl-date").value || date; renderTomorrow(); });
  const f = $("#pl-form", el);
  if(f) f.onsubmit = e => {
    e.preventDefault();
    const sid = $("#pl-sid").value, d = $("#pl-date").value;
    if(!/^\d{4}-\d\d-\d\d$/.test(d) || d < ymd(new Date())) return;
    const rest = plan.filter(x => !(x.sid === sid && x.date === d && (x.kind === PL.add.kind || x.kind === "skip")));
    rest.push({kind:PL.add.kind, sid, date:d}); savePlan(rest); PL.add = null; renderTomorrow();
  };
}

/* «Η μέρα μου» (#day, #day/tomorrow, #day/settings): πρόταση για τη μέρα, από τις ρυθμίσεις (diab-day), το πρόγραμμα και τα διαγωνίσματα.
   Είναι πρόταση, όχι υποχρέωση· όλα μένουν στη συσκευή. Η σελίδα δεν μετράει τίποτα (ούτε χρόνο οθόνης). */
const DAY_WEEK = ["Κυ", "Δε", "Τρ", "Τε", "Πε", "Πα", "Σα"];
/* Ύπνος ανά τάξη (AASM): η Α΄ είναι 12–13 ετών, η Β΄ 13–14 και η Γ΄ 14–15 (σχολικό έτος 2026–27) */
const SLEEP_RANGE = { A:[9, 10], B:[8, 10], C:[8, 10] };
const DAY_DEF = { wake:"07:00", sleep:9, screens:60, screenGoal:0, free:90, schoolStart:"08:15", schoolEnd:"14:00", acts:[] };
const tMin = s => { const m = /^(\d\d):(\d\d)$/.exec(s || ""); return m ? +m[1] * 60 + +m[2] : null; };
const tStr = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
const hrs = m => { const h = Math.floor(m / 60), r = m % 60; return h && r === 30 ? `${h}½ ${h === 1 ? "ώρα" : "ώρες"}` : !h ? `${m}΄` : !r ? `${h} ${h === 1 ? "ώρα" : "ώρες"}` : `${h} ${h === 1 ? "ώρα" : "ώρες"} ${r}΄`; };
function loadDay(){
  const o = Object.assign({}, DAY_DEF, store.get("diab-day", {}));
  if(tMin(o.wake) === null) o.wake = DAY_DEF.wake;
  if(![8, 8.5, 9, 9.5, 10].includes(o.sleep)) o.sleep = DAY_DEF.sleep;
  if(![30, 45, 60].includes(o.screens)) o.screens = DAY_DEF.screens;
  if(![0, 60, 90, 120].includes(o.screenGoal)) o.screenGoal = 0;
  if(![60, 90, 120].includes(o.free)) o.free = DAY_DEF.free;
  if(tMin(o.schoolStart) === null) o.schoolStart = DAY_DEF.schoolStart;
  if(tMin(o.schoolEnd) === null || tMin(o.schoolEnd) <= tMin(o.schoolStart)) o.schoolEnd = DAY_DEF.schoolEnd;
  o.acts = (Array.isArray(o.acts) ? o.acts : []).filter(a => a && typeof a.name === "string" && tMin(a.from) !== null && tMin(a.to) > tMin(a.from) &&
    (a.kind === "week" ? Array.isArray(a.days) && a.days.length : a.kind === "once" && /^\d{4}-\d\d-\d\d$/.test(a.date))).slice(0, 30);
  return o;
}
const saveDay = o => store.set("diab-day", o);
const actDays = days => days.length === 7 ? "Κάθε μέρα" : "Κάθε " + days.slice().sort((x, y) => (x || 7) - (y || 7)).map(d => WEEK[d]).join(", ");

/* Η επόμενη σχολική μέρα μετά από μια μέρα: γι' αυτήν διαβάζεις το απόγευμα */
function schoolDayAfter(date){ const d = dayAt(date); do d.setDate(d.getDate() + 1); while(d.getDay() === 0 || d.getDay() === 6); return ymd(d); }
/* Εκτίμηση διαβάσματος (περίπου): 15΄ για κάθε μάθημα με κάρτες, 10΄ για τα άλλα, +20΄ για κάθε διαγώνισμα στις επόμενες 4 μέρες */
function studyEstimate(date){
  const target = schoolDayAfter(date), day = dayPlan(target), sched = loadSchedule();
  const tests = loadPlan().filter(e => e.kind === "test" && e.date > date && Math.round((dayAt(e.date) - dayAt(date)) / 864e5) <= 4);
  const withCards = day.ids.filter(id => unitsOf(id).length), other = day.ids.filter(id => !unitsOf(id).length);
  const min = withCards.length * 15 + other.length * 10 + tests.length * 20;
  return { target, min:Math.round(min / 5) * 5, withCards, other, tests, sched:!!sched };
}
function studyWhy(e){
  const names = ids => ids.map(id => gradeSubject(selectedGrade, id).name).join(", ");
  const when = e.target === ymd(new Date(Date.now() + 864e5)) ? "Αύριο" : "Για " + WEEK_ACC[dayAt(e.target).getDay()];
  const parts = [];
  if(e.withCards.length) parts.push(`${e.withCards.length === 1 ? "1 μάθημα" : e.withCards.length + " μαθήματα"} με κάρτες (${esc(names(e.withCards))}), περίπου 15΄ το καθένα`);
  if(e.other.length) parts.push(`${esc(names(e.other))}, περίπου 10΄ ${e.other.length === 1 ? "" : "το καθένα"}`.trim());
  const tests = e.tests.map(t => `${esc(gradeSubject(selectedGrade, t.sid).name)} ${WEEK_ACC[dayAt(t.date).getDay()]}`);
  if(!e.sched && !e.tests.length) return `Γράψε το <a href="#schedule">πρόγραμμά σου</a> και εδώ θα βγαίνει πόσο διάβασμα θέλει η μέρα.`;
  if(!parts.length && !tests.length) return `${when} δεν έχεις μαθήματα στο πρόγραμμα, ούτε διαγώνισμα τις επόμενες μέρες.`;
  return `${when} έχεις ${parts.join(" και ") || "μόνο επανάληψη"}.${tests.length ? ` Έρχεται διαγώνισμα: ${tests.join(", ")} (+20΄${tests.length > 1 ? " για το καθένα" : ""}).` : ""} Είναι εκτίμηση: αν κάτι το ξέρεις ήδη, θέλει λιγότερο.`;
}

/* Τα κομμάτια της μέρας, με τη σειρά. Ό,τι έχει σταθερή ώρα (σχολείο, δραστηριότητες, ύπνος) μπαίνει πρώτο·
   το διάβασμα και ο ελεύθερος χρόνος μπαίνουν στα κενά που μένουν. */
function dayTimeline(date, o){
  const wd = dayAt(date).getDay(), school = wd >= 1 && wd <= 5, wake = tMin(o.wake);
  const bed = wake + 1440 - o.sleep * 60, off = bed - o.screens, rows = [], busy = [];
  rows.push({ at:wake, k:"wake", t:"Ξύπνημα", s:"" });
  /* Σαββατοκύριακο: οι προτάσεις αρχίζουν από τις 10:00, όχι αμέσως μετά το ξύπνημα */
  let after = school ? wake + 60 : Math.max(wake + 120, 600);
  if(school){
    const s = loadSchedule(), start = tMin(o.schoolStart), full = tMin(o.schoolEnd) - start;
    let n = 7;
    if(s && s.g === selectedGrade){ const d = s.d[wd - 1]; n = 0; d.forEach((v, h) => { if(v) n = h + 1; }); }
    const end = n ? start + Math.round(full * n / 7 / 5) * 5 : start;
    if(n){
      rows.push({ at:start, k:"school", t:`Σχολείο ως τις ${tStr(end)}`, s:s && s.g === selectedGrade ? `${n} ${n === 1 ? "ώρα" : "ώρες"}, από το πρόγραμμά σου${n < 7 ? " (η ώρα λήξης είναι περίπου)" : ""}` : "Γράψε το πρόγραμμά σου για να ξέρει η σελίδα πόσες ώρες έχεις" });
      busy.push([start, end]);
      rows.push({ at:end + 15, k:"rest", t:"Φαγητό και ξεκούραση", s:"" });
      busy.push([end, end + 90]);
      after = end + 90;
    }
  }
  o.acts.filter(a => a.kind === "week" ? a.days.includes(wd) : a.date === date).forEach(a => {
    const f = tMin(a.from), to = tMin(a.to);
    rows.push({ at:f, k:"act", t:`${esc(a.name)} ως τις ${a.to}`, s:a.kind === "week" ? actDays(a.days) : "Μία φορά" });
    busy.push([f, to]);
  });
  /* Τα κενά από το «after» ως τις οθόνες κλειστές */
  const gaps = () => {
    const b = busy.slice().sort((x, y) => x[0] - y[0]), out = [];
    let t = after;
    b.forEach(([f, to]) => { if(f > t) out.push([t, f]); t = Math.max(t, to); });
    if(off > t) out.push([t, off]);
    return out;
  };
  const place = (need, min) => { const g = gaps().find(([f, to]) => to - f >= need) || gaps().filter(([f, to]) => to - f >= min).sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))[0]; if(!g) return null; const len = Math.min(need, g[1] - g[0]); busy.push([g[0], g[0] + len]); return [g[0], len]; };
  const est = studyEstimate(date);
  if(est.min){
    const p = place(est.min, 20);
    const subj = [...est.tests.map(t => gradeSubject(selectedGrade, t.sid).name + " (διαγώνισμα)"), ...est.withCards.map(id => gradeSubject(selectedGrade, id).name), ...est.other.map(id => gradeSubject(selectedGrade, id).name)];
    const what = esc([...new Set(subj)].join(", "));
    if(p) rows.push({ at:p[0], k:"study", t:`Διάβασμα, περίπου ${hrs(p[1])}`, s:p[1] < est.min ? `${what} · χωράνε ${hrs(p[1])} από τα ${hrs(est.min)}: ίσως λίγο νωρίτερα ή σε δύο κομμάτια` : what, href:"#tomorrow" });
    else rows.push({ at:after, k:"study", t:`Διάβασμα, περίπου ${hrs(est.min)}`, s:`${what} · δεν βρέθηκε κενό στη μέρα σου` , href:"#tomorrow" });
  }
  const fr = place(o.free, 30);
  rows.push(fr ? { at:fr[0], k:"free", t:"Ελεύθερος χρόνος", s:`Ο στόχος σου: ${hrs(o.free)}${fr[1] < o.free ? ` · σήμερα χωράει ${hrs(fr[1])}` : ""}${o.screenGoal ? ` · παιχνίδι και βίντεο έως ${hrs(o.screenGoal)}` : ""}` }
    : { at:off - 30, k:"free", t:"Ελεύθερος χρόνος", s:`Η μέρα είναι γεμάτη. Κράτα λίγο χρόνο για σένα, έστω μισή ώρα.` });
  rows.push({ at:off, k:"off", t:"Οθόνες κλειστές", s:`Πρόταση: ${o.screens === 60 ? "μία ώρα" : o.screens + "΄"} χωρίς κινητό, τάμπλετ και υπολογιστή πριν τον ύπνο` });
  const [lo, hi] = SLEEP_RANGE[selectedGrade] || [8, 10];
  rows.push({ at:bed, k:"sleep", t:"Ύπνος", s:`${hrs(o.sleep * 60)} ως τις ${o.wake} · για την ${getGrade(selectedGrade).label} προτείνονται ${lo}–${hi} ώρες` });
  return { rows:rows.sort((a, b) => a.at - b.at), est };
}

function renderDay(sub){
  if(sub === "settings") return renderDaySettings();
  const el = $("#plan"), o = loadDay(), today = new Date(), tom = new Date(Date.now() + 864e5);
  const date = ymd(sub === "tomorrow" ? tom : today), { rows, est } = dayTimeline(date, o);
  el.innerHTML = `<div class="dm-top"><div><span class="ref">${dayName(date)}</span><h2 class="ct">Η μέρα μου</h2></div><a class="pl-round" href="#day/settings" aria-label="Ρυθμίσεις της μέρας"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg></a></div>
    <nav class="seg" aria-label="Ποια μέρα"><a href="#day"${sub === "tomorrow" ? "" : ` aria-current="page"`}>Σήμερα</a><a href="#day/tomorrow"${sub === "tomorrow" ? ` aria-current="page"` : ""}>Αύριο</a></nav>
    <div class="dm-sum">
      <div><small>Ύπνος</small><b>${hrs(o.sleep * 60)}</b><small>${tStr(tMin(o.wake) - o.sleep * 60)} → ${o.wake}</small></div>
      <div><small>Διάβασμα</small><b>${est.min ? "~" + hrs(est.min) : "—"}</b><small>εκτίμηση</small></div>
      <div><small>Ελεύθερο</small><b>${hrs(o.free)}</b><small>ο στόχος σου</small></div>
    </div>
    <ol class="dm-line">${rows.map(r => `<li class="dm-${r.k}"><span class="dm-at">${tStr(r.at)}</span><span class="dm-dot" aria-hidden="true"></span>${r.href ? `<a class="dm-box" href="${r.href}">` : `<div class="dm-box">`}<b>${r.t}</b>${r.s ? `<small>${r.s}</small>` : ""}${r.href ? "</a>" : "</div>"}</li>`).join("")}</ol>
    <div class="dm-why"><b>Πώς βγήκε η εκτίμηση για το διάβασμα</b><p>${studyWhy(est)}</p></div>
    <div class="row"><a class="btn ghost" href="#day/settings">Άλλαξε τη μέρα</a><a class="btn" href="#tomorrow">Στο διάβασμα</a></div>
    <p class="pnote center">Είναι πρόταση, όχι υποχρέωση. Μένει μόνο σε αυτή τη συσκευή.</p>`;
}

const DAY_FORM = { kind:"week", days:[], open:false, msg:"" };
function renderDaySettings(){
  const el = $("#plan"), o = loadDay(), [lo, hi] = SLEEP_RANGE[selectedGrade] || [8, 10];
  const pick = (name, list, cur, label) => `<div class="seg" role="group" aria-label="${label}">${list.map(([v, t]) => `<button type="button" data-dm-set="${name}" data-v="${v}" aria-pressed="${v === cur}">${t}</button>`).join("")}</div>`;
  const acts = o.acts.map((a, i) => `<li class="pl-item"><div class="pl-row dm-act ${a.kind}"><span class="pl-t"><b>${esc(a.name)}</b><small>${a.kind === "week" ? actDays(a.days) : dayName(a.date)} · ${a.from}–${a.to}</small></span><span class="dm-kind">${a.kind === "week" ? "Τακτική" : "Μία φορά"}</span></div><button class="pl-x" data-dm-del="${i}" aria-label="Αφαίρεση: ${esc(a.name)}">✕</button></li>`).join("");
  const f = DAY_FORM;
  const form = f.open ? `<form class="sheet pl-form" id="dm-form">
      <h3 class="pl-h">Νέα δραστηριότητα</h3>
      <label class="pl-field"><span>Τι είναι</span><input id="dm-name" maxlength="40" required placeholder="π.χ. Ποδόσφαιρο, Αγγλικά, πιάνο"></label>
      <div class="seg" role="group" aria-label="Πόσο συχνά"><button type="button" data-dm-kind="week" aria-pressed="${f.kind === "week"}">Κάθε εβδομάδα</button><button type="button" data-dm-kind="once" aria-pressed="${f.kind === "once"}">Μία φορά</button></div>
      ${f.kind === "week" ? `<fieldset class="dm-days"><legend>Ποιες μέρες</legend>${[1, 2, 3, 4, 5, 6, 0].map(d => `<label><input type="checkbox" value="${d}"${f.days.includes(d) ? " checked" : ""}><span>${DAY_WEEK[d]}</span></label>`).join("")}</fieldset>`
        : `<label class="pl-field"><span>Πότε</span><input type="date" id="dm-date" min="${ymd(new Date())}" value="${ymd(new Date())}" required></label>`}
      <div class="dm-two"><label class="pl-field"><span>Από</span><input type="time" id="dm-from" value="17:00" required></label><label class="pl-field"><span>Ως</span><input type="time" id="dm-to" value="18:30" required></label></div>
      ${f.msg ? `<p class="pnote dm-msg" role="alert">${f.msg}</p>` : ""}
      <div class="row"><button class="btn" type="submit">Πρόσθεσε</button><button class="btn ghost" type="button" data-dm-cancel>Άκυρο</button></div>
    </form>` : `<button class="pl-add" data-dm-add>+ Πρόσθεσε δραστηριότητα</button>`;
  el.innerHTML = `<a class="dm-back" href="#day">← Η μέρα μου</a>
    <h2 class="ct">Ρυθμίσεις της μέρας</h2>
    <section class="sheet dm-sec"><h3 class="pl-h">Ύπνος</h3>
      <p class="pnote">Για την ${getGrade(selectedGrade).label} (περίπου ${{A:"12–13", B:"13–14", C:"14–15"}[selectedGrade] || "13–15"} ετών) προτείνονται ${lo}–${hi} ώρες ύπνου.</p>
      <label class="pl-field"><span>Ξύπνημα</span><input type="time" id="dm-wake" value="${o.wake}"></label>
      <span class="dm-lab">Ώρες ύπνου</span>${pick("sleep", [[8, "8"], [8.5, "8½"], [9, "9"], [9.5, "9½"], [10, "10"]], o.sleep, "Ώρες ύπνου")}
      <p class="dm-note">Για να κοιμηθείς ${hrs(o.sleep * 60)} και να ξυπνήσεις στις ${o.wake}, πήγαινε για ύπνο στις <b>${tStr(tMin(o.wake) - o.sleep * 60)}</b>.</p></section>
    <section class="sheet dm-sec"><h3 class="pl-h">Σχολείο</h3>
      <div class="dm-two"><label class="pl-field"><span>Αρχίζει</span><input type="time" id="dm-s1" value="${o.schoolStart}"></label><label class="pl-field"><span>Τελειώνει (με 7 ώρες)</span><input type="time" id="dm-s2" value="${o.schoolEnd}"></label></div>
      <p class="pnote">Τις μέρες με λιγότερες ώρες, η σελίδα υπολογίζει περίπου πότε τελειώνει, από <a href="#schedule">το πρόγραμμά σου</a>.</p></section>
    <section class="sheet dm-sec"><h3 class="pl-h">Οθόνες πριν τον ύπνο</h3>
      <p class="pnote">Πόση ώρα πριν τον ύπνο κλείνεις κινητό, τάμπλετ και υπολογιστή.</p>
      ${pick("screens", [[30, "30΄"], [45, "45΄"], [60, "1 ώρα"]], o.screens, "Οθόνες κλειστές πριν τον ύπνο")}
      <span class="dm-lab">Παιχνίδι και βίντεο (αν θέλεις στόχο)</span>${pick("screenGoal", [[0, "Χωρίς"], [60, "1 ώρα"], [90, "1½"], [120, "2 ώρες"]], o.screenGoal, "Στόχος για παιχνίδι και βίντεο")}
      <p class="pnote">Η σελίδα δεν μετράει πόση ώρα είσαι στην οθόνη. Είναι μόνο ένας στόχος που βάζεις εσύ.</p></section>
    <section class="sheet dm-sec"><h3 class="pl-h">Ελεύθερος χρόνος</h3>
      ${pick("free", [[60, "1 ώρα"], [90, "1½ ώρα"], [120, "2 ώρες"]], o.free, "Στόχος ελεύθερου χρόνου")}</section>
    <h3 class="pl-h">Δραστηριότητες έξω από το σχολείο</h3>
    ${acts ? `<ul class="pl-list">${acts}</ul>` : `<p class="pnote">Ακόμα καμία. Πρόσθεσε π.χ. προπόνηση, φροντιστήριο ή ένα πάρτι.</p>`}
    ${form}
    <p class="pnote center">Όλα μένουν μόνο σε αυτή τη συσκευή.</p>`;
  const set = (k, v) => { const n = loadDay(); n[k] = v; saveDay(n); renderDaySettings(); };
  el.querySelectorAll("[data-dm-set]").forEach(b => b.onclick = () => set(b.dataset.dmSet, +b.dataset.v));
  const time = (id, k, ok = () => true) => { const i = $(id, el); if(i) i.onchange = () => { if(tMin(i.value) !== null && ok(i.value)) set(k, i.value); }; };
  time("#dm-wake", "wake");
  time("#dm-s1", "schoolStart", v => tMin(v) < tMin(loadDay().schoolEnd));
  time("#dm-s2", "schoolEnd", v => tMin(v) > tMin(loadDay().schoolStart));
  el.querySelectorAll("[data-dm-del]").forEach(b => b.onclick = () => { const n = loadDay(); n.acts.splice(+b.dataset.dmDel, 1); saveDay(n); renderDaySettings(); });
  el.querySelectorAll("[data-dm-add]").forEach(b => b.onclick = () => { Object.assign(DAY_FORM, { open:true, kind:"week", days:[], msg:"" }); renderDaySettings(); $("#dm-name").focus(); });
  el.querySelectorAll("[data-dm-cancel]").forEach(b => b.onclick = () => { DAY_FORM.open = false; renderDaySettings(); });
  el.querySelectorAll("[data-dm-kind]").forEach(b => b.onclick = () => { const name = $("#dm-name").value; DAY_FORM.kind = b.dataset.dmKind; DAY_FORM.msg = ""; renderDaySettings(); $("#dm-name").value = name; });
  const fm = $("#dm-form", el);
  if(fm) fm.onsubmit = e => {
    e.preventDefault();
    const name = $("#dm-name").value.trim().slice(0, 40), from = $("#dm-from").value, to = $("#dm-to").value;
    const a = { name, kind:DAY_FORM.kind, from, to };
    if(a.kind === "week") a.days = [...fm.querySelectorAll(".dm-days input:checked")].map(i => +i.value);
    else a.date = $("#dm-date").value;
    const msg = !name ? "Γράψε τι είναι." : tMin(from) === null || !(tMin(to) > tMin(from)) ? "Η ώρα που τελειώνει πρέπει να είναι μετά την ώρα που αρχίζει." : a.kind === "week" && !a.days.length ? "Διάλεξε τουλάχιστον μία μέρα." : a.kind === "once" && !/^\d{4}-\d\d-\d\d$/.test(a.date) ? "Διάλεξε μέρα." : "";
    if(msg){ DAY_FORM.msg = msg; DAY_FORM.days = a.days || []; renderDaySettings(); $("#dm-name").value = name; $("#dm-from").value = from; $("#dm-to").value = to; return; }
    const n = loadDay(), today = ymd(new Date());
    n.acts = n.acts.filter(x => x.kind === "week" || x.date >= today);
    n.acts.push(a); saveDay(n); DAY_FORM.open = false; renderDaySettings();
  };
}

/* «Τι κάνατε στην τάξη;»: ο μαθητής τσεκάρει μία ή περισσότερες ενότητες */
function renderChooser(sid){
  PL.testFrom = null; PL.run = null;
  const el = $("#plan"), g = subjectGroup(sid);
  if(!g){ location.replace(gradeSubject(selectedGrade, sid) ? courseHref(selectedGrade, sid) : "#tomorrow"); return; }
  const keys = unitsOf(sid), last = lastUnit(sid), sug = suggestUnit(sid), sel = PL.sel[sid] || (PL.sel[sid] = new Set([sug]));
  const test = loadPlan().filter(e => e.kind === "test" && e.sid === sid).sort((a, b) => a.date.localeCompare(b.date))[0];
  const note = last && keys.includes(last) ? `Την τελευταία φορά διάβασες: <b>${unitLabel(last)}</b>.${sug !== last ? ` Μάλλον τώρα είναι η <b>${unitLabel(sug)}</b>.` : ""}`
    : `Ξεκίνα από την <b>${unitLabel(sug)}</b> ή τσέκαρε ό,τι κάνατε στην τάξη.`;
  const n = sel.size, studyBtn = `<button class="btn${test ? " ghost" : ""}" data-pl-study${n ? "" : " disabled"}>${n > 1 ? `Διάβασμα για αύριο (${n} ενότητες)` : "Διάβασμα για αύριο"}</button>`;
  const prepBtn = `<button class="btn${test ? "" : " ghost"}" data-pl-prep${n ? "" : " disabled"}>Προετοιμασία για διαγώνισμα</button>`;
  el.innerHTML = `<a class="back" href="#tomorrow">${UI_ICONS.back}Αύριο</a>
    <div class="pl-head">${subjectIcon(sid)}<div><h2 class="ct">${esc(g.name)}</h2><p class="pl-sub">${test ? `Διαγώνισμα ${dayName(test.date)} · ${whenText(test.date)}` : "Τι κάνατε στην τάξη;"}</p></div></div>
    ${allItems(sid).length ? `<div class="sheet fd-list"><h3 class="pl-h">Τα μαθήματά σου</h3>${lessonsOf(sid).map(l => `<a class="fd-row" href="#les/${l.id}"><span class="pl-t"><b>${esc(l.name)}</b><small>${l.items.length} κομμάτια</small></span><span aria-hidden="true">›</span></a>`).join("")}<a class="btn${lessonsOf(sid).length ? " ghost" : ""}" href="#build/${sid}">+ Φτιάξε το μάθημά σου</a><p class="pnote">Διάλεξε κείμενο, λεξιλογικά, γραμματική και συντακτικό από όποια ενότητα, όπως τα κάνατε στην τάξη.</p></div>` : ""}
    ${upcomingTests().filter(t => t.sid === sid).map(t => `<a class="pl-note" href="#test/${t.id}">Για το <b>${esc(t.title.toLowerCase())}</b> (${dayName(t.date)}) υπάρχει έτοιμη σελίδα με την ύλη του →</a>`).join("")}
    <p class="pl-note">${note}</p>
    ${g.chapters.map(c => `<details class="pl-chap"${c.keys.some(k => sel.has(k) || k === sug) || g.chapters.length === 1 ? " open" : ""}><summary><span>${esc(c.name)}</span><small>${c.keys.length}</small></summary>
      ${c.keys.map(k => { const on = sel.has(k), pr = cardProgress(k); return `<label class="pl-unit${on ? " on" : ""}"><input type="checkbox" data-pk="${k}"${on ? " checked" : ""}><span class="pl-ut">${unitLabel(k)}</span>${k === sug && !pr.seen && scoreOf(k) === null ? `<span class="pl-sug">Πρόταση</span>` : ""}${scoreOf(k) !== null || pr.seen ? unitRing(k, 28) : ""}</label>`; }).join("")}
    </details>`).join("")}
    <div class="pl-actions">${test ? prepBtn + studyBtn : studyBtn + prepBtn}<button class="btn ghost" data-pl-mock${n ? "" : " disabled"}>Δοκιμαστικό διαγώνισμα</button><p class="pnote center" id="pl-count">${n ? "" : "Διάλεξε τουλάχιστον μία ενότητα."}</p></div>`;
  el.querySelectorAll("[data-pk]").forEach(x => x.onchange = () => {
    x.checked ? sel.add(x.dataset.pk) : sel.delete(x.dataset.pk);
    x.closest(".pl-unit").classList.toggle("on", x.checked);
    const m = sel.size, sb = $("[data-pl-study]", el), pb = $("[data-pl-prep]", el);
    sb.disabled = pb.disabled = $("[data-pl-mock]", el).disabled = !m;
    sb.textContent = m > 1 ? `Διάβασμα για αύριο (${m} ενότητες)` : "Διάβασμα για αύριο";
    $("#pl-count", el).textContent = m ? "" : "Διάλεξε τουλάχιστον μία ενότητα.";
  });
  const chosen = () => keys.filter(k => sel.has(k));
  $("[data-pl-study]", el).onclick = () => { PL.queue = chosen(); if(PL.queue.length) location.hash = "#study/" + PL.queue[0]; };
  $("[data-pl-prep]", el).onclick = () => { if(chosen().length){ PL.prep = null; location.hash = "#prep/" + sid; } };
  $("[data-pl-mock]", el).onclick = () => { if(chosen().length){ PL.mock = null; location.hash = "#mock/" + sid; } };
}

/* Η ενότητα ως κάρτες (#study/<κλειδί>): κάθε θέμα της περίληψης είναι μία ιδέα με τα δικά της μέρη.
   Σκέψου πρώτα (think, προαιρετικό: μια ερώτηση πριν από την ιδέα, χωρίς σωστό/λάθος και χωρίς να μετράει), Η ιδέα (t), Στη ζωή (ex και more), Στο σχήμα (fig), Δοκίμασε (οι λυμένες με "topic" σε αυτή την κάρτα),
   Το κατάλαβες; (οι ερωτήσεις με "topic"), Για το διαγώνισμα (def). Μια κάρτα δείχνει μόνο τα μέρη που έχει.
   Όταν μια ερώτηση βγει λάθος, το «Πες το μου αλλιώς» (alt) δίνει άλλη ματιά, το συχνό λάθος και μια νέα ερώτηση.
   Λυμένες και ερωτήσεις χωρίς "topic" μπαίνουν σε μια τελευταία κάρτα «Όλη η ενότητα».
   Κατάσταση ανά κάρτα (diab-cards): 1 = το κατάλαβες, 2 = θέλει μια ματιά ακόμα. */
/* Οδηγίες για πλήκτρα μόνο όπου υπάρχει πληκτρολόγιο και ποντίκι. Στην αφή μια φορά ανά επίσκεψη «Σύρε…»,
   στην πρώτη κάρτα που ανοίγει· φεύγει με το πρώτο σύρσιμο ή την πρώτη αλλαγή μέρους. Δεν αποθηκεύεται τίποτα. */
const HAS_KEYS = matchMedia("(hover:hover) and (pointer:fine)").matches;
function touchHint(flag, at, text){
  if(HAS_KEYS) return "";
  if(PL[flag] === undefined) PL[flag] = at;
  return PL[flag] === at ? `<p class="fc-hint">${text}</p>` : "";
}
const PART_NAME = {think:"Σκέψου πρώτα", idea:"Εξήγηση", life:"Παράδειγμα", fig:"Σχήμα", try:"Άσκηση", check:"Ερώτηση", def:"Να θυμάσαι", voc:"Λεξιλόγιο"};

const deckCache = {};
function deckOf(key){
  if(deckCache[key]) return deckCache[key];
  const u = unitData(key), n = u.summary.length, has = x => Number.isInteger(x.topic) && x.topic >= 0 && x.topic < n;
  const byLvl = list => list.sort((a, b) => u.ex[a].lvl - u.ex[b].lvl || a - b);
  const cards = u.summary.map((b, i) => {
    const ex = byLvl(u.ex.map((e, j) => j).filter(j => has(u.ex[j]) && u.ex[j].topic === i)), qs = u.quiz.map((q, j) => j).filter(j => has(u.quiz[j]) && u.quiz[j].topic === i);
    const parts = [b.think && "think", "idea", (b.ex || b.more?.length) && "life", b.fig && "fig", ex.length && "try", qs.length && "check", b.def && "def"].filter(Boolean);
    return {b, ex, qs, parts};
  });
  if(u.vocab?.length) cards.push({voc:true, ex:[], qs:[], parts:["voc"]});
  const ex = byLvl(u.ex.map((e, j) => j).filter(j => !has(u.ex[j]))), qs = u.quiz.map((q, j) => j).filter(j => !has(u.quiz[j]) && !u.quiz[j].xp);
  if(ex.length || qs.length) cards.push({all:true, ex, qs, parts:[ex.length && "try", qs.length && "check"].filter(Boolean)});
  return deckCache[key] = cards;
}
/* «Κόλπο για να θυμάσαι»: τα έτοιμα κόλπα της κάρτας (hooks) και όσα γράφει ο μαθητής. Καρφιτσώνει όσα τον βοηθούν.
   Μένουν μόνο σε αυτή τη συσκευή (diab-hooks), ανά ενότητα και τίτλο κάρτας: { pin:[θέσεις έτοιμων], own:[{t, pin}] }. */
const PIN_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6l-1 6 3 3v2h-4v6l-1 1-1-1v-6H7v-2l3-3z"/></svg>`;
const hookSaved = (key, h) => (store.get("diab-hooks", {})[key] || {})[h] || { pin:[], own:[] };
function saveHooks(key, h, v){
  const all = store.get("diab-hooks", {}), u = all[key] || (all[key] = {});
  if(v.pin.length || v.own.length) u[h] = v; else delete u[h];
  if(!Object.keys(u).length) delete all[key];
  store.set("diab-hooks", all);
}
function hookList(key, b){
  const v = hookSaved(key, b.h);
  const list = [...(b.hooks || []).map((t, j) => ({t, id:"b" + j, pin:v.pin.includes(j)})), ...v.own.map((o, j) => ({t:esc(o.t), own:true, id:"o" + j, pin:!!o.pin}))];
  return [...list.filter(x => x.pin), ...list.filter(x => !x.pin)];
}
const cardTitle = (key, c) => c.b ? (C[key] ? c.b.h : esc(c.b.h)) : c.voc ? "Λεξιλόγιο" : "Τελική εξάσκηση";
const cardMarks = key => store.get("diab-cards", {})[key] || {};
function markCard(key, i, v){ const all = store.get("diab-cards", {}), m = all[key] || (all[key] = {}); if(m[i] !== v){ m[i] = v; store.set("diab-cards", all); } }
function cardProgress(key){ const m = cardMarks(key), n = deckOf(key).length; return { n, ok:Object.keys(m).filter(i => i < n && m[i] === 1).length, seen:Object.keys(m).filter(i => i < n).length }; }
/* Η κατάσταση της ενότητας σε αυτή την επίσκεψη: μέρος ανά κάρτα, παραδείγματα και βοήθειες που άνοιξαν, απαντήσεις */
function savedCardPosition(key){
  const value=store.get('diab-card-position',{})[key], deck=deckOf(key);
  return value&&Number.isInteger(value.card)&&deck[value.card]&&Number.isInteger(value.part)&&
    value.part>=0&&value.part<deck[value.card].parts.length ? {...value,page:Number.isInteger(value.page)&&value.page>=0?value.page:0} : null;
}
function saveCardPosition(key,card,part,page=0){
  const all=store.get('diab-card-position',{});all[key]={card,part,page};store.set('diab-card-position',all);
}
const unitState = key => {
  if(!PL.u[key]){
    const saved=savedCardPosition(key);
    PL.u[key]={part:saved?{[saved.card]:saved.part}:{},pg:saved?{[saved.card+':'+deckOf(key)[saved.card].parts[saved.part]]:saved.page||0}:{},life:{},ti:{},hints:{},ans:{},quiz:{},alt:{},think:{},pred:{},mode:{},step:{},seq:{},review:null,anim:""};
  }
  return PL.u[key];
};
/* «Δοκίμασε» σε τρεις τρόπους: «Δες πώς» (η λύση βήμα βήμα), «Με τη σειρά» (ο μαθητής βάζει τα βήματα στη σειρά)
   και «Μόνος σου» (στο τετράδιο, με βοήθειες). Η πρώτη άσκηση της κάρτας ανοίγει στο «Δες πώς», η δεύτερη στο «Με τη σειρά»
   όπου γίνεται, οι επόμενες στο «Μόνος σου». Η σειρά γίνεται με 3+ βήματα, στα Μαθηματικά και στη Φυσική ή με "seq": true. */
const canOrder = (key, e) => e.steps.length >= 3 && (e.seq === true || (e.seq !== false && ["math", "physics"].includes(key.split("/")[1])));
function defaultMode(key, k, e){
  if(k === 0) return "worked";
  if(k === 1 && canOrder(key, e)) return "ordered";
  return "own";
}


function renderStudy(key, parts){
  if(ALIAS[key]){ location.replace("#study/" + ALIAS[key]); return; }
  const u = unitData(key);
  if(!u || !u.quiz?.length || !SHOWN_GRADES.includes(key.split('/')[0])){ location.replace("#tomorrow"); return; }
  const sid = key.split("/")[1], last = store.get("diab-last-unit", {});
  if(last[sid] !== key){ last[sid] = key; store.set("diab-last-unit", last); }
  noteDay(key);
  const n = deckOf(key).length;
  if(parts[0] === "c" && +parts[1] >= 0 && +parts[1] < n) cardView(key, +parts[1]);
  else if(parts[0] === "end") unitEnd(key);
  else if(parts[0] === "recall") unitRecall(key, parts[1]);
  else if(parts[0] === "text" && u.text) textView(key, parts[1]);
  else if(parts[0] === "x" && (u.explain || []).some(e => e.id === parts[1])) stepView(key, parts[1], parts[2]);
  else if(parts[0] === "tq" && u.text?.tqi) stepView(key, "tq", parts[1]);
  else if(parts.length) location.replace("#study/" + key);
  else unitFeed(key);
}

/* Η ενότητα ως feed: οι κάρτες σε πλακίδια. Πάτημα = η κάρτα σε όλη την οθόνη. */
function unitFeed(key){
  const el = $("#plan"), sid = key.split("/")[1], deck = deckOf(key), m = cardMarks(key), p = cardProgress(key), s = unitState(key);
  s.review = null;
  const now = deck.findIndex((c, i) => m[i] !== 1), resume=savedCardPosition(key), start=resume?resume.card:now<0?0:now, T = t => unitText(key, t);
  const meta = c => [c.parts.includes("fig") && "Σχήμα", c.ex.length && (c.ex.length === 1 ? "1 άσκηση" : c.ex.length + " ασκήσεις"), c.qs.length && (c.qs.length === 1 ? "1 ερώτηση" : c.qs.length + " ερωτήσεις")].filter(Boolean).join(" · ");
  const oldFeed = () => `${unitData(key).text || unitData(key).explain ? `<ul class="pl-list">${unitData(key).text ? `<li class="pl-item"><a class="pl-row" href="#study/${key}/text">${subjectIcon(sid)}<span class="pl-t"><b>Το κείμενο, λέξη λέξη</b><small>${unitData(key).text.parts.length} κομμάτια, με τη μετάφραση</small></span><span class="pl-go" aria-hidden="true">›</span></a></li>` : ""}${unitData(key).text?.tqi ? `<li class="pl-item"><a class="pl-row" href="#study/${key}/tq/0">${subjectIcon(sid)}<span class="pl-t"><b>Κατάλαβες το κείμενο;</b><small>${unitData(key).text.tqi.length} ερωτήσεις κατανόησης</small></span><span class="pl-go" aria-hidden="true">›</span></a></li>` : ""}${(unitData(key).explain || []).map(e => `<li class="pl-item"><a class="pl-row" href="#study/${key}/x/${e.id}">${subjectIcon(sid)}<span class="pl-t"><b>${esc(e.h)}</b><small>${KIND_NAME[e.kind]} · βήμα βήμα, ${e.steps.length} οθόνες και ${e.qi.length} ερωτήσεις</small></span><span class="pl-go" aria-hidden="true">›</span></a></li>`).join("")}</ul>` : ""}
    <div class="fd-grid">${deck.map((c, i) => {
      const st = m[i] === 1 ? `<span class="fd-st ok" aria-label="Το κατάλαβες">✓</span>` : m[i] === 2 ? `<span class="fd-st again" aria-label="Θέλει μια ματιά ακόμα">↻</span>` : "";
      const teaser = c.b ? (c.b.think ? `<span class="fd-t fd-q">${C[key] ? strip(c.b.think.q) : esc(c.b.think.q)}</span>` : c.b.f ? `<span class="fd-f">${c.b.f}</span>` : `<span class="fd-t">${C[key] ? strip(c.b.t) : esc(c.b.t)}</span>`) : `<span class="fd-t">${c.voc ? "Οι λέξεις της ενότητας" : "Ασκήσεις και ερωτήσεις από όλη την ενότητα"}</span>`;
      return `<a class="fd-tile${i === now ? " now" : ""}${c.b && c.b.warn ? " warn" : ""}" href="#study/${key}/c/${i}" data-reader-start="${i}"><span class="fd-h"><span class="fd-n">${i + 1}${i === now ? " · Εδώ είσαι" : c.b && c.b.warn ? " · Προσοχή" : ""}</span>${st}</span>${teaser}<b>${cardTitle(key, c)}</b>${meta(c) ? `<small>${meta(c)}</small>` : ""}</a>`;
    }).join("")}<a class="fd-tile fd-end" href="#study/${key}/end"><span class="fd-h"><span class="fd-n">Τέλος</span></span><b>Τι κατάλαβα και τι θέλει μια ματιά ακόμα</b></a></div>`;
  const test = PL.testFrom && testOf(PL.testFrom);
  el.innerHTML = `<a class="back" href="${test ? "#test/" + test.id : unitsOf(sid).length ? "#plan/" + sid : "#tomorrow"}">${UI_ICONS.back}${test ? esc(test.title) : unitName(key)}</a>
    <div class="pl-title"><span class="ref">${unitName(key)}${unitNum(key) ? " · " + unitNum(key).replace(" · ", "") : ""}</span><h2 class="ct">${unitTitle(key)}</h2></div>
    ${unitStatus(key, p)}
    <div class="fd-prog"><div class="bar" role="img" aria-label="${p.ok} από ${p.n} κάρτες"><i style="width:${Math.round(p.ok / p.n * 100)}%"></i></div><span>${p.ok} από ${p.n} τα κατάλαβες</span></div>
    ${unitNo(key) ? tocFeedHtml(key, now) : oldFeed()}
    <a class="btn" href="#study/${key}/c/${start}"${resume?'':` data-reader-start="${start}"`}>${now < 0 ? "Ξανά από την αρχή" : now === 0 && !p.seen ? "Ξεκίνα" : `Συνέχισε από την κάρτα ${now + 1}`}</a>

    ${bookButton(key)}
    <p class="pnote center">Πάτα μια κάρτα για να ανοίξει σε όλη την οθόνη. <a href="${unitHref(key)}">Όλη η ενότητα σε μία σελίδα</a></p>`;
  bindBookButton(el, key);
  bindUnitStatus(el, key);
  el.querySelectorAll('[data-reader-start]').forEach(a=>a.onclick=()=>{
    const i=+a.dataset.readerStart;s.part[i]=0;
    if(s.pg)delete s.pg[i+':'+deck[i].parts[0]];
    if(s.alt[i])s.alt[i].open=false;
  });
  PL.fromFeed = key;
}

/* Η σελίδα μιας ενότητας των Αρχαίων με τη σειρά του πίνακα περιεχομένων του βιβλίου: σε κάθε τμήμα (Α. Κείμενο, Β1., Β2., Γ1., Γ2.)
   ό,τι έχουμε γι' αυτό, από οποιοδήποτε αρχείο (π.χ. η απρόσωπη σύνταξη, που την έχουμε γράψει στην Ενότητα 3, μπαίνει στο Γ2 της 5).
   Στο τέλος, όσες κάρτες αυτής της ενότητας ανήκουν σε άλλο σημείο του βιβλίου ή στη Γραμματική και στο Συντακτικό. */
function tileHtml(k, i, here){
  const deck = deckOf(k), c = deck[i], m = cardMarks(k);
  const meta = [c.parts.includes("fig") && "Σχήμα", c.ex.length && (c.ex.length === 1 ? "1 άσκηση" : c.ex.length + " ασκήσεις"), c.qs.length && (c.qs.length === 1 ? "1 ερώτηση" : c.qs.length + " ερωτήσεις")].filter(Boolean).join(" · ");
  const st = m[i] === 1 ? `<span class="fd-st ok" aria-label="Το κατάλαβες">✓</span>` : m[i] === 2 ? `<span class="fd-st again" aria-label="Θέλει μια ματιά ακόμα">↻</span>` : "";
  const teaser = c.b ? `<span class="fd-t">${C[k] ? strip(c.b.think ? c.b.think.q : c.b.t) : esc(c.b.t)}</span>` : `<span class="fd-t">${c.voc ? "Οι λέξεις της ενότητας" : ""}</span>`;
  return `<a class="fd-tile${here ? " now" : ""}" href="#study/${k}/c/${i}"><span class="fd-h"><span class="fd-n">${i + 1}${here ? " · Εδώ είσαι" : ""}${k !== PL.feedKey ? " · " + unitShort(k) : ""}</span>${st}</span>${teaser}<b>${cardTitle(k, c)}</b>${meta ? `<small>${meta}</small>` : ""}</a>`;
}
function tocFeedHtml(key, now){
  const n = unitNo(key), t = tocOf(key[0]), sid = key.split("/")[1], idx = bookIndex(sid);
  PL.feedKey = key;
  const row = x => `<li class="pl-item"><a class="pl-row" href="${x.kind === "t" ? `#study/${x.key}/text` : x.href}">${subjectIcon(sid)}<span class="pl-t"><b>${x.kind === "t" ? "Το κείμενο, λέξη λέξη" : x.label}</b><small>${x.kind === "t" ? `${unitData(x.key).text.parts.length} κομμάτια, με τη μετάφραση` : esc(x.sub)}${x.key !== key ? " · " + unitShort(x.key) : ""}</small></span><span class="pl-go" aria-hidden="true">›</span></a></li>`;
  const block = list => {
    const rows = list.filter(x => x.kind !== "c" && !(x.kind === "t" && x.i > 0)), cards = list.filter(x => x.kind === "c");
    return `${rows.length ? `<ul class="pl-list">${rows.map(row).join("")}</ul>` : ""}${cards.length ? `<div class="fd-grid">${cards.map(x => tileHtml(x.key, x.i, x.key === key && x.i === now)).join("")}</div>` : ""}`;
  };
  const secs = t.units[n].map(([c, h]) => {
    const list = idx.get(`u:${n}:${c}`) || [];
    const parent = t.units[n].some(([d]) => d.startsWith(c + "."));
    return `<section class="toc-sec${c.includes(".") ? " sub" : ""}"><h3 class="toc-h"><b>${secCode(c)}${c.includes(".") ? "" : "."}</b> ${esc(h)}</h3>${list.length ? block(list) : parent ? "" : `<p class="bd-none">Δεν υπάρχει ακόμα.</p>`}</section>`;
  }).join("");
  const away = lessonItems(key).filter(x => !x.locs.some(l => l.startsWith(`u:${n}:`)));
  const groups = [];
  away.forEach(x => { const at = x.locs[0], g = groups.find(y => y.at === at); if(g) g.items.push(x); else groups.push({ at, items:[x] }); });
  return secs + (groups.length ? `<section class="toc-sec toc-away"><h3 class="toc-h">Γράψαμε σε αυτή την ενότητα, αλλά στο βιβλίο είναι αλλού</h3>${groups.map(g => `<p class="toc-at">${esc(locTitle(g.at, key[0]))}</p>${block(g.items)}`).join("")}</section>` : "")
    + `<div class="fd-grid"><a class="fd-tile fd-end" href="#study/${key}/end"><span class="fd-h"><span class="fd-n">Τέλος</span></span><b>Τι κατάλαβα και τι θέλει μια ματιά ακόμα</b></a></div>`;
}

/* «Ασκήσεις του βιβλίου»: ανοίγει την καρτέλα «Βιβλίο» στη σελίδα της ενότητας. Εκεί ο μαθητής διαβάζει
   την εκφώνηση στο βιβλίο και παίρνει βοήθειες μία μία. Στις κάρτες δεν μπαίνουν, γιατί δεν έχουμε την εκφώνηση. */
function bookButton(key){
  const items = BOOK_HELP[key] || [];
  return items.length ? `<button class="btn ghost" data-fd-book>${bookHelpTitle(items)} (${items.length}) με βοήθειες</button>` : "";
}
function bindBookButton(el, key){
  const b = $("[data-fd-book]", el);
  if(b) b.onclick = () => {
    if(C[key]) Object.assign(st(key), { view:"book", fromBook:null });
    else officialState[key] = Object.assign(officialState[key] || { view:"sum", card:0, gi:0, vi:0, picked:{}, done:false, open:new Set() }, { view:"book", fromBook:null });
    location.hash = unitHref(key);
  };
}
/* One reading sequence: back/next navigate text, activities, parts and then cards. */
function cardView(key, i){
  const el = $("#plan"), deck = deckOf(key), c = deck[i], s = unitState(key), u = unitData(key), T = t => unitText(key, t), H = t => C[key] ? t : esc(t), inRun = runAt(`${key}|c|${i}`);
  /* Στο «Ας τα ξαναδούμε» η κάρτα ανοίγει στην ιδέα: το «Σκέψου πρώτα» έχει νόημα μόνο την πρώτη φορά */
  if(s.review && c.parts[0] === "think" && !(s.part[i] > 0)) s.part[i] = 1;
  const parts = c.parts, alt = s.alt[i] && s.alt[i].open, pi = Math.min(s.part[i] || 0, parts.length - 1), part = alt ? "alt" : parts[pi], last = pi === parts.length - 1;
  const order = s.review || deck.map((x, j) => j), at = order.indexOf(i), nextCard = order[at + 1], prevCard = at > 0 ? order[at - 1] : null;
  /* neutral: επιλογές χωρίς σωστό/λάθος χρώμα («Σκέψου πρώτα», «Με τη σειρά») */
  let body = "", sec = "", prim = "", neutral = part === "think", gated = false;
  const exId = i + "/" + Math.min(s.ti[i] || 0, c.ex.length - 1);
  const nextLabel = nextCard !== undefined ? "Επόμενη κάρτα" : "Ολοκλήρωση ενότητας";
  if(part === "think"){
    const th = c.b.think, p = s.think[i] && s.think[i].picked, has = p !== undefined;
    const ack = has && th.opts && Number.isInteger(th.ok) ? (p === th.ok ? "Καλά το σκέφτηκες." : "Λογικό να το σκεφτείς έτσι. Δες γιατί δεν είναι.") : "";
    body = `<span class="fc-k k-think">${PART_NAME.think}</span><h2>${H(c.b.h)}</h2><p class="fc-big fc-q">${T(th.q)}</p>
      ${(th.opts || []).map((o, j) => `<button class="opt${has && j === p ? " picked" : ""}" data-fc-topt="${j}"${has ? " disabled" : ""}><span class="l" aria-hidden="true">${LETTERS[j]}</span><span>${T(o)}</span></button>`).join("")}
      <div aria-live="polite">${has ? `<div class="fc-then">${ack ? `<p class="fc-ack">${ack}</p>` : ""}<p>${T(th.then)}</p></div>` : ""}</div>`;
    if(!has) prim = th.opts ? `<span class="fc-wait">Διάλεξε μια απάντηση</span>` : `<button class="btn" data-fc="thought">Το σκέφτηκα — δείξε μου</button>`;
  } else if(part === "idea"){

    const b = c.b;
    body = `<span class="fc-k k-idea${b.warn ? " warn" : ""}">${b.warn ? "Προσοχή" : PART_NAME.idea}</span><h2>${H(b.h)}</h2>${b.quote ? `<p class="quote" lang="grc">${b.quote}</p>` : ""}<p class="fc-big">${T(b.t)}</p>${b.f ? `<p class="f formula">${b.f}</p>` : ""}`;
    /* Στα Αρχαία: αν το ίδιο τμήμα του βιβλίου έχει εξήγηση «βήμα βήμα», η κάρτα δείχνει τον δρόμο προς αυτήν */
    const xs = b.book ? explainersAt(key.split("/")[1], b.book) : [];
    if(xs.length) body += `<div class="fc-xp">${xs.map(x => `<a class="btn ghost" href="${x.href}">Βήμα βήμα: ${x.label} →</a>`).join("")}</div>`;
  } else if(part === "life"){
    /* Από το δεύτερο παράδειγμα, ένα μπορεί να είναι πρόβλεψη {s, opts, ok, r}: πρώτα «τι γίνεται;», μετά η απάντηση.
       Όσο η τελευταία πρόβλεψη δεν έχει απάντηση, δεν δίνεται άλλο παράδειγμα· το επόμενο μέρος μένει ανοιχτό. */
    const list = [c.b.ex, ...(c.b.more || [])].filter(Boolean), shown = Math.min((s.life[i] || 0) + 1, list.length), pr = s.pred[i] || {};
    const label = j => `<b>Παράδειγμα${list.length > 1 ? " " + (j + 1) : ""}</b>`;
    const box = (x, j) => {
      const cls = `box exb fc-ex${typeof x === "string" ? "" : " fc-pred"}${j === shown - 1 && j ? " fc-new" : ""}`;
      if(typeof x === "string") return `<div class="${cls}">${label(j)}<p>${T(x)}</p></div>`;
      const p = pr[j], has = p !== undefined, ack = has && x.opts && Number.isInteger(x.ok) ? (p === x.ok ? "Καλά το σκέφτηκες." : "Λογικό να το σκεφτείς έτσι. Δες τι γίνεται.") : "";
      return `<div class="${cls}">${label(j)}<p>${T(x.s)}</p>
        ${x.opts ? x.opts.map((o, k) => `<button class="opt${has && k === p ? " picked" : ""}" data-fc-popt="${j}|${k}"${has ? " disabled" : ""}><span class="l" aria-hidden="true">${LETTERS[k]}</span><span>${T(o)}</span></button>`).join("") : has ? "" : `<p class="pl-think">Τι λες ότι γίνεται;</p><button class="btn ghost" data-fc="pshow" data-j="${j}">Δες τι γίνεται</button>`}
</div>
        <div class="fc-pred-r" aria-live="polite">${has ? `<div class="fc-then">${ack ? `<p class="fc-ack">${ack}</p>` : ""}<p>${T(x.r)}</p></div>` : ""}</div>`;
    };
    body = `<span class="fc-k k-life">${PART_NAME.life}${list.length > 1 ? ` · ${shown} από ${list.length}` : ""}</span><h2>${H(c.b.h)}</h2>${list.slice(0, shown).map(box).join("")}`;
    neutral = list.slice(0, shown).some(x => typeof x !== "string");
    gated = typeof list[shown - 1] !== "string" && pr[shown - 1] === undefined;
    if(shown < list.length && !gated) prim = `<button class="btn" data-fc="more">Επόμενο παράδειγμα ${shown+1}/${list.length}</button>`;

  } else if(part === "fig"){
    body = `<span class="fc-k k-fig">${PART_NAME.fig}</span><h2>${H(c.b.h)}</h2>${figure(c.b.fig)}`;
  } else if(part === "try"){
    const k = Math.min(s.ti[i] || 0, c.ex.length - 1), e = u.ex[c.ex[k]], id = exId, mode = s.mode[id] || defaultMode(key, k, e), n = e.steps.length;
    neutral = mode === "ordered";
    const answer = `<p class="ans">Απάντηση: <span>${T(e.ans)}</span></p>`;
    body = `<span class="fc-k k-try">${PART_NAME.try}${c.ex.length > 1 ? ` · ${k + 1} από ${c.ex.length}` : ""}</span><span class="lvl l${e.lvl}">${LEVELS[e.lvl]}</span>
      <div class="seg fc-mode" role="group" aria-label="Πώς θα δουλέψεις">${[["worked", "Δες πώς"], canOrder(key, e) && ["ordered", "Με τη σειρά"], ["own", "Μόνος σου"]].filter(Boolean).map(([m, t]) => `<button type="button" data-fc-mode="${m}" aria-pressed="${m === mode}">${t}</button>`).join("")}</div>
      <p class="fc-q">${e.h && !C[key] ? `<b>${esc(e.h)}${/[;:;?.!]$/.test(e.h) ? "" : ":"}</b> ` : ""}${T(e.q)}</p>`;
    if(mode === "worked"){
      const shown = Math.min(s.step[id] || 1, n);
      body += `<p class="pl-think">Δες πώς λύνεται, βήμα βήμα.</p>
      <ol class="pl-sol">${e.steps.slice(0, shown).map(x => `<li>${T(x)}</li>`).join("")}</ol>
      ${shown < n ? `<button class="btn ghost" data-fc="step">Επόμενο βήμα →</button>` : answer}`;
    } else if(mode === "ordered"){
      /* Οι επιλογές: το σωστό επόμενο βήμα και ως 2 από τα επόμενα. Ανακατεύονται μία φορά ανά ερώτηση. Το τελευταίο μπαίνει μόνο του. */
      const q = s.seq[id] || (s.seq[id] = { done:[], opts:null, wrong:null });
      if(q.done.length === n - 1) q.done.push(n - 1);
      const done = q.done.length === n;
      if(!done && !q.opts) q.opts = shuffle([q.done.length, ...shuffle(e.steps.map((x, j) => j).slice(q.done.length + 1)).slice(0, 2)]);
      body += `<p class="pl-think">Βάλε τα βήματα στη σωστή σειρά.</p>
      ${q.done.length ? `<ol class="pl-sol fc-locked">${q.done.map(j => `<li>${T(e.steps[j])}</li>`).join("")}</ol>` : ""}
      ${done ? `${answer}<p class="fc-verdict">Αυτή είναι όλη η λύση.</p>` : `<h3 class="fc-qh">${q.done.length ? "Ποιο είναι το επόμενο βήμα;" : "Ποιο είναι το πρώτο βήμα;"}</h3>
      ${q.opts.map((j, x) => `<button class="opt${q.wrong === j ? " picked" : ""}" data-fc-sopt="${j}"><span class="l" aria-hidden="true">${LETTERS[x]}</span><span>${T(e.steps[j])}</span></button>`).join("")}
      <div aria-live="polite">${q.wrong !== null ? `<p class="fc-not">Όχι ακόμα — αυτό έρχεται πιο μετά.</p>` : ""}</div>`}`;
    } else {
      const shown = s.hints[id] || 0, ans = s.ans[id], left = n - shown;
      body += `<p class="pl-think">Λύσε την στο τετράδιο. Αν κολλήσεις, πάρε μια βοήθεια.</p>
      ${shown ? `<ol class="pl-sol">${e.steps.slice(0, shown).map(x => `<li>${T(x)}</li>`).join("")}</ol>` : ""}
      ${left && !ans ? `<button class="btn ghost" data-fc="hint">${shown ? "Κι άλλη βοήθεια" : "Χρειάζομαι βοήθεια"} (${left} ακόμη)</button>` : ""}
      ${ans ? answer : `<button class="btn ghost" data-fc="ans">Έλεγξε την απάντησή σου</button>`}`;
    }
    if(k < c.ex.length - 1) prim = `<button class="btn" data-fc="nextex">Επόμενη άσκηση ${k+2}/${c.ex.length}</button>`;

  } else if(part === "check"){
    const z = s.quiz[i] || (s.quiz[i] = Object.assign(newQuiz(c.qs.map(oi => ({key, oi})), "card"), {wrong:0})), q = z.qs[z.qi], p = z.picked[z.qi], has = p !== undefined;
    const done = Object.keys(z.picked).length === z.qs.length, a = c.b && c.b.alt;
    body = `<span class="fc-k k-check">${PART_NAME.check}${z.qs.length > 1 ? ` · ${z.qi + 1} από ${z.qs.length}` : ""}</span><h2 class="fc-qh">${rich(q.q)}</h2>
      ${q.opts.map((o, j) => `<button class="opt${!has ? "" : o.ok ? " right" + (j === p ? " picked" : "") : j === p ? " wrong picked" : " dim"}" data-fc-opt="${j}"${has ? " disabled" : ""}><span class="l" aria-hidden="true">${has && o.ok ? "✓" : has && j === p ? "✕" : LETTERS[j]}</span><span>${plain(o.t)}</span></button>`).join("")}
      <div aria-live="polite">${has ? `<div class="why">${q.opts[p].ok ? `<b class="y">Σωστά</b>` : `<b class="n">Όχι ακριβώς</b>`}${rich(q.why)}</div>` : ""}</div>
      ${done ? `<p class="fc-verdict">${z.wrong ? (cardMarks(key)[i] === 1 ? "Με τη δεύτερη ματιά το βρήκες!" : "Σημειώθηκε για επανάληψη στο τέλος.") : "Τα βρήκες όλα!"}</p>` : ""}`;
    if(has && !q.opts[p].ok && a) sec = `<button class="fc-sec" data-fc="alt">Δες άλλη εξήγηση</button>`;
    if(has && z.qi < z.qs.length - 1) prim = `<button class="btn" data-fc="nextq">Επόμενη ερώτηση ${z.qi+2}/${z.qs.length}</button>`;
    else if(!has) prim = `<button class="btn" type="button" disabled>Διάλεξε μια απάντηση</button>`;
  } else if(part === "def"){
    const hooks = hookList(key, c.b), edit = s.hookEdit === i;
    body = `<span class="fc-k k-def">${PART_NAME.def}</span><h2>${H(c.b.h)}</h2><div class="box defb"><b>${esc(c.b.defLabel || "Στο διαγώνισμα γράφεις")}</b><p class="fc-big">${T(c.b.def)}</p></div>
      ${c.b.check ? `<div class="fc-teach"><span class="fc-k k-teach">Ρώτα τον καθηγητή</span><p>${T(c.b.check)}</p></div>` : ""}
      <div class="fc-hooks"><span class="fc-k k-hook">Κόλπο για να θυμάσαι</span>
      ${hooks.map(x => `<div class="hook${x.pin ? " pinned" : ""}"><p>${x.own ? x.t : T(x.t)}${x.own ? ` <small>δικό σου</small>` : ""}</p><button class="hook-b" data-hook-pin="${x.id}" aria-pressed="${x.pin}" aria-label="${x.pin ? "Ξεκαρφίτσωσε" : "Καρφίτσωσε"} αυτό το κόλπο">${PIN_SVG}</button>${x.own ? `<button class="hook-b del" data-hook-del="${x.id}" aria-label="Σβήσε το κόλπο σου">✕</button>` : ""}</div>`).join("")}
      ${edit ? `<form class="hook-form" data-hook-form><label for="hook-new">Το δικό σου κόλπο</label><textarea id="hook-new" maxlength="200" rows="2" placeholder="Πώς το θυμάσαι εσύ;"></textarea><div class="hook-row"><button class="btn" type="submit">Αποθήκευση</button><button class="fc-sec plain" type="button" data-hook-cancel>Άκυρο</button></div></form>` : `<button class="hook-add" data-hook-add>+ ${hooks.length ? "Πρόσθεσε δικό σου" : "Έχεις δικό σου τρόπο να το θυμάσαι; Γράψ' τον"}</button>`}
      ${hooks.length ? `<p class="hook-note">Καρφίτσωσε όσα σε βοηθούν: μπαίνουν πρώτα και στο τέλος της ενότητας. Μένουν μόνο σε αυτή τη συσκευή.</p>` : ""}</div>`;
  } else if(part === "voc"){
    body = `<span class="fc-k k-life">${PART_NAME.voc}</span><h2>${Number.isInteger(u.analysisVocabStart)?"Λέξεις, όροι και χαρακτηρισμοί":"Οι λέξεις της ενότητας"}</h2><dl class="fc-voc">${u.vocab.map(v => `<div><dt${C[key] ? ' lang="grc"' : ""}>${H(v[0])}</dt><dd>${H(v[1])}${v[2] ? `<small>${H(v[2])}</small>` : ""}</dd></div>`).join("")}</dl>`;
  } else if(part === "alt"){
    const a = c.b.alt, st = s.alt[i], f = C[key] ? t => t : esc;
    const aq = a.q && (st.q || (st.q = {opts:shuffle([{t:f(a.q.c), ok:true}, ...a.q.w.map(t => ({t:f(t), ok:false}))])})), p = st.picked, has = p !== undefined;
    body = `<span class="fc-k k-alt">Ας το πούμε αλλιώς</span><h2>${H(c.b.h)}</h2>
      <div class="box fc-altb"><b>Μια άλλη ματιά</b><p>${T(a.t)}</p></div>
      ${a.mistake ? `<div class="box fc-mist"><b>Το συχνό λάθος</b><p>${T(a.mistake)}</p></div>` : ""}
      ${aq ? `<div class="fc-again"><span class="fc-k k-check">Δοκίμασε ξανά</span><h3 class="fc-qh">${T(a.q.q)}</h3>${aq.opts.map((o, j) => `<button class="opt${!has ? "" : o.ok ? " right" : j === p ? " wrong picked" : " dim"}" data-fc-aopt="${j}"${has ? " disabled" : ""}><span class="l" aria-hidden="true">${has && o.ok ? "✓" : has && j === p ? "✕" : LETTERS[j]}</span><span>${plain(o.t)}</span></button>`).join("")}<div aria-live="polite">${has ? `<div class="why">${aq.opts[p].ok ? `<b class="y">Σωστά</b>` : `<b class="n">Όχι ακριβώς</b>`}${T(a.q.why)}</div>${aq.opts[p].ok ? "" : `<p class="fc-verdict">Δεν πειράζει. Αυτή η κάρτα θα ξανάρθει στο τέλος.</p>`}` : ""}</div></div>` : ""}`;
    prim = `<button class="btn" data-fc="back">Πίσω στην κάρτα</button>`;
  }
  if(!prim) prim = last ? `<button class="btn" data-fc="down">${nextLabel}${UI_ICONS.next}</button>` : `<button class="btn" data-fc="right">Συνέχεια: ${PART_NAME[parts[pi + 1]]}${UI_ICONS.next}</button>`;
  if(!sec && !alt && !gated && c.b && !["think","check","def"].includes(part) && (c.b.alt || (c.b.more || []).length)) sec = `<button class="fc-sec" data-fc="lost">Χρειάζομαι άλλη εξήγηση</button>`;
  const anim = CALM.matches ? "" : s.anim;
  s.anim = "";
  el.innerHTML = `<div class="fc" role="dialog" aria-modal="true" aria-label="${esc(strip(cardTitle(key, c)))}">
    <div class="pl-bar"><button class="fc-close" data-fc="close" type="button">${UI_ICONS.back}Κλείσιμο</button><h2 class="pl-where">${inRun ? `${inRun.at + 1} από ${inRun.list.length} · ${unitShort(key)}` : `Κάρτα ${i + 1} / ${deck.length}`}${s.review ? " · ξανά" : ""}</h2><button class="pl-round" data-pl-voice aria-label="Διάβασέ το μου φωναχτά"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/></svg></button></div>
    <div class="fc-stepbar"><span id="fc-step-title">${alt?'Άλλη εξήγηση':PART_NAME[part]}</span><span>${alt?'Βοήθεια':`Βήμα ${pi+1} από ${parts.length}`}</span></div>
    <div class="pl-segs" style="--n:${parts.length}" role="img" aria-label="Βήμα ${pi + 1} από ${parts.length}: ${PART_NAME[part]||'Βοήθεια'}">${parts.map((x, j) => `<span class="${j <= pi ? "on" : ""}" title="${PART_NAME[x]}"></span>`).join("")}</div>
    <section class="fc-body fc-read p-${part}${neutral ? " fc-neutral" : ""}${anim ? " " + anim : ""}" tabindex="-1" aria-labelledby="fc-step-title"><div class="fc-in">${body}${sec?`<div class="fc-support">${sec}</div>`:''}</div></section>
    <div class="fc-actions"><button class="fc-previous" type="button" data-fc="previous"${!alt&&pi===0&&prevCard===null?' disabled':''}>${UI_ICONS.back}Πίσω</button>${prim}</div>

    <div class="fc-rotate" aria-hidden="true"><p><span>📱</span>Γύρισε το κινητό όρθιο για να διαβάσεις την κάρτα.</p></div>
  </div>`;

  const pgKey = i + ":" + part, pg = s.pg || (s.pg = {});
  const go = (d, a = d > 0 ? "in-next" : "in-prev") => {
    const f = PL.fit, p = pg[pgKey] || 0;
    if(f && f.pages > 1 && p + d >= 0 && p + d < f.pages){ pg[pgKey] = p + d; s.anim = a; cardView(key, i); return true; }
    const j = pi + d; if(alt || j < 0 || j >= parts.length || s.review && parts[j] === "think") return false;
    PL.swipeHint = null; s.part[i] = j; s.anim = a; pg[i + ":" + parts[j]] = d > 0 ? 0 : 99; cardView(key, i); return true;
  };
  const card = d => {
    if(inRun){ PL.swipeHint = null; s.anim = d > 0 ? "in-up" : "in-down"; return runStep(d); }
    if(d>0&&!alt&&last&&!c.qs.length&&!cardMarks(key)[i]) markCard(key,i,1);
    const j = d > 0 ? nextCard : prevCard;
    if(d > 0 && j === undefined){ location.replace("#study/" + key + "/end"); return true; }
    if(j === null || j === undefined) return false;
    if(d>0){s.part[j]=0;pg[j+':'+deck[j].parts[0]]=0;}
    s.anim = d > 0 ? "in-up" : "in-down";

    if(s.alt[i]) s.alt[i].open = false;
    location.replace("#study/" + key + "/c/" + j);
    return true;
  };
  const act = {
    right:() => go(1), down:() => card(1),
    more:() => { s.life[i] = (s.life[i] || 0) + 1; cardView(key, i); fcReveal(".fc-new"); },
    nextex:() => { s.ti[i] = (s.ti[i] || 0) + 1; pg[pgKey]=0;s.anim = "in-next"; cardView(key, i); },
    hint:() => { const id = i + "/" + Math.min(s.ti[i] || 0, c.ex.length - 1); s.hints[id] = (s.hints[id] || 0) + 1; cardView(key, i); fcReveal(".pl-sol li:last-child"); },
    ans:() => { s.ans[i + "/" + Math.min(s.ti[i] || 0, c.ex.length - 1)] = 1; cardView(key, i); fcReveal(".ans"); },
    nextq:() => { s.quiz[i].qi++;pg[pgKey]=0; s.anim = "in-next"; cardView(key, i); },
    alt:() => { s.alt[i] = { open:true }; s.anim = "in-next"; cardView(key, i); },
    back:() => { s.alt[i].open = false; s.anim = "in-prev"; cardView(key, i); },
    previous:() => {
      if(alt){act.back();return;}
      if((PL.fit?.page||0)>0){go(-1);return;}
      if(part==='check'&&s.quiz[i]?.qi>0){s.quiz[i].qi--;cardView(key,i);return;}
      if(part==='try'&&(s.ti[i]||0)>0){s.ti[i]--;pg[pgKey]=0;cardView(key,i);return;}
      if(go(-1))return;
      if(prevCard!==null){s.part[prevCard]=deck[prevCard].parts.length-1;card(-1);}
    },
    /* «Δεν το κατάλαβα»: η άλλη ματιά, αν υπάρχει· αλλιώς ένα ακόμα παράδειγμα */
    step:() => { s.step[exId] = (s.step[exId] || 1) + 1; cardView(key, i); fcReveal(".pl-sol li:last-child"); },
    pshow:b => { (s.pred[i] || (s.pred[i] = {}))[+b.dataset.j] = -1; cardView(key, i); fcReveal(".fc-then"); },
    thought:() => { s.think[i] = { picked:-1 }; cardView(key, i); fcReveal(".fc-then"); },
    lost:() => {
      if(c.b.alt){ s.alt[i] = Object.assign(s.alt[i] || {}, { open:true }); s.anim = "in-next"; cardView(key, i); return; }
      s.life[i] = (s.life[i] || 0) + 1; s.part[i] = parts.indexOf("life"); s.anim = "in-next"; cardView(key, i);
    },
    close:() => { if(inRun) location.replace(inRun.base); else if(PL.fromFeed === key) history.back(); else location.replace("#study/" + key); }
  };
  el.querySelectorAll("[data-fc]").forEach(b => b.onclick = () => {
    act[b.dataset.fc](b);
    if(['previous','right','down','nextq','nextex','more','back','alt','lost'].includes(b.dataset.fc))
      requestAnimationFrame(()=>$("#plan .fc-body")?.focus({preventScroll:true}));
  });

  el.querySelectorAll("[data-pl-voice]").forEach(b => b.onclick = () => $("#app-voice").click());
  el.querySelectorAll("[data-fc-opt]").forEach(b => b.onclick = () => {
    const z = s.quiz[i], q = z.qs[z.qi], j = +b.dataset.fcOpt, ok = q.opts[j].ok;
    z.picked[z.qi] = j; markAnswer(q.key, q.oi, ok);
    if(!ok){ z.wrong++; markCard(key, i, 2); }
    else if(Object.keys(z.picked).length === z.qs.length && !z.wrong) markCard(key, i, 1);
    if(c.all && Object.keys(z.picked).length === z.qs.length) saveBest(key, gradeOf(z));
    try { navigator.vibrate && navigator.vibrate(ok ? 30 : [40, 60, 40]); } catch(e){}
    cardView(key, i);
    fcReveal(".why");
  });
  /* Πρόβλεψη στο «Στη ζωή»: όπως το «Σκέψου πρώτα», χωρίς σωστό/λάθος και χωρίς να μετράει */
  el.querySelectorAll("[data-fc-popt]").forEach(b => b.onclick = () => {
    const [j, k] = b.dataset.fcPopt.split("|").map(Number);
    (s.pred[i] || (s.pred[i] = {}))[j] = k;
    cardView(key, i);
    fcReveal(".fc-then");
  });
  /* Σκέψου πρώτα: η επιλογή μένει μόνο σε αυτή την επίσκεψη και δεν αλλάζει το ✓/↻ της κάρτας */
  el.querySelectorAll("[data-fc-topt]").forEach(b => b.onclick = () => {
    s.think[i] = { picked:+b.dataset.fcTopt };
    cardView(key, i);
    fcReveal(".fc-then");
  });
  /* Δοκίμασε: αλλαγή τρόπου (κάθε τρόπος κρατά τη δική του πρόοδο) και οι επιλογές του «Με τη σειρά» */
  el.querySelectorAll("[data-fc-mode]").forEach(b => b.onclick = () => { s.mode[exId] = b.dataset.fcMode; pg[pgKey] = 0; cardView(key, i); });
  el.querySelectorAll("[data-fc-sopt]").forEach(b => b.onclick = () => {
    const q = s.seq[exId], j = +b.dataset.fcSopt;
    if(j === q.done.length){ q.done.push(j); q.opts = null; q.wrong = null; cardView(key, i); fcReveal(".fc-locked li:last-child"); }
    else { q.wrong = j; cardView(key, i); fcReveal(".fc-not"); }
  });
  el.querySelectorAll("[data-fc-aopt]").forEach(b => b.onclick = () => {
    const st = s.alt[i], j = +b.dataset.fcAopt;
    st.picked = j; markCard(key, i, st.q.opts[j].ok ? 1 : 2);
    cardView(key, i);
    fcReveal(".fc-again .why");
  });
  if(part === "def"){
    const keep = () => { const b = $(".fc-body", el), top = b ? b.scrollTop : 0; cardView(key, i); const n = $(".fc-body", el); if(n) n.scrollTop = top; };
    const edit = fn => { const v = hookSaved(key, c.b.h); fn(v); saveHooks(key, c.b.h, v); keep(); };
    el.querySelectorAll("[data-hook-pin]").forEach(b => b.onclick = () => edit(v => {
      const id = b.dataset.hookPin, j = +id.slice(1);
      if(id[0] === "b") v.pin = v.pin.includes(j) ? v.pin.filter(x => x !== j) : [...v.pin, j];
      else if(v.own[j]) v.own[j].pin = !v.own[j].pin;
    }));
    el.querySelectorAll("[data-hook-del]").forEach(b => b.onclick = () => edit(v => { v.own.splice(+b.dataset.hookDel.slice(1), 1); }));
    const add = $("[data-hook-add]", el); if(add) add.onclick = () => { s.hookEdit = i; keep(); fcReveal("#hook-new"); const t = $("#hook-new", el); if(t) t.focus(); };
    const cancel = $("[data-hook-cancel]", el); if(cancel) cancel.onclick = () => { s.hookEdit = null; keep(); };
    const form = $("[data-hook-form]", el); if(form) form.onsubmit = e => {
      e.preventDefault();
      const t = $("#hook-new", el).value.replace(/\s+/g, " ").trim().slice(0, 200);
      s.hookEdit = null;
      if(t) edit(v => { v.own.push({t, pin:true}); }); else keep();
    };
  }
  if(c.b && c.b.fig) el.querySelectorAll(".fig").forEach(f => f.classList.add("fc-fig"));
  el.querySelectorAll(".fc .fig-map").forEach(f => { f.tabIndex = 0; f.setAttribute("role", "button"); f.setAttribute("aria-label", "Άνοιξε τον χάρτη σε όλη την οθόνη"); f.onclick = () => mapFull(f); f.onkeydown = e => { if(e.key === "Enter" || e.key === " "){ e.preventDefault(); mapFull(f); } }; });
  bindCardGestures($(".fc", el));
  PL.fcRedraw = () => cardView(key, i);
  PL.fcPage = j => { pg[pgKey] = j; cardView(key, i); };
  PL.fit = fitCard(el, pg, pgKey, !["check", "alt"].includes(part));
  if(PL.fit && PL.fit.page < PL.fit.pages - 1){
    const b = $(".fc-actions .btn", el);
    if(b){ b.textContent = `Συνέχεια κειμένου ${PL.fit.page+2}/${PL.fit.pages}`; b.disabled=false;b.dataset.fc = "right"; b.onclick = () => {go(1);requestAnimationFrame(()=>$("#plan .fc-body")?.focus({preventScroll:true}));}; }
  }
  // Buttons, arrow keys and horizontal swipes all follow the same sequence and question gate.
  const navigate=d=>{
    if(d<0){act.previous();return true;}
    const b=$(".fc-actions .btn",el);if(!b||b.disabled)return false;b.click();return true;
  };
  PL.fc={go:navigate,card};keyNav=navigate;
  if(!alt)saveCardPosition(key,i,pi,PL.fit?.page||0);
  const previous=$("[data-fc=previous]",el);
  if(previous&&PL.fit?.page>0)previous.disabled=false;
}
/* Η κάρτα χωράει στην οθόνη, χωρίς κύλιση μέσα της. Πρώτα λίγο μικρότερα γράμματα (ως 88%). Αν πάλι δεν χωράει,
   χωρίζεται σε σελίδες σε όρια παραγράφων ή κουτιών (και οι μεγάλες παράγραφοι σε όρια προτάσεων), με «1/2» πάνω δεξιά.
   Οι ερωτήσεις (Το κατάλαβες;) δεν χωρίζονται· στο «Δοκίμασε» η εκφώνηση μπορεί να πάει στη μία σελίδα και οι βοήθειες στην άλλη. Μόνο αν κάτι δεν χωράει ούτε μόνο του
   (π.χ. πολύ μεγάλα γράμματα στον browser, οριζόντιο κινητό) η κάρτα κυλάει. Χωρίς διάταξη (π.χ. στα tests) δεν κάνει τίποτα. */
function fitCard(el, pg, pgKey, canSplit){
  const body = $(".fc-body", el), inn = $(".fc-in", el);
  if(!body || !inn || !body.clientHeight || !inn.getBoundingClientRect().height) return null;
  const cs = getComputedStyle(body), pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  const room = () => body.getBoundingClientRect().height - pad - 2, tall = () => inn.getBoundingClientRect().height > room();
  for(const z of [1, .94, .88]){ inn.style.zoom = z; if(!tall()) return {pages:1, page:0}; }
  const scroll = () => { inn.style.zoom = .88; [...inn.children].forEach(k => k.hidden = false); body.classList.add("fc-scroll"); textNote(el); return {pages:1, page:0, scroll:true}; };
  if(!canSplit) return scroll();
  inn.style.zoom = .94;
  const cont = 30, top0 = () => inn.getBoundingClientRect().top;
  /* Ό,τι δεν χωράει σε μία σελίδα κόβεται σε μικρότερα κομμάτια: οι παράγραφοι σε προτάσεις (ή σε κόμματα),
     τα κουτιά σε δύο κουτιά, οι λίστες (λέξεις, κόλπα) ανά στοιχείο */
  const lim = room() - cont;
  for(let pass = 0; pass < 4; pass++){
    let changed = false;
    [...inn.children].forEach(k => {
      const r = k.getBoundingClientRect(), h = r.height, n = inn.children.length, at = r.top - top0();
      if(h <= lim && at + h <= room()) return;
      /* Η πρόβλεψη (κατάσταση και επιλογές) δεν κόβεται: αν δεν χωράει εδώ, πάει όλη στην επόμενη σελίδα */
      if(k.classList.contains("fc-pred") && h <= lim) return;
      /* Το πρώτο κομμάτι γεμίζει όσο χώρο μένει κάτω από τον τίτλο· τα επόμενα μια ολόκληρη σελίδα */
      const first = at < room() - 60 ? room() - at : lim;
      if(at + h <= room() && h <= lim) return;
      if(k.tagName === "P") splitPara(k, lim, first);
      else if((k.classList.contains("box") || k.classList.contains("fc-teach")) && k.lastElementChild && k.lastElementChild.tagName === "P") splitBox(k, lim, first);
      else if(k.children.length > 1) splitList(k);
      if(inn.children.length > n) changed = true;
    });
    if(!changed) break;
  }
  const kids = [...inn.children].filter(k => !k.classList.contains("fc-pg")), pages = [[]];
  let start = 0;
  for(const k of kids){
    const r = k.getBoundingClientRect(), t = r.top - top0(), b = r.bottom - top0(), lim = room() - (pages.length > 1 ? cont : 0);
    if(r.height > room() - cont) return scroll();
    if(b - start > lim && pages[pages.length - 1].length){ pages.push([]); start = t; }
    pages[pages.length - 1].push(k);
  }
  /* Μια σελίδα μόνο με τον τίτλο δεν έχει νόημα: ο τίτλος πάει μαζί με την επόμενη */
  const head = k => k.classList.contains("fc-k") || k.classList.contains("lvl") || /^H[23]$/.test(k.tagName);
  if(pages.length > 1 && pages[0].every(head)) pages.splice(0, 2, [...pages[0], ...pages[1]]);
  /* Κομμάτια του ίδιου κειμένου που έπεσαν στην ίδια σελίδα ξαναγίνονται ένα (μία παράγραφος, ένα κουτί) */
  pages.forEach(list => { for(let j = list.length - 1; j > 0; j--){
    const k = list[j], prev = list[j - 1];
    if(!k.classList.contains("fc-more") || k.previousElementSibling !== prev) continue;
    if(k.tagName === "P" && prev.tagName === "P"){ prev.innerHTML += " " + k.innerHTML; k.remove(); list.splice(j, 1); }
    else if(k.lastElementChild && prev.lastElementChild && k.className.replace(" fc-more", "") === prev.className.replace(" fc-more", "")){ prev.lastElementChild.innerHTML += " " + k.lastElementChild.innerHTML; k.remove(); list.splice(j, 1); }
  } });
  if(pages.length === 1) return {pages:1, page:0};
  const p = Math.min(pg[pgKey] || 0, pages.length - 1);
  pg[pgKey] = p;
  pages.forEach((list, j) => list.forEach(k => k.hidden = j !== p));
  inn.insertAdjacentHTML("afterbegin", `<span class="fc-pg" aria-label="Σελίδα ${p + 1} από ${pages.length}">${p + 1}/${pages.length}</span>${p ? `<span class="fc-k fc-cont">συνέχεια</span>` : ""}`);
  textNote(el);
  return {pages:pages.length, page:p, list:pages};
}
/* Χωρίζει μια παράγραφο ώστε κάθε κομμάτι να χωράει (περίπου, με βάση το μήκος του κειμένου): γεμίζει κάθε κομμάτι όσο
   γίνεται και κόβει στο τέλος πρότασης ή, αν δεν υπάρχει μέσα στο όριο, σε κόμμα. Κόβει μόνο έξω από ετικέτες HTML.
   Ό,τι βγει ακόμα μεγάλο ξαναχωρίζεται στο επόμενο πέρασμα του fitCard. */
function splitPara(p, lim, first = lim){
  const h = p.innerHTML, per = h.length / p.getBoundingClientRect().height * .95, marks = [];
  let depth = 0, inTag = false;
  for(let j = 0; j < h.length - 1; j++){
    const ch = h[j];
    if(ch === "<"){ inTag = true; depth += h[j + 1] === "/" ? -1 : 1; }
    else if(ch === ">"){ inTag = false; if(h[j - 1] === "/" || /<(br|img|wbr|hr)\b[^>]*$/i.test(h.slice(Math.max(0, j - 40), j))) depth--; }
    else if(!inTag && depth <= 0 && (h[j + 1] === " " || h[j + 1] === "\u00a0" || h.startsWith("&nbsp;", j + 1)) && /[,.;·!;:]/.test(ch)) marks.push({j: j + 1, strong: !/[,:]/.test(ch)});
  }
  const cuts = []; let last = 0, cap = first * per;
  while(h.length - last > cap){
    const fit = marks.filter(m => m.j > last && m.j - last <= cap);
    const strong = fit.filter(m => m.strong && m.j - last >= cap * .4), pick = (strong.length ? strong : fit.length ? fit : marks.filter(m => m.j > last).slice(0, 1)).pop();
    if(!pick) break;
    cuts.push(pick.j); last = pick.j; cap = lim * per;
  }
  if(!cuts.length) return;
  const all = [0, ...cuts, h.length], chunks = all.slice(0, -1).map((x, j) => h.slice(x, all[j + 1]).trim()).filter(Boolean);
  p.insertAdjacentHTML("afterend", chunks.slice(1).map(c => `<p class="${p.className} fc-more">${c}</p>`).join(""));
  p.innerHTML = chunks[0];
}
/* Ένα κουτί (π.χ. «Στο διαγώνισμα γράφεις») που δεν χωράει: η παράγραφός του χωρίζεται και κάθε κομμάτι μπαίνει σε δικό του κουτί */
function splitBox(box, lim, first = lim){
  const p = box.lastElementChild, head = box.getBoundingClientRect().height - p.getBoundingClientRect().height;
  splitPara(p, lim - head, first - head);
  const more = []; let n = p.nextElementSibling;
  while(n && n.classList.contains("fc-more")){ more.push(n); n = n.nextElementSibling; }
  more.reverse().forEach(q => { const b = document.createElement("div"); b.className = box.className + " fc-more"; b.appendChild(q); box.after(b); });
}
/* Μια λίστα (λέξεις, κόλπα) που δεν χωράει: κάθε στοιχείο γίνεται δικό του κομμάτι, ώστε να μοιραστούν σε σελίδες */
function splitList(k){
  const items = [...k.children];
  items.slice(1).reverse().forEach(it => { const c = k.cloneNode(false); c.removeAttribute("id"); c.classList.add("fc-more"); c.appendChild(it); k.after(c); });
}
/* Μετά από μια κίνηση (βοήθεια, απάντηση, παράδειγμα), δείχνει τη σελίδα όπου βρίσκεται το νέο κομμάτι */
function fcReveal(sel){
  const e = $("#plan .fc-in " + sel), f = PL.fit;
  if(!e) return;
  if(f && f.list){
    const j = f.list.findIndex(list => list.some(k => k === e || k.contains(e)));
    const s = $("#plan .fc-body"); if(j >= 0 && j !== f.page && PL.fcPage){ PL.fcPage(j); return; }
    if(s && s.classList.contains("fc-scroll")) e.scrollIntoView({block:"nearest"});
  } else e.scrollIntoView({block:"nearest"});
}
/* Αν τα γράμματα του browser είναι μεγαλωμένα και η κάρτα δεν χωράει, ένα σημείωμα μία φορά (μένει μόνο στη συσκευή) */
function textNote(el){
  try { if(localStorage.getItem("diab-textnote")) return; } catch(e){ return; }
  if(!textEnlarged() || $(".fc-note", el)) return;
  const a = $(".fc-actions", el); if(!a) return;
  a.insertAdjacentHTML("beforebegin", `<p class="fc-note">Τα γράμματα στον browser σου είναι μεγαλωμένα, γι' αυτό κάποιες κάρτες δεν χωράνε στην οθόνη. Αν θέλεις, μίκρυνέ τα λίγο (στο Safari: αΑ → μικρότερο). <button type="button">Εντάξει</button></p>`);
  $(".fc-note button", el).onclick = () => { try { localStorage.setItem("diab-textnote", "1"); } catch(e){} $(".fc-note", el).remove(); if(PL.fcRedraw) PL.fcRedraw(); };
}
function textEnlarged(){
  if(!matchMedia("(pointer: coarse)").matches) return false;
  const sw = Math.min(screen.width, screen.height), portrait = innerHeight > innerWidth;
  if(portrait && sw && innerWidth && sw / innerWidth > 1.1) return true;   /* Safari: αΑ μεγαλύτερα = στενότερη σελίδα */
  const t = document.createElement("span");
  t.style.cssText = "position:absolute;visibility:hidden;font-size:20px;line-height:1;white-space:nowrap";
  t.textContent = "ΑΒΓ"; document.body.appendChild(t);
  const big = t.getBoundingClientRect().height > 23;                        /* Android: μεγέθυνση γραμμάτων στις ρυθμίσεις */
  t.remove();
  return big;
}
/* Ο χάρτης σε όλη την οθόνη· κλείνει με πάτημα, ✕ ή Esc */
function mapFull(f){
  const svg = $("svg", f); if(!svg) return;
  const d = document.createElement("div");
  d.className = "map-full"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", svg.getAttribute("aria-label") || "Χάρτης");
  d.innerHTML = `<button class="pl-round map-x" aria-label="Κλείσε τον χάρτη"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><figure class="fig fig-map">${svg.outerHTML}${$(".map-legend", f) ? $(".map-legend", f).outerHTML : ""}</figure>`;
  const close = () => { d.remove(); document.removeEventListener("keydown", esc); f.focus(); };
  const esc = e => { if(e.key === "Escape") close(); };
  d.onclick = close; document.addEventListener("keydown", esc);
  document.body.appendChild(d); $(".map-x", d).focus();
}
/* Αν αλλάξει το μέγεθος της οθόνης (π.χ. κρύβεται η μπάρα του browser ή γυρίζει το κινητό), η κάρτα ξαναχωρίζεται */
let fitTimer = null;
window.addEventListener("resize", () => { clearTimeout(fitTimer); fitTimer = setTimeout(() => { if(PL.fcRedraw && $("#plan .fc") && !$("#plan").hidden) PL.fcRedraw(); }, 200); });
/* Η «Περίληψη» στη σελίδα της ενότητας: τα θέματα ως λίστα που ανοίγει τις ίδιες κάρτες σε όλη την οθόνη.
   Το ✕ και το «πίσω» του κινητού γυρίζουν στη σελίδα της ενότητας, στο ίδιο σημείο (st.retY). */
function cardLauncher(key, titles, next){
  titles=deckOf(key).map(c=>cardTitle(key,c));
  const saved=savedCardPosition(key), start=saved?saved.card:0;
  return `<div class="sum-launch"><p class="pnote">${titles.length} κάρτες, μία ιδέα τη φορά. Με τα «Πίσω» και «Συνέχεια» προχωράς στις εξηγήσεις, στα παραδείγματα και στις ερωτήσεις.</p>
    <a class="btn" href="#study/${key}/c/${start}" data-cards-from="${start}"${saved?' data-cards-resume':''}>${saved?`Συνέχισε · κάρτα ${start+1}`:'Ξεκίνα την ανάγνωση'}</a>
    ${saved?`<div class="card-resume-note"><span>Συνέχεια από: ${PART_NAME[deckOf(key)[start].parts[saved.part]]}</span><button class="linkbtn" type="button" data-cards-restart>Από την αρχή</button></div>`:''}
    <div class="sum-list">${titles.map((t, i) => `<a class="fd-row" href="#study/${key}/c/${i}" data-cards-from="${i}"><span class="fd-num">${i + 1}</span><span class="pl-t"><b>${t}</b></span><span aria-hidden="true">${UI_ICONS.next}</span></a>`).join("")}</div>${next || ""}</div>`;
}
function bindCardLauncher(el, key, st){
  el.querySelectorAll("[data-cards-from]").forEach(a => a.onclick = e => {
    e.preventDefault();const i=+a.dataset.cardsFrom;
    if(!a.hasAttribute('data-cards-resume')){const s=unitState(key);s.part[i]=0;if(s.pg)delete s.pg[i+':'+deckOf(key)[i].parts[0]];}
    openCardsFrom(key,i,st);
  });
  const restart=el.querySelector('[data-cards-restart]');
  if(restart)restart.onclick=()=>{const all=store.get('diab-card-position',{});delete all[key];store.set('diab-card-position',all);delete PL.u[key];openCardsFrom(key,0,st);};
}
function openCardsFrom(key, t, st){
  st.retY = window.scrollY; PL.fromFeed = key;
  location.hash = "#study/" + key + "/c/" + (t || 0);
  route();
}
function restoreScroll(st){
  if(st && st.retY != null){ const y = st.retY; st.retY = null; requestAnimationFrame(() => window.scrollTo(0, y)); }
}
/* Horizontal swipes follow the same back/next controls. Vertical gestures only scroll. */
function bindCardGestures(fc){
  let x0 = null, y0 = 0;
  fc.addEventListener("touchstart", e => {
    if(e.touches.length !== 1||e.target.closest('button,a,input,textarea,select,[contenteditable],.fig-map')){ x0 = null; return; }
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
  }, {passive:true});
  fc.addEventListener("touchend", e => {
    if(x0 === null) return;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    x0 = null;
    if(Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) PL.fc.go(dx < 0 ? 1 : -1);
  });
}

/* Τέλος ενότητας: τι κατάλαβες, τι θέλει μια ματιά ακόμα, και όλοι οι ορισμοί για το διαγώνισμα */
function unitEnd(key){
  const el = $("#plan"), deck = deckOf(key), m = cardMarks(key), p = cardProgress(key), sid = key.split("/")[1], s = unitState(key), T = t => unitText(key, t);
  PL.fromFeed = null;
  const positions=store.get('diab-card-position',{});delete positions[key];store.set('diab-card-position',positions);
  const again = deck.map((c, i) => i).filter(i => m[i] === 2), unseen = deck.map((c, i) => i).filter(i => !m[i]);
  const qi = PL.queue.indexOf(key), nextUnit = qi >= 0 ? PL.queue[qi + 1] : null;
  const ids = dayPlan(nextSchoolDay()).ids.filter(id => unitsOf(id).length), nextSid = ids.find(id => id !== sid);
  const row = i => `<a class="fd-row" href="#study/${key}/c/${i}"><span class="fd-num">${i + 1}</span><span class="pl-t"><b>${cardTitle(key, deck[i])}</b></span><span aria-hidden="true">${UI_ICONS.next}</span></a>`;
  const defs = deck.filter(c => c.b && c.b.def), lead = again.length || defs.length;

  el.innerHTML = `<div class="pl-done">
      <svg class="pl-confetti" viewBox="0 0 260 90" aria-hidden="true"><path d="M22 20l4 9 9 4-9 4-4 9-4-9-9-4 9-4z" style="fill:var(--c-pink)"/><circle cx="236" cy="18" r="5" style="fill:var(--c-cyan)"/><rect x="214" y="62" width="10" height="10" rx="2" transform="rotate(20 219 67)" style="fill:var(--c-amber)"/><circle cx="40" cy="76" r="4" style="fill:var(--c-lime)"/><circle cx="130" cy="45" r="36" stroke-width="3" style="fill:color-mix(in srgb,var(--c-lime) 16%,transparent);stroke:var(--c-lime)"/><path d="M114 46l11 11 22-24" fill="none" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" style="stroke:var(--c-lime)"/></svg>
      <h2 class="ct">${p.ok === p.n ? "Τα κατάλαβες όλα!" : p.ok ? `${p.ok} από ${p.n} τα κατάλαβες!` : "Τέλος ενότητας"}</h2>
      <p class="pl-sub">${unitLabel(key)}</p></div>
    <div class="fd-strip" style="--n:${p.n}">${deck.map((c, i) => `<a href="#study/${key}/c/${i}" class="${m[i] === 1 ? "ok" : m[i] === 2 ? "again" : ""}" aria-label="Κάρτα ${i + 1}: ${m[i] === 1 ? "την κατάλαβες" : m[i] === 2 ? "θέλει μια ματιά ακόμα" : "δεν την έκανες ακόμα"}"></a>`).join("")}</div>
    ${again.length ? `<div class="sheet fd-list"><h3 class="pl-h">Ας τα ξαναδούμε</h3>${again.map(row).join("")}</div>` : ""}
    ${unseen.length ? `<div class="sheet fd-list"><h3 class="pl-h">Δεν τις έκανες ακόμα</h3>${unseen.map(row).join("")}</div>` : ""}
    <div class="pl-actions">
      ${again.length ? `<button class="btn" data-fd-again>Ξανά ${again.length === 1 ? "αυτή την κάρτα" : `αυτές τις ${again.length} κάρτες`}</button>` : ""}
      ${defs.length ? `<a class="btn pl-recall${again.length ? " ghost" : ""}" href="#study/${key}/recall">Πες τους με δικά σου λόγια<small>${defs.length === 1 ? "1 ορισμός ή κανόνας" : defs.length + " ορισμοί και κανόνες"}</small></a>` : ""}
      ${nextUnit ? `<a class="btn${lead ? " ghost" : ""}" href="#study/${nextUnit}">Επόμενη ενότητα: ${unitLabel(nextUnit)}</a>` : nextSid ? `<a class="btn${lead ? " ghost" : ""}" href="#plan/${nextSid}">Επόμενο για αύριο: ${esc(gradeSubject(selectedGrade, nextSid).name)}</a>` : ""}
      <a class="btn ghost" href="#check/${key}">Έλεγχος: όλες οι ερωτήσεις</a>
      ${bookButton(key)}
      <a class="btn ghost" href="#tomorrow">Φτάνει για σήμερα</a>
    </div>
    ${defs.length ? `<details class="sheet pl-again pl-defs"><summary><span class="pl-again-ic" aria-hidden="true">✎</span><span class="pl-t"><b>Δες τους όλους μαζί</b><small>${defs.length === 1 ? "1 ορισμός ή κανόνας" : defs.length + " ορισμοί και κανόνες"}, για διάβασμα</small></span></summary>${defs.map(c => `<div class="pl-miss"><p><b>${C[key] ? c.b.h : esc(c.b.h)}</b></p><p>${T(c.b.def)}</p>${c.b.check ? `<p class="teach-mini"><b>Ρώτα τον καθηγητή:</b> ${T(c.b.check)}</p>` : ""}${hookList(key, c.b).filter(x => x.pin).map(x => `<p class="hook-mini">${PIN_SVG}<span>${x.own ? x.t : T(x.t)}</span></p>`).join("")}</div>`).join("")}</details>` : ""}
    <p class="pnote center"><a href="#study/${key}">Όλες οι κάρτες</a></p>`;
  bindBookButton(el, key);
  const b = $("[data-fd-again]", el);
  /* Ξανά: οι κάρτες ξεκινούν από την αρχή, με το επόμενο παράδειγμα και νέα σειρά στις ερωτήσεις */
  if(b) b.onclick = () => {
    again.forEach(i => { s.part[i] = 0; s.life[i] = (s.life[i] || 0) + 1; delete s.quiz[i]; delete s.alt[i]; });
    s.review = again; location.hash = "#study/" + key + "/c/" + again[0];
  };
}

/* Το αρχαίο κείμενο λέξη λέξη (#study/<κλειδί>/text/<θέση>, από το "text" της ενότητας): ένα κομμάτι κάθε φορά.
   Πρώτα ο μαθητής το διαβάζει μόνος του, μετά βλέπει τις λέξεις μία μία και στο τέλος τη μετάφραση (δική μας).
   Στο τέλος όλο το κείμενο με όλη τη μετάφραση. Τίποτα δεν αποθηκεύεται. */
function textView(key, at){
  const el = $("#plan"), tx = unitData(key).text, n = tx.parts.length, s = unitState(key), pos = Math.max(0, Math.min(+at || 0, n));
  const lv = s.txLv || (s.txLv = {}), l = lv[pos] || 0, pg = s.pg || (s.pg = {}), pgKey = "tx:" + pos + ":" + l;
  /* Τα βήματα κάθε κομματιού: το αρχαίο, λέξη λέξη, η σύνταξη (αν υπάρχει), η μετάφραση */
  const steps = pos < n ? ["gr", "w", ...(tx.parts[pos].syn ? ["syn"] : []), "tr"] : [], step = steps[l], last = steps.length - 1;
  const seen = new Set(), LT = t => linkTerms(esc(t), seen);
  const inRun = runAt(`${key}|t|${pos}`), back = inRun ? inRun.base : PL.testFrom ? "#test/" + PL.testFrom : "#study/" + key;
  let body = "", act = "";
  if(pos === n){
    body = `<span class="fc-k k-def">Όλο το κείμενο</span><h2>${unitTitle(key)}</h2>
      <p class="tx-gr" lang="grc">${tx.parts.map(p => (p.who ? `<span class="tx-who">${esc(p.who)}</span>` : "") + esc(p.gr)).join(tx.verse ? "\n" : " ")}</p><p class="tx-src">${esc(tx.src)}</p>
      <div class="box defb"><b>Η μετάφραση</b><p class="fc-big">${tx.parts.map(p => esc(p.tr)).join(" ")}</p></div>`;
    act = `${tx.tqi ? `<a class="btn" href="#study/${key}/tq/0">Κατάλαβες το κείμενο; (${tx.tqi.length} ερωτήσεις)</a>` : ""}<button class="btn${tx.tqi ? " ghost" : ""}" data-tx="again">Ξανά, κομμάτι κομμάτι</button><a class="btn ghost" href="${back}">${PL.testFrom ? "Πίσω στο διαγώνισμα" : "Στις κάρτες της ενότητας"}</a>`;
  } else {
    const p = tx.parts[pos];
    body = `<span class="fc-k k-think">Το κείμενο · ${pos + 1} από ${n}</span>
      ${pos === 0 && l === 0 && tx.intro ? `<p class="tx-note">${esc(tx.intro)}</p>` : ""}
      ${p.who ? `<p class="tx-who">${esc(p.who)}</p>` : ""}<p class="tx-gr" lang="grc">${esc(p.gr)}</p>
      ${step === "gr" ? `<p class="rc-prompt">Διάβασέ το δυνατά. Ποιες λέξεις καταλαβαίνεις ήδη; Μετά δες τες μία μία.</p>` : ""}
      ${step === "w" ? `<div class="tx-w">${p.w.map(([g, m]) => `<div><b lang="grc">${esc(g)}</b><span>${LT(m)}</span></div>`).join("")}</div><p class="rc-prompt">${p.syn ? "Βρες το ρήμα και ποιος κάνει τι. Μετά δες πώς δένει η πρόταση." : "Πες τη μετάφραση στο μυαλό σου και μετά δες τη δική μας."}</p>` : ""}
      ${step === "syn" ? `<span class="fc-k k-def tx-k">Γραμματική και συντακτικό</span><div class="tx-w tx-syn">${p.syn.map(([r, g, x]) => `<div><small>${LT(r)}</small><b lang="grc">${esc(g)}</b><span>${LT(x)}</span></div>`).join("")}</div><p class="rc-prompt">Πάτα έναν όρο για να δεις τι είναι. Μετά πες τη μετάφραση στο μυαλό σου.</p>` : ""}
      ${step === "tr" ? `<div class="box defb"><b>Η μετάφραση</b><p class="fc-big">${esc(p.tr)}</p></div>${p.note ? `<p class="tx-note">${esc(p.note)}</p>` : ""}` : ""}`;
    const label = { w:"Λέξη λέξη", syn:"Γραμματική και συντακτικό", tr:"Η μετάφραση" }, back = { gr:"Ξανά το αρχαίο", w:"Ξανά οι λέξεις", syn:"Ξανά η σύνταξη" };
    act = l < last ? `<button class="btn" data-tx="up">${label[steps[l + 1]]}</button>${l ? `<button class="btn ghost" data-tx="down">${back[steps[l - 1]]}</button>` : ""}`
      : `<button class="btn" data-tx="next">${inRun ? "Επόμενο" : pos < n - 1 ? "Επόμενο κομμάτι" : "Όλο το κείμενο"}</button><button class="btn ghost" data-tx="down">${back[steps[l - 1]]}</button>`;
  }
  const anim = CALM.matches ? "" : s.anim;
  s.anim = "";
  el.innerHTML = `<div class="fc fc-recall" role="dialog" aria-modal="true" aria-label="Το κείμενο λέξη λέξη">
    <div class="pl-segs" style="--n:${n + 1}" role="img" aria-label="Κομμάτι ${Math.min(pos + 1, n)} από ${n}">${tx.parts.concat([0]).map((x, j) => `<span class="${j <= pos ? "on" : ""}"></span>`).join("")}</div>
    <div class="pl-bar"><h2 class="pl-where">${inRun ? `${inRun.at + 1} από ${inRun.list.length} · ${unitShort(key)}, κείμενο` : pos < n ? `Κομμάτι ${pos + 1} από ${n}` : "Όλο το κείμενο"}</h2><span class="pl-tools"><a class="pl-round" href="${back}" aria-label="Κλείσιμο"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></a></span></div>
    <section class="fc-body fc-read${anim ? " " + anim : ""}"><div class="fc-in">${body}</div></section>
    <div class="fc-actions">${act}</div>
    ${HAS_KEYS ? `<p class="fc-hint">→ επόμενο · ← προηγούμενο</p>` : ""}
  </div>`;
  const redraw = () => { pg[pgKey] = 0; textView(key, pos); };
  const to = (j, a) => { s.anim = a; location.hash = "#study/" + key + "/text/" + j; };
  const acts = {
    up:() => { lv[pos] = l + 1; s.anim = "in-next"; redraw(); },
    down:() => { lv[pos] = l - 1; s.anim = "in-prev"; redraw(); },
    next:() => { if(inRun){ s.anim = "in-next"; runStep(1); } else to(pos + 1, "in-next"); },
    again:() => { s.txLv = {}; to(0, "in-prev"); }
  };
  el.querySelectorAll("[data-tx]").forEach(b => b.onclick = () => acts[b.dataset.tx]());
  const go = d => {
    const f = PL.fit, p = pg[pgKey] || 0;
    if(f && f.pages > 1 && p + d >= 0 && p + d < f.pages){ pg[pgKey] = p + d; s.anim = d > 0 ? "in-next" : "in-prev"; textView(key, pos); return true; }
    if(d > 0){ if(pos === n) return false; if(l < last) acts.up(); else acts.next(); return true; }
    if(l > 0 && pos < n){ acts.down(); return true; }
    if(inRun){ s.anim = "in-prev"; return runStep(-1); }
    if(pos === 0) return false;
    to(pos - 1, "in-prev");
    return true;
  };
  PL.fc = { go, card:() => false };
  keyNav = go;
  bindCardGestures($(".fc", el));
  PL.fcRedraw = () => textView(key, pos);
  PL.fit = fitCard(el, pg, pgKey, true);
  if(PL.fit && PL.fit.page < PL.fit.pages - 1){ $(".fc-actions", el).innerHTML = `<button class="btn" data-tx-more>Συνέχεια →</button>`; $("[data-tx-more]", el).onclick = () => go(1); }
}

/* «Βήμα βήμα» (#study/<κλειδί>/x/<id>/<θέση>): μια εξήγηση γραμματικής, συντακτικού, λεξιλογικών ή ρήματος σε λίγες οθόνες
   (h, t, rows [αριστερά, εξήγηση], ex) και μετά οι ερωτήσεις της, μία μία. Το ίδιο και οι ερωτήσεις κατανόησης του κειμένου
   (#study/<κλειδί>/tq/<θέση>), χωρίς οθόνες. Οι απαντήσεις μετράνε στα λάθη (markAnswer), όπως όλες οι ερωτήσεις. */
function stepView(key, id, at){
  const el = $("#plan"), u = unitData(key), s = unitState(key), e = id === "tq" ? null : u.explain.find(x => x.id === id);
  const steps = e ? e.steps : [], qi = e ? e.qi : u.text.tqi, title = e ? e.h : "Κατάλαβες το κείμενο;";
  const n = steps.length + qi.length, pos = Math.max(0, Math.min(+at || 0, n));
  const inRun = runAt(`${key}|${e ? "x" : "q"}|${e ? id : "tq"}`), back = inRun ? inRun.base : PL.testFrom ? "#test/" + PL.testFrom : "#study/" + key;
  const st = (s.xs || (s.xs = {}))[id] || (s.xs[id] = { order:{}, picked:{} }), pg = s.pg || (s.pg = {}), pgKey = "xs:" + id + ":" + pos;
  const seen = new Set(), LT = t => linkTerms(esc(t), seen), to = j => { s.anim = j > pos ? "in-next" : "in-prev"; location.replace(`#study/${key}/${e ? "x/" + id : "tq"}/${j}`); };
  let body = "", act = "";
  if(pos < steps.length){
    const x = steps[pos];
    body = `<span class="fc-k k-think">${esc(title)} · ${pos + 1} από ${steps.length}</span><h2>${esc(x.h)}</h2>
      ${pos === 0 && e.ext ? `<p class="tx-note">Εκτός της ύλης 2026–2027. Ρώτα τον καθηγητή σου αν το θέλει.</p>` : ""}
      ${x.t ? `<p class="fc-big">${x.t}</p>` : ""}
      ${x.rows ? `<div class="tx-w tx-syn">${x.rows.map(([a, b]) => `<div><b lang="grc">${esc(a)}</b><span>${LT(b)}</span></div>`).join("")}</div>` : ""}
      ${x.ex ? `<div class="box defb"><b>Παράδειγμα</b><p>${LT(x.ex)}</p></div>` : ""}`;
    act = `<button class="btn" data-xs="next">${pos < steps.length - 1 ? "Επόμενο" : "Τώρα δοκίμασε"}</button>${pos ? `<button class="btn ghost" data-xs="prev">Πίσω</button>` : ""}`;
  } else if(pos < n){
    const j = pos - steps.length, oi = qi[j], q = u.quiz[oi], opts = st.order[j] || (st.order[j] = shuffle([{t:q.c, ok:true}, ...q.w.map(t => ({t, ok:false}))])), p = st.picked[j], has = p !== undefined;
    body = `<span class="fc-k k-check">${e ? "Δοκίμασε" : esc(title)} · ${j + 1} από ${qi.length}</span><h3 class="fc-qh">${rich(q.q)}</h3>
      ${opts.map((o, k) => `<button class="opt${!has ? "" : o.ok ? " right" + (k === p ? " picked" : "") : k === p ? " wrong picked" : " dim"}" data-xs-opt="${k}"${has ? " disabled" : ""}><span class="l" aria-hidden="true">${has && o.ok ? "✓" : has && k === p ? "✕" : LETTERS[k]}</span><span>${plain(o.t)}</span></button>`).join("")}
      <div aria-live="polite">${has ? `<div class="why">${opts[p].ok ? `<b class="y">Σωστά</b>` : `<b class="n">Όχι ακριβώς</b>`}${rich(q.why)}</div>` : ""}</div>`;
    act = has ? `<button class="btn" data-xs="next">${j < qi.length - 1 ? "Επόμενη" : "Τέλος"}</button>` : steps.length && j === 0 ? `<button class="btn ghost" data-xs="prev">Ξανά η εξήγηση</button>` : "";
  } else {
    const right = qi.filter((oi, j) => st.picked[j] !== undefined && st.order[j][st.picked[j]].ok).length;
    body = `<span class="fc-k k-def">${esc(title)}</span><h2>${right === qi.length ? "Τα βρήκες όλα!" : `Βρήκες ${right} από ${qi.length}`}</h2>
      <p class="fc-big">${right === qi.length ? "Το κατάλαβες. Πάμε παρακάτω." : steps.length ? "Ξαναδές τις οθόνες της εξήγησης και δοκίμασε πάλι." : "Ξαναδιάβασε τη μετάφραση και δοκίμασε πάλι."}</p>`;
    act = `${inRun ? `<button class="btn" data-xs="run">Επόμενο</button>` : `<a class="btn" href="${back}">${PL.testFrom ? "Πίσω στο διαγώνισμα" : "Στην ενότητα"}</a>`}<button class="btn ghost" data-xs="again">Ξανά από την αρχή</button>`;
  }
  const anim = CALM.matches ? "" : s.anim;
  s.anim = "";
  el.innerHTML = `<div class="fc fc-recall" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="pl-segs" style="--n:${n + 1}" role="img" aria-label="${Math.min(pos + 1, n)} από ${n}">${Array.from({length:n + 1}, (x, j) => `<span class="${j <= pos ? "on" : ""}"></span>`).join("")}</div>
    <div class="pl-bar"><h2 class="pl-where">${inRun ? `${inRun.at + 1} από ${inRun.list.length} · ${unitShort(key)}` : esc(unitShort(key))}</h2><span class="pl-tools"><a class="pl-round" href="${back}" aria-label="Κλείσιμο"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></a></span></div>
    <section class="fc-body fc-read${anim ? " " + anim : ""}"><div class="fc-in">${body}</div></section>
    <div class="fc-actions">${act}</div>
  </div>`;
  const acts = {
    next:() => to(pos + 1), prev:() => to(pos - 1),
    again:() => { s.xs[id] = { order:{}, picked:{} }; to(0); },
    run:() => { s.anim = "in-next"; runStep(1); }
  };
  el.querySelectorAll("[data-xs]").forEach(b => b.onclick = () => acts[b.dataset.xs]());
  el.querySelectorAll("[data-xs-opt]").forEach(b => b.onclick = () => {
    const j = pos - steps.length, k = +b.dataset.xsOpt, ok = st.order[j][k].ok;
    st.picked[j] = k; markAnswer(key, qi[j], ok);
    try { navigator.vibrate && navigator.vibrate(ok ? 30 : [40, 60, 40]); } catch(err){}
    stepView(key, id, pos); fcReveal(".why");
  });
  const go = d => {
    const f = PL.fit, p = pg[pgKey] || 0;
    if(f && f.pages > 1 && p + d >= 0 && p + d < f.pages){ pg[pgKey] = p + d; s.anim = d > 0 ? "in-next" : "in-prev"; stepView(key, id, pos); return true; }
    if(d > 0){ if(pos >= steps.length && pos < n && st.picked[pos - steps.length] === undefined) return false; if(pos === n){ if(inRun){ acts.run(); return true; } return false; } to(pos + 1); return true; }
    if(pos === 0) return false;
    to(pos - 1); return true;
  };
  PL.fc = { go, card:() => false };
  keyNav = go;
  bindCardGestures($(".fc", el));
  PL.fcRedraw = () => stepView(key, id, pos);
  PL.fit = fitCard(el, pg, pgKey, true);
  if(PL.fit && PL.fit.page < PL.fit.pages - 1){ $(".fc-actions", el).innerHTML = `<button class="btn" data-xs-more>Συνέχεια →</button>`; $("[data-xs-more]", el).onclick = () => go(1); }
}

/* «Πες τους με δικά σου λόγια» (#study/<κλειδί>/recall/<θέση>): οι κανόνες της ενότητας (def) ένας ένας. Πρώτα ο μαθητής
   τον λέει από μνήμης, μετά βλέπει πώς τον γράφει το βιβλίο και λέει πώς πήγε. «Μισό» και «Δεν το θυμόμουν» κάνουν την κάρτα ↻·
   το «Το είπα» δεν αλλάζει τίποτα (το ✓ βγαίνει μόνο από τις ερωτήσεις). Οι απαντήσεις μένουν μόνο σε αυτή την επίσκεψη.
   Κάθε κανόνας είναι μια θέση στο ιστορικό, για να δουλεύει το «πίσω» του κινητού· base = πόσα βήματα πίσω είναι το τέλος ενότητας. */
/* Στο κινητό το «Δεν το θυμόμουν» δεν χωράει σε μία γραμμή· φαίνεται «Όχι» και ο αναγνώστης οθόνης ακούει όλη τη φράση */
const RC_RATE = { ok:["Το είπα"], half:["Μισό"], no:["Όχι", "Δεν το θυμόμουν"] };
function unitRecall(key, at){
  const el = $("#plan"), deck = deckOf(key), s = unitState(key), T = t => unitText(key, t), H = t => C[key] ? t : esc(t);
  const all = deck.map((c, i) => i).filter(i => deck[i].b && deck[i].b.def);
  if(!all.length){ location.replace("#study/" + key + "/end"); return; }
  if(at === undefined){ s.recall = { list:all, shown:{}, res:{}, base:1 }; location.replace("#study/" + key + "/recall/0"); return; }
  const r = s.recall || (s.recall = { list:all, shown:{}, res:{}, base:null }), n = r.list.length, pos = Math.max(0, Math.min(+at || 0, n));
  const end = () => { if(r.base) history.go(-(r.base + pos)); else location.replace("#study/" + key + "/end"); };
  const pg = s.pg || (s.pg = {}), pgKey = "rc:" + pos;
  let body = "", act = "";
  if(pos === n){
    const ok = r.list.filter((x, j) => r.res[j] === "ok").length, miss = r.list.filter((x, j) => r.res[j] && r.res[j] !== "ok");
    body = `<span class="fc-k k-def">${PART_NAME.def}</span><h2>${ok === n ? "Τους είπες όλους!" : `Θυμήθηκες ${ok} από ${n}`}</h2>
      ${miss.length ? `<div class="sheet fd-list"><h3 class="pl-h">Ξαναδές τους</h3>${miss.map(i => `<a class="fd-row" href="#study/${key}/c/${i}"><span class="fd-num">${i + 1}</span><span class="pl-t"><b>${cardTitle(key, deck[i])}</b></span><span aria-hidden="true">›</span></a>`).join("")}</div>` : `<p class="fc-big">Ωραία δουλειά. Οι κανόνες της ενότητας είναι στη θέση τους.</p>`}`;
    act = `${miss.length ? `<button class="btn" data-rc="again">Ξανά αυτούς</button>` : ""}<button class="btn${miss.length ? " ghost" : ""}" data-rc="end">Τέλος ενότητας</button>`;
  } else {
    const b = deck[r.list[pos]].b, shown = r.shown[pos];
    body = `<span class="fc-k k-def">${PART_NAME.def} · ${pos + 1} από ${n}</span><h2>${H(b.h)}</h2>`;
    if(!shown){
      body += `<p class="rc-prompt">Πες τον κανόνα δυνατά ή στο μυαλό σου. Μετά δες πώς τον γράφει το βιβλίο.</p>`;
      act = `<button class="btn" data-rc="show">Δείξε μου τον κανόνα</button>`;
    } else {
      const hooks = hookList(key, b).filter(x => x.pin);
      body += `<div class="box defb"><b>${esc(b.defLabel || "Στο διαγώνισμα γράφεις")}</b><p class="fc-big">${T(b.def)}</p></div>
        ${b.check ? `<div class="fc-teach"><span class="fc-k k-teach">Ρώτα τον καθηγητή</span><p>${T(b.check)}</p></div>` : ""}
        ${hooks.length ? `<div class="fc-hooks"><span class="fc-k k-hook">Κόλπο για να θυμάσαι</span>${hooks.map(x => `<div class="hook pinned"><p>${x.own ? x.t : T(x.t)}</p></div>`).join("")}</div>` : ""}`;
      act = `<div class="rc-rate" role="group" aria-label="Πώς πήγε;">${Object.entries(RC_RATE).map(([v, [t, full]]) => `<button class="btn ghost" data-rc="${v}"${full ? ` aria-label="${full}"` : ""}>${t}</button>`).join("")}</div>`;
    }
  }
  const anim = CALM.matches ? "" : s.anim;
  s.anim = "";
  el.innerHTML = `<div class="fc fc-recall" role="dialog" aria-modal="true" aria-label="Πες τους με δικά σου λόγια">
    <div class="pl-segs" style="--n:${n}" role="img" aria-label="Κανόνας ${Math.min(pos + 1, n)} από ${n}">${r.list.map((x, j) => `<span class="${j <= pos ? "on" : ""}"></span>`).join("")}</div>
    <div class="pl-bar"><h2 class="pl-where">${pos < n ? `Κανόνας ${pos + 1} από ${n}` : "Τέλος"}</h2><span class="pl-tools"><button class="pl-round" data-pl-voice aria-label="Διάβασέ το μου φωναχτά"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/></svg></button><button class="pl-round" data-rc="end" aria-label="Πίσω στο τέλος ενότητας"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></span></div>
    <section class="fc-body fc-read p-recall${anim ? " " + anim : ""}"><div class="fc-in">${body}</div></section>
    <div class="fc-actions">${act}</div>
    ${HAS_KEYS ? `<p class="fc-hint">${pos < n && !r.shown[pos] ? "→ δείξε μου · ← ο προηγούμενος" : "← ο προηγούμενος κανόνας"}</p>` : pos < n && !r.shown[pos] ? touchHint("rcHint", key, "Σύρε αριστερά για να δεις τον κανόνα") : ""}
  </div>`;
  const next = () => { s.anim = "in-next"; location.hash = "#study/" + key + "/recall/" + (pos + 1); };
  const rate = v => { r.res[pos] = v; if(v !== "ok") markCard(key, r.list[pos], 2); next(); };
  const acts = {
    show:() => { PL.rcHint = null; r.shown[pos] = true; s.anim = "in-next"; pg[pgKey] = 0; unitRecall(key, pos); fcReveal(".defb"); },
    ok:() => rate("ok"), half:() => rate("half"), no:() => rate("no"),
    again:() => { s.recall = { list:r.list.filter((x, j) => r.res[j] && r.res[j] !== "ok"), shown:{}, res:{}, base:r.base ? r.base + pos + 1 : null }; s.anim = "in-next"; location.hash = "#study/" + key + "/recall/0"; },
    end
  };
  el.querySelectorAll("[data-rc]").forEach(b => b.onclick = () => acts[b.dataset.rc]());
  el.querySelectorAll("[data-pl-voice]").forEach(b => b.onclick = () => $("#app-voice").click());
  /* → δείχνει τον κανόνα (ή την επόμενη σελίδα του)· ← ο προηγούμενος κανόνας. Μετά το «Δείξε μου» ο μαθητής διαλέγει μόνος του. */
  const go = d => {
    const f = PL.fit, p = pg[pgKey] || 0;
    if(f && f.pages > 1 && p + d >= 0 && p + d < f.pages){ pg[pgKey] = p + d; s.anim = d > 0 ? "in-next" : "in-prev"; unitRecall(key, pos); return true; }
    if(d > 0){ if(pos < n && !r.shown[pos]){ acts.show(); return true; } return false; }
    if(pos === 0) return false;
    s.anim = "in-prev";
    if(r.base) history.back(); else location.replace("#study/" + key + "/recall/" + (pos - 1));
    return true;
  };
  PL.fc = { go, card:() => false };
  keyNav = go;
  bindCardGestures($(".fc", el));
  PL.fcRedraw = () => unitRecall(key, pos);
  PL.fit = fitCard(el, pg, pgKey, true);
  if(PL.fit && PL.fit.page < PL.fit.pages - 1){ $(".fc-actions", el).innerHTML = `<button class="btn" data-rc-more>Συνέχεια →</button>`; $("[data-rc-more]", el).onclick = () => go(1); }
}

/* Προετοιμασία για διαγώνισμα: 10 ερωτήσεις από τις ενότητες που διάλεξες, ανακατεμένες.
   Στο τέλος δείχνει ανά ενότητα τι να ξαναδείς, χωρίς βαθμό. */
function renderPrep(sid, sc){
  const el = $("#plan"), g = subjectGroup(sid), sel = PL.sel[sid];
  const keys = sc ? sc.keys : g ? unitsOf(sid).filter(k => sel && sel.has(k)) : [];
  if(!keys.length){ location.replace(g ? "#plan/" + sid : "#tomorrow"); return; }
  const id = sc ? sc.id : keys.join(","), close = sc ? sc.back : "#plan/" + sid;
  if(!PL.prep || PL.prep.id !== id) PL.prep = { id, z:newQuiz(shuffle(sc ? sc.pool : quizPool(keys)).slice(0, 10), "prep") };
  const z = PL.prep.z, test = sc ? (sc.date ? sc : null) : loadPlan().filter(e => e.kind === "test" && e.sid === sid).sort((a, b) => a.date.localeCompare(b.date))[0];
  const head = `<div class="pl-bar"><div><span class="ref">${test ? `Διαγώνισμα · ${esc(g.name)} · ${WEEK[dayAt(test.date).getDay()]}` : `Προετοιμασία · ${esc(g.name)}`}</span><h2 class="pl-where">${sc ? esc(sc.title) : keys.length === 1 ? unitLabel(keys[0]) : keys.length + " ενότητες"}</h2></div><span class="pl-tools"><a class="pl-round" href="${close}" aria-label="Κλείσιμο"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></a></span></div>`;
  if(z.done){
    const by = {};
    z.qs.forEach((q, i) => { const b = by[q.key] || (by[q.key] = [0, 0]); b[1]++; if(z.picked[i] !== undefined && q.opts[z.picked[i]].ok) b[0]++; });
    const {right} = quizScore(z), rows = keys.filter(k => by[k]).sort((a, b) => by[a][0] / by[a][1] - by[b][0] / by[b][1]);
    el.innerHTML = head + `<div class="pl-done"><h2 class="ct">${right * 5 >= z.qs.length * 4 ? "Είσαι σε καλό δρόμο!" : "Καλή δουλειά!"}</h2><p>Βρήκες σωστά ${right} από ${z.qs.length}. Ό,τι σου ξέφυγε, τώρα ξέρεις πού να το βρεις.</p></div>
      <h3 class="pl-h">Τι να ξαναδείς</h3><div class="brk">${rows.map(k => { const [r, t] = by[k]; return `<a href="#study/${k}"><span>${unitLabel(k)}</span><b class="${r === t ? "ok" : r * 2 >= t ? "mid" : "low"}">${r}/${t}</b></a>`; }).join("")}</div>
      <div class="pl-actions"><button class="btn" data-pl-again>Νέος γύρος με άλλες ερωτήσεις</button><a class="btn ghost" href="#tomorrow">Φτάνει για σήμερα</a></div>`;
    $("[data-pl-again]", el).onclick = () => { PL.prep = null; renderPrep(sid, sc); window.scrollTo({top:0}); };
    return;
  }
  const rr = () => renderPrep(sid, sc), v = quizView(z, rr);
  el.innerHTML = head + `<p class="pnote">${sc ? (sc.date ? "Ερωτήσεις μόνο από την ύλη του διαγωνίσματος." : "Ερωτήσεις μόνο από αυτό το μάθημα.") : "Ερωτήσεις από όλες τις ενότητες που διάλεξες."} Χωρίς βαθμό: μόνο για να δεις τι θυμάσαι.</p>` + v.body;
  keyNav = v.go;
  el.querySelectorAll("[data-nav]").forEach(b => b.onclick = () => v.go && v.go(+b.dataset.nav));
  const slide = $(".slide", el);
  if(slide && v.go) swipe(slide, v.go);
  bindQuiz(el, z, rr, { top:() => window.scrollTo({top:0}) });
}

/* Δοκιμαστικό διαγώνισμα (#mock/<μάθημα>): σαν αληθινό διαγώνισμα, από τις ενότητες που διάλεξες.
   Μέρος Α: 6 ερωτήσεις πολλαπλής επιλογής, χωρίς να φαίνεται αν είναι σωστές. Μέρος Β: 3 θέματα για το τετράδιο
   (Εύκολο, Μέτριο, Δύσκολο). Με την «Παράδοση» φαίνονται οι απαντήσεις, η μέθοδος και το αποτέλεσμα. Χωρίς βαθμό. */
function mockExercises(pool){
  const used = new Set(), out = [];
  for(const lvl of [1, 2, 3]){
    const list = shuffle(pool.filter(x => x.lvl === lvl && !out.includes(x)));
    const pick = list.find(x => !used.has(x.key)) || list[0] || shuffle(pool.filter(x => !out.includes(x)))[0];
    if(pick){ out.push(pick); used.add(pick.key); }
  }
  return out;
}
function renderMock(sid, sc){
  const el = $("#plan"), g = subjectGroup(sid), sel = PL.sel[sid];
  const keys = sc ? sc.keys : g ? unitsOf(sid).filter(k => sel && sel.has(k)) : [];
  if(!keys.length){ location.replace(g ? "#plan/" + sid : "#tomorrow"); return; }
  const id = sc ? sc.id : keys.join(","), close = sc ? sc.back : "#plan/" + sid;
  if(!PL.mock || PL.mock.id !== id) PL.mock = { id, z:newQuiz(shuffle(sc ? sc.pool : quizPool(keys)).slice(0, 6), "mock"), ex:mockExercises(sc ? sc.ex : exPool(keys)), done:false, t0:Date.now(), t1:null };
  const m = PL.mock, z = m.z, T = (key, t) => unitText(key, t), rr = () => renderMock(sid, sc);
  const head = `<div class="pl-bar"><div><span class="ref">Δοκιμαστικό · ${esc(g.name)}</span><h2 class="pl-where">${sc ? esc(sc.title) : keys.length === 1 ? unitLabel(keys[0]) : keys.length + " ενότητες"}</h2></div><span class="pl-tools"><a class="pl-round" href="${close}" aria-label="Κλείσιμο"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></a></span></div>`;
  const cardOf = (key, topic) => Number.isInteger(topic) ? `<a class="mk-theory" href="#study/${key}/c/${topic}">Θεωρία: ${C[key] ? unitData(key).summary[topic].h : esc(unitData(key).summary[topic].h)} →</a>` : "";
  const partA = z.qs.map((q, i) => {
    const p = z.picked[i], has = p !== undefined, oq = unitData(q.key).quiz[q.oi];
    const opts = q.opts.map((o, j) => {
      const cls = !m.done ? (j === p ? " sel" : "") : o.ok ? " right" : j === p ? " wrong" : " dim";
      return `<button class="opt${cls}" data-mk-opt="${i}/${j}"${m.done ? " disabled" : ""} aria-pressed="${j === p}"><span class="l" aria-hidden="true">${m.done && o.ok ? "✓" : m.done && j === p ? "✕" : LETTERS[j]}</span><span>${plain(o.t)}</span></button>`;
    }).join("");
    return `<div class="sheet mk-q"><span class="tag">${i + 1} · ${unitName(q.key)}</span><h3>${rich(q.q)}</h3>${opts}
      ${m.done ? `<div class="why">${!has ? `<b class="n">Δεν απάντησες</b>` : q.opts[p].ok ? `<b class="y">Σωστά</b>` : `<b class="n">Όχι ακριβώς</b>`}${rich(q.why)}</div>${cardOf(q.key, oq.topic)}` : ""}</div>`;
  }).join("");
  const partB = m.ex.map(({key, ei}, i) => {
    const e = unitData(key).ex[ei];
    return `<div class="sheet mk-q"><span class="tag">Θέμα ${i + 1} · ${unitName(key)}</span><span class="lvl l${e.lvl}">${LEVELS[e.lvl]}</span>
      <p class="fc-q">${e.h && !C[key] ? `<b>${esc(e.h)}${/[;:;?.!]$/.test(e.h) ? "" : ":"}</b> ` : ""}${T(key, e.q)}</p>
      ${m.done ? `<p class="pl-h mk-sub">Η μέθοδος</p><ol class="pl-sol">${e.steps.map(x => `<li>${T(key, x)}</li>`).join("")}</ol><p class="ans">Απάντηση: <span>${T(key, e.ans)}</span></p>${cardOf(key, e.topic)}` : ""}</div>`;
  }).join("");
  const answered = Object.keys(z.picked).length, right = quizScore(z).right;
  if(m.done){
    const by = {};
    z.qs.forEach((q, i) => { const b = by[q.key] || (by[q.key] = [0, 0]); b[1]++; if(z.picked[i] !== undefined && q.opts[z.picked[i]].ok) b[0]++; });
    const weak = keys.filter(k => by[k] && by[k][0] < by[k][1]);
    el.innerHTML = head + `<div class="pl-done"><h2 class="ct">Παρέδωσες!</h2><p>Στο Μέρος Α βρήκες σωστά ${right} από ${z.qs.length}. Στο Μέρος Β σύγκρινε τις λύσεις σου με τη μέθοδο και την απάντηση.</p><p class="took">Το τελείωσες σε <b>${elapsedText(m.t1 - m.t0)}</b>.</p></div>
      ${weak.length ? `<h3 class="pl-h">Τι να ξαναδείς</h3><div class="brk">${weak.map(k => `<a href="#study/${k}"><span>${unitLabel(k)}</span><b class="${by[k][0] * 2 >= by[k][1] ? "mid" : "low"}">${by[k][0]}/${by[k][1]}</b></a>`).join("")}</div>` : ""}
      <h3 class="pl-h">Μέρος Α · Οι απαντήσεις</h3>${partA}
      ${partB ? `<h3 class="pl-h">Μέρος Β · Οι λύσεις</h3>${partB}` : ""}
      <div class="pl-actions"><button class="btn" data-mk-new>Νέο δοκιμαστικό</button><a class="btn ghost" href="${close}">${sc ? "Πίσω στο διαγώνισμα" : "Πίσω στις ενότητες"}</a></div>`;
    $("[data-mk-new]", el).onclick = () => { PL.mock = null; renderMock(sid, sc); window.scrollTo({top:0}); };
    return;
  }
  el.innerHTML = head + `<p class="pnote">Σαν αληθινό διαγώνισμα: απάντησε όσα μπορείς και μετά πάτα «Παράδοση». Τότε θα δεις τις απαντήσεις και τις λύσεις. Χωρίς βαθμό.</p>
    <h3 class="pl-h">Μέρος Α · Διάλεξε τη σωστή απάντηση</h3>${partA}
    ${partB ? `<h3 class="pl-h">Μέρος Β · Λύσε στο τετράδιο</h3><p class="pnote">Γράψε τις λύσεις σου στο τετράδιο. Στο τέλος θα δεις τη μέθοδο και την απάντηση.</p>${partB}` : ""}
    <div class="pl-actions"><button class="btn" data-mk-done>Παράδοση${answered < z.qs.length ? ` (${z.qs.length - answered} αναπάντητες στο Μέρος Α)` : ""}</button></div>`;
  el.querySelectorAll("[data-mk-opt]").forEach(b => b.onclick = () => {
    const [i, j] = b.dataset.mkOpt.split("/").map(Number), y = window.scrollY;
    z.picked[i] = j; rr(); window.scrollTo({top:y});
  });
  $("[data-mk-done]", el).onclick = () => {
    z.qs.forEach((q, i) => { if(z.picked[i] !== undefined) markAnswer(q.key, q.oi, q.opts[z.picked[i]].ok); });
    m.done = true; m.t1 = Date.now(); rr(); window.scrollTo({top:0});
  };
}

const exPool = keys => keys.flatMap(key => unitData(key).ex.map((e, ei) => ({key, ei, lvl:e.lvl})));

/* Σελίδα για ένα συγκεκριμένο διαγώνισμα (#test/<id>, από το src/tests.json): η ύλη του, ως ενότητες ή μόνο κάποιες κάρτες
   μιας ενότητας, με διάβασμα, προετοιμασία (#test/<id>/prep) και δοκιμαστικό (#test/<id>/mock) μόνο από αυτή την ύλη. */
const testOf = id => TESTS.find(t => t.id === id);
const upcomingTests = () => TESTS.filter(t => t.g === selectedGrade && daysTo(t.date) >= 0 && daysTo(t.date) <= 14 && gradeSubject(t.g, t.sid)).sort((a, b) => a.date.localeCompare(b.date));
/* Το διαγώνισμα του tests.json ως μάθημα: τα μέρη του γίνονται κομμάτια (όλο το κείμενο, κάρτες ή όλη η ενότητα) */
function testLesson(t){
  const ids = t.parts.flatMap(p => lessonItems(p.key).filter(x => p.cards ? p.cards.includes(x.i) && x.kind === "c" || p.text && ["t", "q"].includes(x.kind) || (p.explain || []).includes(x.xid) : ["c", "x"].includes(x.kind)).map(x => x.id));
  return { id:t.id, name:t.title, g:t.g, sid:t.sid, date:t.date, items:ids, fixed:true, base:"#test/" + t.id };
}
function renderTest(id, sub){
  const t = testOf(id);
  if(!t){ location.replace("#tomorrow"); return; }
  if(t.g !== selectedGrade) selectGrade(t.g);
  lessonPage(testLesson(t), sub);
}

/* «Φτιάξε το μάθημά σου» (#build/<μάθημα>[/<id>]) και η σελίδα της ενότητας στα Αρχαία ακολουθούν τον πίνακα περιεχομένων
   του βιβλίου (src/ancient-toc.json): Α. Κείμενο, Β1. Λεξιλογικός Πίνακας, Β2. Ετυμολογικά, Γ1. Γραμματική, Γ2. Σύνταξη.
   Κάθε κομμάτι έχει θέσεις (locs): "u:<ενότητα>:<τμήμα>", "g:<κεφ. Γραμματικής>", "y:<κεφ. Συντακτικού>", από το "book" της
   κάρτας ή της εξήγησης. Έτσι ο μαθητής διαλέγει το κείμενο μιας ενότητας και τη γραμματική μιας άλλης, ή κεφάλαια από τη
   Γραμματική και το Συντακτικό. Τα μαθήματα μένουν μόνο στη συσκευή (diab-lessons: {id: {name, g, sid, items, at}}).
   Κομμάτι = "<κλειδί>|t|<θέση>" (κείμενο λέξη λέξη), "<κλειδί>|q|tq" (κατανόηση), "<κλειδί>|x|<id>" (βήμα βήμα) ή "<κλειδί>|c|<κάρτα>". */
const BOOK_SRC = [["book", "Βιβλίο"], ["gram", "Γραμματική"], ["synt", "Συντακτικό"]];
const KIND_NAME = { lex:"Λεξιλογικά", gram:"Γραμματική", synt:"Συντακτικό", verb:"Ρήμα" };
const tocOf = g => ANCIENT_TOC[g] || null;
/* Η ενότητα του βασικού βιβλίου (π.χ. "3"), αν το κλειδί είναι ενότητα του πίνακα περιεχομένων */
const unitNo = key => { const t = tocOf(key[0]), [, sid, b, i] = key.split("/"); return t && sid === "ancient" && +b === t.main && t.units[i] ? i : null; };
function homeLoc(key){
  const t = tocOf(key[0]), [, , b, i] = key.split("/");
  return !t ? null : unitNo(key) ? `u:${i}:A` : +b === t.grammar ? `g:${i}` : +b === t.syntax ? `y:${i}` : null;
}
const secCode = c => c.replace(/^A/, "Α").replace(/^B/, "Β");
const tocTitle = (g, which, i) => gradeSubject(g, "ancient")?.books[tocOf(g)[which]]?.sections[i]?.title || "";
function locTitle(loc, g = selectedGrade){
  const [k, a, c] = loc.split(":"), t = tocOf(g);
  if(k === "u"){ const s = (t.units[a] || []).find(x => x[0] === c); return `Ενότητα ${a} · ${secCode(c)}${c.includes(".") ? "" : "."} ${s ? s[1] : ""}`; }
  return `${k === "g" ? "Γραμματική" : "Συντακτικό"} · ${tocTitle(g, k === "g" ? "grammar" : "syntax", a)}`;
}
const typedUnits = sid => unitsOf(sid).filter(k => unitData(k).summary.some(c => c.book) || unitData(k).explain);
function lessonItems(key){
  const u = unitData(key), deck = deckOf(key), out = [], home = homeLoc(key);
  if(!home) return out;
  (u.text?.parts || []).forEach((p, i) => out.push({ id:`${key}|t|${i}`, key, kind:"t", i, locs:[home], href:`#study/${key}/text/${i}`,
    label:`Το κείμενο λέξη λέξη, κομμάτι ${i + 1}`, sub:p.gr.split(/\s+/).slice(0, 5).join(" ") + "…" }));
  if(u.text?.tqi) out.push({ id:`${key}|q|tq`, key, kind:"q", i:0, locs:[home], href:`#study/${key}/tq/0`, label:"Κατάλαβες το κείμενο;", sub:`${u.text.tqi.length} ερωτήσεις κατανόησης` });
  (u.explain || []).forEach(e => out.push({ id:`${key}|x|${e.id}`, key, kind:"x", i:0, xid:e.id, locs:e.book || [home], href:`#study/${key}/x/${e.id}`, label:esc(e.h), sub:`Βήμα βήμα: ${e.steps.length} οθόνες, ${e.qi.length} ερωτήσεις${e.ext ? " · εκτός ύλης 2026–27" : ""}` }));
  deck.forEach((c, i) => {
    const locs = c.b ? c.b.book : c.voc ? [home] : null;
    if(locs) out.push({ id:`${key}|c|${i}`, key, kind:"c", i, locs, href:`#study/${key}/c/${i}`, label:c.voc ? "Οι λέξεις της ενότητας" : cardTitle(key, c), sub:`Κάρτα ${i + 1}` });
  });
  return out;
}
/* Οι εξηγήσεις «βήμα βήμα» στο ίδιο τμήμα ενότητας του βιβλίου με την κάρτα (Β1, Β2, Γ…· όχι το Α. Κείμενο ούτε ολόκληρο κεφάλαιο της Γραμματικής) */
function explainersAt(sid, locs){
  const t = tocOf(selectedGrade);
  if(!t || !groupsOf().some(g => g.id === sid)) return [];
  const idx = bookIndex(sid), out = [];
  locs.filter(l => l[0] === "u" && !/^u:\d+:A$/.test(l)).forEach(l => (idx.get(l) || []).forEach(x => { if(x.kind === "x" && !out.some(y => y.id === x.id)) out.push(x); }));
  return out;
}
/* Θέση στο βιβλίο → τα κομμάτια της, από όλα τα αρχεία του μαθήματος */
let bookIdx = null;
function bookIndex(sid){
  if(bookIdx && bookIdx.g === selectedGrade && bookIdx.sid === sid) return bookIdx.m;
  const m = new Map();
  typedUnits(sid).forEach(k => lessonItems(k).forEach(x => x.locs.forEach(l => { if(!m.has(l)) m.set(l, []); m.get(l).push(x); })));
  return (bookIdx = { g:selectedGrade, sid, m }).m;
}
/* Όλα τα κομμάτια με τη σειρά του βιβλίου: ενότητες και τμήματά τους, μετά Γραμματική, μετά Συντακτικό. at = πού μπαίνει πρώτη φορά. */
function allItems(sid){
  const t = tocOf(selectedGrade), idx = bookIndex(sid), seen = new Set(), out = [];
  if(!t) return out;
  const push = loc => (idx.get(loc) || []).forEach(x => { if(!seen.has(x.id)){ seen.add(x.id); out.push(Object.assign({}, x, { at:loc })); } });
  Object.keys(t.units).sort((a, b) => a - b).forEach(n => t.units[n].forEach(([c]) => push(`u:${n}:${c}`)));
  [...idx.keys()].filter(l => l[0] !== "u").sort((a, b) => a[0] === b[0] ? a.slice(2) - b.slice(2) : a[0] === "g" ? -1 : 1).forEach(push);
  return out;
}
const loadLessons = () => { const v = store.get("diab-lessons", {}); return v && typeof v === "object" ? v : {}; };
const lessonOf = id => { const l = loadLessons()[id]; return l && Array.isArray(l.items) ? Object.assign({ id, base:"#les/" + id }, l) : null; };
const lessonsOf = sid => Object.keys(loadLessons()).map(lessonOf).filter(l => l && l.g === selectedGrade && l.sid === sid).sort((a, b) => (b.at || 0) - (a.at || 0));
function lessonList(l){ const set = new Set(l.items); return allItems(l.sid).filter(x => set.has(x.id)); }
function lessonScope(l){
  const list = lessonList(l), cards = list.filter(x => x.kind === "c"), has = (k, topic) => cards.some(c => c.key === k && c.i === topic);
  const keys = [...new Set(cards.map(c => c.key))];
  /* Οι ερωτήσεις των εξηγήσεων «βήμα βήμα» και της κατανόησης του κειμένου */
  const extra = list.flatMap(x => x.kind === "x" ? unitData(x.key).explain.find(e => e.id === x.xid).qi.map(oi => ({key:x.key, oi})) : x.kind === "q" ? unitData(x.key).text.tqi.map(oi => ({key:x.key, oi})) : []);
  return { id:"les:" + l.id + ":" + l.items.join(","), title:l.name, date:l.date, back:l.base, keys:[...new Set(keys.concat(extra.map(x => x.key)))],
    pool:keys.flatMap(k => unitData(k).quiz.map((q, oi) => ({key:k, oi, topic:q.topic})).filter(x => has(k, x.topic)).map(({key, oi}) => ({key, oi}))).concat(extra),
    ex:keys.flatMap(k => unitData(k).ex.map((e, ei) => ({key:k, ei, lvl:e.lvl, topic:e.topic})).filter(x => has(k, x.topic))) };
}

function renderBuild(sid, id){
  PL.run = null; PL.testFrom = null;
  const el = $("#plan"), g = subjectGroup(sid), t = tocOf(selectedGrade), all = g && t ? allItems(sid) : [];
  if(!all.length){ location.replace(g ? "#plan/" + sid : "#tomorrow"); return; }
  const old = id ? lessonOf(id) : null, idx = bookIndex(sid);
  if(!PL.build || PL.build.sid !== sid || PL.build.id !== (old ? id : null)) PL.build = { sid, id:old ? id : null, sel:new Set(old ? old.items : []), tab:"book", open:{} };
  const b = PL.build, sel = b.sel, src = l => l[0] === "u" ? "book" : l[0] === "g" ? "gram" : "synt";
  const count = tab => all.filter(x => sel.has(x.id) && x.locs.some(l => src(l) === tab)).length;
  const box = x => `<label class="pl-unit${sel.has(x.id) ? " on" : ""}"><input type="checkbox" data-bi="${x.id}"${sel.has(x.id) ? " checked" : ""}><span class="pl-ut">${x.label}<small>${esc(x.sub)}${unitNo(x.key) || x.locs.length > 1 ? " · " + unitShort(x.key) : ""}</small></span></label>`;
  const toggle = (key, list) => list.length ? `<button type="button" class="linkbtn bd-all" data-ball="${key}">${list.every(x => sel.has(x.id)) ? "Κανένα" : "Όλα"}</button>` : "";
  const group = (key, title, list, inner) => { const on = list.filter(x => sel.has(x.id)).length; return `<details class="pl-chap"${b.open[key] || on ? " open" : ""} data-bk="${key}"><summary><span>${title}</span><small>${on ? on + " / " : ""}${list.length}</small></summary>${toggle(key, list)}${inner}</details>`; };
  const unitList = n => t.units[n].flatMap(([c]) => idx.get(`u:${n}:${c}`) || []).filter((x, i, a) => a.findIndex(y => y.id === x.id) === i);
  let body = "";
  if(b.tab === "book"){
    body = Object.keys(t.units).sort((a, c) => a - c).filter(n => unitList(n).length).map(n => group(`unit:${n}`, esc(tocTitle(selectedGrade, "main", n)), unitList(n), t.units[n].map(([c, h]) => {
      const list = idx.get(`u:${n}:${c}`) || [];
      const parent = t.units[n].some(([d]) => d.startsWith(c + "."));
      return `<div class="bd-sec${c.includes(".") ? " sub" : ""}"><div class="bd-sh"><span><b>${secCode(c)}${c.includes(".") ? "" : "."}</b> ${esc(h)}</span>${toggle(`u:${n}:${c}`, list)}</div>${list.length ? list.map(box).join("") : parent ? "" : `<p class="bd-none">Δεν υπάρχει ακόμα.</p>`}</div>`;
    }).join(""))).join("");
  } else {
    const k = b.tab === "gram" ? "g" : "y";
    body = [...idx.keys()].filter(l => l[0] === k).sort((a, c) => a.slice(2) - c.slice(2)).map(l => group(l, esc(tocTitle(selectedGrade, b.tab === "gram" ? "grammar" : "syntax", l.slice(2))), idx.get(l), idx.get(l).map(box).join(""))).join("") || `<p class="pnote">Δεν υπάρχει ακόμα τίποτα εδώ.</p>`;
  }
  const today = new Date();
  el.innerHTML = `<a class="back" href="${old ? old.base : "#plan/" + sid}">← ${old ? esc(old.name) : esc(g.name)}</a>
    <div class="pl-head">${subjectIcon(sid)}<div><h2 class="ct">${old ? "Αλλαγές στο μάθημα" : "Φτιάξε το μάθημά σου"}</h2><p class="pl-sub">${esc(g.name)}</p></div></div>
    <p class="pl-note">Τσέκαρε ό,τι κάνατε στην τάξη ή ό,τι έχει το διαγώνισμα: από το βιβλίο (κείμενο, λεξιλογικά, γραμματική, σύνταξη κάθε ενότητας), από τη Γραμματική ή από το Συντακτικό. Μπορείς να πάρεις το κείμενο μιας ενότητας και τη γραμματική μιας άλλης.</p>
    <div class="seg bd-tabs" role="group" aria-label="Βιβλίο">${BOOK_SRC.map(([k, name]) => `<button type="button" data-bt="${k}" aria-pressed="${b.tab === k}">${name}${count(k) ? ` <b>${count(k)}</b>` : ""}</button>`).join("")}</div>
    ${body}
    <form class="sheet pl-form" id="bd-form"><label class="pl-field"><span>Όνομα</span><input id="bd-name" maxlength="60" value="${esc(old ? old.name : `Μάθημα ${today.getDate()}/${today.getMonth() + 1}`)}"></label>
      <button class="btn" type="submit"${sel.size ? "" : " disabled"}>${old ? "Αποθήκευση" : "Φτιάξε το μάθημα"}${sel.size ? ` (${sel.size})` : ""}</button>
      <p class="pnote center">Μένει μόνο σε αυτή τη συσκευή.</p></form>`;
  el.querySelectorAll("[data-bt]").forEach(x => x.onclick = () => { b.tab = x.dataset.bt; renderBuild(sid, id); });
  el.querySelectorAll("details[data-bk]").forEach(d => d.ontoggle = () => { b.open[d.dataset.bk] = d.open; });
  const keep = f => { const y = window.scrollY; f(); renderBuild(sid, id); window.scrollTo({top:y}); };
  el.querySelectorAll("[data-bi]").forEach(x => x.onchange = () => keep(() => x.checked ? sel.add(x.dataset.bi) : sel.delete(x.dataset.bi)));
  el.querySelectorAll("[data-ball]").forEach(x => x.onclick = () => keep(() => {
    const k = x.dataset.ball, list = k.startsWith("unit:") ? unitList(k.slice(5)) : idx.get(k) || [], every = list.every(y => sel.has(y.id));
    list.forEach(y => every ? sel.delete(y.id) : sel.add(y.id));
    b.open[k] = true; const up = x.closest("details[data-bk]"); if(up) b.open[up.dataset.bk] = true;
  }));
  $("#bd-form", el).onsubmit = e => {
    e.preventDefault();
    if(!sel.size) return;
    const ls = loadLessons(), lid = b.id || "l" + Date.now().toString(36);
    ls[lid] = { name:$("#bd-name", el).value.trim() || "Μάθημα", g:selectedGrade, sid, items:all.filter(x => sel.has(x.id)).map(x => x.id), at:Date.now() };
    store.set("diab-lessons", ls);
    PL.build = null;
    if(b.id) location.replace("#les/" + lid); else location.hash = "#les/" + lid;
  };
}

function renderLesson(id, sub){
  const l = lessonOf(id);
  if(!l){ location.replace("#tomorrow"); return; }
  if(l.g !== selectedGrade) selectGrade(l.g);
  lessonPage(l, sub);
}
/* Η σελίδα ενός μαθήματος: τα κομμάτια ανά είδος, «Διάβασμα με τη σειρά» (ένα ένα: στο τέλος κάθε κάρτας ↑ ή «Επόμενο»),
   προετοιμασία και δοκιμαστικό μόνο από τις κάρτες του μαθήματος. */
function lessonPage(l, sub){
  const sc = lessonScope(l);
  if(sub === "prep" && sc.pool.length) return renderPrep(l.sid, sc);
  if(sub === "mock" && sc.pool.length) return renderMock(l.sid, sc);
  const el = $("#plan"), s = gradeSubject(l.g, l.sid), list = lessonList(l), run = PL.run && PL.run.id === l.id ? PL.run : null;
  PL.testFrom = null;
  const back = `<a class="back" href="${l.fixed ? "#tomorrow" : "#plan/" + l.sid}">← ${l.fixed ? "Αύριο" : esc(s.name)}</a>`;
  if(!list.length){ el.innerHTML = back + `<p class="pnote">Αυτό το μάθημα είναι άδειο.</p>${l.fixed ? "" : `<a class="btn" href="#build/${l.sid}/${l.id}">Αλλαγές</a>`}`; return; }
  const row = (x, n) => `<a class="fd-row" href="${x.href}" data-ln="${n}"><span class="fd-num">${n + 1}</span><span class="pl-t"><b>${x.label}</b><small>${unitLabel(x.key)} · ${esc(x.sub)}</small></span><span aria-hidden="true">›</span></a>`;
  /* Με τη σειρά του βιβλίου, ανά τμήμα: «Ενότητα 3 · Α. Κείμενο», «Γραμματική · 21ο Κεφάλαιο…» */
  const groups = [];
  list.forEach((x, i) => { const last = groups[groups.length - 1]; if(last && last.at === x.at) last.items.push([x, i]); else groups.push({ at:x.at, items:[[x, i]] }); });
  const parts = groups.map(gr => `<div class="sheet fd-list"><h3 class="pl-h">${esc(locTitle(gr.at, l.g))}</h3>${gr.items.map(([x, i]) => row(x, i)).join("")}</div>`).join("");
  const done = run && run.done, resume = run && !done && run.at > 0;
  el.innerHTML = back + `<div class="pl-head">${subjectIcon(l.sid)}<div><h2 class="ct">${esc(l.name)}</h2><p class="pl-sub">${esc(s.name)}${l.date ? ` · ${dayName(l.date)} · ${whenText(l.date)}` : ""} · ${list.length} κομμάτια</p></div></div>
    ${done ? `<p class="pl-note">Τα πέρασες όλα! Τώρα δες τι θυμάσαι με την προετοιμασία.</p>` : ""}
    <div class="pl-actions">
      <button class="btn${done ? " ghost" : ""}" data-ls-go>${resume ? `Συνέχισε από το ${run.at + 1}` : "Διάβασμα με τη σειρά"}</button>
      ${sc.pool.length ? `<a class="btn${done ? "" : " ghost"}" href="${l.base}/prep">Προετοιμασία για διαγώνισμα</a><a class="btn ghost" href="${l.base}/mock">Δοκιμαστικό διαγώνισμα</a>` : ""}
    </div>
    ${parts}
    ${l.fixed ? "" : `<div class="row"><a class="btn ghost" href="#build/${l.sid}/${l.id}">Αλλαγές</a><button class="btn ghost" data-ls-del>Διαγραφή</button></div>`}
    <p class="pnote center">${sc.pool.length ? `Οι ερωτήσεις είναι μόνο από τις κάρτες του μαθήματος (${sc.pool.length}).` : "Δεν υπάρχουν ακόμα ερωτήσεις για αυτά τα κομμάτια."}</p>`;
  const start = at => { PL.run = { id:l.id, base:l.base, list:list.map(x => x.id), hrefs:list.map(x => x.href), at, done:false }; };
  $("[data-ls-go]", el).onclick = () => { const at = resume ? run.at : 0; start(at); location.hash = list[at].href; };
  el.querySelectorAll("[data-ln]").forEach(a => a.onclick = () => start(+a.dataset.ln));
  const del = $("[data-ls-del]", el);
  if(del) del.onclick = () => { if(!confirm(`Να σβηστεί το «${l.name}»;`)) return; const ls = loadLessons(); delete ls[l.id]; store.set("diab-lessons", ls); PL.run = null; location.replace("#plan/" + l.sid); };
}
/* Μέσα σε μάθημα: αν αυτό είναι το τρέχον κομμάτι, το ↑ και το «Επόμενο» πάνε στο επόμενο κομμάτι του μαθήματος */
const unitShort = key => (strip(unitTitle(key)).match(/^(Ενότητα \d+|\d+ο Κεφάλαιο)/) || [, esc(unitName(key))])[1];
const runAt = id => PL.run && PL.run.list[PL.run.at] === id ? PL.run : null;
function runStep(d){
  const r = PL.run, j = r.at + d;
  if(j < 0) return false;
  if(j >= r.list.length){ r.done = true; location.replace(r.base); return true; }
  r.at = j; location.replace(r.hrefs[j]); return true;
}

/* Επίπεδα γνώσης. Ο μαθητής διαβάζει όπως τον βολεύει (κάρτες, βιβλίο, σημειώσεις) και εδώ ελέγχει τι ξέρει.
   Το επίπεδο βγαίνει μόνο από τον έλεγχο με όλες τις ερωτήσεις της ενότητας (#check/<κλειδί>), ποτέ από δήλωση.
   diab-level: {κλειδί: [σωστές, ερωτήσεις]}, η καλύτερη προσπάθεια, οπότε το επίπεδο μόνο ανεβαίνει.
   Βασικό: τουλάχιστον οι μισές. Προχωρημένο: 8 στις 10. Κορυφαίο: όλες. («Πλήρες» είναι η ετικέτα του καταλόγου για ενότητες με όλο το περιεχόμενο· δεν τη χρησιμοποιούμε για επίπεδο.) Από το Προχωρημένο η ενότητα είναι «έτοιμη».
   Ο κύκλος της ενότητας γεμίζει όσο το ποσοστό, με το χρώμα του μαθήματος· το ποσοστό δεν γράφεται πουθενά.
   diab-taught: ενότητες που διδάχτηκαν στην τάξη. diab-way: πώς διάλεξε να διαβάσει ("cards" ή "self").
   diab-days: {μέρα: {μάθημα: κλειδί}}, ποια ενότητα διάβασε για ποια σχολική μέρα (για το ημερολόγιο). */
const LEVEL_NAMES = ["Ξεκίνησες", "Βασικό", "Προχωρημένο", "Κορυφαίο"];
const scoreOf = key => { const v = store.get("diab-level", {})[key]; return Array.isArray(v) && v[1] > 0 ? v[0] / v[1] : null; };
const levelOf = f => f === null ? -1 : f >= 1 ? 3 : f >= 0.8 ? 2 : f >= 0.5 ? 1 : 0;
const levelName = key => { const l = levelOf(scoreOf(key)); return l < 0 ? "Χωρίς έλεγχο ακόμα" : LEVEL_NAMES[l]; };
const isReady = key => levelOf(scoreOf(key)) >= 2;
function saveLevel(key, right, n){
  const all = store.get("diab-level", {}), old = all[key];
  if(!(Array.isArray(old) && old[1] > 0 && old[0] / old[1] >= right / n)){ all[key] = [right, n]; store.set("diab-level", all); }
}
const isTaught = key => !!store.get("diab-taught", {})[key];
function setTaught(key, on){ const t = store.get("diab-taught", {}); if(on) t[key] = 1; else delete t[key]; store.set("diab-taught", t); }
function noteDay(key){
  const all = store.get("diab-days", {}), date = nextSchoolDay(), d = all[date] || (all[date] = {}), sid = key.split("/")[1];
  if(d[sid] !== key){ d[sid] = key; store.set("diab-days", all); }
}
const subjectColor = sid => `var(--c-${(SUBJECT_LOOK[sid] || ["slate"])[0]})`;
/* Ο κύκλος: f από 0 έως 1. Με label γίνεται εικόνα για τον αναγνώστη οθόνης, αλλιώς διακοσμητικός. */
function ringSvg(f, color, size, label){
  const p = Math.round(Math.max(0, Math.min(1, f || 0)) * 1000) / 10;
  return `<svg class="lring" width="${size}" height="${size}" viewBox="0 0 100 100" style="--rc:${color}" ${label ? `role="img" aria-label="${label}"` : `aria-hidden="true"`}><circle cx="50" cy="50" r="40" class="lr-t"/>${p > 0 ? `<circle cx="50" cy="50" r="40" class="lr-b" pathLength="100" stroke-dasharray="${p} 100" transform="rotate(-90 50 50)"/>` : ""}</svg>`;
}
const unitRing = (key, size) => ringSvg(scoreOf(key), subjectColor(key.split("/")[1]), size, `${unitLabel(key).replace(/<[^>]+>/g, "")}: ${levelName(key)}`);
const READY_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-3 5 3-1.5-8"/></svg>`;
const readyBadge = key => isReady(key) ? `<span class="lv-ready" title="Έτοιμος">${READY_SVG}</span>` : "";
const taughtBox = key => `<label class="lv-taught"><input type="checkbox" data-taught${isTaught(key) ? " checked" : ""}> Διδάχτηκε στην τάξη</label>`;
function bindTaught(el, key){ el.querySelectorAll("[data-taught]").forEach(x => x.onchange = () => setTaught(key, x.checked)); }

/* Στην αρχή της ενότητας: «Πώς θα το διαβάσεις;» μέχρι να διαλέξει. Μετά, ο κύκλος, το επίπεδο και ο έλεγχος. */
function unitStatus(key, p){
  const way = store.get("diab-way", {})[key], f = scoreOf(key), n = unitData(key).quiz.length;
  if(!way && !p.seen && f === null) return `<div class="sheet lv-ask"><h3 class="pl-h">Πώς θα το διαβάσεις;</h3>
      <button class="lv-way" data-way="cards"><span class="lv-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="13" height="15" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v13"/></svg></span><span class="pl-t"><b>Με τις κάρτες</b><small>${p.n} κάρτες, μία ιδέα η καθεμία, με ερωτήσεις στη διαδρομή.</small></span></button>
      <button class="lv-way" data-way="self"><span class="lv-ic self" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2zM22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z"/></svg></span><span class="pl-t"><b>Το διάβασα αλλού</b><small>Από το βιβλίο ή τις σημειώσεις σου. Πάμε κατευθείαν στον έλεγχο: ${n} ερωτήσεις.</small></span></button>
      <p class="pnote">Μπορείς να αλλάξεις τρόπο όποτε θέλεις. Οι κάρτες μένουν εδώ.</p>${taughtBox(key)}</div>`;
  return `<div class="sheet lv-card"><div class="lv-row">${unitRing(key, 56)}<span class="pl-t"><b>${levelName(key)}${readyBadge(key)}</b><small>${f === null ? "Όταν νιώσεις έτοιμος, κάνε τον έλεγχο. Ο κύκλος γεμίζει όσο πιο πολλές βρίσκεις." : f >= 1 ? "Τις βρήκες όλες!" : "Ο κύκλος γεμίζει όσο πιο πολλές βρίσκεις."}</small></span></div>
      <a class="btn${f === null && way === "self" ? "" : " ghost"}" href="#check/${key}">${f === null ? `Έλεγχος: ${n} ερωτήσεις` : `Ξανά ο έλεγχος: ${n} ερωτήσεις`}</a>${taughtBox(key)}</div>`;
}
function bindUnitStatus(el, key){
  el.querySelectorAll("[data-way]").forEach(b => b.onclick = () => {
    const w = store.get("diab-way", {}); w[key] = b.dataset.way; store.set("diab-way", w);
    if(b.dataset.way === "self") location.hash = "#check/" + key; else unitFeed(key);
  });
  bindTaught(el, key);
}

/* Έλεγχος (#check/<κλειδί>): όλες οι ερωτήσεις της ενότητας, με άλλη σειρά κάθε φορά. Στο τέλος, το επίπεδο. */
function renderCheck(key){
  if(ALIAS[key]){ location.replace("#check/" + ALIAS[key]); return; }
  const u = unitData(key);
  if(!u || !u.quiz?.length || !SHOWN_GRADES.includes(key.split('/')[0])){ location.replace("#tomorrow"); return; }
  noteDay(key);
  const el = $("#plan"), sid = key.split("/")[1];
  if(!PL.check || PL.check.key !== key) PL.check = { key, z:newQuiz(unitItems(key), "unit"), before:levelOf(scoreOf(key)) };
  const z = PL.check.z, rr = () => renderCheck(key), top = () => window.scrollTo({top:0});
  const head = `<div class="pl-bar"><div><span class="ref">Έλεγχος · ${unitName(key)}</span><h2 class="pl-where">${unitLabel(key)}</h2></div><span class="pl-tools"><a class="pl-round" href="#study/${key}" aria-label="Κλείσιμο"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></a></span></div>`;
  if(z.done){
    const {right} = quizScore(z), n = z.qs.length, best = levelOf(scoreOf(key)), up = best > PL.check.before, deck = deckOf(key);
    const miss = [...new Set(z.qs.filter((q, i) => !(z.picked[i] !== undefined && q.opts[z.picked[i]].ok)).map(q => u.quiz[q.oi].topic).filter(t => Number.isInteger(t) && deck[t]))].sort((a, b) => a - b);
    const title = up && best >= 1 ? (best === 3 ? "Κορυφαίο! Τις βρήκες όλες!" : `Έφτασες στο ${LEVEL_NAMES[best]}!`) : best >= 1 ? `Είσαι στο ${LEVEL_NAMES[best]}` : "Καλή αρχή!";
    const steps = [["Βασικό", "τουλάχιστον τις μισές"], ["Προχωρημένο", "8 στις 10"], ["Κορυφαίο", "όλες σωστές"]];
    el.innerHTML = head + `<div class="sheet lv-result">
        ${ringSvg(scoreOf(key), subjectColor(sid), 180, `${unitLabel(key).replace(/<[^>]+>/g, "")}: ${levelName(key)}`)}
        <h2 class="ct">${title}</h2>
        <p class="pl-sub">Αυτή τη φορά: ${right} σωστές από ${n}</p>
        <ul class="lv-steps">${steps.map(([name, rule], j) => `<li${best > j ? ` class="on"` : ""}><span>${name} · ${rule}</span><b>${best > j ? "✓" : best === j ? "επόμενο" : ""}</b></li>`).join("")}</ul></div>
      ${isReady(key) ? `<div class="sheet lv-badge">${READY_SVG}<span class="pl-t"><b>${unitLabel(key)}: έτοιμος</b><small>Μένει, ό,τι κι αν γίνει μετά.</small></span></div>` : ""}
      ${best < 3 && miss.length ? `<div class="sheet fd-list"><h3 class="pl-h">${best >= 2 ? "Για το Κορυφαίο" : "Ας τα ξαναδούμε"}</h3><p class="pnote">Δες τις κάρτες όσων σου ξέφυγαν και ξαναδοκίμασε. Οι ερωτήσεις ανακατεύονται κάθε φορά.</p>${miss.map(t => `<a class="fd-row" href="#study/${key}/c/${t}"><span class="fd-num">${t + 1}</span><span class="pl-t"><b>${cardTitle(key, deck[t])}</b></span><span aria-hidden="true">${UI_ICONS.next}</span></a>`).join("")}</div>` : ""}
      <div class="pl-actions"><button class="btn" data-lv-again>Ξανά ο έλεγχος</button><button class="btn ghost" data-lv-review>Δες τις απαντήσεις</button><a class="btn ghost" href="#study/${key}">Στις κάρτες της ενότητας</a></div>`;
    $("[data-lv-again]", el).onclick = () => { PL.check = null; rr(); top(); };
    $("[data-lv-review]", el).onclick = () => { z.done = false; z.qi = 0; rr(); top(); };
    return;
  }
  const v = quizView(z, rr);
  el.innerHTML = head + `<p class="pnote">Όλες οι ερωτήσεις της ενότητας, με άλλη σειρά κάθε φορά. Από εδώ βγαίνει το επίπεδό σου.</p>` + v.body;
  keyNav = v.go;
  el.querySelectorAll("[data-nav]").forEach(b => b.onclick = () => v.go && v.go(+b.dataset.nav));
  const slide = $(".slide", el);
  if(slide && v.go) swipe(slide, v.go);
  bindQuiz(el, z, rr, { top, finish:() => { saveLevel(key, quizScore(z).right, z.qs.length); saveBest(key, gradeOf(z)); } });
}

/* Ημερολόγιο (#calendar ή #calendar/2026-10): οι σχολικές μέρες του μήνα. Κάθε μέρα έχει έναν κύκλο για κάθε μάθημα
   του προγράμματος (το πολύ 7), στο χρώμα του μαθήματος, γεμάτο όσο το επίπεδο της ενότητας που διάβασες για εκείνη τη μέρα.
   Χωρίς μετρητές και χωρίς σερί: τίποτα δεν μηδενίζεται. */
const MONTHS_NOM = ["Ιανουάριος", "Φεβρουάριος", "Μάρτιος", "Απρίλιος", "Μάιος", "Ιούνιος", "Ιούλιος", "Αύγουστος", "Σεπτέμβριος", "Οκτώβριος", "Νοέμβριος", "Δεκέμβριος"];
function calendarDay(date, sched, days){
  const wd = dayAt(date).getDay(), ids = [];
  if(sched && sched.g === selectedGrade) sched.d[wd - 1].forEach(v => { if(v && !v.startsWith("~") && !ids.includes(v)) ids.push(v); });
  Object.keys(days[date] || {}).forEach(sid => { if(!ids.includes(sid) && gradeSubject(selectedGrade, sid)) ids.push(sid); });
  return ids.slice(0, 7).map(sid => ({ sid, key:(days[date] || {})[sid] || null }));
}
function renderCalendar(ym){
  const el = $("#plan"), now = new Date(), m0 = /^\d{4}-\d\d$/.test(ym || "") ? ym.split("-").map(Number) : [now.getFullYear(), now.getMonth() + 1];
  const [y, m] = m0, sched = loadSchedule(), days = store.get("diab-days", {}), today = ymd(now), last = new Date(y, m, 0).getDate();
  const mk = (yy, mm) => `#calendar/${yy}-${String(mm).padStart(2, "0")}`, prev = m === 1 ? mk(y - 1, 12) : mk(y, m - 1), next = m === 12 ? mk(y + 1, 1) : mk(y, m + 1);
  const dates = [];
  for(let d = 1; d <= last; d++){ const s = ymd(new Date(y, m - 1, d)), wd = dayAt(s).getDay(); if(wd >= 1 && wd <= 5) dates.push(s); }
  const sel = dates.includes(PL.calDay) ? PL.calDay : dates.includes(today) ? today : dates[0];
  const lead = dates.length ? dayAt(dates[0]).getDay() - 1 : 0;
  const cell = s => { const list = calendarDay(s, sched, days);
    return `<button class="cal-d${s === today ? " today" : ""}${s === sel ? " sel" : ""}" data-cal="${s}" aria-pressed="${s === sel}" aria-label="${dayName(s)}${list.length ? `, ${list.length === 1 ? "1 μάθημα" : list.length + " μαθήματα"}` : ""}"><span class="cal-n">${dayAt(s).getDate()}</span><span class="cal-rings">${list.map(x => ringSvg(x.key ? scoreOf(x.key) : 0, subjectColor(x.sid), 14)).join("")}</span></button>`; };
  const detail = calendarDay(sel, sched, days);
  el.innerHTML = `<a class="back" href="#tomorrow">${UI_ICONS.back}Αύριο</a>
    <div class="cal-head"><a class="pl-round" href="${prev}" aria-label="Προηγούμενος μήνας"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></a><h2 class="ct">${MONTHS_NOM[m - 1]} ${y}</h2><a class="pl-round" href="${next}" aria-label="Επόμενος μήνας"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg></a></div>
    <div class="cal-grid cal-wd" aria-hidden="true"><span>ΔΕ</span><span>ΤΡ</span><span>ΤΕ</span><span>ΠΕ</span><span>ΠΑ</span></div>
    <div class="cal-grid">${"<span></span>".repeat(Math.max(0, lead))}${dates.map(cell).join("")}</div>
    <div class="sheet cal-detail"><h3 class="pl-h">${dayName(sel)}</h3>
      ${detail.length ? detail.map(x => { const s = gradeSubject(selectedGrade, x.sid), has = unitsOf(x.sid).length;
        return `<a class="cal-row" href="${x.key ? "#study/" + x.key : has ? "#plan/" + x.sid : courseHref(selectedGrade, x.sid)}">${ringSvg(x.key ? scoreOf(x.key) : 0, subjectColor(x.sid), 34)}<span class="pl-t"><b>${esc(s.name)}${x.key ? readyBadge(x.key) : ""}</b><small>${x.key ? `${unitLabel(x.key)} · ${levelName(x.key)}` : !has ? "Χωρίς ερωτήσεις στη σελίδα" : sel >= today ? "Διάλεξε ενότητα" : "Δεν διάβασες ενότητα εδώ γι' αυτή τη μέρα"}</small></span><span aria-hidden="true">${UI_ICONS.next}</span></a>`; }).join("")
        : `<p class="pnote">${sched ? "Δεν έχεις μαθήματα στο πρόγραμμα για αυτή τη μέρα." : `Γράψε το πρόγραμμά σου και εδώ θα βλέπεις τα μαθήματα κάθε μέρας. <a href="#schedule">Το πρόγραμμά μου</a>`}</p>`}</div>
    <p class="pnote center">Κάθε κύκλος είναι ένα μάθημα της μέρας. Γεμίζει με τον έλεγχο της ενότητας που διάβασες γι' αυτή τη μέρα. Όλα μένουν μόνο σε αυτή τη συσκευή.</p>`;
  el.querySelectorAll("[data-cal]").forEach(b => b.onclick = () => { PL.calDay = b.dataset.cal; renderCalendar(`${y}-${String(m).padStart(2, "0")}`); });
}
