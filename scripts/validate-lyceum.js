const assert = require('node:assert/strict');
const {definitions,fold} = require('./import-lyceum');
function validateLyceum(catalogue) {
  assert.deepEqual(catalogue.grades.map(grade=>grade.id),definitions.map(row=>row[0]));
  const safe = value => {const url=new URL(value);assert.equal(url.protocol,'https:');assert.ok(['ebooks.edu.gr','www.iep.edu.gr'].includes(url.hostname));};
  for(const grade of catalogue.grades) {
    const definition=definitions.find(row=>row[0]===grade.id);
    assert.equal(grade.code,definition[1]);
    assert.equal(grade.catalogueOnly,true);
    assert.ok(grade.subjects.length);
    safe(grade.catalogueUrl);safe(grade.guidanceUrl);
    assert.equal(new Set(grade.subjects.map(subject=>subject.id)).size,grade.subjects.length);
    for(const subject of grade.subjects) {
      assert.equal(fold(subject.sourceGrade),fold(definition[2]),`${grade.id}: cross-grade course`);
      assert.match(subject.id,/^course-\d+$/);
      assert.ok(subject.name&&subject.group&&subject.books.length);
      assert.ok(!/^\d+$/.test(subject.group),'Resolve taxonomy IDs to readable category labels');
      assert.equal(subject.hours,null,'Unverified timetable hours must not be invented');
      assert.equal(new Set(subject.books.map(book=>book.id)).size,subject.books.length);
      for(const book of subject.books) {
        assert.match(book.id,/^8547\/\d+$/);assert.ok(book.title&&book.formats.length);safe(book.source);
        for(const format of book.formats){assert.ok(['html','pdf'].includes(format.kind));safe(format.url);}
        for(const section of book.sections){assert.ok(section.title);safe(section.url);assert.ok(book.formats.some(format=>format.kind==='html'&&section.url.startsWith(format.url)));}
      }
    }
  }
}
if(require.main===module){validateLyceum(require('../src/lyceum-catalogue.json'));console.log('OK: all six Lyceum catalogues, grade-scoped courses and official book/section URLs');}
module.exports={validateLyceum};
