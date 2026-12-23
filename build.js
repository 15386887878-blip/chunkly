'use strict';
const fs=require('node:fs'), path=require('node:path');
const read=(f,enc='utf8')=>fs.readFileSync(path.join(__dirname,f),enc);
const base=f=>read('assets/'+f,'base64');
function vendor(name){
  const notice=read('vendor/'+name+'.LICENSE');
  const src=read('vendor/'+name+'.js').replace(/^\/\/# sourceMappingURL=.*$/gm,'').replace(/^[ \t]+$/gm,'');
  return '(()=>{const module={exports:{}},exports=module.exports;\n/*!\n'+notice+'\n*/\n'+src+'\nreturn module.exports;})()';
}
const resources={
  HEAD:'',POCKET:'',PORTAL:read('src/portal.js'),
  DESKTOP:read('src/desktop.js'),
  PAIRLIB:vendor('pair'),PROGRESS:read('src/progress.js'),PAIR:read('src/pair.js'),
  STYLE:read('src/style.css').replace('@@SCENES@@',base('scenes.png')).replace('@@CAFE@@',base('cafe.png'))+'\n'+read('src/skills.css')+'\n'+read('src/tutor.css'),
  TUTOR:read('src/tutor.js'),
  DIFF:vendor('diff'),FSRS:vendor('ts-fsrs'),COACH:read('src/coach.js'),COMPILER:read('src/stories.js'),
  STORIES:JSON.stringify(read('src/stories.txt')),TRACKS:read('assets/tracks.json'),PLAYER:read('src/player.js'),SKILLS:read('src/skills.js'),
  LOGO:'data:image/svg+xml;base64,'+base('logo.svg'),ICON:read('assets/logo.svg'),
  MODEL:read('src/model.js'),COURSE:JSON.stringify(read('src/course.txt')),
  VOICE:read('assets/voices.json'),ICONS:read('src/icons.js'),MEDIA:read('src/media.js'),DISCOVER:read('src/discover.js'),APP:read('src/app.js')
};
const settings=require('./web/site.json');
const qr='data:image/png;base64,'+read('docs/share.png','base64');
resources.TITLE=settings.title;
resources.STYLE+='\n'+read('src/portal.css')+'\n'+read('src/desktop.css');
function assemble(data){
  return read('src/page.html').replace(/@@(\w+)@@/g,(_,key)=>{
    if(!(key in data))throw new Error('Missing '+key);
    return data[key];
  });
}
const desktop=require('./assets/desktop.json');
const desktopTitle=desktop.name+' · 英语听说读写';
const ico=read('assets/'+desktop.name+'.ico',null);
// Use the exact same PNG frames for the browser tab and Windows shell.
function iconFrame(size){
  for(let i=0;i<ico.readUInt16LE(4);i++){
    const pos=6+i*16;
    if((ico[pos]||256)!==size)continue;
    const offset=ico.readUInt32LE(pos+12),length=ico.readUInt32LE(pos+8);
    const png=ico.subarray(offset,offset+length);
    if(png.length!==length||png.toString('ascii',1,4)!=='PNG'||png.readUInt32BE(16)!==size||png.readUInt32BE(20)!==size)break;
    return 'data:image/png;base64,'+png.toString('base64');
  }
  throw Error('Missing desktop icon size '+size+'. Rebuild with tools/desktop-icon.ps1');
}
const training=read('src/wing.js');
const chapters=training.slice(training.indexOf('const chapters='),training.indexOf('function tour('));
if(!chapters.includes('今日安排')||!chapters.includes('四项能力'))throw Error('Desktop guide is incomplete');
const guideId=require('node:crypto').createHash('sha256').update(chapters).digest('hex').slice(0,12);
const html=assemble({...resources,
  TITLE:desktopTitle,EDITION:JSON.stringify({...settings,...desktop,title:desktopTitle,web:false,qr}),
  ICON:'<img class="desktop-mark" width="48" height="48" alt="" draggable="false" src="'+iconFrame(128)+'">',
  LOGO:iconFrame(64),STYLE:resources.STYLE+'\n'+read('src/wing.css'),
  DESKTOP:'const GUIDE_ID='+JSON.stringify(guideId)+', ALMANAC='+read('assets/calendar.json')+';\n'+read('src/scene.js')+'\n'+training+'\n'+resources.DESKTOP
}).replace('<header id="top">','<section id="wing-cover" aria-label="欢迎页" hidden></section><header id="top">')
  .replaceAll('启动拾句AI.cmd','启动'+desktop.name+'.cmd').replaceAll('拾句 AI',desktop.name)
  .replace('<strong>拾句</strong><b>Chunkly</b>','<strong>'+desktop.name+'</strong>')
  .replace('手机扫码，打开拾句','手机扫码，打开拾句随身版')
  .replace('用手机系统相机扫码，打开拾句','用手机系统相机扫码，打开拾句随身版')
  .replace('拾句应用二维码','拾句随身版二维码')
  .replace('一起用拾句练习英语听说读写','一起用拾句随身版练习英语听说读写')
  .replace(/拾句(?!随身版)/g,desktop.name)
  .replace('title:Edition.title,text:','title:"拾句随身版",text:');
fs.writeFileSync(path.join(__dirname,'index.html'),html);
// Keep older shortcuts working after upgrading in place.
fs.writeFileSync(path.join(__dirname,'assets/chunkly.ico'),ico);
console.log('Built index.html',Math.ceil(Buffer.byteLength(html)/1024)+' KiB');
if(!process.argv.includes('--desktop'))require('./tools/pages.js')({settings,read,resources,assemble});
