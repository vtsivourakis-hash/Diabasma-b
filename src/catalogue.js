// All textbook content remains hosted by ebooks.edu.gr; only its index is bundled.
const CATALOGUE = /*__CURRICULUM__*/;
const OFFICIAL_CONTENT = /*__OFFICIAL_CONTENT__*/;
const EXPLANATIONS = /*__EXPLANATIONS__*/;
const LESSON_GUIDES = (()=>{
 const data=/*__LESSON_GUIDES__*/;
 const entries={},byRoute={};
 for(const group of data.groups)for(const [si,title,suffix,printedPage,pdfPage,topic]of group.rows){
  const key=group.scope+'/'+si;
  entries[key]={...group.base,sectionIndex:si,title,source:group.sourceBase+suffix,...(printedPage?{printedPage}:{}),...(pdfPage?{pdfPage}:{}),...(topic?{topic}:{})};
  if(group.base.kind==='section'){entries[key].route=key;byRoute[key]=key;}
 }
 return {notice:data.notice,knowledge:data.knowledge,counts:data.counts,entries,byRoute};
})();
const GUIDE_SUBJECT_INDEX=Object.entries(LESSON_GUIDES.entries).reduce((map,row)=>{const key=row[1].grade+'/'+row[1].subject;(map[key]||(map[key]=[])).push(row);return map;},{});
const EUROPE_MAP = /*__EUROPE_MAP__*/;
const getGrade = id => CATALOGUE.grades.find(g => g.id === id);
/* Οι διαθέσιμες τάξεις προέρχονται από τον κατάλογο. */
const SHOWN_GRADES = CATALOGUE.grades.map(grade => grade.id);

const shownGrades = () => CATALOGUE.grades.filter(g => SHOWN_GRADES.includes(g.id));
const schoolLevel = id => CATALOGUE.levels.find(level => level.id === id);
const levelHref = id => `#level/${id}`;
let selectedGrade = 'B';
try { const saved = JSON.parse(localStorage.getItem('diab-grade')); if(SHOWN_GRADES.includes(saved)) selectedGrade = saved; } catch(e){}
const normalizeSearch = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('el').replace(/ς/g,'σ');
const gradeSubject = (grade, id) => getGrade(grade)?.subjects.find(s => s.id === id);
const courseHref = (grade, id) => `#course/${grade}/${id}`;
const lessonHref = (grade, subject, book, section) => `#lesson/${grade}/${subject}/${book}/${section}`;
const external = (url, label, cls='') => `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label} ${UI_ICONS.external}<span class="sr-only"> (νέα καρτέλα)</span></a>`;
function selectGrade(id){
  if(!SHOWN_GRADES.includes(id)) return;
  selectedGrade = id;
  store.set('diab-grade', id);
}
function renderGradeNav(activeLevel){
  const nav = $('#grade-nav');
  nav.dataset.expanded = 'false';
  nav.innerHTML = `<button class="mobile-grade-toggle" type="button" aria-expanded="false" aria-controls="grade-options"><span><small>Η τάξη σου</small><strong>${esc(activeLevel?.label || getGrade(selectedGrade).label)}</strong></span><span class="grade-toggle-label">Αλλαγή <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></span></button><div id="grade-options" class="grade-options">` + CATALOGUE.levels.map(level => {
    const current = level.id === activeLevel?.id ? ' aria-current="page"' : '';
    const years = shownGrades().filter(g => g.level === level.id);
    const links = years.map(g => `<a href="#class/${g.id}"${!activeLevel && g.id === selectedGrade ? ' aria-current="page"' : ''}>${esc(g.label)}</a>`).join('');
    return `<div class="grade-level" role="group" aria-label="${esc(level.label)}"><a class="grade-level-label" href="${levelHref(level.id)}"${current}>${esc(level.label)} <span aria-hidden="true">→</span></a><div class="grade-level-links">${links}</div></div>`;
  }).join('') + '</div>';
  nav.querySelector('.mobile-grade-toggle').onclick = event => {
    const expanded = nav.dataset.expanded !== 'true';
    nav.dataset.expanded = String(expanded);
    event.currentTarget.setAttribute('aria-expanded', String(expanded));
  };
  nav.onkeydown = event => {if(event.key === 'Escape'){nav.dataset.expanded='false';const button=nav.querySelector('.mobile-grade-toggle');button.setAttribute('aria-expanded','false');button.focus();}};
  $('#classes-tab').href = activeLevel ? levelHref(activeLevel.id) : `#class/${selectedGrade}`;
  $('.brand-mark').setAttribute('aria-label',`Διάβασμα · ${getGrade(selectedGrade).label} · Αρχική`);
}
function connectionNotice(){
  return `<p class="connection-note${navigator.onLine?'':' offline'}" data-connection>${navigator.onLine?'Τα επίσημα βιβλία ανοίγουν σε νέα καρτέλα και χρειάζονται σύνδεση στο διαδίκτυο.':'Είσαι εκτός σύνδεσης. Ο κατάλογος και οι αποθηκευμένες σημειώσεις λειτουργούν. Για τα επίσημα βιβλία χρειάζεται διαδίκτυο ή ένα PDF που έχεις ήδη κατεβάσει.'}</p>`;
}
for(const event of ['online','offline']) window.addEventListener(event,()=>document.querySelectorAll('[data-connection]').forEach(el=>{el.outerHTML=connectionNotice();}));
/* Χρώμα και εικονίδιο για κάθε μάθημα. Τα χρώματα είναι μεταβλητές (--c-…) και στα τρία μπλοκ του template. */
const SUBJECT_LOOK = {
  math:['violet','<path d="M3 13h3l3 7 5-16h7"/>'],
  physics:['cyan','<ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>'],
  chemistry:['lime','<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/><path d="M7.5 15h9"/>'],
  biology:['green','<path d="M5 20c0-9 6-15 15-15 0 9-6 15-15 15z"/><path d="M5 20l8-8"/>'],
  geography:['blue','<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>'],
  history:['amber','<path d="M3 9l9-5 9 5"/><path d="M5 9h14M6 9v9M10 9v9M14 9v9M18 9v9M4 20h16"/>'],
  ancient:['fuchsia','<path d="M7 4h11v13a3 3 0 0 1-3 3H6"/><path d="M6 20a3 3 0 0 1-3-3h11a3 3 0 0 0 3 3"/><path d="M10 8h5M10 12h5"/>'],
  translated:['rose','<path d="M20 4c-7 0-12 5-13 12l-3 4"/><path d="M7 16c4 0 9-3 11-8"/>'],
  language:['orange','<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>'],
  literature:['teal','<path d="M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1z"/><path d="M12 6v14"/>'],
  religion:['slate','<path d="M12 3c1.6 2 1.6 3.6 0 5-1.6-1.4-1.6-3 0-5z"/><path d="M9 11h6v10H9z"/>'],
  ethics:['slate','<path d="M12 4v16M6 20h12M5 8h14"/><path d="M5 8l-3 6h6zM19 8l-3 6h6z"/>'],
  english:['slate','<path d="M4 6h9M8.5 4v2M6 6c0 4 2.5 6.5 6 7.5M11 6c0 4-2.5 6.5-6 7.5"/><path d="M13 20l4-9 4 9M14.5 17h5"/>'],
  french:['slate','<path d="M4 6h9M8.5 4v2M6 6c0 4 2.5 6.5 6 7.5M11 6c0 4-2.5 6.5-6 7.5"/><path d="M13 20l4-9 4 9M14.5 17h5"/>'],
  german:['indigo','<path d="M4 6h9M8.5 4v2M6 6c0 4 2.5 6.5 6 7.5M11 6c0 4-2.5 6.5-6 7.5"/><path d="M13 20l4-9 4 9M14.5 17h5"/>'],
  italian:['slate','<path d="M4 6h9M8.5 4v2M6 6c0 4 2.5 6.5 6 7.5M11 6c0 4-2.5 6.5-6 7.5"/><path d="M13 20l4-9 4 9M14.5 17h5"/>'],
  computing:['slate','<path d="M3 4h18v12H3z"/><path d="M8 20h8M12 16v4"/>'],
  technology:['slate','<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>'],
  music:['slate','<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'],
  art:['slate','<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-.9 2-2s-1-1.6-1-2.6 1-1.4 2-1.4h2a4 4 0 0 0 4-4c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="11" r="1" fill="currentColor"/><circle cx="10" cy="7" r="1" fill="currentColor"/><circle cx="15" cy="7.5" r="1" fill="currentColor"/>'],
  pe:['slate','<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.5 3 3.5 15 0 18M12 3c-3.5 3-3.5 15 0 18"/>'],
  skills:['slate','<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6l-5.4 2.9 1.2-6-4.5-4.2 6.1-.7z"/>']
};
Object.assign(SUBJECT_LOOK,{
  geometry:['violet','<path d="M4 20 12 4l8 16zM8 20v-4h4"/><circle cx="12" cy="4" r="1"/>'],
  economics:['amber','<path d="M4 20V10h4v10M10 20V6h4v14M16 20V3h4v17M3 20h18"/>'],
  health:['rose','<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>'],
  electronics:['cyan','<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4M10 10h4v4h-4z"/>'],
  engineering:['orange','<path d="m14 5 5-2a6 6 0 0 1-7 8L5 20l-3-3 9-7a6 6 0 0 1 3-7z"/>'],
  maritime:['blue','<path d="M12 4v16M7 8h10M3 13c0 5 4 7 9 7s9-2 9-7M3 13l-1 4M21 13l1 4"/><circle cx="12" cy="4" r="2"/>'],
  agriculture:['green','<path d="M12 21V10M12 15C5 15 3 11 3 6c6 0 9 3 9 9zM12 11c0-6 3-8 9-8 0 5-3 8-9 8z"/>'],
  design:['fuchsia','<path d="m4 16 12-12 4 4L8 20H4zM13 7l4 4M3 4h6M3 4v6M14 21h7v-7"/>'],
  tourism:['teal','<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V3h8v4M7 7v14M17 7v14"/>'],
  education:['indigo','<path d="m2 8 10-5 10 5-10 5zM6 10v7c4 3 8 3 12 0v-7M22 8v8"/>']
});
// Lyceum catalogue IDs identify source records; their names identify the subject.
const SUBJECT_LOOK_RULES=[
  ['english',/αγγλικ/],['french',/γαλλικ/],['german',/γερμανικ/],['italian',/ιταλικ/],
  ['ancient',/αρχαι|λατιν/],['literature',/λογοτεχν/],['language',/ελληνικ.*γλωσσ|νεα ελληνικ|νεοελληνικ/],
  ['geometry',/γεωμετρ/],['math',/αλγεβρ|μαθηματικ|στατιστικ/],
  ['health',/υγει|υγιειν|ανατομ|φυσιολογ|φυσιοθεραπ|νοσηλ|ιατρ|μαιευ|παθολογ|φαρμακ|μικροβιο|χειρουργ|οδοντ|τοξικολογ|ακτινο|αιματολογ|δερματολογ|λουτροθεραπ|spa/],
  ['biology',/βιολογ/],['chemistry',/χημει/],['physics',/^φυσικη$|φυσικα μεσα/],
  ['art',/ιστορια τησ τεχνησ/],['history',/ιστορι|πολιτιστικ.*κληρονομ/],['religion',/θρησκευ/],
  ['ethics',/φιλοσοφ|πολιτικη παιδεια|δικαι|νομοθεσ/],
  ['maritime',/ναυτ|ναυπηγ|πλοι|γεφυρα|φυλακη/],
  ['agriculture',/γεωπον|γεωργ|αγροτ|φυτ|κηπ|ζωικ|αειφορ|υδατοκαλλιεργ|τοπιου/],
  ['design',/σχεδι|συνθεσ|αρχιτεκτ|τεχνεσ|κοσμημα|ενδυμα|υφασμ|πατρον|αισθητικ|κομμω|εκτυπωσ/],
  ['computing',/πληροφορ|υπολογισ|προγραμματισ|δικτυ|διαδικτ|η\/υ|δεδομεν/],
  ['electronics',/ηλεκτρ|ηλεκτρον|κυκλωμ|ψηφιακ|τηλεπικ|αυτοματισ|αισθητηρ|ρομποτικ/],
  ['tourism',/τουρισ|ξενοδοχ|τροφιμ|ποτ/],['economics',/οικονομ|λογιστικ|μαρκετινγκ|marketing|φορολογ|επιχειρη|εφοδιαστικ|logistics|πωλησ|γραφειου/],
  ['education',/παιδαγωγ|προσχολ|βρεφ|ψυχολογ|διαπροσωπ|επαγγελματικ.*προσανατολισ/],
  ['engineering',/μηχαν|αυτοκινητ|δομικ|κτιριακ|τεχνικ.*εργ|κατασκευ|υλικ|θερμαν|ψυξ|κλιματισ|καυση|υδρευσ|αποχετευ|ξυλ|επιπλ/],
  ['technology',/τεχνολογ|εργασιακ/]
];
function subjectLook(subject){
  const id=typeof subject==='string'?subject:subject.id;
  if(SUBJECT_LOOK[id])return SUBJECT_LOOK[id];
  const name=normalizeSearch(typeof subject==='string'?'':subject.name);
  const match=SUBJECT_LOOK_RULES.find(([,pattern])=>pattern.test(name));
  return SUBJECT_LOOK[match?match[0]:'skills'];
}
function subjectIcon(subject,cls=''){
  const [c,paths]=subjectLook(subject);
  return `<span class="subject-icon${cls?' '+cls:''}" style="--sc:var(--c-${c})" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg></span>`;
}
/* Τι θα βρει ο μαθητής σε κάθε ενότητα βιβλίου:
   full  = Πλήρες: περίληψη, λέξεις, ερωτήσεις και λυμένες, όλα γραμμένα για αυτή την ενότητα
   expl  = Εξήγηση: σύντομη εξήγηση· οι ερωτήσεις και οι δραστηριότητες είναι γενικές
   guide = Οδηγός: γενικές οδηγίες μελέτης· το περιεχόμενο είναι στο επίσημο βιβλίο
   Πλήρες περιεχόμενο έρχεται από τα official-lessons ή από το content/ (C), και μέσω του ALIAS για ενότητες που καλύπτει άλλη ενότητα. */
