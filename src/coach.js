'use strict';
const Coach=(()=>{
  const scheduler=FSRS.fsrs({enable_fuzz:false,enable_short_term:false});
  function forecast(item,day){
    const t=new Date(day+'T12:00:00');
    const card=item?{...item,due:new Date(item.due),last_review:new Date(item.last_review)}:FSRS.createEmptyCard(t);
    const options=scheduler.repeat(card,t);
    return [1,2,3,4].map(i=>{
      const c=options[i].card;
      return {...c,last_review:c.last_review.toISOString(),due:c.due.toISOString(),date:ChunkModel.stamp(c.due)};
    });
  }
  const words=s=>s.replace(/[’‘]/g,"'").match(/[A-Za-z0-9]+(?:['-][a-zA-Z0-9]+)*/g)||[];
  function normal(s){
    return words(s).map(w=>w.toLowerCase()).join(' ')
      .replace(/\bwon't\b/g,'will not').replace(/\bcan't\b/g,'can not').replace(/\bcannot\b/g,'can not')
      .replace(/n't\b/g,' not').replace(/\bi'm\b/g,'i am').replace(/'re\b/g,' are')
      .replace(/'ll\b/g,' will').replace(/'ve\b/g,' have')
      .replace(/\b(i|you|we|they|she|he)'d (like|rather)\b/g,'$1 would $2')
      .replace(/\b(it|he|she|that|what|there|where|dinner|coffee|lunch)'s\b/g,'$1 is');
  }
  function compare(given,expected){
    const a=normal(given).split(' ').filter(Boolean),b=normal(expected).split(' ').filter(Boolean);
    const edits=Diff.diffArrays(a,b);
    return {correct:edits.every(p=>!p.added&&!p.removed),edits,
      missed:edits.filter(p=>p.added).flatMap(p=>p.value),
      extra:edits.filter(p=>p.removed).flatMap(p=>p.value)};
  }
  const rewrite=(draft,changed)=>Diff.diffWordsWithSpace(draft,changed,{maxEditLength:1000,timeout:120})||[{value:draft,removed:true},{value:changed,added:true}];
  function used(c,text){
    const s=' '+normal(text)+' ';
    if(ChunkModel.variants(c).some(v=>s.includes(' '+normal(v.en)+' ')))return true;
    if(c.id==='c0-0')return /\b(?:dinner|breakfast|coffee|lunch|drinks|tea|dessert|meal|snacks|tickets|round|bill|food|it|pizza|ice cream)(?:'s| is| are) on (?:me|us|you|her|him|them|the company|the house|our team|my boss)\b/.test(s);
    // Only report a potential reuse when at least two fixed words are present.
    const parts=c.en.split(/\{[01]\}/).map(normal);
    const fixed=parts.filter(x=>words(x).length>=2);
    return fixed.length>0&&fixed.every(t=>s.includes(' '+t+' '));
  }
  function check(text,targets){
    const count=words(text).length;
    const hits=targets.map(c=>used(c,text));
    const notes=[];
    if(count<25)notes.push('再补一个具体细节，比如原因、时间或希望对方采取的行动。');
    if(!hits.some(Boolean))notes.push('试试把下面的一个语块用进自己的情境，替换其中的人或事。');
    if(/^[a-z]|[.!?]\s+[a-z]|\bi\b/.test(text.trim()))notes.push('检查句首字母和代词 I 的大小写。');
    if(!/[.!?]["’”']?$/.test(text.trim()))notes.push('检查最后一句的句末标点。');
    const repeated=text.match(/\b([A-Za-z]+)\s+\1\b/i);
    if(repeated)notes.push('“'+repeated[0]+'” 连续出现了两次，确认是否有意重复。');
    const rules=[
      [/\bdrinks (?:is|was) on\b/i,'Drinks 是复数。现在时用 Drinks are on …，过去时用 were。'],
      [/\b(?:dinner|lunch|coffee|breakfast) are on\b/i,'这顿饭或咖啡通常按单数处理，例如 Dinner is on me.'],
      [/\b(?:is|are|’s|'s) on (?:I|we|she|he|they)\b/,'on 后面的人称代词用宾格，例如 on me 或 on us。'],
      [/\b(?:eat|ate|eating) (?:my |some |the )?medicine\b/i,'吃药通常说 take medicine，过去式是 took medicine。'],
      [/\bvery rain\b/i,'描述雨势大，可以说 heavy rain。'],
      [/\b(?:do|did|doing) (?:a|the) decision\b/i,'做决定常用 make a decision，过去式是 made。'],
      [/\b(?:would you mind|feel like|how about) to \w+/i,'mind、feel like 和 how about 后接动作时，通常用 -ing 形式。'],
      [/\btorn between [^.?!]+ or \b/i,'犹豫于两个选项时，试试 torn between A and B。'],
      [/\b(?:it take |it takes [^.!?]+ to (?:making|going|doing|getting|finishing)\b)/i,'检查 It takes + 时间 + to + 动词原形。'],
      [/\b(?:I am|I'm|I’m) agree\b/i,'表示同意时，直接说 I agree。']
    ];
    for(const [regex,note] of rules)if(regex.test(text))notes.unshift(note);
    return {count,hits,notes:[...new Set(notes)]};
  }
  function verify(data){
    const record=o=>o&&typeof o==='object'&&!Array.isArray(o);
    if(data===undefined)return true;
    if(!record(data)||!record(data.units)||!record(data.cards)||![.6,.8,1,1.2].includes(data.speed))return false;
    if(data.errors!==undefined&&(!record(data.errors)||!Object.entries(data.errors).every(([key,v])=>
      /^c[0-8]-[0-9]$/.test(key)&&record(v)&&typeof v.day==='string'&&/^\d{4}-\d\d-\d\d$/.test(v.day)&&typeof v.attempt==='string'&&v.attempt.length<=800)))return false;
    for(const [id,c] of Object.entries(data.cards)){
      if(!/^(c[0-8]-[0-9]|u\d+)$/.test(id)||!record(c)||!/^\d{4}-\d\d-\d\d$/.test(c.date)||!Number.isFinite(Date.parse(c.due))||!Number.isFinite(Date.parse(c.last_review)))return false;
      if(!['stability','difficulty','state','reps','scheduled_days','elapsed_days','lapses','learning_steps'].every(k=>Number.isFinite(c[k])))return false;
    }
    for(const [id,u] of Object.entries(data.units)){
      if(!/^(?:[0-9]|[12][0-9])$/.test(id)||!record(u))return false;
      if(u.ai!==undefined&&!Tutor.validFeedback(u.ai))return false;
      if(u.voice!==undefined&&(!record(u.voice)||typeof u.voice.target!=='string'||u.voice.target.length>200||
        typeof u.voice.date!=='string'||!Number.isFinite(u.voice.score)||u.voice.score<0||u.voice.score>100||
        typeof u.voice.word!=='string'||u.voice.word.length>200))return false;
      if(!['listen','read','write','today'].every(k=>!u[k]||typeof u[k]==='string'))return false;
      if(!['dict','attempts','answers','rounds'].every(k=>Array.isArray(u[k])&&u[k].length===3)||!u.rounds.every(v=>typeof v==='boolean'))return false;
      if(u.otherRounds!==undefined&&(!Array.isArray(u.otherRounds)||u.otherRounds.length!==3||!u.otherRounds.every(v=>typeof v==='boolean')||![0,1,2].includes(u.otherRound)))return false;
      if(!u.dict.every(s=>typeof s==='string'&&s.length<801)||!u.attempts.every(n=>Number.isInteger(n)&&n>=0)||!u.answers.every(n=>[null,0,1,2].includes(n)))return false;
      if(!['plan','draft','revision','final','memo'].every(k=>typeof u[k]==='string'&&u[k].length<=5000))return false;
      if(![0,1,2].includes(u.track)||![0,1,2].includes(u.step)||![0,1,2].includes(u.round)||!Number.isFinite(u.readMs))return false;
    }
    return true;
  }
  return {compare,rewrite,check,used,words,normal,forecast,verify};
})();
