'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const M=require('../src/model'),audio=require('../assets/voices.json');
const course=fs.readFileSync('src/course.txt','utf8'),bank=M.parse(course);
const html=fs.readFileSync('index.html','utf8');
assert.ok(!/@@\w+@@|<(link|script)[^>]*(href|src)="https?:/.test(html));
const script=html.split('<script>')[1].split('</script>')[0].replace(/\r\n/g,'\n');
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
const el=()=>({innerHTML:'',style:{},classList:{add(){},remove(){}},addEventListener(){},querySelector(){return null},showModal(){},close(){},focus(){},setSelectionRange(){},scrollIntoView(){},scrollTop:0});
const elements={};
const storage=new Map();
const context={
  document:{querySelector:s=>s.startsWith('#')?(elements[s]??=el()):null,querySelectorAll:()=>[],addEventListener(){}},
  window:{addEventListener(){},scrollTo(){}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
  setInterval(){},clearInterval(){},setTimeout(){},clearTimeout(){},console,Blob,assert,URL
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

// Carry forward the existing offline v1 store, including the learner's own work.
const copy=x=>JSON.parse(JSON.stringify(x));
select('c0-0');
entry().anchor='我的咖啡馆';
state.favorites=['c0-0'];
const legacy=copy(state);
delete legacy.learn;
for(const attr of ['unit','work','visited','screen','reviewed'])delete legacy.days[now][attr];
assert.ok(validate(legacy));
state=legacy;begin();
assert.equal(entry().anchor,'我的咖啡馆');
assert.equal(state.favorites[0],current);
assert.equal(unit().id,0);
assert.equal(stories.length,30);
assert.equal(stories.flatMap(s=>s.lines).length,249);
assert.equal(new Set(stories.flatMap(s=>s.ids)).size,90);
assert.equal(TRACKS.length,stories.length);
for(const s of stories){
  switchLesson(s.id);
  const tr=TRACKS[s.id],p=progress();
  assert.equal(unit(),s);
  assert.equal(s.questions.length,2);
  assert.equal(tr.parts.length,s.lines.length);
  assert.equal(tr.cuts.length,tr.parts.length);
  assert.equal(tr.cuts[0],0);
  assert.ok(tr.seconds>tr.cuts.at(-1)&&tr.src.length>10000);
  assert.ok(tr.parts.every((part,i)=>part.length===72&&Math.max(...part)===100&&(!i||tr.cuts[i]>tr.cuts[i-1])));
  assert.ok(s.questions.every(q=>q.evidence.every(n=>s.lines[n])&&new Set(q.options).size===3));
  assert.equal(new Set(s.questions[1].evidence).size,2);
  assert.ok(s.questions[1].note);
  assert.equal(evidenceBlock(s,s.questions[1],null),'');
  assert.ok(!evidenceBlock(s,s.questions[1],2).includes(esc(s.questions[1].note)));
  assert.ok(evidenceBlock(s,s.questions[1],0).includes(esc(s.questions[1].note)));
  for(const n of s.questions[1].evidence)assert.ok(evidenceBlock(s,s.questions[1],0).includes(esc(s.lines[n].en)));
  assert.equal(new Set(s.gist).size,3);
  assert.equal(focusIds(s).length,3);
  assert.ok(!assessListening());
  p.answers[0]=0;
  p.dict=focusIds(s).map(i=>{
    const l=s.lines[i];
    assert.equal(l.en,originals(byId(l.key)).en);
    assert.ok(VOICE.words[l.en]);
    return l.en;
  });
  assert.ok(!assessListening());
  p.attempts=[1,1,1];assert.ok(assessListening());
  for(let i=0;i<3;i++){
    p.step=i;p.track=i;
    assert.ok(!listen().includes('undefined'));
  }
  p.answers[1]=0;p.answers[2]=0;
  assert.ok(reader().includes('回听依据'));
  assert.ok(retell().includes('第 3 轮'));
  assert.ok(writer().includes(esc(s.prompt)));
  p.editing=true;p.draft='My first draft.';p.revision=s.example;
  assert.ok(writer().includes(esc(s.example)));
  assert.ok(!writer().includes('undefined'));
}
assert.equal(day().visited.length,30);
switchLesson(0);
const targets=unit().ids.map(byId);
assert.ok(Coach.compare('it IS on me','It’s on me.').correct);
assert.ok(!Coach.compare('Drinks is on me','Drinks are on me.').correct);
assert.equal(Coach.compare('I am torn coffee and tea',progress().dict[0]).missed.join(' '),'between milk');
assert.ok(Coach.check('Drinks is on me.',targets).notes.some(n=>n.includes('Drinks are')));
assert.ok(Coach.check("Dinner's on the company.",targets).hits[0]);
assert.ok(Coach.check('I eat medicine.',targets).notes.some(n=>n.includes('take medicine')));
assert.ok(Coach.rewrite('Drinks is on me.', 'Drinks are on me.').some(x=>x.added&&x.value.includes('are')));
const options=Coach.forecast(null,now);
assert.equal(options.map(c=>c.scheduled_days).join(','),'1,2,3,8');
assert.ok(options.every(c=>c.date>now));
const later=Coach.forecast(copy(options[2]),options[2].date);
assert.ok(later.every(c=>c.reps===2&&c.date>options[2].date));
state.learn.cards['c0-0']=later[1];
assert.equal(dueIds().length,0);
const fire=(act,id)=>skillAction({dataset:{act,id}});
const first=focusIds(unit())[0],badId=unit().lines[first].key;
const a=progress();
a.step=1;a.track=0;a.dict[0]='I am torn coffee and tea';
fire('check-dict');assert.ok(errorsList().includes(badId));
assert.ok(listen().includes('addition'));
assert.ok(!assessListening());
a.dict[0]=unit().lines[first].en;
fire('check-dict');assert.ok(a.listen);
assert.ok(errorsList().includes(badId));
assert.ok(validate(copy(state)));
const corrupt=copy(state);
corrupt.learn.units[0].dict=[];
assert.equal(validate(corrupt),false);
fire('mistakes');assert.ok(dlg.innerHTML.includes('repeat-error'));
fire('repeat-error',badId);assert.ok(!dlg.innerHTML.includes(esc(a.dict[0])));
$('#error-input').value='not yet';fire('check-error',badId);
assert.ok(errorsList().includes(badId));
$('#error-input').value=a.dict[0];fire('check-error',badId);
assert.equal(errorsList().length,0);
fire('restart-listen');assert.ok(a.listen&&!assessListening());
fire('round-done');fire('length');
assert.equal(a.round,0);assert.ok(!a.rounds.some(Boolean));assert.equal(durations()[0],240);
fire('length');assert.equal(a.round,1);assert.equal(a.rounds[0],true);
fire('repeat-rounds');
fire('round-done');fire('round-done');fire('round-done');
assert.ok(a.today&&a.rounds.every(Boolean));
fire('retry-read');
skillAction({dataset:{act:'answer',id:'0',index:'1'}});
assert.ok(!a.read);
skillAction({dataset:{act:'answer',id:'0',index:'2'}});
assert.ok(a.read);
fire('publish-local');
assert.equal(numDone(a),4);
assert.ok(a.final===unit().example);
state=getStored();begin();
assert.equal(numDone(progress()),4);
assert.ok(validate(copy(state)));
assert.equal(progress().final,unit().example);
assert.equal(state.learn.cards['c0-0'].reps,2);
assert.ok(steps.every(k=>skillStatus(k).count===1));
assert.ok(plan().includes('分项进度'));
assert.ok(!writer().includes('我的口语造句'));
assert.ok(writer().includes('AI 批改'));
assert.ok(Tutor.speaker().includes('用示范音试评'));
assert.ok(Tutor.recordActions('retell-0').includes('AI 录音点评'));
assert.equal(Tutor.wavBlob(new Int16Array(100)).size,244);
const speech={target:"It's on me.",scores:{accuracy:85,fluency:75,prosody:70,total:78},
  pauses:[[0,950]],notes:[],words:[{word:"It's",ipa:'ɪts',score:45,start:0,end:400,
    phones:[{score:44,ipa:'s',pos:'词尾',cue:'交替读 ice 和 eyes。'}]}]};
const review=Tutor.report({assessment:speech},true);
assert.ok(['逐词回听','回听这处','停顿回听','交替读 ice 和 eyes','示范音试评'].every(txt=>review.includes(txt)));
const aiSample={base:'I go. She go.',practice:'再写一遍',task:'<safe>',issues:[
  {start:0,stop:4,before:'I go',after:'I went',kind:'语法',why:'昨天',accept:true},
  {start:10,stop:12,before:'go',after:'goes',kind:'语法',why:'单数',accept:true}]};
assert.ok(Tutor.validFeedback(aiSample));
assert.equal(Tutor.rebuilt(aiSample),'I went. She goes.');
assert.ok(Tutor.writePanel({ai:aiSample,editing:true,revision:Tutor.rebuilt(aiSample)}).includes('练这句发音'));
aiSample.issues[0].accept=false;
assert.equal(Tutor.rebuilt(aiSample),'I go. She goes.');
assert.ok(Tutor.writePanel({ai:aiSample,editing:true,revision:Tutor.rebuilt(aiSample)}).includes('&lt;safe&gt;'));
assert.ok(Tutor.writePanel({ai:aiSample,draft:'Changed'}).includes('正文已改动'));
progress().ai=aiSample;
assert.ok(validate(copy(state)));
aiSample.issues[1].start=1;
assert.ok(!validate(copy(state)));
delete progress().ai;
const spoken={en:'Drinks are on me.',zh:'饮料我请。',date:now,when:Date.now()};
entry().made.push(spoken);entry().personal.push(copy(spoken));
assert.equal(spokenExamples(unit()).length,1);
assert.ok(writer().includes('我的口语造句'));
const editor=$('#composition');
editor.value='Thanks for your help.';editor.id='composition';editor.maxLength=3500;
addExample(0);addExample(0);
assert.equal(progress().revision,'Thanks for your help. Drinks are on me.');
assert.equal(progress().final,unit().example);
assert.ok(validate(copy(state)));
fire('continue-skill','read');assert.equal(page,'read');assert.equal(day().unit,1);
assert.equal(spokenExamples(unit()).length,0);
assert.ok(!writer().includes('我的口语造句'));
`,context);
console.log('Standalone syntax, 90 lesson pages, comparison and recall, search, backup validation and audio trimming passed.');
console.log('All 30 lessons, 249 audio segments, four skill workflows, mistakes, FSRS, revisions and v1/v2 restore passed.');
console.log('Scoring views, clips, AI edit anchoring, rejection of invalid edits, restore and undo passed.');
