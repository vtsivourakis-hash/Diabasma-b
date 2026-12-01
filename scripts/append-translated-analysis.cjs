/* Extend only the requested Words tabs; original lesson files remain untouched. */
module.exports=function appendTranslatedAnalysis(C,officialContent,analysis,sectionAt){
 const aliases=Object.fromEntries(Object.entries(C).flatMap(([k,c])=>(c.also||[]).map(a=>[a,k]))),groups=new Map();
 const escape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 for(const[route,entries]of Object.entries(analysis)){
  if(!/^[ABC]\/translated\/\d+\/\d+$/.test(route)||!sectionAt(route)||sectionAt(route).section.kind)throw Error('Invalid translated analysis route: '+route);
  const resolved=aliases[route]||route,unit=C[resolved]||officialContent[resolved];if(!unit)throw Error('Analysis without lesson: '+route);
  if(entries.length<4||entries.some(v=>!Array.isArray(v)||v.length!==3||v.some(x=>typeof x!=='string'||!x.trim())))throw Error('Incomplete analysis: '+route);
  if(!groups.has(resolved))groups.set(resolved,[]);
  const shared=Object.keys(aliases).some(k=>aliases[k]===resolved),prefix=shared?sectionAt(route).section.title+' — ':'';
  for(const entry of entries){const v=[entry[0],entry[1],prefix+entry[2]];groups.get(resolved).push(C[resolved]?v.map(escape):v);}
 }
 for(const[key,entries]of groups){const unit=C[key]||officialContent[key],vocab=unit.vocab||[],seen=new Map(vocab.map((v,i)=>[JSON.stringify(v),i]));
  let start=vocab.length;unit.vocab=vocab.slice();
  for(const v of entries){const signature=JSON.stringify(v);if(seen.has(signature))start=Math.min(start,seen.get(signature));else{seen.set(signature,unit.vocab.length);unit.vocab.push(v);}}
  unit.analysisVocabStart=start;
 }
};