const lessonLevel = key => {const content=unitData(ALIAS[key] || key);return content ? (content.editorialStatus==='draft'?'draft':'full') : EXPLANATIONS[key] ? 'expl' : 'guide';};
const LEVEL_CHIP = {full:'<span class="chip ok">Πλήρες</span>', draft:'<span class="chip">Προσχέδιο</span>', expl:'<span class="chip expl">Εξήγηση</span>', guide:'<span class="chip">Οδηγός</span>'};
/* Σχήματα στις κάρτες της περίληψης ("fig"): απλά διαγράμματα από δεδομένα, ως inline SVG.
   Τα χρώματα έρχονται από τα tokens, οπότε δουλεύουν σε light και dark. Το "alt" περιγράφει το σχήμα για αναγνώστες οθόνης·
   το "explain" εξηγεί στον μαθητή πώς διαβάζεται, σαν δεύτερο παράδειγμα (κουτί «Στο σχήμα»).
   line:    άξονας με σημεία και βέλη (θέση, μετατόπιση)       {min, max, step, unit, points:[{x, label}], arrows:[{from, to, label}]}
   forces:  σώμα με δυνάμεις από το κέντρο του                 {body, ground, forces:[{dir:up|down|left|right, len, label}]}
   compose: δύο κάθετες δυνάμεις και η συνισταμένη τους        {a:{len, label}, b:{len, label}, r}
   depth:   δοχείο με νερό και σημεία σε βάθη                  {h, step, unit, points:[{h, label}]}
   vessels: συγκοινωνούντα δοχεία με ίδια στάθμη               {label}
   buoy:    δυναμόμετρο στον αέρα και στο νερό                 {air, water}
   press:   υδραυλικό πιεστήριο                                {f1, f2, a1, a2}
   scales:  οι κλίμακες Κελσίου, Κέλβιν, Φαρενάιτ (από τους °C) {rows:[{c, label}]}
   energy:  στήλες δυναμικής (u) και κινητικής (k) ενέργειας  {unit, cols:[{label, u, k}]}
   chain:   αλυσίδα μετατροπών ενέργειας, από πάνω προς τα κάτω {steps:[…], via:[…]}
   split:   μια ποσότητα μοιρασμένη σε μέρη (π.χ. απόδοση)    {total, parts:[{label, v}]}
   balance: ζυγαριά σε ισορροπία, μία ή περισσότερες φορές     {steps:[{eq, l:[x, n], r:[x, n]}]} (x σακουλάκια, n βαρίδια του 1)
   map:     χάρτης της Ευρώπης (src/europe-map.json)          {view, hl:[{c:[ADM0_A3], k, label}], names:[ADM0_A3], rivers:[{r, label}], points:[{lon, lat, label, at}]} */
let figSeq = 0;
const figText = (x, y, t, a = 'middle', cls = '') => `<text x="${x}" y="${y}" text-anchor="${a}"${cls ? ` class="${cls}"` : ''}>${esc(t)}</text>`;
function figArrowDefs(id){
  return `<defs>${['a','b','c'].map(k => `<marker id="${id}${k}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="fig-${k}"/></marker>`).join('')}</defs>`;
}
function figLine(f, id){
  const W = 320, L = 24, R = 300, ax = 92, step = f.step || 1, span = f.max - f.min, X = v => L + (v - f.min) / span * (R - L);
  let s = `<line x1="${L - 10}" y1="${ax}" x2="${R + 12}" y2="${ax}" class="fig-axis" marker-end="url(#${id}c)"/>`;
  for(let v = f.min; v <= f.max + 1e-9; v += step){
    const x = X(v).toFixed(1), zero = Math.abs(v) < 1e-9;
    s += `<line x1="${x}" y1="${ax - (zero ? 7 : 4)}" x2="${x}" y2="${ax + (zero ? 7 : 4)}" class="fig-axis"/>` + figText(x, ax + 20, String(+v.toFixed(2)).replace('.', ','), 'middle', zero ? 'fig-strong' : 'fig-small');
  }
  if(f.unit) s += figText(R + 12, ax - 9, `x (${f.unit})`, 'end', 'fig-small');
  (f.arrows || []).forEach((a, i) => {
    const y = ax - 26 - i * 26, x1 = X(a.from), x2 = X(a.to), k = i % 2 ? 'b' : 'a';
    s += `<line x1="${x1.toFixed(1)}" y1="${y}" x2="${x2.toFixed(1)}" y2="${y}" class="fig-${k} fig-vec" marker-end="url(#${id}${k})"/>` + figText(((x1 + x2) / 2).toFixed(1), y - 7, a.label, 'middle', 'fig-label');
  });
  (f.points || []).forEach(p => { const x = X(p.x).toFixed(1); s += `<circle cx="${x}" cy="${ax}" r="5" class="fig-dot"/>` + figText(x, ax + 38, p.label, 'middle', 'fig-label'); });
  const n = (f.arrows || []).length, top = n ? ax - 26 - (n - 1) * 26 - 24 : ax - 26;
  return {box: `0 ${top} ${W} ${ax + 46 - top}`, body: s};
}
function figForces(f, id){
  const cx = 160, cy = 96, u = 18, V = {up:[0,-1], down:[0,1], left:[-1,0], right:[1,0]};
  let s = f.ground ? `<line x1="70" y1="${cy + 20}" x2="250" y2="${cy + 20}" class="fig-axis"/><path d="M70 ${cy + 20}${Array.from({length:9}, (_, i) => `M${80 + i * 20} ${cy + 20}l-8 8`).join('')}" class="fig-axis"/>` : '';
  s += `<rect x="${cx - 26}" y="${cy - 20}" width="52" height="40" rx="6" class="fig-body"/>` + (f.body ? figText(cx + 32, cy - 26, f.body, 'start', 'fig-small') : '');
  let top = cy - 40, bottom = cy + (f.ground ? 34 : 26), left = 0, right = 320;
  f.forces.forEach(g => {
    const [dx, dy] = V[g.dir], len = 26 + g.len * u, x2 = cx + dx * len, y2 = cy + dy * len, k = g.dir === 'down' ? 'b' : 'a';
    const lx = x2 + dx * 8 + (dy ? 8 : 0), ly = y2 + dy * 14 + (dx ? -8 : 0) + 4;
    const tw = g.label.length * 7.4;
    top = Math.min(top, ly - 16); bottom = Math.max(bottom, ly + 8);
    if(dx < 0) left = Math.min(left, lx - tw - 6); else right = Math.max(right, lx + tw + 6);
    s += `<line x1="${cx}" y1="${cy}" x2="${x2}" y2="${y2}" class="fig-${k} fig-vec" marker-end="url(#${id}${k})"/>` + figText(lx, ly, g.label, dx < 0 ? 'end' : 'start', 'fig-label');
  });
  const side = Math.max(-left, right - 320);
  return {box:`${-side} ${top} ${320 + 2 * side} ${bottom - top}`, body:s};
}
function figCompose(f, id){
  const ox = 60, oy = 160, u = 26, ax = ox + f.a.len * u, by = oy - f.b.len * u;
  const s = `<path d="M${ax} ${oy}V${by}H${ox}" class="fig-guide"/>`
    + `<line x1="${ox}" y1="${oy}" x2="${ax}" y2="${oy}" class="fig-a fig-vec" marker-end="url(#${id}a)"/>` + figText((ox + ax) / 2, oy + 20, f.a.label, 'middle', 'fig-label')
    + `<line x1="${ox}" y1="${oy}" x2="${ox}" y2="${by}" class="fig-a fig-vec" marker-end="url(#${id}a)"/>` + figText(ox - 8, (oy + by) / 2, f.b.label, 'end', 'fig-label')
    + `<line x1="${ox}" y1="${oy}" x2="${ax}" y2="${by}" class="fig-b fig-vec" marker-end="url(#${id}b)"/>` + figText(ax + 10, by + 4, f.r, 'start', 'fig-label fig-strong')
    + `<path d="M${ox + 12} ${oy}V${oy - 12}H${ox}" class="fig-guide"/>`;
  const w = Math.max(ax + 90, 220);
  return {box:`${(w - 320) / 2} ${by - 20} 320 ${oy + 30 - (by - 20)}`, body:s};
}
function figDepth(f){
  const L = 110, R = 230, top = 34, bot = 184, sc = (bot - top) / f.h, Y = h => top + h * sc;
  let s = `<rect x="${L}" y="${top}" width="${R - L}" height="${bot - top}" class="fig-water"/><path d="M${L} ${top - 18}V${bot}H${R}V${top - 18}" class="fig-wall"/><line x1="${L}" y1="${top}" x2="${R}" y2="${top}" class="fig-surface"/>`;
  for(let h = 0; h <= f.h + 1e-9; h += f.step || 1) s += `<line x1="${L - 6}" y1="${Y(h)}" x2="${L}" y2="${Y(h)}" class="fig-axis"/>` + figText(L - 10, Y(h) + 4, `${String(h).replace('.', ',')} ${f.unit || 'm'}`, 'end', 'fig-small');
  (f.points || []).forEach((p, i) => { const x = L + 30 + i * 30, y = Y(p.h); s += `<line x1="${x}" y1="${y}" x2="${R + 6}" y2="${y}" class="fig-guide"/><circle cx="${x}" cy="${y}" r="5" class="fig-dot"/>` + figText(R + 10, y + 4, p.label, 'start', 'fig-label'); });
  return {box:'0 6 360 192', body:s};
}
function figVessels(f){
  const lvl = 62, base = 160, t = 30, tube = 14;
  const wl = 250 + 12 * (lvl - t) / (base - t), wr = 302 - 12 * (lvl - t) / (base - t);
  const water = `M40 ${lvl}H60V${base}H130V${lvl}H210V${base}H262L${wl} ${lvl}H${wr}L290 ${base}V${base + tube}H40Z`;
  const walls = `M40 ${t}V${base + tube}H290V${base}L302 ${t}M250 ${t}L262 ${base}H210V${t}M130 ${t}V${base}H60V${t}`;
  const s = `<path d="${water}" class="fig-water"/><path d="${walls}" class="fig-wall"/><line x1="24" y1="${lvl}" x2="318" y2="${lvl}" class="fig-guide"/>` + figText(171, t - 10, f.label || 'ίδια στάθμη', 'middle', 'fig-label');
  return {box:'0 0 330 192', body:s};
}
function figBuoy(f, id){
  const scene = (cx, reading, inWater) => {
    let s = `<line x1="${cx - 20}" y1="10" x2="${cx + 20}" y2="10" class="fig-axis"/><rect x="${cx - 9}" y="14" width="18" height="52" rx="4" class="fig-body"/>`
      + `<path d="M${cx} 18${Array.from({length:6}, (_, i) => `l${i % 2 ? -6 : 6} 7`).join('')}" class="fig-axis"/>` + figText(cx + 16, 44, reading, 'start', 'fig-label fig-strong')
      + `<line x1="${cx}" y1="66" x2="${cx}" y2="${inWater ? 108 : 96}" class="fig-axis"/>`;
    const by = inWater ? 108 : 96;
    if(inWater) s = `<rect x="${cx - 46}" y="84" width="92" height="82" class="fig-water"/><path d="M${cx - 46} 74V166H${cx + 46}V74" class="fig-wall"/><line x1="${cx - 46}" y1="84" x2="${cx + 46}" y2="84" class="fig-surface"/>` + s;
    s += `<rect x="${cx - 16}" y="${by}" width="32" height="28" rx="4" class="fig-block"/>`;
    if(inWater) s += `<line x1="${cx}" y1="${by + 54}" x2="${cx}" y2="${by + 32}" class="fig-a fig-vec" marker-end="url(#${id}a)"/>` + figText(cx - 8, by + 52, 'άνωση', 'end', 'fig-small');
    return s + figText(cx, 186, inWater ? 'στο νερό' : 'στον αέρα', 'middle', 'fig-small');
  };
  return {box:'0 0 320 194', body: scene(90, f.air, false) + scene(220, f.water, true)};
}
function figPress(f, id){
  const s = `<path d="M50 70H82V140H190V70H290V176H50Z" class="fig-water"/><path d="M50 30V176H290V30M82 30V140H190V30" class="fig-wall"/>`
    + `<rect x="50" y="62" width="32" height="8" class="fig-piston"/><rect x="190" y="62" width="100" height="8" class="fig-piston"/>`
    + `<line x1="66" y1="16" x2="66" y2="56" class="fig-a fig-vec" marker-end="url(#${id}a)"/>` + figText(76, 26, f.f1, 'start', 'fig-label')
    + `<line x1="240" y1="58" x2="240" y2="14" class="fig-b fig-vec" marker-end="url(#${id}b)"/>` + figText(240, 4, f.f2, 'middle', 'fig-label fig-strong')
    + figText(66, 96, f.a1 || 'A₁', 'middle', 'fig-small') + figText(240, 96, f.a2 || 'A₂', 'middle', 'fig-small');
  return {box:'0 -12 340 198', body:s};
}
function figScales(f){
  const cols = [[150, '°C', c => c], [215, 'K', c => c + 273], [280, '°F', c => 32 + 1.8 * c]], cs = f.rows.map(r => r.c);
  const hi = Math.max(...cs), lo = Math.min(...cs), Y = c => 40 + (hi - c) / ((hi - lo) || 1) * 140;
  let s = cols.map(([x, u]) => `<rect x="${x - 7}" y="28" width="14" height="164" rx="7" class="fig-body"/>` + figText(x, 18, u, 'middle', 'fig-strong')).join('');
  f.rows.forEach(r => {
    const y = Y(r.c);
    s += `<line x1="8" y1="${y}" x2="300" y2="${y}" class="fig-guide"/>` + figText(8, y - 5, r.label, 'start', 'fig-small');
    cols.forEach(([x, , conv]) => { s += `<circle cx="${x}" cy="${y}" r="4" class="fig-dot"/>` + figText(x + 10, y - 5, String(+conv(r.c).toFixed(1)).replace('.', ','), 'start', 'fig-label'); });
  });
  return {box:'0 0 330 200', body:s};
}
function figEnergy(f){
  const cols = f.cols, n = cols.length, both = cols.some(c => 'k' in c) && cols.some(c => 'u' in c), top = both ? 46 : 22, base = top + 130;
  const max = Math.max(...cols.flatMap(c => [c.u || 0, c.k || 0])), H = v => (v / max) * (base - top), cw = 300 / n, bw = both ? 26 : 40, num = v => String(v).replace('.', ',');
  let s = `<line x1="10" y1="${base}" x2="310" y2="${base}" class="fig-axis"/>`;
  if(both) s += `<rect x="16" y="8" width="12" height="12" class="fig-a-fill"/>` + figText(34, 18, 'U δυναμική', 'start', 'fig-small') + `<rect x="130" y="8" width="12" height="12" class="fig-b-fill"/>` + figText(148, 18, 'K κινητική', 'start', 'fig-small');
  cols.forEach((c, i) => {
    const cx = 10 + cw * (i + .5), bars = [['u', 'a'], ['k', 'b']].filter(([key]) => key in c);
    bars.forEach(([key, k], j) => {
      const x = cx + (bars.length === 2 ? (j ? 3 : -bw - 3) : -bw / 2), h = H(c[key]);
      s += `<rect x="${x}" y="${base - h}" width="${bw}" height="${h}" rx="3" class="fig-${k}-fill"/>` + figText(x + bw / 2, base - h - 5, `${num(c[key])}${f.unit ? ' ' + f.unit : ''}`, 'middle', 'fig-small');
    });
    s += figText(cx, base + 18, c.label, 'middle', 'fig-label');
  });
  return {box:`0 0 320 ${base + 28}`, body:s};
}
function figChain(f, id){
  const bw = 230, bh = 30, gap = 26, x = (320 - bw) / 2;
  let s = '';
  f.steps.forEach((t, i) => {
    const y = 6 + i * (bh + gap);
    s += `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="10" class="fig-body"/>` + figText(160, y + 20, t, 'middle', 'fig-label');
    if(i < f.steps.length - 1) s += `<line x1="160" y1="${y + bh + 2}" x2="160" y2="${y + bh + gap - 4}" class="fig-a fig-vec" marker-end="url(#${id}a)"/>` + (f.via?.[i] ? figText(172, y + bh + 17, f.via[i], 'start', 'fig-small') : '');
  });
  return {box:`0 0 320 ${12 + f.steps.length * bh + (f.steps.length - 1) * gap}`, body:s};
}
function figSplit(f){
  const L = 16, R = 304, y = 34, h = 30, total = f.parts.reduce((a, p) => a + p.v, 0);
  let s = figText(L, 22, f.total, 'start', 'fig-label fig-strong'), x = L;
  f.parts.forEach((p, i) => {
    const w = (R - L) * p.v / total, k = ['a', 'b', 'c'][i % 3];
    s += `<rect x="${x}" y="${y}" width="${Math.max(w, 2)}" height="${h}" class="fig-${k}-fill"/>`;
    s += `<rect x="${L}" y="${y + h + 16 + i * 22}" width="12" height="12" class="fig-${k}-fill"/>` + figText(L + 18, y + h + 26 + i * 22, p.label, 'start', 'fig-label');
    x += w;
  });
  return {box:`0 0 320 ${y + h + 22 + f.parts.length * 22}`, body:s};
}
/* Ζυγαριά: τα σακουλάκια x και τα βαρίδια του 1 κάθονται πάνω στη δοκό, σε σειρές. Κάθε βήμα είναι μια ζυγαριά. */
function figBalance(f){
  let s = '', y0 = 0;
  const pan = (cx, beam, [x = 0, n = 0]) => {
    const items = [...Array(x).fill('x'), ...Array(n).fill('1')], rows = [[]];
    let w = 0;
    items.forEach(t => { const iw = t === 'x' ? 22 : 15; if(w + iw > 112){ rows.push([]); w = 0; } rows[rows.length - 1].push(t); w += iw; });
    return rows.map((row, r) => {
      const width = row.reduce((a, t) => a + (t === 'x' ? 22 : 15), 0) - 3;
      let x0 = cx - width / 2, out = '';
      const bottom = beam - 3 - r * 29;
      row.forEach(t => {
        if(t === 'x'){ out += `<rect x="${x0}" y="${bottom - 26}" width="19" height="26" rx="5" class="fig-x"/>` + figText(x0 + 9.5, bottom - 8, 'x', 'middle', 'fig-on'); x0 += 22; }
        else { out += `<rect x="${x0}" y="${bottom - 12}" width="12" height="12" rx="3" class="fig-a-fill"/>`; x0 += 15; }
      });
      return out;
    }).join('');
  };
  f.steps.forEach(st => {
    const beam = y0 + 84;
    s += figText(160, y0 + 16, st.eq, 'middle', 'fig-label fig-strong');
    s += `<line x1="160" y1="${beam}" x2="160" y2="${beam + 30}" class="fig-axis"/><line x1="136" y1="${beam + 30}" x2="184" y2="${beam + 30}" class="fig-axis"/>`;
    s += `<line x1="14" y1="${beam}" x2="306" y2="${beam}" class="fig-wall"/><circle cx="160" cy="${beam}" r="4" class="fig-dot"/>`;
    s += pan(70, beam, st.l) + pan(250, beam, st.r);
    y0 = beam + 46;
  });
  return {box:`0 0 320 ${y0 - 6}`, body:s};
}
/* Χάρτης: η Ευρώπη του src/europe-map.json (Natural Earth, ισοδύναμη αζιμουθιακή προβολή).
   view: [δυτικό, νότιο, ανατολικό, βόρειο] σε μοίρες ή ένα από τα MAP_VIEWS. Οι χώρες με τους κωδικούς ADM0_A3 του Natural Earth.
   hl: ομάδες χωρών με χρώμα της παλέτας (k) και υπόμνημα· names: χώρες με το όνομά τους πάνω στον χάρτη·
   rivers: ποτάμια με έντονη γραμμή· points: πόλεις ή σημεία (at: πού μπαίνει η ετικέτα, 'r' δεξιά από προεπιλογή, 'l', 't', 'b'). */
