'use strict';
const {device}=require('./pair');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const brand=require('../assets/desktop.json');
const icon=fs.readFileSync('assets/'+brand.name+'.ico');
const frames=new Map();
assert.equal(icon.readUInt32LE(0),65536);
for(let i=0;i<icon.readUInt16LE(4);i++){
  const pos=6+i*16,size=icon[pos]||256,offset=icon.readUInt32LE(pos+12);
  const png=icon.subarray(offset,offset+icon.readUInt32LE(pos+8));
  assert.equal(png.readUInt32BE(16),size);
  assert.equal(png.readUInt32BE(20),size);
  assert.equal(png[25],6);
  frames.set(size,'data:image/png;base64,'+png.toString('base64'));
}
assert.deepEqual([...frames.keys()],[16,20,24,32,40,48,64,96,128,192,256]);
assert.ok(html.includes('<link rel="icon" href="'+frames.get(64)+'">'));
assert.ok(html.includes('src="'+frames.get(128)+'"'));
assert.ok(html.includes('<title>'+brand.name+' · 英语听说读写</title>'));
assert.ok(html.includes('启动'+brand.name+'.cmd')&&fs.existsSync('启动'+brand.name+'.cmd'));
assert.ok(!/语翼|LingoWing/.test(html));
const source=html.split('<script>')[1].split('Portal.start();')[0];
const host=device(false);
const context=host.sandbox;
context.document.querySelector('#composition').setAttribute=()=>{};
context.window.matchMedia=()=>({matches:false});
context.document.body={dataset:{}};
context.document.hidden=false;
context.setInterval=()=>0;
context.setTimeout=()=>0;
context.location.hash='';
const code=`
begin();
let startProbe=0;
Tutor.localStatus=async()=>{startProbe++;return {writing:true,speech:true}};
Tutor.localHistory=async()=>({items:[]});
Desktop.start();
({Desktop,Wing,Scenery,validate,progress,get:()=>state,save,go,day,stories,switchLesson,weekly:()=>Desktop.dashboard(),
  act:(act,id,index)=>Desktop.action({dataset:{act,id,index}}),s:()=>M.sentence(curr(),values).en,
  t:()=>$('#main').innerHTML,key:KEY})`;
