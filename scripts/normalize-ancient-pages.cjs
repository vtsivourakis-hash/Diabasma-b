/* Shared books must have the same page roles in every grade. */
module.exports=function normalizeAncientPages(curriculum){
 const grades=curriculum.grades.filter(g=>['A','B','C'].includes(g.id));
 const base=grades.find(g=>g.id==='B').subjects.find(s=>s.id==='ancient');
 const commonBooks=base.books.filter(b=>!b.own&&b.sections.some(s=>s.kind));
 const info=/^(εξωφυλλο|περιεχομενα|προλογικα|προλογος|επιμετρο|παραλληλα κειμενα|λεξιλογιο$|αρχικοι χρονοι|συγκεντρωτικοι πινακες|συνοπτικος χρονολογικος πινακας)/;
 for(const grade of grades){
  const subject=grade.subjects.find(s=>s.id==='ancient');
  for(const book of subject.books){
   if(book.own)continue;
   const shared=commonBooks.find(b=>b.sections[0]?.url===book.sections[0]?.url);
   if(shared){
    if(shared.reference)book.reference=true;
    const roles=new Map(shared.sections.map(s=>[s.url,s]));
    for(const section of book.sections){
     const original=roles.get(section.url);
     if(original?.kind)section.kind=original.kind;
     if(original?.head)section.head=original.head;
    }
   }
   book.sections.forEach((section,index)=>{
    if(book.reference||index===0||info.test(section.title.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("el")))section.kind='info';
    else if(book.title.includes('Αρριαν')&&section.title==='Αλεξάνδρου Ανάβαση')section.kind='head';
   });
  }
 }
};