const MAP_VIEWS = {europe:[-25, 34, 50, 71], balkans:[13, 34.5, 30.5, 47.2], greece:[19.2, 34.6, 29.9, 41.9], mediterranean:[-8, 30, 37, 47]};
const MAP_COLORS = ['violet','cyan','pink','amber','green','orange','blue','teal','rose','indigo','lime','fuchsia','slate'];
let mapBoxes = null;
function mapProj(lon, lat){
  const m = EUROPE_MAP, r = Math.PI / 180, s0 = Math.sin(m.lat0 * r), c0 = Math.cos(m.lat0 * r), l = (lon - m.lon0) * r, p = lat * r;
  const k = Math.sqrt(2 / (1 + s0 * Math.sin(p) + c0 * Math.cos(p) * Math.cos(l)));
  return [(k * Math.cos(p) * Math.sin(l) - m.mnx) * m.k, (-k * (c0 * Math.sin(p) - s0 * Math.cos(p) * Math.cos(l)) - m.mny) * m.k];
}
function mapBBox(d){
  const n = d.match(/-?\d+(\.\d+)?/g).map(Number); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for(let i = 0; i < n.length; i += 2){ x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); }
  return [x0, y0, x1, y1];
}
function figMap(f){
  if(!EUROPE_MAP) return null;
  const m = EUROPE_MAP, v = Array.isArray(f.view) ? f.view : MAP_VIEWS[f.view || 'europe'];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for(let i = 0; i <= 8; i++) for(const [lon, lat] of [[v[0] + (v[2] - v[0]) * i / 8, v[1]], [v[0] + (v[2] - v[0]) * i / 8, v[3]], [v[0], v[1] + (v[3] - v[1]) * i / 8], [v[2], v[1] + (v[3] - v[1]) * i / 8]]){
    const [x, y] = mapProj(lon, lat); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const W = x1 - x0, Hh = y1 - y0, u = W / 320, fs = (12 * u).toFixed(2);
  mapBoxes = mapBoxes || Object.fromEntries(Object.entries(m.countries).map(([k, c]) => [k, mapBBox(c.d)]));
  const seen = ([a, b, c, d]) => c >= x0 && a <= x1 && d >= y0 && b <= y1;
  const color = {}; (f.hl || []).forEach((g, i) => g.c.forEach(c => { color[c] = g.k || MAP_COLORS[i % MAP_COLORS.length]; }));
  let s = `<rect x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${W.toFixed(1)}" height="${Hh.toFixed(1)}" class="map-sea"/>`;
  for(const [k, c] of Object.entries(m.countries)) if(seen(mapBoxes[k]))
    s += `<path d="${c.d}" class="map-land"${color[k] ? ` style="fill:color-mix(in srgb,var(--c-${color[k]}) 58%,var(--card))"` : ''} vector-effect="non-scaling-stroke"/>`;
  if(m.lakes) s += `<path d="${m.lakes}" class="map-sea map-lake" vector-effect="non-scaling-stroke"/>`;
  const strong = new Set((f.rivers || []).map(r => r.r));
  for(const [k, d] of Object.entries(m.rivers)) s += `<path d="${d}" class="map-river${strong.has(k) ? ' map-river-hl' : ''}" vector-effect="non-scaling-stroke"/>`;
  for(const c of f.names || []){ const n = m.countries[c]; if(n && n.lx != null) s += `<text x="${n.lx}" y="${n.ly}" text-anchor="middle" class="map-name" font-size="${fs}">${esc(n.n)}</text>`; }
  for(const p of f.points || []){
    const [x, y] = mapProj(p.lon, p.lat), g = 7 * u, tw = p.label.length * 7 * u;
    /* Η ετικέτα δεν βγαίνει από τον χάρτη: αν δεν χωράει από τη μία πλευρά, πάει στην άλλη */
    let at = p.at || 'r';
    if(at === 'r' && x + g + tw > x1) at = 'l'; else if(at === 'l' && x - g - tw < x0) at = 'r';
    else if((at === 't' || at === 'b') && x + tw / 2 > x1) at = 'l'; else if((at === 't' || at === 'b') && x - tw / 2 < x0) at = 'r';
    const [tx, ty, an] = at === 'l' ? [x - g, y + 4 * u, 'end'] : at === 't' ? [x, y - g, 'middle'] : at === 'b' ? [x, y + g + 8 * u, 'middle'] : [x + g, y + 4 * u, 'start'];
    s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(3.6 * u).toFixed(2)}" class="map-dot" vector-effect="non-scaling-stroke"/><text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${an}" class="map-name" font-size="${fs}">${esc(p.label)}</text>`;
  }
  const legend = [...(f.hl || []).filter(g => g.label).map((g, i) => `<li><i style="background:color-mix(in srgb,var(--c-${g.k || MAP_COLORS[i % MAP_COLORS.length]}) 58%,var(--card))"></i>${esc(g.label)}</li>`),
    ...(f.rivers || []).filter(r => r.label).map(r => `<li><i class="map-key-river"></i>${esc(r.label)}</li>`)].join('');
  return {box:`${x0.toFixed(1)} ${y0.toFixed(1)} ${W.toFixed(1)} ${Hh.toFixed(1)}`, body:s, after: legend ? `<ul class="map-legend">${legend}</ul>` : '', cls:'fig-map'};
}
const FIGS = {map:figMap, balance:figBalance, line:figLine, forces:figForces, compose:figCompose, depth:figDepth, vessels:figVessels, buoy:figBuoy, press:figPress, scales:figScales, energy:figEnergy, chain:figChain, split:figSplit};
function figure(f){
  if(!f) return '';
  const id = 'fg' + (++figSeq) + '-', draw = FIGS[f.type], d = draw ? draw(f, id) : null;
  return d ? `<figure class="fig${d.cls ? ' ' + d.cls : ''}"><svg viewBox="${d.box}" role="img" aria-label="${esc(f.alt)}">${figArrowDefs(id)}${d.body}</svg>${d.after || ''}${f.caption ? `<figcaption>${esc(f.caption)}</figcaption>` : ''}</figure>`
    + (f.explain ? `<div class="box figb"><b>Στο σχήμα</b><p>${esc(f.explain).replace(/(\d) (?=(N|J|m|Pa|kg|K|W|cm|m\/s|°C|°F)(?![\p{L}]))/gu, '$1\u00a0')}</p></div>` : '') : '';
}
/* Αν ο μαθητής έχει κάνει τον έλεγχο της ενότητας, δείχνουμε τον κύκλο και το επίπεδό του· αλλιώς τον καλύτερο βαθμό του από τις ερωτήσεις, αν υπάρχει */
const lessonChip = key => { const u = ALIAS[key] || key, best = unitData(u) ? bestOf(u) : undefined; if(lessonLevel(key)==='draft')return LEVEL_CHIP.draft; if(unitData(u) && scoreOf(u) !== null) return `<span class="chip lv-chip">${unitRing(u, 22)}${levelName(u)}${readyBadge(u)}</span>`; return best === undefined ? LEVEL_CHIP[lessonLevel(key)] : `<span class="chip score ${best >= 14 ? 'ok' : best >= 10 ? 'mid' : 'low'}" title="Οι περισσότερες σωστές σου στις ερωτήσεις">${Math.round(best*unitData(u).quiz.length/20)}/${unitData(u).quiz.length}</span>`; };
const editorialReadyChip = '<span class="chip ok" title="Ελεγμένη πηγή και διδακτέα ύλη">Πλήρες</span>';
const levelLegend = () => `<p class="level-legend">${LEVEL_CHIP.full} μελετάς από εδώ · ${LEVEL_CHIP.expl} σύντομη εξήγηση, εξάσκηση από το βιβλίο · ${LEVEL_CHIP.guide} μελετάς από το βιβλίο</p>`;
/* Μαθήματα χωρίς κάρτες, κουίζ και λυμένες: μόνο σύνδεσμος στο βιβλίο και μια γενική περιγραφή.
   Τα πρακτικά μαθήματα μαθαίνονται στην τάξη, και στις ξένες γλώσσες τα σχολεία χρησιμοποιούν συχνά δικά τους βιβλία. */
const INFO_ONLY = {
  art:'Στα Καλλιτεχνικά γνωρίζεις τα στοιχεία της εικόνας, όπως τη γραμμή, το χρώμα, το σχήμα και τη σύνθεση. Δουλεύεις με διάφορα υλικά και τεχνικές, π.χ. σχέδιο, ζωγραφική, κολάζ και κατασκευές, και μαθαίνεις να «διαβάζεις» έργα τέχνης από διάφορες εποχές. Το μάθημα είναι κυρίως πρακτικό: μετράει η συμμετοχή και η δημιουργική σου δουλειά στην τάξη.',
  music:'Στη Μουσική ακούς μουσική από την Ελλάδα και τον κόσμο και γνωρίζεις βασικά στοιχεία της, όπως ο ρυθμός, η μελωδία, τα όργανα και τα μουσικά είδη. Τραγουδάς, παίζεις και δημιουργείς. Το μάθημα γίνεται κυρίως στην τάξη, με ακρόαση και πράξη.',
  pe:'Στη Φυσική Αγωγή γυμνάζεσαι, μαθαίνεις ομαδικά και ατομικά αθλήματα και τους κανόνες τους, και καταλαβαίνεις πώς η άσκηση βοηθά την υγεία σου. Μετράει η συνεργασία και το ευ αγωνίζεσθαι. Το μάθημα γίνεται στο γήπεδο ή στο γυμναστήριο· χρειάζεσαι αθλητικά ρούχα και παπούτσια.',
  english:'Στα Αγγλικά αναπτύσσεις τέσσερις δεξιότητες: κατανοείς και παράγεις προφορικό και γραπτό λόγο, με λεξιλόγιο και γραμματική για καθημερινές περιστάσεις. Πολλά σχολεία χρησιμοποιούν και άλλα βιβλία, ανάλογα με το επίπεδο του τμήματος· ακολούθησε το βιβλίο που ορίζει ο/η καθηγητής σου.',
  french:'Στα Γαλλικά, ως δεύτερη ξένη γλώσσα, ξεκινάς από τα βασικά, όπως χαιρετισμούς, συστάσεις και καθημερινές φράσεις, και χτίζεις σιγά σιγά λεξιλόγιο και γραμματική. Πολλά σχολεία χρησιμοποιούν και άλλα βιβλία· ακολούθησε το βιβλίο του τμήματός σου.',
  german:'Στα Γερμανικά, ως δεύτερη ξένη γλώσσα, ξεκινάς από τα βασικά, όπως χαιρετισμούς, συστάσεις και καθημερινές φράσεις, και χτίζεις σιγά σιγά λεξιλόγιο και γραμματική. Πολλά σχολεία χρησιμοποιούν και άλλα βιβλία· ακολούθησε το βιβλίο του τμήματός σου.',
  italian:'Στα Ιταλικά, ως δεύτερη ξένη γλώσσα, ξεκινάς από τα βασικά, όπως χαιρετισμούς, συστάσεις και καθημερινές φράσεις, και χτίζεις σιγά σιγά λεξιλόγιο και γραμματική. Ακολούθησε το βιβλίο του τμήματός σου.'
};
function subjectCard(g,s){
  if(g.catalogueOnly)return `<a class="subject-card" style="--spine:var(--c-${subjectLook(s)[0]})" href="${courseHref(g.id,s.id)}"><span class="subject-top">${subjectIcon(s)}<span>${s.books.length} βιβλία / βοηθήματα</span></span><strong>${esc(s.name)}</strong><span class="subject-detail">${esc(s.group)} · ${subjectGuides(g.id,s.id).length?subjectGuides(g.id,s.id).length+' οδηγοί μελέτης':'επίσημα βιβλία'}</span><span class="subject-status">Δες τις ενότητες και τα βιβλία →</span></a>`;
  const isLesson = (b,x) => !b.reference && !x.kind;
  const indexed = s.books.reduce((n,b)=>n+b.sections.filter(x=>isLesson(b,x)).length,0);
  const keys = s.books.flatMap((b,bi)=>b.sections.flatMap((x,si)=>isLesson(b,x)?[`${g.id}/${s.id}/${bi}/${si}`]:[]));
  const full = keys.filter(key=>lessonLevel(key)==='full').length;
  const expl = keys.filter(key=>lessonLevel(key)==='expl').length;
  const status = INFO_ONLY[s.id] && !s.books.some(b=>b.own) ? (s.books.length ? 'Επίσημο βιβλίο και περιγραφή' : 'Περιγραφή μαθήματος') : full||expl ? [full?`${full} πλήρη`:'', expl?`${expl} εξηγήσεις`:'', `${indexed} στο βιβλίο`].filter(Boolean).join(' · ') : indexed ? `${indexed} οδηγοί μελέτης` : 'Υλικό ΙΕΠ';
  return `<a class="subject-card" style="--spine:var(--c-${(SUBJECT_LOOK[s.id] || ['violet'])[0]})" href="${courseHref(g.id,s.id)}"><span class="subject-top">${subjectIcon(s.id)}<span>${s.hours} ${s.hours===1?'ώρα':'ώρες'} / εβδ.</span></span><strong>${esc(s.name)}</strong><span class="subject-detail">${esc(s.description || (s.choice==='language'?'2η ξένη γλώσσα':s.id==='ethics'?'Εναλλακτικά των Θρησκευτικών':s.books.length?'Κάρτες, κουίζ & επίσημα βιβλία':'Οδηγίες & εκπαιδευτικό υλικό'))}</span><span class="subject-status">${status} <span aria-hidden="true">→</span></span></a>`;
}
function renderLyceumCatalogue(g){
  const el=$('#catalogue'), groups=[...new Set(g.subjects.map(subject=>subject.group))];
  el.innerHTML=`<div class="hero catalogue-hero"><span class="ref">${esc(g.label)} · Επίσημα σχολικά βιβλία</span><h2 class="ct">Βρες το μάθημά σου.</h2><p>Διάλεξε κατηγορία και μάθημα για να ανοίξεις τα βιβλία του.</p></div><div class="catalogue-note"><p>Εδώ εμφανίζονται οι καταχωρίσεις του επίσημου αποθετηρίου. Δεν αποτελούν όλες υποχρεωτικά μαθήματα του τμήματός σου. Οι δικές μας περιλήψεις και τα Quiz δεν είναι ακόμη διαθέσιμα για το Λύκειο.</p><p>${external(g.guidanceUrl,'Ύλη και οδηγίες ΙΕΠ 2026–2027')}</p></div><div class="catalogue-search"><label for="lyceum-group">Κατηγορία / προσανατολισμός / τομέας</label><select id="lyceum-group"><option value="">Όλες οι κατηγορίες</option>${groups.map(group=>`<option value="${esc(group)}">${esc(group)}</option>`).join('')}</select><label for="catalogue-query">Βρες μάθημα ή βιβλίο</label><div class="search-row"><input id="catalogue-query" type="search" placeholder="π.χ. Άλγεβρα, Φυσική" autocomplete="off"><button id="clear-query" type="button">Καθαρισμός</button></div></div><p class="result-count" id="catalogue-count" role="status"></p><div id="catalogue-results"></div>${connectionNotice()}`;
  el.querySelector('.catalogue-note p').textContent='Οι ενότητες με μη επιβεβαιωμένη φετινή ύλη εμφανίζονται ως Οδηγοί μελέτης. Οι καταχωρίσεις και οι ειδικότητες του αποθετηρίου δεν αποτελούν όλες υποχρεωτικά μαθήματα του τμήματος. Ο/η εκπαιδευτικός επιβεβαιώνει ποιες ενότητες θα μελετήσει το τμήμα.';
  const update=()=>{
    const query=normalizeSearch($('#catalogue-query').value.trim()), group=$('#lyceum-group').value;
    const subjects=g.subjects.filter(subject=>(!group||subject.group===group)&&normalizeSearch(subject.name+' '+subject.books.map(book=>book.title).join(' ')).includes(query));
    $('#catalogue-count').textContent=`${subjects.length} καταχωρίσεις μαθημάτων`;
    $('#catalogue-results').innerHTML=subjects.length?groups.filter(label=>subjects.some(subject=>subject.group===label)).map(label=>`<section class="subject-group"><h3>${esc(label)}</h3><div class="subject-grid">${subjects.filter(subject=>subject.group===label).map(subject=>subjectCard(g,subject)).join('')}</div></section>`).join(''):'<div class="empty-state"><h3>Δεν βρέθηκαν αποτελέσματα</h3><p>Δοκίμασε άλλη λέξη ή κατηγορία.</p></div>';
  };
  $('#catalogue-query').oninput=update;$('#lyceum-group').onchange=update;
  $('#clear-query').onclick=()=>{$('#catalogue-query').value='';update();$('#catalogue-query').focus();};update();
}
function renderLyceumCourse(g,s){
  document.title=`${s.name} · ${g.label} | Διάβασμα`;
  $('#catalogue').innerHTML=`<a class="back" href="#class/${g.id}">${UI_ICONS.back}${esc(g.label)} · Όλα τα μαθήματα</a><div class="hero catalogue-hero course-hero">${subjectIcon(s,'big')}<span class="ref">${esc(g.label)} · ${esc(s.group)}</span><h2 class="ct">${esc(s.name)}</h2><p>Τα επίσημα βιβλία και τα βοηθήματα του μαθήματος.</p></div><div class="catalogue-note"><p>Δεν έχουμε ακόμη δικές μας περιλήψεις, Quiz ή λυμένες ασκήσεις για αυτό το μάθημα. Τα περιεχόμενα του βιβλίου δεν ταυτίζονται αυτόματα με τη φετινή διδακτέα ύλη.</p>${external(g.guidanceUrl,'Δες τις οδηγίες ΙΕΠ')}</div>${connectionNotice()}${s.books.map(book=>`<section class="book-card"><h3>${esc(book.title)}</h3><div class="book-actions">${book.formats.map(format=>external(format.url,format.kind==='pdf'?'Άνοιξε PDF':'Διάβασε online',format.kind==='html'?'primary':'')).join('')}${external(book.source,'Στοιχεία βιβλίου')}</div>${book.sections.length?`<details><summary>Περιεχόμενα βιβλίου (${book.sections.length})</summary><ul class="source-list">${book.sections.map(section=>`<li>${external(section.url,esc(section.title))}</li>`).join('')}</ul></details>`:'<p class="pnote">Οι ενότητες βρίσκονται μέσα στο επίσημο βιβλίο.</p>'}</section>`).join('')}`;
  $('#catalogue .hero').insertAdjacentHTML('afterend',syllabusGuides(g,s));
  bindGuideSearch(g,s);
}
const guideHref=key=>'#guide/'+key;
const subjectGuides=(grade,subject)=>GUIDE_SUBJECT_INDEX[grade+'/'+subject]||[];
function guideRows(rows){
  return rows.map(([key,guide])=>`<a class="item lesson-item" href="${guideHref(key)}"><span class="tt">${esc(guide.title)}${guide.printedPage?`<small>Σελίδα βιβλίου ${guide.printedPage}</small>`:guide.pdfPage?`<small>Σελίδα PDF ${guide.pdfPage}</small>`:''}</span>${LEVEL_CHIP.guide}</a>`).join('');
}
function syllabusGuides(g,s,{supplementalOnly=false}={}){
 const all=subjectGuides(g.id,s.id),rows=all.filter(([,guide])=>!supplementalOnly||guide.kind!=='section'||INFO_ONLY[s.id]);
 if(!rows.length)return '';
 const groups=[...new Set(rows.map(([,guide])=>guide.bookTitle))];
 return `<section class="book-card syllabus-guides" aria-label="Ύλη τάξης — οδηγοί μελέτης"><span class="book-ref">ΥΛΗ ΤΑΞΗΣ · ΟΔΗΓΟΙ ΒΙΒΛΙΟΥ</span><h3>Ενότητες για μελέτη</h3><p class="pnote">${esc(LESSON_GUIDES.notice)}</p><label for="guide-query">Αναζήτηση στις νέες ενότητες</label><input id="guide-query" type="search" placeholder="Τίτλος, βιβλίο ή σελίδα" autocomplete="off"><p class="result-count" id="guide-count" role="status">${rows.length} οδηγοί</p><div id="guide-results">${groups.map(book=>`<details class="guide-book"${groups.length===1?' open':''}><summary>${esc(book)} <span class="result-count">${rows.filter(([,guide])=>guide.bookTitle===book).length} οδηγοί</span></summary><div class="lesson-list">${guideRows(rows.filter(([,guide])=>guide.bookTitle===book))}</div></details>`).join('')}</div></section>`;
}
function bindGuideSearch(g,s,{supplementalOnly=false}={}){
 const input=$('#guide-query');if(!input)return;
 const rows=subjectGuides(g.id,s.id).filter(([,guide])=>!supplementalOnly||guide.kind!=='section'||INFO_ONLY[s.id]),initial=$('#guide-results').innerHTML;
 input.oninput=()=>{const q=normalizeSearch(input.value.trim());const filtered=rows.filter(([,guide])=>normalizeSearch(guide.title+' '+guide.bookTitle+' '+(guide.printedPage||guide.pdfPage||'')).includes(q));$('#guide-count').textContent=`${filtered.length} οδηγοί`;$('#guide-results').innerHTML=q?(filtered.length?`<div class="lesson-list">${guideRows(filtered)}</div>`:'<p class="empty-state">Δεν βρέθηκαν ενότητες.</p>'):initial;};
}
function renderGuide(parts){
 const key=parts.join('/'),guide=LESSON_GUIDES.entries[key],el=$('#catalogue');
 if(!guide&&parts.length===4&&/^\d+$/.test(parts[2])&&/^\d+$/.test(parts[3])&&unitData(key)){renderOfficialLesson(parts[0],parts[1],+parts[2],+parts[3]);return;}
 if(!guide){el.innerHTML=`<div class="empty-state"><h2>Ο οδηγός δεν βρέθηκε</h2><a class="btn" href="#class/${selectedGrade}">Όλα τα μαθήματα</a></div>`;return;}
 const g=getGrade(guide.grade),s=gradeSubject(guide.grade,guide.subject),p=LESSON_GUIDES.knowledge.profiles[guide.profile],topic=LESSON_GUIDES.knowledge.topics.find(t=>t.id===guide.topic);
 const sources=guide.source?external(guide.source,guide.pdfPage?'Άνοιξε την ακριβή σελίδα PDF':guide.printedPage?'Άνοιξε PDF — βρες τη σελίδα '+guide.printedPage:guide.kind==='section'?'Άνοιξε την ενότητα στο επίσημο βιβλίο':'Άνοιξε το επίσημο υλικό','primary'):'';
 const siblings=subjectGuides(guide.grade,guide.subject),i=siblings.findIndex(([id])=>id===key),previous=siblings[i-1],next=siblings[i+1];
 document.title=`${guide.title} · Οδηγός · ${g.label}`;
 el.innerHTML=`<a class="back" href="${courseHref(g.id,s.id)}">${UI_ICONS.back}${esc(s.name)} · ${esc(g.label)}</a><div class="hero catalogue-hero course-hero">${subjectIcon(s,'big')}<span class="ref">${esc(g.label)} · ${esc(guide.bookTitle)}</span><h2 class="ct">${esc(guide.title)}</h2>${LEVEL_CHIP.guide}</div><div class="catalogue-note guide-scope"><strong>Οδηγός — η φετινή ύλη δεν έχει επιβεβαιωθεί.</strong><p>${esc(LESSON_GUIDES.notice)}</p>${guide.chapterMappingPending?'<p>Δεν υπάρχει ακόμη ελεγμένη αντιστοίχιση όλων των κεφαλαίων. Ο οδηγός αφορά συνολικά το βιβλίο ή το εκπαιδευτικό υλικό.</p>':''}${guide.provenance==='legacy-supporting-material'?'<p>Πρόκειται για παλαιότερο υποστηρικτικό υλικό. Επιβεβαίωσε με τον/την εκπαιδευτικό τη χρήση του φέτος.</p>':''}</div><div class="book-actions">${sources}${guide.bookSource!==guide.source?external(guide.bookSource,'Στοιχεία πηγής'):''}${external(g.guidanceUrl||CATALOGUE.guidanceUrl,'Οδηγίες ΙΕΠ')}</div>${guide.printedPage?`<p class="pnote">Η έντυπη σελίδα ${guide.printedPage} προέρχεται από τα περιεχόμενα του PDF.${guide.pdfPage?' Αντιστοιχεί στη σελίδα PDF '+guide.pdfPage+'.':' Ο αριθμός έντυπης σελίδας μπορεί να διαφέρει από τον αριθμό σελίδας του αναγνώστη PDF.'}</p>`:''}${topic?`<section class="sheet"><span class="book-ref">ΣΥΝΤΟΜΗ ΕΙΣΑΓΩΓΗ ΣΤΟ ΘΕΜΑ</span><h3>${esc(topic.title)}</h3><p>${esc(topic.text)}</p><div class="box exb"><b>Δικό μας παράδειγμα</b><p>${esc(topic.example)}</p></div></section>`:''}<section class="sheet"><span class="book-ref">${topic?'ΜΕΘΟΔΟΣ ΜΕΛΕΤΗΣ':'ΒΑΣΙΚΗ ΜΕΘΟΔΟΣ ΤΟΥ ΜΑΘΗΜΑΤΟΣ'}</span><h3>${esc(p.title)}</h3><p>${esc(p.intro)}</p>${!topic?'<p class="pnote">Αυτή είναι εισαγωγή στη μέθοδο του μαθήματος, όχι περίληψη του συγκεκριμένου κεφαλαίου. Το αναλυτικό περιεχόμενο βρίσκεται στην πηγή που συνδέεται παραπάνω.</p>':''}<ol>${p.method.map(step=>`<li>${esc(step)}</li>`).join('')}</ol></section><section class="sheet"><h3>Δούλεψε τη συγκεκριμένη ενότητα</h3><p>Στην ενότητα «${esc(guide.title)}»:</p><ul>${p.reflection.map(q=>`<li>${esc(q)}</li>`).join('')}</ul><p>Σημείωσε για κάθε απάντηση το αντίστοιχο σημείο ή τη σελίδα του επίσημου υλικού. Σύγκρινε την απάντησή σου με το κείμενο και ξεχώρισε όσα χρειάζονται διόρθωση.</p></section><section class="sheet"><span class="book-ref">ΔΙΚΗ ΜΑΣ ΕΦΑΡΜΟΓΗ · ΧΩΡΙΣ ΒΑΘΜΟΛΟΓΙΑ</span><h3>${topic?'Εφαρμογή της βασικής έννοιας':'Παράδειγμα μεθόδου — όχι άσκηση του κεφαλαίου'}</h3><p>${esc(topic?.task||p.task)}</p><details><summary>Απάντηση και αιτιολόγηση</summary><p>${esc(topic?.answer||p.answer)}</p></details></section><section class="sheet"><h3>Ασκήσεις του βιβλίου</h3><p>Διάλεξε την άσκηση που έχει αναθέσει ο/η εκπαιδευτικός στην ίδια ενότητα. Γράψε τα δεδομένα, το ζητούμενο και τα βήματα. Για τις συγκεκριμένες λύσεις συμβουλέψου τις επίσημες απαντήσεις ή τον/την εκπαιδευτικό σου.</p>${sources}</section><div class="lesson-step">${previous?`<a class="btn ghost" href="${guideHref(previous[0])}">← Προηγούμενος οδηγός</a>`:''}${next?`<a class="btn" href="${guideHref(next[0])}">Επόμενος οδηγός →</a>`:''}</div>`;
}
function renderCatalogue(level){
  const g = getGrade(selectedGrade), el = $('#catalogue'), last=store.get('diab-last-lesson',null);
  if (!level && g.catalogueOnly) {renderLyceumCatalogue(g);return;}
  if (!level && g.status === 'preparing') {
    const level = schoolLevel(g.level);
    el.innerHTML = `<div class="hero catalogue-hero"><span class="ref">${esc(level.label)}</span><h2 class="ct">${esc(g.label)}</h2><p>Η τάξη προστέθηκε στο Διάβασμα. Τα μαθήματα και το υλικό της ετοιμάζονται.</p></div><section class="book-card"><h3>Τι θα βρεις εδώ</h3><p>${g.level==='gel'?'Μαθήματα γενικής παιδείας και ξεχωριστό υλικό για τις ομάδες προσανατολισμού.':'Μαθήματα γενικής παιδείας και ξεχωριστό υλικό ανά τομέα και ειδικότητα.'}</p><p>Δεν υπάρχουν ακόμη διαθέσιμες ενότητες για αυτή την τάξη.</p><div class="row"><a class="btn" href="#schedule">Φτιάξε το πρόγραμμά σου</a><a class="btn ghost" href="#timer">Χρονόμετρο μελέτης</a></div></section>`;
    return;
  }
  const gradeHero = `<div class="hero catalogue-hero has-art"><svg class="hero-art" viewBox="0 0 190 190" aria-hidden="true"><circle cx="120" cy="70" r="46" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="2"/><circle cx="120" cy="70" r="3" fill="#FBCFE8"/><line x1="120" y1="70" x2="166" y2="70" stroke="#FBCFE8" stroke-width="2" stroke-dasharray="4 4"/><path d="M58 150 L98 92 L138 150 Z" fill="rgba(236,72,153,.22)" stroke="rgba(255,255,255,.45)" stroke-width="2"/><path d="M98 92 L98 150" stroke="rgba(255,255,255,.35)" stroke-width="1.5" stroke-dasharray="3 4"/><rect x="94" y="144" width="6" height="6" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="1.2"/><path d="M150 112h28v28h-28z M150 112l10-10h28l-10 10 M178 112l10-10v28l-10 10" fill="rgba(196,181,253,.16)" stroke="rgba(255,255,255,.4)" stroke-width="1.6" stroke-linejoin="round"/></svg><span class="ref">Δημόσιο ημερήσιο Γυμνάσιο · ${CATALOGUE.schoolYear}</span><h2 class="ct">Η τάξη σου.<br>Όλα τα μαθήματα.</h2><p>Βρες το μάθημά σου και άνοιξε το επίσημο βιβλίο, τις ενότητες και τις ασκήσεις του.</p><div class="catalogue-meta"><span>${g.label}</span><span>${g.hours} ώρες / εβδομάδα</span><span>${g.subjects.length} μαθήματα & επιλογές</span></div></div>`;
  const levelHero = level ? `<div class="hero catalogue-hero"><h2 class="ct">${esc(level.label)}</h2><p>Όλα τα μαθήματα της Α΄, Β΄ και Γ΄ τάξης.</p></div>` : "";
  el.innerHTML = (level ? levelHero : gradeHero) + `

    <a class="sch-card" href="#schedule">Το πρόγραμμα της εβδομάδας <span>Μόνο στη συσκευή σου →</span></a>
    <nav class="study-actions" aria-label="Γρήγορες ενέργειες"><a href="${last?esc(last.hash):'#tomorrow'}" class="featured"><span class="study-action-icon">↗</span><span><b>${last?'Συνέχισε το μάθημα':'Τι έχω για αύριο;'}</b><small>${last?esc(last.title):'Οργάνωσε το διάβασμά σου'}</small></span></a><a href="#practice"><span class="study-action-icon">✓</span><span><b>Δημιουργία quiz</b><small>Quiz και λάθη</small></span></a><a href="#timer"><span class="study-action-icon">25</span><span><b>Χρονόμετρο</b><small>25΄ συγκέντρωση</small></span></a></nav>
    <div class="catalogue-search"><label for="catalogue-query">Βρες μάθημα ή ενότητα</label><div class="search-row"><input id="catalogue-query" type="search" placeholder="π.χ. μαθηματικά, κλάσματα, Οδύσσεια" autocomplete="off"><button id="clear-query" type="button">Καθαρισμός</button></div><label class="search-scope"${shownGrades().length < 2 ? " hidden" : ""}><input type="checkbox" id="all-grades"> Αναζήτηση σε όλες τις διαθέσιμες τάξεις</label></div>
    <p class="result-count" id="catalogue-count" role="status"></p><div id="catalogue-results"></div>
    <div class="catalogue-note"><p>Στις επιλογές θα βρεις Θρησκευτικά ή Ηθική και τις διαθέσιμες δεύτερες ξένες γλώσσες. Ακολουθείς όσα διδάσκονται στο τμήμα σου.</p><p>Ο κατάλογος περιλαμβάνει ολόκληρα τα βιβλία. Η διδακτέα ύλη καθορίζεται από τις ετήσιες οδηγίες και τον/την εκπαιδευτικό σου. <a href="#sources">Δες τις επίσημες πηγές</a>.</p></div>${connectionNotice()}`;
  const update = () => {
    const query = normalizeSearch($('#catalogue-query').value.trim());
    const grades = $('#all-grades').checked ? shownGrades() : level ? shownGrades().filter(grade => grade.level === level.id) : [g];
    const results = $('#catalogue-results');
    if(!query){
      results.innerHTML = grades.map(grade=>`${grades.length>1?`<h2 class="ct catalogue-year"><a href="#class/${grade.id}">${esc(grade.label)}</a></h2>`:''}${[...new Set(grade.subjects.map(s=>s.group))].map(group=>`<section class="subject-group"><h3>${esc(group)}</h3><div class="subject-grid">${grade.subjects.filter(s=>s.group===group).map(s=>subjectCard(grade,s)).join('')}</div></section>`).join('')}`).join('');
      $('#catalogue-count').textContent = `${grades.reduce((n,grade)=>n+grade.subjects.length,0)} μαθήματα και διαθέσιμες επιλογές`;
      return;
    }
    const cards=[], hits=[];
    for(const grade of grades) for(const s of grade.subjects){
      if(normalizeSearch(`${s.name} ${s.description} ${s.books.map(b=>b.title).join(' ')}`).includes(query)) cards.push({grade,s});
      if(!grade.catalogueOnly)for(const [bi,b] of s.books.entries()) if(!INFO_ONLY[s.id]||b.own) for(const [si,section] of b.sections.entries()){
        if(!b.reference&&!section.kind&&normalizeSearch(section.title).includes(query)) hits.push({grade,s,b,section,bi,si});
      }
    }
    $('#catalogue-count').textContent = `${cards.length} μαθήματα · ${hits.length} ενότητες βιβλίων`;
    results.innerHTML = `${cards.length?`<div class="subject-grid">${cards.map(({grade,s})=>`<div>${grades.length>1?`<p class="result-count">${grade.label}</p>`:''}${subjectCard(grade,s)}</div>`).join('')}</div>`:''}${hits.length?`<section class="subject-group" style="margin-top:24px"><h3>Μαθήματα${hits.length>100?' · πρώτα 100 αποτελέσματα':''}</h3>${hits.slice(0,100).map(({grade,s,b,section,bi,si})=>`<a href="${lessonHref(grade.id,s.id,bi,si)}" class="search-hit">${esc(section.title)}<small>${grade.label} · ${esc(s.name)} · ${esc(b.title)}</small></a>`).join('')}</section>`:''}${!cards.length&&!hits.length?'<div class="empty-state"><h3>Δεν βρέθηκαν αποτελέσματα</h3><p>Δοκίμασε μια πιο σύντομη λέξη ή αναζήτησε σε όλες τις τάξεις.</p></div>':''}`;
  };
  $('#catalogue-query').oninput = update;
  $('#all-grades').onchange = update;
  $('#clear-query').onclick = ()=>{$('#catalogue-query').value='';update();$('#catalogue-query').focus();};
  update();
}
function renderCourse(grade,id){
  const g=getGrade(grade), s=gradeSubject(grade,id), el=$('#catalogue');
  if(!s){ el.innerHTML=`<div class="empty-state"><h2>Το μάθημα δεν βρέθηκε</h2><p>Διάλεξε ένα μάθημα από την τάξη σου.</p><a class="btn" href="#class/${selectedGrade}">Όλα τα μαθήματα</a></div>`;return; }
  if(g.catalogueOnly){renderLyceumCourse(g,s);return;}
  document.title=`${s.name} · ${g.label} | Διάβασμα`;
  el.innerHTML=`<a class="back" href="#class/${grade}">${UI_ICONS.back}${g.label} · Όλα τα μαθήματα</a><div class="hero catalogue-hero course-hero">${subjectIcon(s.id,'big')}<span class="ref">${g.label} · ${CATALOGUE.schoolYear}</span><h2 class="ct">${esc(s.name)}</h2>${s.description?`<p>${esc(s.description)}</p>`:''}<div class="catalogue-meta"><span>${s.hours} ${s.hours===1?'ώρα':'ώρες'} / εβδομάδα</span>${s.choice?'<span>Επιλογή του τμήματος</span>':''}</div></div>
    ${INFO_ONLY[s.id]?`<section class="book-card subject-about"><h3>Τι είναι αυτό το μάθημα</h3><p>${esc(INFO_ONLY[s.id])}</p></section>`:''}
    ${s.note?`<div class="catalogue-note">${esc(s.note)}</div>`:''}
    ${grade==='B'&&s.id==='ancient'?grammarIndex():''}
    ${connectionNotice()}
    ${s.books.length&&!INFO_ONLY[s.id]?'<div class="catalogue-search"><label for="lesson-query">Βρες μάθημα</label><div class="search-row"><input id="lesson-query" type="search" placeholder="Τίτλος ή λέξη-κλειδί" autocomplete="off"></div></div><p class="result-count" id="lesson-count" role="status"></p>':''}
    <div id="course-books"></div>
    ${s.resourceUrl?`<section class="book-card"><h3>${esc(s.resourceLabel)}</h3><p class="result-count">${s.books.length?'Πρόσθετες οδηγίες για το μάθημα.':'Το υλικό οργανώνεται μέσα από τις οδηγίες και τις δραστηριότητες του μαθήματος.'}</p><div class="book-actions">${external(s.resourceUrl,'Άνοιξε το επίσημο υλικό','primary')}</div></section>`:''}
    <div class="catalogue-note">Άνοιξε τα περιεχόμενα για να μεταβείς απευθείας σε μια ενότητα. Όπου διατίθεται μόνο PDF, όλες οι ενότητες βρίσκονται μέσα στο αρχείο. Η ύλη του τμήματός σου μπορεί να περιλαμβάνει επιλεγμένα κεφάλαια. ${external(CATALOGUE.guidanceUrl,'Οδηγίες διδασκαλίας ΙΕΠ')}.</div>`;
  const update=()=>{
    const query=normalizeSearch($('#lesson-query')?.value.trim()||'');
    let count=0;
    let lessons=0;
    const html=(s.bookOrder||s.books.map((_,i)=>i)).map(bi=>[s.books[bi],bi]).map(([b,bi])=>{
      const matchesTitle=normalizeSearch(b.title).includes(query);
      /* Οι σελίδες που δεν είναι μαθήματα (src/book-pages.json): οι επικεφαλίδες γίνονται τίτλοι ομάδων,
         τα εξώφυλλα, γλωσσάρια, ευρετήρια κ.λπ. πάνε σε μια ομάδα στο τέλος, μόνο ως σύνδεσμοι στο βιβλίο. Τα λεξικά δεν έχουν λίστα. */
      const shown=b.sections.map((section,si)=>({section,si})).filter(({section})=>!query||matchesTitle||normalizeSearch(section.head||section.title).includes(query));
      if(query&&!matchesTitle&&!shown.length) return '';
      const rows=shown.filter(x=>x.section.kind!=='info'), infoPages=b.reference?[]:shown.filter(x=>x.section.kind==='info'&&x.section.url);
      count++; lessons+=b.reference?0:rows.filter(x=>!x.section.kind).length;
      const formats=[...b.formats].sort((a,b)=>({html:0,pdf:1,audio:2}[a.kind]-{html:0,pdf:1,audio:2}[b.kind]));
      return `<article class="book-card"><span class="book-ref">${b.own?'ΔΙΚΕΣ ΜΑΣ ΕΝΟΤΗΤΕΣ':'ΕΠΙΣΗΜΟ ΣΧΟΛΙΚΟ ΒΙΒΛΙΟ'}</span><h3>${esc(b.title)}</h3>${b.own?(b.note?`<p class="result-count">${esc(b.note)}</p>`:''):'<div class="book-actions">'}${formats.map((f,i)=>external(f.url,f.kind==='html'?'Διάβασε online':f.kind==='pdf'?'Άνοιξε PDF':'Ηχητικό υλικό (ZIP)',i===0?'primary':'')).join('')}${b.own?'':external(b.source,'Στοιχεία βιβλίου')+'</div>'}${INFO_ONLY[s.id]&&!b.own?'':b.reference?'<p class="result-count">Λεξικό: άνοιξέ το με τα κουμπιά πιο πάνω και βρες τη λέξη που θέλεις.</p>':rows.length?`${levelLegend()}<div class="lesson-list">${rows.map(({section,si})=>{
        if(section.kind==='head') return `<h4 class="lesson-head"><span>${esc(section.head||section.title)}</span>${section.url?external(section.url,'στο βιβλίο','lesson-head-link'):''}</h4>`;
        const key=`${grade}/${id}/${bi}/${si}`,unit=ALIAS[key],optional=EXPLANATIONS[key]?.status==='optional';
        const chip = unitData(unit || key)?.editorialStatus === 'source-checked' && scoreOf(unit || key) === null
          ? editorialReadyChip : lessonChip(key);
        return `<a class="item lesson-item" href="${unit?'#lesson/'+unit:LESSON_GUIDES.byRoute[key]?guideHref(LESSON_GUIDES.byRoute[key]):lessonHref(grade,id,bi,si)}"><span class="tt">${esc(OFFICIAL_CONTENT[key]?.title||section.title)}${optional?'<small class="opt-note">Προαιρετικό στην ύλη 2026–2027</small>':''}</span>${chip}</a>`;}).join('')}</div>`:'<p class="result-count">Οι ενότητες και οι ασκήσεις περιλαμβάνονται στο πλήρες βιβλίο.</p>'}${!INFO_ONLY[s.id]&&infoPages.length?`<details class="book-more"><summary>Άλλες σελίδες του βιβλίου (${infoPages.length})</summary><ul>${infoPages.map(({section})=>`<li>${external(section.url,esc(section.title))}</li>`).join('')}</ul></details>`:''}</article>`;
    }).join('');
    $('#course-books').innerHTML=html|| (query?'<div class="empty-state"><h3>Δεν βρέθηκε ενότητα</h3><p>Δοκίμασε άλλη λέξη ή άνοιξε το πλήρες PDF.</p></div>':'');
    if($('#lesson-count')) $('#lesson-count').textContent=`${lessons} μαθήματα · ${count} βιβλία και βοηθητικοί πόροι`;
  };
  if($('#lesson-query')) $('#lesson-query').oninput=update;
  update();
  el.querySelector('.hero').insertAdjacentHTML('afterend',syllabusGuides(g,s,{supplementalOnly:true}));
  bindGuideSearch(g,s,{supplementalOnly:true});
}

const officialState = {};
const officialWords = title => [...new Set(normalizeSearch(title).replace(/[^a-zα-ωάέήίόύώϊϋΐΰ0-9]+/gi,' ').split(' ').filter(w=>w.length>3 && !['στην','στον','τους','των','και','απο','προς','μιας','ενος','ενότητα','κεφάλαιο','εισαγωγη','περιεχομενα'].includes(w)))].slice(0,6);
function officialLesson(grade,subjectId,bookIndex,sectionIndex){
  const gradeData=getGrade(grade), subject=gradeSubject(grade,subjectId), book=subject?.books[bookIndex], section=book?.sections[sectionIndex];
  return gradeData&&subject&&book&&section ? {gradeData,subject,book,section,bookIndex:+bookIndex,sectionIndex:+sectionIndex} : null;
}
function officialQuiz(lesson){
  const {gradeData,subject,book,section,sectionIndex}=lesson;
  const siblings=book.sections.filter((_,i)=>i!==sectionIndex);
  const wrongSections=shuffle(siblings).slice(0,3).map(x=>x.title);
  const wrongSubjects=shuffle(gradeData.subjects.filter(x=>x.id!==subject.id)).slice(0,3).map(x=>x.name);
  const wrongGrades=CATALOGUE.grades.filter(x=>x.id!==gradeData.id).map(x=>x.label);
  const qs=[
    {q:'Ποιο είναι το θέμα αυτού του μαθήματος;',c:section.title,w:wrongSections,why:`Το μάθημα που άνοιξες είναι «${section.title}».`},
    {q:`Σε ποιο μάθημα ανήκει η ενότητα «${section.title}»;`,c:subject.name,w:wrongSubjects,why:`Ανήκει στο μάθημα «${subject.name}».`},
    {q:'Σε ποια τάξη βρίσκεται αυτό το μάθημα;',c:gradeData.label,w:wrongGrades.concat(['Δημοτικό']).slice(0,3),why:`Ο κατάλογος το εντάσσει στην ${gradeData.label}.`},
    {q:'Ποιο είναι το επίσημο βιβλίο αναφοράς;',c:book.title,w:shuffle(gradeData.subjects.flatMap(s=>s.books).filter(b=>b.id!==book.id)).slice(0,3).map(b=>b.title),why:`Η ενότητα ανοίγει μέσα από το βιβλίο «${book.title}».`}
  ];
  if(sectionIndex>0) qs.push({q:'Ποια ενότητα εμφανίζεται αμέσως πριν στο βιβλίο;',c:book.sections[sectionIndex-1].title,w:shuffle(siblings.filter(x=>x!==book.sections[sectionIndex-1])).slice(0,3).map(x=>x.title),why:'Αυτή είναι η προηγούμενη καταχώριση στα περιεχόμενα του επίσημου βιβλίου.'});
  if(sectionIndex<book.sections.length-1) qs.push({q:'Ποια ενότητα εμφανίζεται αμέσως μετά στο βιβλίο;',c:book.sections[sectionIndex+1].title,w:shuffle(siblings.filter(x=>x!==book.sections[sectionIndex+1])).slice(0,3).map(x=>x.title),why:'Αυτή είναι η επόμενη καταχώριση στα περιεχόμενα του επίσημου βιβλίου.'});
  const studyQuestions=[
    {q:'Ποια είναι η καλύτερη πρώτη κίνηση πριν μελετήσεις την ενότητα;',c:'Να διαβάσω τον τίτλο και να εντοπίσω τις βασικές έννοιες',w:['Να αποστηθίσω την τελευταία παράγραφο','Να παραλείψω τα παραδείγματα','Να ξεκινήσω χωρίς να ανοίξω το βιβλίο'],why:'Ο τίτλος και οι βασικές έννοιες δείχνουν τι χρειάζεται να κατανοήσεις.'},
    {q:'Πώς ελέγχεις αν κατάλαβες το μάθημα;',c:'Το εξηγώ με δικά μου λόγια και ελέγχω όσα ξέχασα',w:['Αντιγράφω το κείμενο χωρίς έλεγχο','Διαβάζω μόνο τον τίτλο','Κοιτάζω αμέσως όλες τις απαντήσεις'],why:'Η ανάκληση χωρίς βοήθεια δείχνει τι θυμάσαι και τι χρειάζεται επανάληψη.'}
  ];
  for(const q of studyQuestions) if(qs.length<6) qs.push(q);
  const fallbackAnswers=['Άλλη ενότητα του βιβλίου','Διαφορετικό σχολικό μάθημα','Καμία από τις παραπάνω'];
  return qs.slice(0,6).map(q=>({...q,w:[...q.w,...wrongSections,...fallbackAnswers].filter((x,i,a)=>x&&x!==q.c&&a.indexOf(x)===i).slice(0,3)}));
}
function officialBackToBook(key,redraw){
  const st=officialState[key],i=st.fromBook;
  st.view='book';st.fromBook=null;redraw();bhScroll(i);
}
window.addEventListener('popstate',e=>{
  const m=location.hash.match(/^#lesson\/([^/]+)\/([^/]+)\/(\d+)\/(\d+)$/);
  if(!m||(e.state&&e.state.theory))return;
  const key=m.slice(1).join('/'),st=officialState[key];
  if(st&&st.fromBook!=null&&!$('#catalogue').hidden)officialBackToBook(key,()=>renderOfficialLesson(m[1],m[2],m[3],m[4]));
});
function renderOfficialLesson(grade,subjectId,bookIndex,sectionIndex){
  const lesson=officialLesson(grade,subjectId,bookIndex,sectionIndex),el=$('#catalogue');
  const guideKey=LESSON_GUIDES.byRoute[`${grade}/${subjectId}/${bookIndex}/${sectionIndex}`];
  if(guideKey&&!unitData(`${grade}/${subjectId}/${bookIndex}/${sectionIndex}`)&&!EXPLANATIONS[`${grade}/${subjectId}/${bookIndex}/${sectionIndex}`]){renderGuide(guideKey.split('/'));return;}
  if(getGrade(grade)?.catalogueOnly && !unitData(`${grade}/${subjectId}/${bookIndex}/${sectionIndex}`)){location.replace(courseHref(grade,subjectId));return;}
  if(!lesson){el.innerHTML='<div class="empty-state"><h2>Το μάθημα δεν βρέθηκε</h2><a class="btn" href="#class/'+selectedGrade+'">Όλα τα μαθήματα</a></div>';return;}
  const {gradeData:g,subject:s,book:b,section,sectionIndex:si}=lesson,key=`${grade}/${subjectId}/${bookIndex}/${sectionIndex}`,content=OFFICIAL_CONTENT[key],explanation=EXPLANATIONS[key];
  if(ALIAS[key]){ location.replace('#lesson/'+ALIAS[key]); return; }
  if(section.kind||b.reference){ location.replace(courseHref(grade,subjectId)); return; }
  if(C[key]){ renderUnit(key); return; }
  if(INFO_ONLY[subjectId]&&!b.own){ location.replace(courseHref(grade,subjectId)); return; }
  const st=officialState[key]||(officialState[key]={view:'sum',card:0,gi:0,vi:0,picked:{},done:false,open:new Set()});
  const words=officialWords(section.title),prev=b.sections[si-1],next=b.sections[si+1];
  const genericCards=[
    {h:'Τι εξετάζει η ενότητα',t:`Η ενότητα οργανώνεται γύρω από το θέμα «${section.title}» και ανήκει στο μάθημα ${s.name}.`,ex:`Ξεκίνα εντοπίζοντας στο επίσημο βιβλίο πώς παρουσιάζεται το θέμα «${section.title}».`,def:`Μπορώ να εξηγήσω με δικά μου λόγια τι πραγματεύεται η ενότητα και σε ποιο ευρύτερο κεφάλαιο ανήκει.`},
    {h:'Βασικές έννοιες',t:words.length?`Οι έννοιες που πρέπει να ξεκαθαρίσεις πρώτα είναι: ${words.join(', ')}.`:'Εντόπισε τις βασικές έννοιες, τους ορισμούς και τις μεταξύ τους σχέσεις.',ex:'Γράψε για κάθε έννοια έναν σύντομο ορισμό και ένα παράδειγμα από το βιβλίο.',def:'Ορίζω κάθε βασική έννοια με ακρίβεια και εξηγώ τη σχέση της με το θέμα του μαθήματος.'},
    {h:'Η θέση του μαθήματος',t:`Το μάθημα βρίσκεται στο επίσημο βιβλίο «${b.title}». ${prev?`Προηγείται η ενότητα «${prev.title}».`:'Είναι η πρώτη καταχώριση του βιβλίου.'}`,ex:next?`Στη συνέχεια ακολουθεί η ενότητα «${next.title}».`:'Με αυτή την ενότητα ολοκληρώνονται τα περιεχόμενα του βιβλίου.',def:'Συνδέω το σημερινό θέμα με όσα προηγήθηκαν και εξηγώ πώς προετοιμάζει την επόμενη ενότητα.'},
    {h:'Κεντρική ιδέα και αποδείξεις',t:'Διάβασε κάθε παράγραφο και ξεχώρισε την κεντρική ιδέα από τα στοιχεία που τη στηρίζουν: ορισμούς, παραδείγματα, τύπους, γεγονότα ή επιχειρήματα.',ex:'Μετά από κάθε παράγραφο γράψε μία πρόταση που αρχίζει με «Το βασικό σημείο είναι…».',def:'Παρουσιάζω πρώτα την κεντρική ιδέα και έπειτα δύο συγκεκριμένα στοιχεία του βιβλίου που την τεκμηριώνουν.'},
    {h:'Έλεγχος κατανόησης',t:'Κλείσε το βιβλίο και εξήγησε το μάθημα χωρίς βοήθεια. Άνοιξέ το ξανά, σύγκρινε την απάντησή σου και συμπλήρωσε όσα παρέλειψες.',ex:'Χρησιμοποίησε διαφορετικό χρώμα για τις πληροφορίες που χρειάστηκε να προσθέσεις μετά τον έλεγχο.',def:'Η απάντησή μου έχει σωστή σειρά, βασικούς όρους και σαφή σύνδεση ανάμεσα στις ιδέες.'},
    {h:'Ολοκλήρωση της ενότητας',t:next?`Αφού κατανοήσεις το «${section.title}», μπορείς να συνεχίσεις στο «${next.title}».`:'Ολοκλήρωσες την τελευταία καταχώριση αυτού του βιβλίου.',ex:'Απάντησε στις ερωτήσεις και έπειτα δοκίμασε τις λυμένες δραστηριότητες χωρίς να ανοίξεις αμέσως τη λύση.',def:'Ελέγχω την απάντησή μου με το επίσημο βιβλίο και διορθώνω συγκεκριμένα τα σημεία που δεν θυμήθηκα.'}
  ],explanationCards=explanation?[
    {h:'Με απλά λόγια',t:explanation.simple,ex:explanation.example,def:explanation.remember},
    {h:'Τι χρειάζεται να θυμάσαι',t:explanation.remember,ex:explanation.example,def:explanation.remember},
    {h:'Σύνδεση με την επίσημη ύλη',t:explanation.syllabusNote,ex:'Άνοιξε την επίσημη σελίδα του βιβλίου για τα σχήματα, τις εφαρμογές και τις ασκήσεις που προτείνονται.',def:explanation.status==='optional'?'Η ενότητα είναι προαιρετική για το 2026–2027.':'Η εξήγηση ακολουθεί τις οδηγίες διδασκαλίας 2026–2027.'}
  ]:null,cards=content?.summary||explanationCards||genericCards,lessonTitle=content?.title||section.title,grammar=content?.grammar||[],hasGrammar=grammar.length>0;
  const quiz=content?.quiz||officialQuiz(lesson);
  let body='';
  const hasBook=!!BOOK_HELP[key],tabs=4+(hasGrammar?1:0)+(hasBook?1:0);
  if(st.view==='sum'&&content&&unitData(key)){
    body=cardLauncher(key,cards.map(c=>esc(c.h)),`<button class="btn ghost" data-oview="${hasGrammar?'grammar':'quiz'}">${hasGrammar?'Μετά: Γραμματική':'Μετά: Quiz'} →</button>`);
  } else if(st.view==='sum'){
    const c=cards[Math.min(st.card,cards.length-1)];
    body=`${st.fromBook!=null?'<button class="retex" data-oback>← Πίσω στην άσκηση του βιβλίου</button>':''}<div class="prog"><div class="bar"><i style="width:${Math.round((st.card+1)/cards.length*100)}%"></i></div><span>${st.card+1}/${cards.length}</span></div><div class="deck"><section class="blk slide"><span class="k">Θέμα ${st.card+1}</span><h3>${esc(c.h)}</h3><p>${esc(c.t)}</p>${figure(c.fig)}<div class="box exb"><b>Παράδειγμα</b><p>${esc(c.ex)}</p></div><div class="box defb"><b>${esc(c.defLabel||'Στο διαγώνισμα γράφεις')}</b><p>${esc(c.def)}</p></div></section></div>${pager(st.card>0,st.card<cards.length-1,st.card===cards.length-1?`<button class="btn gold" data-oview="${hasGrammar?'grammar':'quiz'}">${hasGrammar?'Πάμε στη Γραμματική':'Πάμε στο Quiz'} →</button>`:'← σύρε →')}`;
  }else if(st.view==='grammar'&&hasGrammar){
    const gi=Math.min(st.gi,grammar.length-1),c=grammar[gi];
    body=`<div class="prog"><div class="bar" role="img" aria-label="Γραμματική ${gi+1} από ${grammar.length}"><i style="width:${Math.round((gi+1)/grammar.length*100)}%"></i></div><span>${gi+1}/${grammar.length}</span></div><div class="deck"><section class="blk slide"><span class="k">Γραμματική ${gi+1}</span><h3>${esc(c.h)}</h3><p>${esc(c.t)}</p><div class="box exb"><b>Παράδειγμα</b><p>${esc(c.ex)}</p></div><div class="box defb"><b>Κανόνας</b><p>${esc(c.def)}</p></div></section></div>${pager(gi>0,gi<grammar.length-1,gi===grammar.length-1?'<button class="btn gold" data-oview="voc">Πάμε στις Λέξεις →</button>':'← σύρε →')}`;
  }else if(st.view==='voc'){
    const vocab=content?.vocab?.length?content.vocab:[...new Set([...words,'βασική έννοια','κεντρική ιδέα','παράδειγμα'])].slice(0,Math.max(3,words.length)).map(word=>[word,'Βρες τον ακριβή ορισμό μέσα στην ενότητα.','Χρησιμοποίησε τον όρο σε μία σωστή πρόταση.']),vi=Math.min(st.vi,vocab.length-1),[word,meaning,example]=vocab[vi],analysisTerm=Number.isInteger(content?.analysisVocabStart)&&vi>=content.analysisVocabStart;
    body=`${translatedVocabNav(key,content||{},vi)}<div class="prog"><div class="bar" role="img" aria-label="Λέξη ${vi+1} από ${vocab.length}"><i style="width:${Math.round((vi+1)/vocab.length*100)}%"></i></div><span>${vi+1}/${vocab.length}</span></div><div class="deck"><section class="blk slide"><span class="k">Λέξη ${vi+1}</span><h3>${esc(word)}</h3><p>${esc(meaning)}</p><div class="box exb"><b>${analysisTerm?'Στο κείμενο':'Παράδειγμα'}</b><p>${esc(example)}</p></div><div class="box defb"><b>Στο διαγώνισμα γράφεις</b><p>Σύντομο ορισμό, ένα χαρακτηριστικό και ένα σωστό παράδειγμα.</p></div></section></div>${pager(vi>0,vi<vocab.length-1,vi===vocab.length-1?'<button class="btn gold" data-oview="quiz">Πάμε στο Quiz →</button>':'← σύρε →')}`;
  }else if(st.view==='quiz'){
    if(st.done){const right=quiz.filter((q,i)=>st.picked[i]===q.c).length,score=Math.round(right/quiz.length*20);body=`<div class="sheet center"><span class="cheer">Κουίζ ενότητας</span>${gradeRing(right,quiz.length)}<p>Βρήκες σωστά ${right} από ${quiz.length}. ${content?'Οι ερωτήσεις ελέγχουν τις βασικές γνώσεις αυτού του μαθήματος.':'Το προσωρινό κουίζ ελέγχει τον προσανατολισμό σου στο επίσημο βιβλίο.'}</p><button class="btn" data-oqrestart>Ξανά</button></div>`;}
    else {const qi=Object.keys(st.picked).length,q=quiz[qi];body=`<div class="prog"><div class="bar"><i style="width:${Math.round((qi+1)/quiz.length*100)}%"></i></div><span>${qi+1}/${quiz.length}</span></div><div class="sheet"><span class="n">Ερώτηση ${qi+1}</span><p class="q">${esc(q.q)}</p><div class="opts">${shuffle([q.c,...q.w]).map(answer=>`<button class="opt" data-oanswer="${esc(answer)}"><span class="l" aria-hidden="true">•</span><span>${esc(answer)}</span></button>`).join('')}</div></div>`;}
  }else if(st.view==='book'&&hasBook){
    body=bookHelpView(key,section.url,cards);
  }else{
    const genericTasks=[
      ['Πες το με δικά σου λόγια',`Εξήγησε σε 3–5 προτάσεις τι έμαθες από την ενότητα «${section.title}».`,'Η απάντησή σου πρέπει να αναφέρει την κεντρική ιδέα και τουλάχιστον δύο βασικές λεπτομέρειες.'],
      ['Φτιάξε λέξεις-κλειδιά',`Διάλεξε ${Math.max(3,words.length)} λέξεις-κλειδιά από το μάθημα και γράψε δίπλα τι σημαίνει καθεμία.`,'Έλεγξε τους ορισμούς σου με το επίσημο βιβλίο.'],
      ['Βρες την απόδειξη',`Εντόπισε στο βιβλίο ένα παράδειγμα, στοιχείο, τύπο ή χωρίο που στηρίζει τη βασική ιδέα του μαθήματος.`,'Γράψε γιατί το συγκεκριμένο σημείο είναι σημαντικό.'],
      ['Δική σου εφαρμογή','Φτιάξε ένα δικό σου παράδειγμα ή μία ερώτηση που θα μπορούσε να μπει σε επανάληψη.','Έλεγξε ότι η απάντηση προκύπτει καθαρά από το μάθημα.'],
      ['Τελικός έλεγχος','Χωρίς να κοιτάξεις το βιβλίο, γράψε τι θυμάσαι. Μετά σύγκρινε και συμπλήρωσε με διαφορετικό χρώμα.','Όσα πρόσθεσες με διαφορετικό χρώμα είναι αυτά που χρειάζονται άλλη μία επανάληψη.']
    ],tasks=content?.ex?.length?content.ex:genericTasks.map(([h,q,ans],i)=>({h,q,ans,steps:[],lvl:i<2?1:i<4?2:3}));
    body=`<h3 style="font-size:18px;margin-bottom:12px">${esc(content?.exTitle||'Δραστηριότητες μελέτης')}</h3>${tasks.map((task,i)=>`<div class="sheet ex"><div class="exh"><span class="n">Άσκηση ${i+1}</span><span class="lvl l${task.lvl||1}">${LEVELS[task.lvl||1]}</span></div><h3>${esc(task.h||'Εφάρμοσε όσα έμαθες')}</h3><p class="q">${esc(task.q)}</p><button class="btn ghost" data-otask="${i}" aria-expanded="${st.open.has(i)}">${st.open.has(i)?'Κρύψε τη λύση':'Δες τη λύση'}</button><div class="sol"${st.open.has(i)?'':' hidden'}>${task.steps?.length?`<ol>${task.steps.map(step=>`<li>${esc(step)}</li>`).join('')}</ol>`:''}<p class="ans">Απάντηση: <span>${esc(task.ans)}</span></p></div></div>`).join('')}`;
  }
  document.title=`${lessonTitle} · ${g.label} | Διάβασμα`;
  el.innerHTML=`<a class="back" href="${courseHref(grade,subjectId)}">${UI_ICONS.back}${s.name}</a><div class="chap"><span class="ref ref-icon">${subjectIcon(subjectId,'small')}${g.label} · ${esc(b.title)}</span><h2 class="ct">${esc(lessonTitle)}</h2></div>${b.own?'':`<div class="book-actions official-lesson-actions">${external(section.url,'Άνοιξε αυτό το μάθημα στο επίσημο βιβλίο','primary')}${external(CATALOGUE.guidanceUrl,'Ύλη και οδηγίες ΙΕΠ 2026–2027')}${external(b.source,'Στοιχεία βιβλίου')}</div>`}<div class="catalogue-note">${content?`${LEVEL_CHIP[content.editorialStatus==='draft'?'draft':'full']} Όλα είναι γραμμένα για αυτή την ενότητα: περίληψη, ${hasGrammar?'γραμματική, ':''}λέξεις, Quiz και λυμένες ασκήσεις.`:explanation?`${LEVEL_CHIP.expl} Η περίληψη είναι σύντομη εξήγηση με δικά μας λόγια, ελεγμένη με το βιβλίο και τις οδηγίες ΙΕΠ. ${esc(explanation.syllabusNote)} Οι λέξεις, το Quiz και οι δραστηριότητες είναι ακόμη γενικές: για εξάσκηση, λύσε τις ασκήσεις του βιβλίου.`:`${LEVEL_CHIP.guide} Γενικές οδηγίες μελέτης. Η ενότητα δεν έχει ακόμη δικό μας περιεχόμενο· μελέτησε από το επίσημο βιβλίο. Το Quiz ελέγχει μόνο αν ξέρεις πού βρίσκεται η ενότητα, όχι την ύλη.`}</div><div class="seg ${['four','five','six'][tabs-4]}"><button data-oview="sum" aria-pressed="${st.view==='sum'}">Κείμενο</button>${hasGrammar?`<button data-oview="grammar" aria-pressed="${st.view==='grammar'}">Γραμματική</button>`:''}<button data-oview="voc" aria-pressed="${st.view==='voc'}">Λέξεις</button><button data-oview="quiz" aria-pressed="${st.view==='quiz'}">Quiz</button><button data-oview="ex" aria-pressed="${st.view==='ex'}">Λυμένες</button>${hasBook?`<button data-oview="book" aria-pressed="${st.view==='book'}">Βιβλίο</button>`:''}</div>${body}<div class="lesson-step"><a class="btn ghost${prev?'':' disabled'}" ${prev?`href="${lessonHref(grade,subjectId,bookIndex,si-1)}"`:'aria-disabled="true"'}>← Προηγούμενο</a><a class="btn${next?'':' disabled'}" ${next?`href="${lessonHref(grade,subjectId,bookIndex,si+1)}"`:'aria-disabled="true"'}>Επόμενο →</a></div>`;
  if(content?.editorialStatus==='draft')el.querySelector('.chap').insertAdjacentHTML('beforeend',`<p class="pnote" data-editorial-draft><strong>Προσχέδιο · υπό εκπαιδευτικό έλεγχο.</strong> ${esc(content.reviewNote)}</p>`);
  if(content?.editorialStatus==='source-checked')el.querySelector('.chap').insertAdjacentHTML('beforeend',`<div class="pnote" data-source-checked><strong>Ελεγμένη αντιστοίχιση πηγής και ύλης 2026–2027.</strong><p>${esc(content.sourceReview.scopeNote)}</p><p>${esc(content.reviewNote)}</p>${external(content.sourceReview.sourceUrl,'Ακριβής ενότητα βιβλίου')}${external(content.sourceReview.guidanceUrl,content.sourceReview.guidanceLabel||'Επίσημες οδηγίες μαθήματος 2026–2027')}</div>`);
  const redraw=()=>renderOfficialLesson(grade,subjectId,bookIndex,sectionIndex);
  if(st.view==='voc')bindTranslatedVocabNav(el,index=>{st.vi=index;redraw();});
  el.querySelectorAll('[data-oview]').forEach(x=>x.onclick=()=>{st.view=x.dataset.oview;st.fromBook=null;redraw();});
  /* Από την άσκηση του βιβλίου στη θεωρία και πίσω. Η εγγραφή στο ιστορικό κάνει το «πίσω» του κινητού να γυρίζει στην άσκηση. */
  bindBookHelp(el,key,redraw,(t,from)=>{if(content&&unitData(key)){openCardsFrom(key,t,st);return;}st.view='sum';st.card=t;st.fromBook=from;history.pushState({theory:key},'');redraw();window.scrollTo({top:0});});
  bindCardLauncher(el,key,st);
  restoreScroll(st);
  el.querySelectorAll('[data-oback]').forEach(x=>x.onclick=()=>{if(history.state&&history.state.theory===key)history.back();else officialBackToBook(key,redraw);});
  el.querySelectorAll('[data-nav]').forEach(x=>x.onclick=()=>{if(st.view==='voc')st.vi=Math.max(0,Math.min(Math.max(content?.vocab?.length||words.length,1)-1,st.vi+(+x.dataset.nav)));else if(st.view==='grammar')st.gi=Math.max(0,Math.min(grammar.length-1,st.gi+(+x.dataset.nav)));else st.card=Math.max(0,Math.min(cards.length-1,st.card+(+x.dataset.nav)));redraw();});
  el.querySelectorAll('[data-oanswer]').forEach(x=>x.onclick=()=>{const qi=Object.keys(st.picked).length;st.picked[qi]=x.dataset.oanswer;if(qi===quiz.length-1)st.done=true;redraw();});
  el.querySelectorAll('[data-oqrestart]').forEach(x=>x.onclick=()=>{st.picked={};st.done=false;redraw();});
  el.querySelectorAll('[data-otask]').forEach(x=>x.onclick=()=>{const i=+x.dataset.otask;st.open.has(i)?st.open.delete(i):st.open.add(i);redraw();});
}
function renderSources(){
  $('#sources').innerHTML=`<div class="hero catalogue-hero"><span class="ref">Επίσημη τεκμηρίωση</span><h2 class="ct">Από πού προέρχεται η ύλη;</h2><p>Τα μαθήματα ακολουθούν το ωρολόγιο πρόγραμμα του δημόσιου ημερήσιου Γυμνασίου για το ${CATALOGUE.schoolYear}.</p></div><section class="book-card"><h3>Μαθήματα και διδασκαλία</h3><ul class="source-list"><li>${external(CATALOGUE.timetableUrl,'ΥΠΑΙΘΑ · Ωρολόγιο πρόγραμμα')}<small>44257/Δ2/08-04-2026 · ΦΕΚ Β΄ 2132. Περιλαμβάνει τις ώρες ανά τάξη και τις προϋποθέσεις για Ηθική και Ιταλικά.</small></li><li>${external(CATALOGUE.guidanceUrl,'ΙΕΠ · Ύλη και οδηγίες Γυμνασίου')}<small>Για την κατανομή της διδακτέας ύλης και τις οδηγίες ανά μάθημα.</small></li></ul></section><section class="book-card"><h3>Διαδραστικά Σχολικά Βιβλία</h3><p>Τα βιβλία, τα τετράδια και τα περιεχόμενα συνδέονται με το επίσημο αποθετήριο ebooks.edu.gr του ΙΤΥΕ «Διόφαντος».</p><ul class="source-list">${CATALOGUE.grades.filter(g=>g.catalogueUrl).map(g=>`<li>${external(g.catalogueUrl,g.label)}<small>Κωδικός τάξης στο αποθετήριο: ${g.code}</small></li>`).join('')}</ul><p class="result-count">Έλεγχος καταλόγου: 12 Οκτωβρίου 2026.</p></section><div class="catalogue-note"><p>Τα πλήρη βιβλία περιέχουν περισσότερα κεφάλαια από όσα μπορεί να διδαχθούν μέσα στη χρονιά. Ακολούθησε τις οδηγίες του/της εκπαιδευτικού σου.</p><p>Οι περιλήψεις και τα κουίζ του Διαβάσματος είναι ανεξάρτητο συμπληρωματικό υλικό. Διατίθενται στις ενότητες με την ετικέτα «Πλήρες».</p><p>Ο κατάλογος και οι ενσωματωμένες σημειώσεις μπορούν να λειτουργούν εκτός σύνδεσης μετά την πρώτη επίσκεψη. Τα εξωτερικά βιβλία χρειάζονται σύνδεση ή προηγούμενη λήψη PDF.</p></div>`;
}

function translatedVocabNav(key,unit,index){
 const start=unit.analysisVocabStart;
 if(!/^[ABC]\/translated\//.test(key)||!Number.isInteger(start)||start<0||start>=(unit.vocab?.length||0))return '';
 const note='<p class="hint">Όροι, τεχνικές και χαρακτηρισμοί με συγκεκριμένη τεκμηρίωση από την ενότητα.</p>';
 if(start===0)return note;
 return '<div class="row" role="group" aria-label="Περιεχόμενο καρτέλας Λέξεις"><button class="btn ghost" data-analysis-vocab="0" aria-pressed="'+(index<start)+'">Λέξεις και έννοιες</button><button class="btn ghost" data-analysis-vocab="'+start+'" aria-pressed="'+(index>=start)+'">Όροι και χαρακτηρισμοί</button></div>'+note;
}
function bindTranslatedVocabNav(el,move){el.querySelectorAll('[data-analysis-vocab]').forEach(button=>button.onclick=()=>move(Number(button.dataset.analysisVocab)));}
