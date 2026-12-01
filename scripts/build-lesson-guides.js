// Supplement missing routes only. Never add guides to the ready-content store.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const knowledge=require('../src/guide-knowledge.json');
const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('el').replace(/ς/g,'σ');
const english=s=>s.id==='english'||fold(s.name).includes('αγγλικ');
function profile(s){
 const text=fold(s.name),id=s.id;
 if(/μαθηματικ|αλγεβρ|γεωμετρ|στατιστικ/.test(text)||id==='math')return 'math';
 if(/ανατομ|φυσιολογ|υγει|υγιειν|νοσηλ|φυσιοθεραπ|μαιευ|ιατρ|παθολογ|φαρμακ|μικροβιο|ακτινο|οδοντ|χειρουργ|λουτροθεραπ|spa/.test(text))return 'health';
 if(/βιολογ/.test(text))return 'biology';
 if(/φυσικη$|χημει|ηλεκτρ|κυκλωμ|ηλεκτρον/.test(text))return 'science';
 if(/ιστορι/.test(text)&&!/τεχνησ/.test(text))return 'history';
 if(/λογοτεχν|απο μεταφραση/.test(text)||id==='translated')return 'literature';
 if(/αρχαι|λατιν/.test(text))return 'ancient';
 if(/γλωσσα|νεα ελληνικ/.test(text))return 'language';
 if(/γαλλικ|γερμανικ|ιταλικ/.test(text))return 'languages';
 if(/γεωλογ|γεωγραφ/.test(text))return 'geography';
 if(/γεωπον|γεωργ|αγροτ|φυτ|κηπ|ζωικ|αειφορ|υδατοκαλλιεργ/.test(text))return 'agriculture';
 if(/πληροφορ|υπολογισ|προγραμματισ|δικτυ|η\/υ|ρομποτικ/.test(text))return 'computing';
 if(/οικονομ|λογιστικ|μαρκετινγκ|φορολογ|επιχειρη|εφοδιαστικ|πωλησ|γραφειου/.test(text))return 'economics';
 if(/ηθικ|φιλοσοφ|πολιτικη|κοινωνικ|δικαι|νομοθεσ|θρησκευ/.test(text)||id==='skills')return 'civics';
 if(/τεχνη|καλλιτεχν|μουσικ|σχεδι|συνθεσ|κοσμημα|ενδυμα|υφασμ|αισθητικ|κομμω|εκτυπωσ/.test(text))return 'arts';
 if(/μηχαν|αυτοκινητ|δομικ|κτιριακ|τεχνικ|κατασκευ|υλικ|θερμαν|ψυξ|κλιματισ|ναυτ|πλοι|τεχνολογ|ξυλ|επιπλ/.test(text))return 'engineering';
 return 'general';
}
function addExtraSubjects(catalogue){
 for(const grade of catalogue.grades.filter(g=>g.catalogueOnly)){
  if(!grade.subjects.some(s=>s.id==='ethics'||fold(s.name)==='ηθικη'))grade.subjects.push({id:'ethics',name:'Ηθική',group:'Εναλλακτικό μάθημα — οδηγός ΙΕΠ',hours:null,books:[],resourceUrl:'https://www.iep.edu.gr/psifiakoi-fakeloi-ylikou/',resourceLabel:'Ψηφιακοί φάκελοι Ηθικής ΙΕΠ',note:'Οδηγός υλικού ΙΕΠ για όσους/όσες παρακολουθούν το εναλλακτικό μάθημα. Η αντιστοίχιση της φετινής ύλης επιβεβαιώνεται από τον/την εκπαιδευτικό.'});
 }
}
function createGuides(catalogue,C,official,explanations,aliases){
 const pdfFile=path.join(root,'src/pdf-chapter-index.json'),pdfIndex=fs.existsSync(pdfFile)?JSON.parse(fs.readFileSync(pdfFile,'utf8')).books:{};
 const extras=JSON.parse(fs.readFileSync(path.join(root,'src/supplemental-official-book-sources.json'),'utf8'));
 const entries={},byRoute={},counts={grades:{},guides:0,sectionGuides:0,pdfChapterGuides:0,bookGuides:0,resourceGuides:0,topicLessons:0,excludedEnglishSubjects:0,protectedRoutes:0};
 const nonlesson=title=>/^(εξωφυλλ|περιεχομεν|προλογ|βιβλιογραφ|ευρετηρι|γλωσσαρι|copyright|contents|index$|εισαγωγη$|σημειωμα για|σχημα\s*\d|εικονα\s*\d|φωτογραφια\s*\d|διαγραμμα\s*\d|πινακασ\s*\d)|^(ενοτητα|κεφαλαιο)\s*\d+\s*$/.test(fold(title));
 function add(g,s,bi,si,record){
  const key=`${g.id}/${s.id}/${bi}/${si}`,p=profile(s),topic=knowledge.topics.find(t=>t.profile===p&&new RegExp(t.match).test(fold(record.title)));
  entries[key]={grade:g.id,subject:s.id,bookIndex:String(bi),sectionIndex:String(si),profile:p,...record,...(topic?{topic:topic.id}:{})};
  assert(!english(s));assert(!C[key]&&!official[key]&&!explanations[key]&&!aliases[key],`Would cover existing content ${key}`);
  if(record.route)byRoute[record.route]=key;
  counts.guides++;counts.grades[g.id]=(counts.grades[g.id]||0)+1;if(topic)counts.topicLessons++;counts[record.kind==='section'?'sectionGuides':record.kind==='pdf-chapter'?'pdfChapterGuides':record.kind==='book'?'bookGuides':'resourceGuides']++;
 }
 for(const g of catalogue.grades)for(const s of g.subjects){
  if(english(s)){counts.excludedEnglishSubjects++;continue;}
  let added=0;
  for(const [bi,b] of s.books.entries()){
   if(b.own||b.reference||/ανενεργ/.test(fold(b.title)))continue;
   const sections=b.sections.map((section,si)=>({section,si})).filter(({section})=>!section.kind&&!nonlesson(section.title));
   for(const {section,si}of sections){const key=`${g.id}/${s.id}/${bi}/${si}`;if(C[key]||official[key]||explanations[key]||aliases[key]){counts.protectedRoutes++;continue;}
    add(g,s,bi,si,{kind:'section',title:section.title,bookTitle:b.title,bookId:b.id,source:section.url,bookSource:b.source,route:key,provenance:'official-html-index',syllabusVerified:false});added++;
   }
   if(!sections.length){const pdf=pdfIndex[b.id];const chapters=(pdf?.chapters||[]).filter(c=>!nonlesson(c.title)&&c.title.length<=140&&(!c.printedPage||!c.pdfPage||c.pdfPage>c.contentsPdfPage));
    if(chapters.length){for(const [index,ch]of chapters.entries())add(g,s,bi,'pdf-'+index,{kind:'pdf-chapter',title:ch.title,bookTitle:b.title,bookId:b.id,source:ch.url,bookSource:b.source,printedPage:ch.printedPage||null,pdfPage:ch.pdfPage||null,provenance:pdf.status,syllabusVerified:false});}
    else add(g,s,bi,'book',{kind:'book',title:b.title,bookTitle:b.title,bookId:b.id,source:b.formats.find(f=>f.kind==='pdf')?.url||b.formats.find(f=>f.kind==='html')?.url||b.source,bookSource:b.source,provenance:'official-book-record',syllabusVerified:false,chapterMappingPending:true});
    added++;
   }
  }
  if(!s.books.length){
   let source=s.resourceUrl||g.guidanceUrl||catalogue.guidanceUrl,provenance='official-guidance-resource';
   if(s.id==='ethics'){const letter=g.id.endsWith('A')||g.id==='A'?'Α':g.id.endsWith('B')||g.id==='B'?'Β':'Γ';const label=letter+'΄ '+(g.catalogueOnly?'Λυκείου':'Γυμνασίου');const resource=extras.ethics.find(e=>e.gradeLabel===label);if(resource){source=resource.url;provenance='iep-digital-material-volume-1';}}
   if(g.id==='C'&&s.id==='technology'&&extras.technology[0]){source=extras.technology[0].url;provenance='legacy-supporting-material';}
   add(g,s,'resource','guide',{kind:'resource',title:s.name+' — οδηγός μελέτης',bookTitle:s.id==='ethics'?'Ηθική — Ψηφιακός φάκελος ΙΕΠ, τεύχος 1':s.id==='technology'?'Τεχνολογία — υποστηρικτικό υλικό':'Επίσημες οδηγίες και εκπαιδευτικό υλικό',source,bookSource:s.resourceUrl||g.guidanceUrl||catalogue.guidanceUrl,provenance,syllabusVerified:false,chapterMappingPending:true});
  }
 }
 const result={version:1,notice:knowledge.notice,entries,byRoute,knowledge,counts};
 
 return result;
}
function packGuides(data){
 const groups=new Map();
 for(const [key,entry]of Object.entries(data.entries)){const scope=key.split('/').slice(0,3).join('/');if(!groups.has(scope))groups.set(scope,[]);groups.get(scope).push(entry);}
 const packed=[];
 for(const [scope,entries]of groups){
  let sourceBase=entries[0].source;
  for(const entry of entries)while(!entry.source.startsWith(sourceBase))sourceBase=sourceBase.slice(0,-1);
  const {title,source,sectionIndex,route,printedPage,pdfPage,topic,...base}=entries[0];
  // Page and topic are per-row fields, including when missing in the first row.
  packed.push({scope,base,sourceBase,rows:entries.map(e=>[e.sectionIndex,e.title,e.source.slice(sourceBase.length),e.printedPage||0,e.pdfPage||0,e.topic||''])});
 }
 return {version:2,notice:data.notice,knowledge:data.knowledge,counts:data.counts,groups:packed};
}
module.exports={createGuides,addExtraSubjects,english,profile,packGuides};
