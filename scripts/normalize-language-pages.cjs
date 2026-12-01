/* Classify reference material consistently across the three grades. */
module.exports=function normalizeLanguagePages(curriculum){
 for(const grade of curriculum.grades.filter(g=>['A','B','C'].includes(g.id))){
  const subject=grade.subjects.find(s=>s.id==='language');
  for(const book of subject?.books||[]){
   if(book.id==='8547/293'){book.reference=true;for(const section of book.sections)section.kind='info';continue;}
   for(const [index,section]of book.sections.entries()){
    if(book.id==='8547/292'&&[0,1,5,26,27,28,29].includes(index))section.kind='info';
    if(['8547/290','8547/343'].includes(book.id)){
     if(index===0||/^(Γλωσσάρι|ΓΛΩΣΣΑΡΙ|Ευρετήριο)/.test(section.title))section.kind='info';
     else if(/\/index[b-k]_0\.html?$/.test(section.url||''))section.kind='head';
    }
   }
  }
 }
};
