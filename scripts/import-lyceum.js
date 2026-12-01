// Read-only import of official textbook metadata. Does not publish anything.
// node --use-system-ca scripts/import-lyceum.js
const fs = require('node:fs');
const path = require('node:path');
const {apiUrl, parseContents} = require('./import-curriculum');
const root = path.resolve(__dirname,'..');
const origin = 'https://ebooks.edu.gr';
const definitions = [
  ['GEL-A','K10',"Α' Λυκείου"],['GEL-B','K11',"Β' Λυκείου"],['GEL-C','K12',"Γ' Λυκείου"],
  ['EPAL-A','K10.T',"Α' ΕΠΑ.Λ"],['EPAL-B','K11.T',"Β' ΕΠΑ.Λ"],['EPAL-C','K12.T',"Γ' ΕΠΑ.Λ"]
];
const meta = (items,key) => items.find(item=>item.key===key)?.value || '';
const fold = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('el').replace(/ς/g,'σ').replace(/[^α-ωa-z0-9]/g,'');
async function read(url,json=false) {
  const response=await fetch(url,{signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error(`${response.status}: ${url}`);
  return json?response.json():response.text();
}
async function main() {
  const grades=[];
  const coursesUrl=new URL('/ebooks/rest/get-courses-info',origin);
  for(const [key,value] of Object.entries({'query_field[]':'course.lom.lifecycle-status','query_op[]':'equals','query_val[]':'1',selected_columns:'c1.*',selected_elements:"'title','classification-orientation','classification-grade','identifier'"}))coursesUrl.searchParams.set(key,value);
  const courses=await read(coursesUrl,true);
  const courseMetadata=new Map(courses.map(course=>[meta(course.metadataCourse,'course.dc.identifier.uri'),course.metadataCourse]));
  const htmlCache=new Map();
  for(const [id,code,officialLabel] of definitions) {
    const url=new URL(apiUrl(code));
    url.searchParams.set('selected_elements',"'title','identifier','classification-grade','classification-orientation','classification-taxonpath'");
    const items=await read(url,true);
    if(!Array.isArray(items)||items.length<10)throw Error(`Incomplete repository response: ${id}`);
    const subjects=new Map();
    for(const item of items) {
      const title=meta(item.metadata,'work.dc.title'), bookId=meta(item.metadata,'work.dc.identifier.uri');
      if(!title||!/^(8547)\/\d+$/.test(bookId)||/ΚΑΘΗΓΗΤΗ|ΔΑΣΚΑΛΟΥ|ΕΚΠΑΙΔΕΥΤΙΚΟΥ/.test(title))continue;
      for(const course of item.Courses || []) {
        const metadata=course.metadataCourse;
        if(!metadata.some(field=>field.key==='course.lom.classification-grade'&&fold(field.value)===fold(officialLabel)))continue;
        const courseId=meta(metadata,'course.dc.identifier.uri'), name=meta(metadata,'course.dc.title');
        if(!/^8547\/\d+$/.test(courseId)||!name)throw Error(`Missing scoped course identity: ${id}`);
        const sid='course-'+courseId.split('/')[1];
        const resolved=courseMetadata.get(courseId);
        if(!resolved || fold(meta(resolved,'course.lom.classification-grade'))!==fold(officialLabel))throw Error(`Unresolved course classification: ${courseId}`);
        const orientation=meta(resolved,'course.lom.classification-orientation');
        if(!subjects.has(sid))subjects.set(sid,{id:sid,name,sourceId:courseId,sourceGrade:officialLabel,group:orientation || 'Μαθήματα στο επίσημο αποθετήριο',description:orientation,hours:null,books:[]});
        const subject=subjects.get(sid);
        let book=subject.books.find(book=>book.id===bookId);
        if(!book){book={id:bookId,title,source:`${origin}/ebooks/handle/${bookId}`,formats:[],sections:[]};subject.books.push(book);}
        const view=item.manifestation_view_url, download=item.manifestation_download_url;
        const kind=view?.includes('/html/')?'html':download?.endsWith('.pdf')?'pdf':null;
        if(!kind)continue;
        const link=new URL('/ebooks'+(kind==='html'?view:download),origin).href;
        if(!book.formats.some(format=>format.url===link))book.formats.push({kind,url:link,label:meta(item.metadata,'expression.dc.title')});
      }
    }
    for(const subject of subjects.values()) {
      subject.books=subject.books.filter(book=>book.formats.length).sort((a,b)=>Number(a.id.split('/')[1])-Number(b.id.split('/')[1]));
      for(const book of subject.books) {
        const html=book.formats.find(format=>format.kind==='html');
        if(!html)continue;
        if(!htmlCache.has(html.url))htmlCache.set(html.url,read(html.url).then(text=>parseContents(text,html.url)));
        book.sections=await htmlCache.get(html.url);
      }
    }
    const list=[...subjects.values()].filter(subject=>subject.books.length).sort((a,b)=>a.name.localeCompare(b.name,'el'));
    if(!list.length)throw Error(`No grade-scoped subjects: ${id}`);
    const guidanceUrl=id.startsWith('GEL')?'https://www.iep.edu.gr/yli-kai-odigies-didaskalias-genikou-lykeiou-gia-to-scholiko-etos-2026-2027/':'https://www.iep.edu.gr/yli-kai-odigies-didaskalias-epa-l-kai-p-epa-l-gia-to-scholiko-etos-2026-2027/';
    grades.push({id,code,catalogueUrl:`${origin}/ebooks/v2/class-main.jsp?classcode=${code}`,guidanceUrl,status:'catalogue',catalogueOnly:true,subjects:list});
    console.log(`${id}: ${list.length} repository subjects, ${list.reduce((n,s)=>n+s.books.length,0)} book entries`);
  }
  const result={checkedOn:'2026-11-08',scope:'Official repository metadata; not a verified annual teaching syllabus or authored lessons',grades};
  fs.writeFileSync(path.join(root,'src/lyceum-catalogue.json'),JSON.stringify(result,null,2)+'\n');
  console.log('Saved local textbook index. No publication performed.');
}
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
module.exports={fold,definitions};
