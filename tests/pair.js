'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check,msg,ms=8500){
  const end=Date.now()+ms;
  while(!check()){if(Date.now()>end)throw Error('Timeout: '+msg);await delay(70)}
}
function device(web,extra={}){
  const storage=extra.storage||new Map(),elements={};
  const el=()=>({innerHTML:'',style:{},classList:{add(){},remove(){}},addEventListener(){},querySelector(){return null},showModal(){},close(){},focus(){},setSelectionRange(){},scrollIntoView(){},scrollTop:0});
  const sandbox={crypto,WebSocket,Event,EventTarget,CustomEvent,performance,AbortController,AbortSignal,DOMException,
    addEventListener(){},removeEventListener(){},navigator:{onLine:true},
    ArrayBuffer,Uint8Array,Int16Array,DataView,TextDecoder,TextEncoder,setTimeout,clearTimeout,setInterval,clearInterval,queueMicrotask,
    URL,URLSearchParams,Blob,structuredClone,atob,btoa,console,
    window:{addEventListener(){},scrollTo(){}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    location:{protocol:web?'https:':'file:',hash:'',href:web?'https://example.com/':'file:///example.html'},
    document:{querySelector:s=>s.startsWith('#')&&!s.startsWith('#pair-')?(elements[s]??=el()):null,querySelectorAll:()=>[],addEventListener(){},createElement:()=>({remove(){}}),head:{appendChild:extra.script}},
    ...extra};
  const html=fs.readFileSync(web?'docs/index.html':'index.html','utf8');
  // Expose private controls only to this isolated VM. No real user browser or user storage.
  const src=html.split('<script>')[1].split('Portal.start();')[0]
    .replace('return {start,ready,request,changed','return {connect,stop,accept,inspect:()=>({link,warn,packet,lastResult}),start,ready,request,changed');
  const app=vm.runInNewContext(src+`
    begin();
    ({Pair,Progress,Tutor,validate,save,progress,unit,day,entry,now,render,writer,complete,
      get:()=>state, goto:p=>{page=p;render()},update:x=>{Object.assign(progress(),x);save()},
      badge:()=>Pair.badge(), qr:()=>loadPairLibrary().qr(0,'M')})
  `,sandbox);
  return {...app,storage,sandbox};
}
function unitTests(){
  const a=device(false),b=device(true),P=a.Progress;
  const s=a.get(),t=b.get();
  const qr=a.qr();qr.addData('https://example.com/#join=example');qr.make();
  assert.ok(qr.createDataURL(4,16).startsWith('data:image/gif'));
  assert.ok(!b.Pair.ready('speech')&&!b.Pair.ready('writing'));
  assert.ok(a.writer().includes('AI 批改')&&b.writer().includes('逐句检查'));
  assert.ok(b.Tutor.speaker().includes('跟读节奏分析'));
  for(const [data,meta] of [[{}, {kind:'quit'}],[{}, {kind:'status'}],[new Uint8Array(3),{kind:'speech',ref:'a'}],[new Uint8Array(800002),{kind:'speech',ref:'test'}],[{draft:'a'.repeat(3501),task:'t'},{kind:'writing'}]]){
    assert.throws(()=>a.Tutor.relay(data,meta));
  }
  assert.throws(()=>b.Tutor.relay({draft:'a',task:'t'},{kind:'writing'}));
  s.rate=1.2;t.rate=.6;
  a.progress().dict[0]='Drinks are on me.';a.progress().attempts[0]=2;
  a.progress().rounds[0]=true;a.progress().today=a.now;
  a.progress(4).memo='Different course';
  a.progress().voice={target:"It's on me.",date:a.now,score:85,word:'on'};
  a.entry().anchor='在咖啡店';a.entry().made.push({en:'Lunch is on us.',zh:'我们请午餐。',date:a.now});
  a.entry().extra[0]=[{word:'Milk is',cn:'牛奶'}];
  a.day().work.push('listen');
  a.day().done.push('c0-0');
  s.favorites.push('c1-0');
  t.favorites.push('c0-0');
  s.learn.errors={'c0-0':{day:a.now,attempt:'Drinks is on me.'}};
  s.talk[a.now+'-0']={text:'Testing.',used:[],topic:'Test'};
  t.clips.private='device-only';
  b.progress().answers[1]=2;b.progress().draft='I am learning.';
  b.progress().full=true;b.progress().rounds[2]=true;
  b.day().work.push('write');b.day().visited.push(2);
  b.entry().personal.push({en:'Coffee is on us.',zh:'咖啡我们请。',date:b.now});
  const orig=(x,role)=>P.capture(P.pack(x),{},{},role,1);
  const computer=orig(s,0),phone=orig(t,1);
  const aa=P.merge(computer,phone,0).packet,bb=P.merge(phone,computer,1).packet;
  const merged=P.unpack(s,aa.data),second=P.unpack(t,bb.data);
  assert.ok(a.validate(merged)&&b.validate(second));
  assert.deepEqual({...P.pack(merged)},{...P.pack(second)});
  assert.ok(!JSON.stringify(aa).includes('device-only'));
  assert.equal(merged.rate,1.2);assert.equal(second.rate,.6);assert.equal(second.clips.private,'device-only');
  assert.ok(merged.learn.units[0].otherRounds[2]&&merged.learn.units[0].rounds[0]);
  assert.equal(merged.learn.units[0].draft,'I am learning.');
  assert.equal(second.learn.units[0].voice.score,85);
  assert.equal(second.learn.units[4].memo,'Different course');
  assert.equal(merged.days[a.now].work.length,2);
  assert.ok(!P.merge(aa,bb,0).dirty);
  merged.favorites=merged.favorites.filter(x=>x!=='c1-0');delete second.learn.errors['c0-0'];
  merged.learn.units[0].draft='PC revision';second.learn.units[0].draft='Phone revision';
  const x=P.capture(P.pack(merged),aa.data,aa.ver,0,5),y=P.capture(P.pack(second),bb.data,bb.ver,1,6);
  const xy=P.merge(x,y,0),yx=P.merge(y,x,1);
  assert.deepEqual({...xy.packet.data},{...yx.packet.data});
  assert.equal(xy.conflicts.length,1);
  assert.equal(xy.conflicts[0].computer.draft,'PC revision');
  assert.equal(xy.conflicts[0].phone.draft,'Phone revision');
  const newer=P.unpack(merged,xy.packet.data);
  assert.equal(newer.favorites.join(','),'c0-0');assert.ok(!newer.learn.errors['c0-0']);
  assert.ok(!P.merge(xy.packet,x,0).dirty);
  assert.throws(()=>P.unpack(merged,{...xy.packet.data,'unit/__proto__/memo':'problem'}));
  assert.throws(()=>P.unpack(merged,{...xy.packet.data,'unit/1/voice':{score:'bad'}}));
  assert.throws(()=>P.merge(x,{...y,data:{...y.data,'bad':'invalid'}},0));
  assert.equal({}.memo,undefined);
  console.log('Pair UI, local-only fallback, RPC limits, two-way merge, concurrent drafts, rounds, deletion, stale snapshots and invalid data passed.');
}
if(require.main===module)unitTests();
module.exports={device,delay,until};
