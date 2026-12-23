/* A pair has two writers. A vector per exercise distinguishes a deletion from
   a missing record and detects concurrent edits even when clocks disagree. */
const Progress=(()=>{
  const json=JSON.stringify,copy=x=>JSON.parse(json(x)),same=(a,b)=>json(a)===json(b);
  const fresh=()=>Object.create(null);
  const compose=['draft','revision','editing','ai','final'];
  const unitFields=['plan','memo','readMs','listen','today','read','write','voice'];
  const sets=['done','work','reviewed','visited'];
  const invalid=()=>{throw Error('进度格式不匹配，请检查两端版本。')};
  const rows=o=>Object.entries(o||{});
  const has=(o,k)=>Object.hasOwn(o,k);
  const idOk=id=>/^(?:c[0-8]-[0-9]|u\d+)$/.test(id);
  const dates=/^\d{4}-\d\d-\d\d$/;
  function pack(s){
    const out=fresh();out.start=s.start;
    for(const c of s.own)out['own/'+c.id]=c;
    for(const id of s.favorites)out['fav/'+id]=true;
    for(const [d,work] of rows(s.days)){
      for(const set of sets)for(const id of work[set]||[])out['day/'+d+'/'+set+'/'+id]=id;
    }
    for(const [id,e] of rows(s.entries)){
      if(e.anchor)out['cue/'+id]=e.anchor;
      for(const kind of ['made','personal'])for(const line of e[kind]){
        out[kind+'/'+id+'/'+json([line.date,line.en])]=line;
      }
      e.extra.forEach((a,i)=>{for(const w of a||[])out['word/'+id+'/'+i+'/'+w.word]=w});
    }
    for(const [key,t] of rows(s.talk))out['talk/'+key]=t;
    for(const name of ['cards','errors'])for(const [key,item] of rows(s.learn[name]))out[name+'/'+key]=item;
    for(const [i,u] of rows(s.learn.units)){
      const pre='unit/'+i+'/';
      for(const k of unitFields)if(u[k])out[pre+k]=u[k];
      if(compose.some(k=>u[k]))out[pre+'text']=Object.fromEntries(compose.filter(k=>has(u,k)).map(k=>[k,u[k]]));
      for(let j=0;j<3;j++){
        if(u.dict[j]||u.attempts[j])out[pre+'dict/'+j]=[u.dict[j],u.attempts[j]];
        if(u.answers[j]!=null)out[pre+'answer/'+j]=u.answers[j];
        if(u.rounds[j])out[pre+(u.full?'long':'short')+'/'+j]=true;
        if(u.otherRounds?.[j])out[pre+(u.full?'short':'long')+'/'+j]=true;
      }
    }
    return out;
  }
  function unpack(local,data){
    // Navigation, playback speeds, temporary choices, recordings and imported clips stay local.
    const s=copy(local),learn=s.learn;
    s.own=[];s.favorites=[];s.talk={};s.entries={};
    learn.cards={};learn.errors={};
    for(const d of Object.values(s.days))for(const field of sets)d[field]=[];
    for(const [i,u] of rows(learn.units)){
      learn.units[i]={...createProgress(),track:u.track,step:u.step,round:u.round,full:!!u.full,otherRound:u.otherRound||0};
    }
    for(const [k,v] of rows(data)){
      const [type,id,field,index]=k.split('/');
      if(type==='start'){s.start=v;continue}
      if(type==='day'){
        if(!dates.test(id)||!sets.includes(field))invalid();
        const d=s.days[id]??={practice:{},done:[],visited:[],work:[],reviewed:[]};
        d[field].push(v);continue;
      }
      if(type==='talk'){
        if(!/^\d{4}-\d\d-\d\d-[012]$/.test(id)||typeof v.topic!=='string')invalid();
        s.talk[id]=v;continue;
      }
      if(type==='unit'){
        if(!/^(?:[0-9]|[12][0-9])$/.test(id))invalid();
        const u=learn.units[id]??=createProgress();
        if(unitFields.includes(field))u[field]=v;
        else if(field==='text'){
          for(const f of compose)if(has(v,f))u[f]=v[f];
        }else{
          if(!/^[012]$/.test(index))invalid();
          if(field==='dict')[u.dict[index],u.attempts[index]]=v;
          else if(field==='answer')u.answers[index]=v;
          else if(field==='short'||field==='long'){
            if(!!u.full===(field==='long'))u.rounds[index]=true;
            else{u.otherRounds??=[false,false,false];u.otherRound??=0;u.otherRounds[index]=true}
          }else invalid();
        }
        continue;
      }
      if(!idOk(id))invalid();
      if(type==='own')s.own.push(v);
      else if(type==='fav')s.favorites.push(id);
      else if(type==='cards'||type==='errors')learn[type][id]=v;
      else{
        const e=s.entries[id]??={made:[],personal:[],anchor:'',extra:[]};
        if(type==='cue')e.anchor=v;
        else if(type==='made'||type==='personal')e[type].push(v);
        else if(type==='word'&&/^[01]$/.test(field))(e.extra[field]??=[]).push(v);
        else invalid();
      }
    }
    for(const d of Object.values(s.days))if(!d.queue){
      d.unit=d.visited[0]??0;
      if(!Number.isInteger(d.unit)||!stories[d.unit])invalid();
      d.queue=stories[d.unit].ids.slice();d.active=d.queue[0];
    }
    s.own.sort((a,b)=>Number(b.id.slice(1))-Number(a.id.slice(1)));
    if(!validate(s))invalid();
    const back=pack(s);
    if(Object.keys(back).length!==Object.keys(data).length||Object.keys(back).some(k=>!same(back[k],data[k])))invalid();
    return s;
  }
  function capture(data,prev,ver,side,at=Date.now()){
    const next=Object.assign(fresh(),ver);
    for(const key of new Set([...Object.keys(data),...Object.keys(prev)])){
      if(has(ver,key)&&same(data[key],prev[key]))continue;
      const version=next[key]?.slice()||[0,0,0];
      version[side]++;version[2]=at;next[key]=version;
    }
    return {v:1,data:copy(data),ver:next};
  }
  function merge(a,b,side){
    if(!b||b.v!==1||!b.data||!b.ver||!b.data.start||json(b).length>5000000)invalid();
    if(Object.keys(b.data).some(k=>!has(b.ver,k)))invalid();
    const data=Object.assign(fresh(),a.data),ver=Object.assign(fresh(),a.ver),conflicts=[];
    let changed=false,dirty=false;
    for(const [k,y] of rows(b.ver)){
      if(!k||k.length>8192||!Array.isArray(y)||y.length!==3||!y.every(t=>Number.isSafeInteger(t)&&t>=0)||(!y[0]&&!y[1]))invalid();
      const x=ver[k]||[0,0,0],left=data[k],right=has(b.data,k)?b.data[k]:undefined;
      const newer=y[0]>x[0]||y[1]>x[1],older=x[0]>y[0]||x[1]>y[1];
      if(!newer)continue;
      dirty=true;
      ver[k]=[Math.max(x[0],y[0]),Math.max(x[1],y[1]),Math.max(x[2],y[2])];
      if(same(left,right))continue;
      let remote=true;
      if(older){
        // For simultaneous changes retain both texts, and use time only as a tie-breaker.
        remote=y[2]===x[2]?side===1:y[2]>x[2];
        if(left===undefined||right===undefined)remote=right!==undefined;
        else if(k==='start')remote=right<left;
        else if(/\/(listen|today|write|read|readMs)$/.test(k))remote=right>left;
        if(/^(?:talk\/|cue\/|unit\/\d+\/(?:text|memo|plan|dict\/\d)$)/.test(k)){
          conflicts.push({key:k,computer:side===0?left:right,phone:side===0?right:left,at:Date.now()});
        }
      }
      if(remote){changed=true;if(right===undefined)delete data[k];else data[k]=right}
    }
    return {packet:{v:1,ver,data},conflicts,dirty,changed};
  }
  return {pack,unpack,merge,capture,copy};
})();
