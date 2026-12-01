/* Covers/contents and appendices are references, not unfinished teaching units. */
module.exports=function normalizeBiologyPages(curriculum){
 for(const grade of curriculum.grades.filter(g=>['A','B','C'].includes(g.id))){
  const biology=grade.subjects.find(s=>s.id==='biology');
  for(const book of biology?.books||[])for(const section of book.sections){
   if(/\/(?:index|index_par)\.html$/.test(section.url||'')&&/^(Εισαγωγή-Περιεχόμενα|Παράρτημα)$/.test(section.title))section.kind='info';
  }
 }
};