const run=vm.runInNewContext(source+code,{...context,localStorage:context.localStorage});
async function test(){
  const {Desktop,progress,day,weekly,go,act}=run;
  await Promise.resolve();
  assert.equal(Desktop.navigation().split('<strong>'+brand.name+'</strong>').length,3);
  assert.equal(run.key,'chunkly.learning.v1');
  assert.ok(run.t().includes('学习足迹')&&run.t().includes('听说读写'));
  assert.equal(Desktop.resume(),'listen');
  assert.equal(Desktop.changeSpan({before:'We need discuss it.',after:'We need to discuss it.'}).delta.trim(),'to');
  const cases=[
    ['Drinks is on me.','Drinks are on me.','are'],
    ['I look forward to meet you.','I look forward to meeting you.','meeting'],
    ['We need discuss it.','We need to discuss it.','to']
  ];
  for(const [before,after,expected] of cases){
    const a={base:before,issues:[{start:0,stop:before.length,before,after}]};
    assert.equal(Desktop.exercise(a,0).answer,expected);
    assert.ok(Desktop.editingTools(a).includes('ai-locate'));
  }
  await act('desk-variant');await act('desk-apply');
  assert.equal(run.s(),'Drinks are on me.');
  assert.equal(day().studio.mode,'variant');
  const reopened=device(false,{storage:new Map(host.storage)});
  assert.ok(reopened.Tutor.speaker().includes('Drinks are on me.'));
  go('desk');await act('desk-variant');await act('desk-apply');
  assert.equal(run.s(),"Dinner's on the company.");
  go('desk');await act('desk-slot',0);await act('desk-apply');
  assert.equal(run.s(),"Coffee's on the company.");
  const {Wing,Scenery}=run;
  for(const [m,d,name] of [[2,16,'除夕'],[2,17,'春节'],[12,22,'冬至'],[12,25,'圣诞节'],[9,25,'中秋节']]){
    assert.equal(Wing.occasion(new Date(2026,m-1,d)),name);
    assert.ok(!Scenery.draw(name,'冬日').includes('undefined'));
  }
  const ticket=new URL(Wing.issueUrl('课程纠错','a&b','hello + #how'));
  assert.ok(ticket.searchParams.get('body').startsWith(brand.name+' '+brand.version));
  assert.equal(ticket.hostname,'github.com');
  assert.equal(ticket.pathname,'/15386887878-blip/chunkly/issues/new');
  assert.ok(ticket.searchParams.get('body').endsWith('hello + #how'));
  assert.ok(Wing.valid(undefined));
  const s0=run.get(),d0=s0.start;
  s0.wing={stage:4,time:2,goal:2,initial:[2,1,2,0],events:{},since:d0,idle:2};
  assert.ok(Wing.valid(s0.wing));
  assert.ok(!Wing.valid({...s0.wing,notes:{exam0:5}}));
  assert.ok(!Wing.validDay({wingDone:'today'}));
  assert.ok(Wing.suggest().includes('exam'));
  s0.wing.goal=0;
  assert.ok(Wing.suggest().includes('real'));
  s0.wing.stage=0;
  assert.ok(!Wing.suggest().includes('exam'));
  assert.equal(Wing.focus(),3);
  Wing.earn(0,20);Wing.earn(0,15);
  assert.equal(Wing.meter(0).score,220);
  assert.equal(Wing.meter(1).score,100);
  const after=n=>new Date(Date.parse(d0+'T00:00:00Z')+86400000*n).toISOString().slice(0,10);
  assert.equal(Wing.meter(0,after(7)).loss,0);
  assert.ok(Wing.meter(0,after(50)).rank<2);
  s0.wing.plan=['user:<topic>','write'];
  assert.ok(Wing.panel().includes('&lt;topic&gt;'));
  assert.ok(run.validate(s0));
  assert.ok(!run.validate({...s0,wing:{...s0.wing,plan:['write','write']}}));
  delete s0.wing;
  for(const s of run.stories){
    run.switchLesson(s.id);
    const out=weekly();
    assert.ok(out.includes(s.title)&&!out.includes('undefined'));
    for(let j=0;j<42;j++){
      const [en,,choices,at]=Wing.question(j%2?0:2,j);
      const [zh,gap,word,,answer]=Wing.question(3,j);
      assert.equal(choices.length,3);
      assert.equal(choices[at],zh);
      assert.equal(gap.replace('____',word),answer);
      assert.equal(answer,en);
    }
  }
  console.log('Wing calendar, plans, skill decay, backup validation, feedback and course quizzes passed.');
  run.switchLesson(0);
  progress().listen='2026-12-01';day().screen='listen';
  assert.equal(Desktop.resume(),'today');
  go('write');progress().draft='This is a saved draft.';run.save();
  assert.equal(JSON.parse(host.storage.get(run.key)).learn.units[0].draft,progress().draft);
  const mark=JSON.stringify({...run.get(),favorites:['c0-0']});
  host.storage.set(run.key,mark);
  progress().draft='stale tab';run.save();
  assert.equal(host.storage.get(run.key),mark);
  assert.ok(Desktop.navigation().includes('desk-conflict'));
  const broken=new Map([[run.key,'{invalid']]);
  const rescued=device(false,{storage:broken});
  assert.equal(rescued.get().version,1);
  assert.ok([...broken].some(([k,v])=>k.startsWith(run.key+'.unreadable.')&&v==='{invalid'));
  assert.ok(Desktop.advice({target:'Drinks are on me.',words:[{word:'Drinks',score:49,phones:[{ipa:'s',cue:'Try s',pos:'End',score:30}],start:0,end:300}]},
    [{word:'Drinks',score:41}]).includes('高 8 分'));
  assert.equal(Desktop.weakest({words:[{score:71,phones:[]},{score:86,phones:[{score:45}]}]}).i,1);
  console.log('Desktop dashboard, all lessons, slots to scoring, precise edits, practice gaps, word comparison, resume and stale-window guard passed.');
}
test().catch(e=>{console.error(e.message,e.stack.split('\n').slice(0,4));process.exitCode=1});
