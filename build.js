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
  LOGO:base('logo.svg'),ICON:read('assets/logo.svg'),
  MODEL:read('src/model.js'),COURSE:JSON.stringify(read('src/course.txt')),
  VOICE:read('assets/voices.json'),ICONS:read('src/icons.js'),MEDIA:read('src/media.js'),DISCOVER:read('src/discover.js'),APP:read('src/app.js')
};
const settings=require('./web/site.json');
const qr='data:image/png;base64,'+read('docs/share.png','base64');
resources.EDITION=JSON.stringify({...settings,web:false,qr});
resources.STYLE+='\n'+read('src/portal.css')+'\n'+read('src/desktop.css');
function assemble(data){
  return read('src/page.html').replace(/@@(\w+)@@/g,(_,key)=>{
    if(!(key in data))throw new Error('Missing '+key);
    return data[key];
  });
}
const html=assemble(resources);
fs.writeFileSync(path.join(__dirname,'index.html'),html);
// ICO may contain a PNG image verbatim. Reuse the app's 192 px artwork.
const tile=read('docs/icon-192.png',null),ico=Buffer.alloc(22);
ico.writeUInt16LE(1,2);ico.writeUInt16LE(1,4);ico[6]=ico[7]=192;
ico.writeUInt16LE(1,10);ico.writeUInt16LE(32,12);ico.writeUInt32LE(tile.length,14);ico.writeUInt32LE(22,18);
fs.writeFileSync(path.join(__dirname,'assets/chunkly.ico'),Buffer.concat([ico,tile]));
console.log('Built index.html',Math.ceil(Buffer.byteLength(html)/1024)+' KiB');
if(!process.argv.includes('--desktop'))require('./tools/pages.js')({settings,read,resources,assemble});
