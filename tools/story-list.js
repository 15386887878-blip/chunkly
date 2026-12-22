'use strict';
const M=require('../src/model.js'),fs=require('node:fs');
const all=M.parse(fs.readFileSync('src/course.txt','utf8'));
const stories=require('../src/stories.js')(fs.readFileSync('src/stories.txt','utf8'),all,M);
const lines=[],units=[];
for(const s of stories)units.push(s.lines.map(l=>lines.push(l.en)-1));
fs.mkdirSync('.work/voices',{recursive:true});
fs.writeFileSync('.work/script.json',JSON.stringify({lines,units}));
console.log(stories.length, 'stories,',lines.length,'audio segments,',stories.reduce((a,b)=>a+b.count,0),'words.');
