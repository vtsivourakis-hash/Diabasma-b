/* Reference pages are links; the A introduction remains a teaching lesson. */
module.exports=function normalizePhysicsPages(curriculum){
 for(const grade of curriculum.grades.filter(g=>["A","B","C"].includes(g.id))){
  const subject=grade.subjects.find(s=>s.id==="physics");
  for(const book of subject?.books||[])for(const section of book.sections){
   if((grade.id==="A"&&/\/parartima\.html$/.test(section.url||""))||(grade.id==="C"&&/\/index\.html$/.test(section.url||"")))section.kind="info";
  }
 }
};
