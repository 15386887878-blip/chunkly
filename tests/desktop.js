'use strict';
const {device}=require('./pair');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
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
({Desktop,progress,get:()=>state,save,go,day,stories,switchLesson,weekly:()=>Desktop.dashboard(),
  act:(act,id,index)=>Desktop.action({dataset:{act,id,index}}),s:()=>M.sentence(curr(),values).en,
  t:()=>$('#main').innerHTML,key:KEY})`;
const run=vm.runInNewContext(source+code,{...context,localStorage:context.localStorage});
async function test(){
  const {Desktop,progress,day,weekly,go,act}=run;
  await Promise.resolve();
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
  for(const s of run.stories){
    run.switchLesson(s.id);
    const out=weekly();
    assert.ok(out.includes(s.title)&&!out.includes('undefined'));
  }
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
