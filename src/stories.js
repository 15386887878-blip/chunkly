'use strict';
function compileStories(text,bank,model){
  const voices=[
    ['Ben','Me','Me'],['','Me',''],['June','Me','Me'],['Me','Sam','Me'],['','Me',''],
    ['Grandpa','Grandpa','Grandpa'],['Nora','Me','Me'],['','Me',''],['Me','Me','Me'],['','Me','Me'],
    ['Me','','Nina'],['Colleague','Me','Me'],['Driver','Me','Me'],['','Me','Me'],['','Me','Me'],
    ['Me','Support','Mia'],['','Me','Me'],['','Me','Cousin'],['','Manager','Me'],['','','Local resident'],
    ['Classmate','Me','Me'],['Me','Lena','Me'],['Me','Owner',''],['Visitor','Me','Me'],['Manager','','Me'],
    ['','Brother',''],['Me','Friend','Me'],['Me','Me','Me'],['','Instructor','Me'],['Jo','Me','Me']
  ];
  return text.trim().split(/^#/m).filter(Boolean).map((unit,id)=>{
    const ids=Array.from({length:3},(_,i)=>'c'+(id%3*3+i)+'-'+Math.floor(id/3));
    const raw=unit.trim().split(/\r?\n/);
    const [title,name,art,...gist]=raw.shift().split('|');
    const [prompt,example]=raw.pop().slice(1).split('|');
    const questions=raw.splice(-2).map(r=>{
      const [q,a,b,c,e,note='']=r.slice(1).split('|');
      return {q,options:[a,b,c],evidence:e.split(',').map(n=>Number(n)-1),note};
    });
    let i=0;
    const lines=raw.map(row=>{
      if(row.startsWith('@')){
        const [slot,translation]=row.slice(1).split('|');
        const key=ids[Number(slot)],c=bank.find(c=>c.id===key);
        const line=model.sentence(c);
        return {...line,zh:translation||line.zh,key,speaker:voices[id][i++]};
      }
      const [en,zh]=row.split('|');
      return {en,zh};
    });
    const count=lines.reduce((sum,l)=>sum+l.en.trim().split(/\s+/).length,0);
    if(!questions.every(q=>q.evidence.every(n=>lines[n]) && q.options.every(Boolean)) || gist.length!==3 ||
       !ids.every(k=>lines.filter(l=>l.key===k).length===1) || lines.some(l=>!l.en||!l.zh) ||
       !prompt||!example) throw Error('Bad lesson '+(id+1));
    return {id,ids,title,name,art,gist,questions,lines,count,prompt,example};
  });
}
if(typeof module!=='undefined')module.exports=compileStories;
