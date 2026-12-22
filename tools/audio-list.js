const M=require('../src/model.js'), fs=require('node:fs');
const all=M.parse(fs.readFileSync('src/course.txt','utf8'));
const lines=[...new Set(all.flatMap(c=>M.variants(c).map(v=>v.en)))];
const units={};
for(const c of all){
  const preferred=M.samples(c).map(s=>s.en);
  const rest=M.variants(c).map(s=>s.en);
  units[c.id]=[...new Set([...preferred,...rest])].map(s=>lines.indexOf(s));
}
fs.mkdirSync('.work/voices',{recursive:true});
fs.writeFileSync('.work/script.json',JSON.stringify({lines,units}));
