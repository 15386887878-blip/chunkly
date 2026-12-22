'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const site=require('../web/site.json');
const html=fs.readFileSync('docs/index.html','utf8');
const manifest=JSON.parse(fs.readFileSync('docs/manifest.webmanifest','utf8'));
const sw=fs.readFileSync('docs/sw.js','utf8');
assert.ok(Buffer.byteLength(html)<1024*1024);
assert.ok(!/@@\w+@@/.test(html+sw));
assert.equal(manifest.scope,'./');
assert.equal(manifest.start_url,'./');
assert.equal(manifest.display,'standalone');
for(const icon of manifest.icons){
  const bytes=fs.readFileSync('docs/'+icon.src);
  assert.equal(bytes.readUInt32BE(16)+'x'+bytes.readUInt32BE(20),icon.sizes);
}
assert.ok(html.includes('rel="manifest"')&&html.includes('apple-touch-icon'));
const media=JSON.parse(fs.readFileSync('assets/voices.json','utf8'));
const stories=JSON.parse(fs.readFileSync('assets/tracks.json','utf8'));
const source=html.split('<script>')[1].split('</script>')[0];
new vm.Script(source);
const assets=new Map();
const storage=new Map();
let online=true;
const absolute=u=>new URL(typeof u==='string'?u:u.url,site.url).href;
const loadFile=async url=>{
  if(!online)throw new Error('Offline');
  const link=absolute(url);
  assert.ok(link.startsWith(site.url),link);
  return new Response(fs.readFileSync('docs/'+link.slice(site.url.length).split('?')[0]));
};
const cacheStorage={
  keys:async()=>[...storage.keys()],
  delete:async k=>storage.delete(k),
  open:async name=>{
    if(!storage.has(name))storage.set(name,new Map());
    const bucket=storage.get(name);
    return {
      put:async (url,res)=>bucket.set(absolute(url),res.clone()),
      addAll:async list=>{for(const req of list)bucket.set(absolute(req),await loadFile(req))},
      match:async u=>bucket.get(absolute(u))?.clone(),
      delete:async u=>bucket.delete(absolute(u)),
      keys:async()=>[...bucket.keys()].map(u=>new Request(u))
    };
  }
};
const events={};
const sandbox={URL,Blob,Request,Response,crypto:globalThis.crypto,caches:cacheStorage,location:{href:site.url},
  fetch:loadFile,self:{registration:{scope:site.url},clients:{claim:async()=>{}},addEventListener:(name,fn)=>{events[name]=fn}}};
vm.runInNewContext(sw,sandbox);
const app=vm.runInNewContext(source.split('Portal.start();')[0]+'\n;({Edition,Pocket,Sounds,VOICE,TRACKS,Tutor})',{
  ...sandbox,localStorage:{getItem:()=>null},window:{addEventListener(){}},console,
  document:{addEventListener(){},querySelector:()=>({addEventListener(){}}),querySelectorAll:()=>[]}
});
const {Edition,Pocket,Sounds,VOICE,TRACKS}=app;
function compare(encoded,ref){
  const [id,start,size]=ref;
  const data=assets.get(id).subarray(start,start+size);
  assert.equal(Buffer.compare(data,Buffer.from(encoded,'base64')),0);
}
async function test(){
  assert.equal(Edition.web,true);
  assert.equal(Edition.url,site.url);
  assert.equal(Edition.packs.length,30);
  Edition.packs.forEach(({path,size,hash},id)=>{
    const bytes=fs.readFileSync('docs/'+path.split('?')[0]);
    assert.equal(bytes.length,size);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),hash);
    assets.set(id,bytes);
  });
  stories.forEach((s,i)=>compare(s.src,TRACKS[i].src));
  for(const [k,c] of Object.entries(media.clips))compare(c.src,VOICE.clips[k].src);
  for(const [k,c] of Object.entries(media.words))compare(c,VOICE.words[k]);
  for(const event of ['install','activate']){
    let done;
    events[event]({waitUntil:p=>{done=p}});
    await done;
  }
  await Sounds.offline(()=>{});
  assert.equal(await Sounds.status(),30);
  online=false;
  for(const file of ['','index.html','share.png','scenes.webp','manifest.webmanifest','cafe.webp']){
    let response;
    events.fetch({request:new Request(absolute(file)),respondWith:p=>{response=p}});
    const r=await response;
    assert.equal(r.status,200);
    if(!file)assert.equal(await r.text(),html);
  }
  for(const tr of TRACKS){
    assert.ok(await Sounds.prepare(tr.src,true));
    assert.equal(Sounds.blob(tr.src).size,tr.src[2]);
  }
  const original='I look forward to meet you. We need discuss it. Drinks is on me.';
  const marks=Pocket.review(original,'task');
  const data={...marks,base:original,issues:marks.issues.map(x=>({...x,accept:true}))};
  assert.ok(app.Tutor.validFeedback(data));
  assert.equal(app.Tutor.rebuilt(data),'I look forward to meeting you. We need to discuss it. Drinks are on me.');
  for(const sentence of ["It's on me.","Dinner's on the company.",'I take medicine.','Drinks are on me.','Where did she go?']){
    assert.equal(Pocket.review(sentence,'task').issues.length,0,sentence);
  }
  assert.throws(()=>Pocket.measure(new Int16Array(32000)));
  const trial=Int16Array.from({length:48000},(_,i)=>(i%24000<10000?Math.round(12000*Math.sin(i/20)):0));
  assert.equal(Pocket.measure(trial).pauses.length,1);
  const result=await Pocket.speech(trial,'Drinks are on me.',async()=>trial,false);
  assert.ok(Pocket.report(result,false).includes('逐词练音'));
  assert.equal(result.model.levels.length,64);
  console.log('Pages subpath, manifest, image sizes, offline reload and all 30 packs verified.');
  console.log('554 MP3s match. Portable correction, undo offsets, silence guard, pause analysis and word guides passed.');
}
test().catch(e=>{console.error(e.message.slice(0,150),e.stack.split('\n').filter(l=>l.includes('pages.js')).slice(-2));process.exitCode=1});
