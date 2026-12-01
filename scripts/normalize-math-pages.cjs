/* Distinguish chapter titles/reference pages from actual Maths lessons. */
module.exports=function normalizeMathPages(curriculum){
 for(const grade of curriculum.grades.filter(g=>['A','B','C'].includes(g.id))){
  const math=grade.subjects.find(s=>s.id==='math');
  for(const book of math?.books||[])for(const section of book.sections){
   if(grade.id==='C'&&/\/indexA4_1\.html$/.test(section.url||''))section.title='4.1 Η συνάρτηση y = αx² με α ≠ 0';
   if(grade.id==='C'&&/\/indexA4_2\.html$/.test(section.url||''))section.title='4.2 Η συνάρτηση y = αx² + βx + γ με α ≠ 0';
   if(/\/index\.html$/.test(section.url||'')||/^(Ευρετήριο|Απαντήσεις)/.test(section.title))section.kind='info';
   else if(grade.id==='A'&&/\/index[AB]\d+_0\.html$/.test(section.url||''))section.kind='head';
  }
 }
};
