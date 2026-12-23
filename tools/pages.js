'use strict';
const path=require('node:path'),fs=require('node:fs');
const {createHash}=require('node:crypto');
const compile=require('../src/stories');
const model=require('../src/model');

module.exports=function buildPages({settings,read,resources,assemble}){
  const out=path.resolve(__dirname,'../docs');
  fs.mkdirSync(path.join(out,'media'),{recursive:true});
  const write=(key,data)=>fs.writeFileSync(path.join(out,key),data);
  const bank=model.parse(JSON.parse(resources.COURSE));
  const stories=compile(JSON.parse(resources.STORIES),bank,model);
  const tracks=JSON.parse(resources.TRACKS),voices=JSON.parse(resources.VOICE);
  // One compact, independently cacheable package per lesson. No network dependency for the single-file edition.
  const packs=stories.map(s=>{
    const buffers=[];
    let size=0;
    const pack=src=>{
      if(Array.isArray(src))return src;
      const bytes=Buffer.from(src,'base64');
      if(!bytes.length)throw Error('Empty MP3');
      const ref=[s.id,size,bytes.length];
      buffers.push(bytes);size+=bytes.length;
      return ref;
    };
    const track=tracks[s.id];
    track.src=pack(track.src);
    for(const id of s.ids){
      const clip=voices.clips[id];
      clip.src=pack(clip.src);
      for(const {en} of model.variants(bank.find(c=>c.id===id))){
        voices.words[en]=pack(voices.words[en]);
      }
    }
    const bytes=Buffer.concat(buffers);
    const name='media/'+String(s.id+1).padStart(2,'0')+'.bin';
    const hash=createHash('sha256').update(bytes).digest('hex');
    write(name,bytes);
    return {path:'./'+name+'?v='+hash.slice(0,12),size,hash};
  });
  if(Object.values(voices.words).some(t=>!Array.isArray(t)))throw Error('Unpacked sound');
  const css=read('src/style.css').replace('data:image/png;base64,@@SCENES@@','./scenes.webp')
    .replace('data:image/png;base64,@@CAFE@@','./cafe.webp')+
    '\n'+['skills','tutor','portal'].map(k=>read('src/'+k+'.css')).join('\n');
  const html=assemble({...resources,
    STYLE:css,DESKTOP:'const Desktop=null;',HEAD:read('web/head.html').replaceAll('@@URL@@',settings.url),
    TRACKS:JSON.stringify(tracks),VOICE:JSON.stringify(voices),POCKET:read('web/pocket.js').replace('@@LEXICON@@',read('web/words.json')),
    EDITION:JSON.stringify({...settings,web:true,qr:'./share.png',packs})
  });
  write('index.html',html);
  write('.nojekyll','');
  write('manifest.webmanifest',read('web/manifest.webmanifest'));
  const shell=['index.html','manifest.webmanifest','icon-192.png','icon-512.png','maskable.png',
    'apple-touch-icon.png','cafe.webp','scenes.webp','share.png','CMUDICT_LICENSE.txt'];
  const fingerprint=createHash('sha256');
  for(const file of shell)fingerprint.update(fs.readFileSync(path.join(out,file)));
  const sw=read('web/sw.js');
  const ver=fingerprint.update(sw).digest('hex').slice(0,16);
  write('sw.js',sw.replace('@@VERSION@@',ver).replace('@@SHELL@@',JSON.stringify(shell)));
  console.log('Pages ready:',Math.ceil(Buffer.byteLength(html)/1024),'KiB entry,',packs.length,'audio packs,',ver);
};
