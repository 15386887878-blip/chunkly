'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const M=require('../src/model'),audio=require('../assets/voices.json');
const course=fs.readFileSync('src/course.txt','utf8'),bank=M.parse(course);
const html=fs.readFileSync('index.html','utf8');
assert.ok(!/@@\w+@@|<(link|script)[^>]*(href|src)="https?:/.test(html));
const script=html.split('<script>')[1].split('</script>')[0];
new vm.Script(script);
assert.equal(bank.length,90);
assert.equal(new Set(bank.map(c=>c.id)).size,90);
for(let group=0;group<M.topics.length;group++)assert.equal(bank.filter(c=>c.group===group).length,10);
for(const c of bank){
  const variants=M.variants(c),clip=audio.clips[c.id];
  assert.ok(c.cue&&c.note&&M.valid(c),c.id);
  assert.ok(variants.length>=4,c.short);
  assert.equal(variants.length,new Set(variants.map(t=>M.norm(t.en))).size);
  for(const v of variants){
    assert.ok(v.en&&v.zh&&!/[{}]|undefined|\s\s/.test(v.en+v.zh),v.en);
    assert.ok(audio.words[v.en]?.length>1000,v.en);
    assert.ok(/[.?!]$/.test(v.en),v.en);
  }
  assert.ok(clip.seconds>=10&&clip.seconds<=15&&clip.src.length>40000,c.short);
  assert.ok(clip.peaks.length===52&&Math.max(...clip.peaks)===100,c.short);
  assert.equal(clip.lines[0],M.sentence(c).en);
  assert.ok(clip.lines.every(l=>variants.some(v=>v.en===l)));
}
assert.deepEqual(audio.clips['c0-0'].lines.slice(0,3),["It's on me.","Drinks are on me.","Dinner's on the company."]);
assert.ok(M.variants(bank[10]).some(v=>v.en==="She's torn between two job offers."));
const days={};
for(let i=0;i<30;i++){
  const key=M.stamp(new Date(2026,11,22+i));
  const queue=M.schedule(bank,key,days);
  assert.equal(queue.length,3);
  if(!i)assert.deepEqual(queue,['c0-0','c1-0','c2-0']);
  days[key]={queue};
}
assert.equal(new Set(Object.values(days).flatMap(d=>d.queue)).size,90);
assert.equal(M.dayNo('2027-01-01')-M.dayNo('2026-12-31'),1);
console.log('90 topics checked, all 434 combinations have local sound, 30 daily sets without repeats.');
// Exercise initialization, each page renderer and the recall drill without accessing a real microphone.
const el=()=>({innerHTML:'',style:{},classList:{add(){},remove(){}},addEventListener(){},querySelector(){return null},showModal(){},scrollTop:0});
const elements={};
const storage=new Map();
const context={
  document:{querySelector:s=>s.startsWith('#')?(elements[s]??=el()):null,querySelectorAll:()=>[],addEventListener(){}},
  window:{addEventListener(){}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
  setInterval(){},setTimeout(){},clearTimeout(){},console,Blob,assert,URL
};
const core=script.split('begin();render();\nMedia.init()')[0];
vm.runInNewContext(core+`
begin();
assert.equal(current,'c0-0');
assert.equal(M.sentence(curr(),values).en,'Drinks are on me.');
assert.ok(validate(JSON.parse(JSON.stringify(state))));
assert.ok(!validate({...state,favorites:['missing']}));
const lesson=home();
assert.ok(lesson.includes(esc("It's on me.")));
assert.ok(lesson.includes("Drinks are"));
for(const c of bank){
  select(c.id);
  const view=home();
  assert.ok(view.includes(esc(M.sentence(c).en)),c.id);
  assert.ok(!view.includes('undefined'),c.id);
  discover.start(c);
  assert.ok(dlg.innerHTML.includes('找替换处'));
  for(let n=0;n<c.slots.length;n++)discover.next();
  assert.ok(dlg.innerHTML.includes('看参考句'));
}
lib.query="Dinner’s on the company";
assert.equal(filtered().length,1);
assert.ok(library().includes('共 <b>1'));
assert.ok(plan().includes('复盘重组'));
assert.ok(talk().includes('自言自语'));
assert.ok(validate(JSON.parse(JSON.stringify(state))));
const test={form:{dataset:{}},value:'Breakfast is on Sarah.'};
suggest(test);
assert.equal(test.value,'[Breakfast is] on [Sarah].');
const fake={sampleRate:8000,length:120000,numberOfChannels:1,getChannelData:()=>new Float32Array(120000).fill(.25)};
const part=Media.trim(fake,5,10);
assert.equal(part.seconds,10);
assert.equal(part.blob.size,160044);
assert.throws(()=>Media.trim(fake,6,10));
assert.throws(()=>Media.trim(fake,0,9));
`,context);
console.log('Standalone syntax, 90 lesson pages, comparison and recall, search, backup validation and audio trimming passed.');
