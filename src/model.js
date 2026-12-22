'use strict';
const ChunkModel = (() => {
  const scenes = {社:'社交',情:'情绪',职:'职场',日:'日常'};
  const kinds = {整:'整句表达',搭:'固定搭配',框:'框架块',短:'短语块'};
  const topics = ['社交闲聊','情绪表达','工作学习','分享经历','互动反应','个人观点','日常寒暄','兴趣爱好','求助询问'];
  function parse(source) {
    let group = -1, index = 0;
    const rows = [];
    for (const line of source.trim().split(/\r?\n/)) {
      if (!line.trim()) continue;
      if (line.startsWith('#')) {group = topics.indexOf(line.slice(1).trim()); index = 0; continue}
      const [code, short, cue, en, zh, left, right, note] = line.split('|');
      const slots = [left,right].filter(Boolean).map(spec=>{
        const [label, pairs] = spec.split(':');
        return {label, options:pairs.split('/').map(o=>{
          const [word,cn,display]=o.split('=');
          return {word,cn,display:display||word};
        })};
      });
      const c = {id:'c'+group+'-'+index, group, core:index<6, scene:scenes[code[0]], kind:kinds[code[1]],short,cue,en,zh,slots,note:note||''};
      if(!valid(c) || !scenes[code[0]] || !kinds[code[1]]) throw Error(line);
      rows.push(c); index++;
    }
    return rows;
  }
  function valid(c){
    return !!(c && Number.isInteger(c.group) && topics[c.group] && [c.id,c.cue,c.short,c.en,c.zh,c.scene,c.kind].every(s=>typeof s==='string' && s.length>0 && s.length<=500)
    && Object.values(scenes).includes(c.scene) && Object.values(kinds).includes(c.kind)
    && Array.isArray(c.slots) && c.slots.length>=1 && c.slots.length<=2
    && c.slots.every((s,i)=>c.en.includes('{'+i+'}') && s && typeof s.label==='string' && s.label && Array.isArray(s.options) && s.options.length>0 && s.options.every(o=> o && typeof o.word==='string' && o.word && typeof o.cn==='string')));
  }
  const fill = (pattern,values) => pattern.replace(/\{([01])\}/g,(_,i)=> values[i]??'');
  const picks = (c,indices=[]) => c.slots.map((s,i)=>s.options[indices[i]||0]);
  function sentence(c,values=picks(c)) {
    return {en:fill(c.en,values.map(v=>v.word)),zh:values.some(v=>!v.cn)?'':fill(c.zh,values.map(v=>v.cn))};
  }
  function variants(c){
    const result=[];
    const rows = c.slots[0].options.length, cols = c.slots[1]?.options.length||1;
    for(let k=0;k<cols;k++) for(let j=0;j<rows;j++) {
      const v=picks(c,[j,k]);
      result.push({...sentence(c,v),values:v});
    }
    return result;
  }
  function samples(c){
    const a=variants(c);
    if(c.id==='c0-0')return [a[0],a[1],a.find(x=>x.en==="Dinner's on the company."),a[7]];
    if(c.slots.length===1)return a.slice(0,4);
    return [a[0],a[1]||a[0],a[c.slots[0].options.length]||a[0],a[a.length-1]];
  }
  const stamp = d => [d.getFullYear(),('0'+(d.getMonth()+1)).slice(-2),('0'+d.getDate()).slice(-2)].join('-');
  const dayNo = key => Math.round(Date.parse(key+'T00:00:00Z')/86400000);
  const norm = text => text.trim().toLowerCase().replace(/[‘’]/g,"'").replace(/[.,!?。！？]/g,'').replace(/\s+/g,' ');
  function schedule(bank,day,days){
    const seen=new Map();
    for(const [key,entry] of Object.entries(days)) if(key<day) for(const id of entry.queue) seen.set(id,key);
    const ordered=bank.slice().sort((a,b)=> (seen.get(a.id)||'').localeCompare(seen.get(b.id)||'') || Number(b.core)-Number(a.core) ||
      Number(a.id.split('-')[1])-Number(b.id.split('-')[1]) || a.group-b.group);
    return ordered.slice(0,3).map(c=>c.id);
  }
  return {topics,kinds,scenes,parse,valid,fill,picks,sentence,variants,samples,stamp,dayNo,norm,schedule};
})();
if(typeof module!=='undefined') module.exports=ChunkModel;
