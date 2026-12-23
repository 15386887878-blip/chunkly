'use strict';
const M=ChunkModel, bank=M.parse(COURSE), KEY='chunkly.learning.v1';
const stories=compileStories(STORIES,bank,M);
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=sec=>String(Math.floor(sec/60)).padStart(2,'0')+':'+String(Math.floor(sec%60)).padStart(2,'0');
const dateLabel=d=>(d.getMonth()+1)+'月'+d.getDate()+'日　星期'+'日一二三四五六'[d.getDay()];
const button=(act,icon,text,cls='',other='')=>`<button type="button" data-act="${act}" class="${cls}" ${other}>${icon?ico(icon,18):''}${text}</button>`;
const ib=(act,icon,label,other='',cls='')=>`<button type="button" data-act="${act}" class="icon ${cls}" title="${esc(label)}" aria-label="${esc(label)}" ${other}>${ico(icon)}</button>`;
const say=(line,cls='')=>ib('say','audio','朗读 '+line,'data-text="'+esc(line)+'"',cls);
const opt=(a,v)=>a.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('');
const bars=()=>'<span class="bars"><i></i><i></i><i></i><i></i></span>';
let noticeTimer;
function toast(text){
  const t=$('#notice');clearTimeout(noticeTimer);t.textContent=text;t.classList.add('show');
  noticeTimer=setTimeout(()=>t.classList.remove('show'),3400);
}
const today=()=>M.stamp(new Date());
const blank=()=>({version:1,start:today(),days:{},favorites:[],own:[],entries:{},rate:.8,plans:{},talk:{},clips:{}});
const getStored=()=>{if(!Edition.web)return Desktop.read();try{return JSON.parse(localStorage.getItem(KEY))}catch{return null}};
let state=getStored()||blank(), now=today(), page='listen', current, values, isLoop=false, promptIndex=0, introOpen=false;
let lib={scene:'全部',kind:'全部',topic:'全部',level:'全部',query:'',source:'全部',hide:false,limit:12};
let countdown={total:60,left:60,end:0},talkClock={total:600,left:600,end:0},talkMode=0,clipBuffer,previewURL,customStep=0;
const day=()=>state.days[now], tasks=()=>day().queue, done=()=>day().done;
const courses=()=>[...state.own,...bank];
const byId=id=>courses().find(c=>c.id===id);
const curr=()=>byId(current);
const entry=(id=current)=>state.entries[id]??={made:[],personal:[],extra:[],anchor:''};
const todaysLines=e=>[...e.made,...e.personal].filter(v=>v.date===now).sort((a,b)=>(a.when||0)-(b.when||0));
const originals=c=>M.sentence(c);
const groupName=c=>M.topics[c.group];
const sceneIcon=s=>({'社交':'coffee','职场':'desk','情绪':'heart','日常':'sun'}[s]);
const fav=(id,cls='')=>ib('favorite','save',state.favorites.includes(id)?'取消收藏':'收藏语块',`data-id="${id}" aria-pressed="${state.favorites.includes(id)}"`,cls+(state.favorites.includes(id)?' marked':''));
function save(){
  try{
    const raw=JSON.stringify(state);
    if(!Edition.web&&!Desktop.canWrite(raw))return;
    localStorage.setItem(KEY,raw);
    if(!Edition.web)Desktop.saved(raw);
    Pair.changed();
  }catch{if(!Edition.web)Desktop.unsaved();toast('浏览器无法保存进度，请用「使用指南」里的导出功能备份。')}
}
function begin(){
  now=today();
  const seen=new Map();
  for(const key of Object.keys(state.days).sort()){
    const d=state.days[key],index=d.unit??stories.findIndex(s=>s.ids.includes(d.queue[0]));
    if(key<now){for(const n of d.visited||[])seen.set(n,key);seen.set(index,key)}
  }
  const next=stories.slice().sort((a,b)=>(seen.get(a.id)||'').localeCompare(seen.get(b.id)||'')||a.id-b.id)[0];
  const queue=next.ids.slice();
  state.days[now]??={queue,done:[],active:queue[0],practice:{}};
  setupSkills();resetLocal();
  day().visited??=[day().unit];
  page=[...steps,'retell','talk','score'].includes(day().screen)?day().screen:'listen';
  select(day().active||tasks()[0]);
  if(!Edition.web&&page==='score')Tutor.restorePrompt();
  save();
}
function select(id){
  Media.stop(true);
  current=id;day().active=id;
  const last=day().practice[id];
  const c=curr();
  values=last||M.picks(c,[c.slots[0].options.length>1?1:0,0]);
  countdown={total:60,left:60,end:0};introOpen=false;
  save();
}
function markValue(){
  day().practice[current]=values.slice();save();
  const out=$('#builder');if(out)out.innerHTML=builder(curr());
}
function streak(){
  let n=0;
  const completed=new Set(Object.keys(state.days).filter(k=>hasActivity(state.days[k])).map(M.dayNo));
  let d=M.dayNo(now);if(!completed.has(d))d--;
  while(completed.has(d--))n++;
  return n;
}
const weekNo=()=>Math.min(4,Math.max(1,Math.floor((M.dayNo(now)-M.dayNo(state.start))/7)+1));
const navs=steps.map((k,i)=>[k,modes4[i][1],modes4[i][0]]);
function header(){
  if(!Edition.web){$('#top').innerHTML=Desktop.navigation();return}
  $('#top').innerHTML=`<div class="wrap navrow">
  <button class="brand" data-act="nav" data-id="listen">${$('#logo').innerHTML}<strong>拾句</strong><b>Chunkly</b></button>
  <nav>${navs.map(([id,icon,name])=>button('nav',icon,name,activeSkill()===id?'active':'',`data-id="${id}" ${activeSkill()===id?'aria-current="page"':''}`)).join('')}</nav>
  <div class="tools">${ib('nav','books','语块库','data-id="library"')}${ib('nav','plan','四周计划','data-id="plan"')}${ib('pair-open','device','设备配对与同步','data-linked="'+Pair.online()+'"')}${ib('guide','help','使用指南与数据备份')}${button('portal-show','share','<span>安装与分享</span>','portal-trigger','aria-label="安装与分享" title="安装与分享"')}<i></i>${button('new','add','收录语块','primary')}</div></div>`;
}
function title(text,aside='',sub=''){
  return `<div class="page-title"><div class="title-line"><h1>${text}</h1>${sub?'<span>'+sub+'</span>':''}</div>${aside}</div>`;
}
function render(scroll=false){
  if(!Edition.web)Wing.release();
  Portal.warm();
  header();
  const view=({listen,today:home,library,talk,plan,read:reader,write:writer,retell,score:Tutor.speaker,desk:Desktop?.dashboard})[page];
  const audioPage=!Edition.web&&page==='listen';
  $('#main').innerHTML=`<div class="wrap">${audioPage?Wing.tabs():''}${audioPage&&Wing.external()?Wing.audio():view()}</div>`;
  if(!Edition.web)Desktop.painted();
  if(scroll)window.scrollTo(0,0);Media.paint();StoryPlayer.paint();tick();
}
function go(next){
  if(Media.busy())return;
  finishReading();resetLocal();
  if(steps.includes(next)||['talk','retell','score'].includes(next)){day().screen=next;save()}
  Media.stop(true);page=next;render(true);
}
function art(c){
  if(c.id==='c0-0')return 'cafe';
  return ({'情绪':'thinking','职场':'office','社交':'friends','日常':'daily'}[c.scene]);
}
function hero(c){
  const base=originals(c),l=base.en.length;
  return `<div class="hero">
    <div class="art ${art(c)}" aria-hidden="true"></div>
    <div class="hero-content">
      <div class="tags"><span>${ico(sceneIcon(c.scene),16)}${c.scene}</span><span>${c.kind}</span></div>
      <div class="hero-en ${l>34?'long':l>18?'mid':''}"><h2 lang="en">${esc(base.en)}</h2>${say(base.en,'hero-sound')}</div>
      <div class="meaning">${esc(base.zh)}</div>
      <div class="cue">${ico('bubble',17)}<span>${esc(entry().anchor||c.cue)}</span>${ib('anchor','pen','修改我的触发画面','','micro')}</div>
    </div>${fav(c.id,'hero-star')}
  </div>`;
}
function colorful(c,v,formula=false){
  return c.en.split(/(\{[01]\})/).map(t=>{
    if(!/^\{[01]\}$/.test(t))return esc(t);
    const i=Number(t[1]),s=c.slots[i];
    return `<span class="ink${i}">${esc(formula?'['+s.label+']':v[i].word)}</span>`
  }).join('');
}
function noteFor(c){
  if(c.id!=='c0-0')return c.note||'保留句型里没有标色的部分，把自己的经历放进彩色位置。';
  const w=values[0].word;
  const prefix=w.endsWith(' are')?'Drinks 是复数，后面用 are。':w.endsWith("'s")?w+' 是 '+w.slice(0,-2)+' is 的缩写。':'单数用 is，复数用 are。';
  return prefix+'用 on 引出买单的人。';
}
function builder(c){
  const sample=M.sentence(c,values), e=entry(), lines=todaysLines(e), n=lines.length;
  const first=M.norm(sample.en)===M.norm(originals(c).en);
  const dupe=lines.some(s=>M.norm(s.en)===M.norm(sample.en));
  const pattern=c.id==='c0-0'?'<span class="ink0">[请什么]</span> + is / are + on + <span class="ink1">[谁买单]</span>':colorful(c,null,true);
  return `<div class="build-head"><h2>${ico('shuffle',23)}换词造句</h2>
    <div>${button('timer','timer',countdown.end?fmt(countdown.left)+' 暂停':countdown.left===60?'1 分钟挑战':countdown.left?fmt(countdown.left)+' 继续':'再来 1 分钟','link timer')}${ib('random','redo','随机换词','','mini')}</div></div>
    <div class="formula-line"><div class="pattern">${pattern}</div>${button('contrast','search','找替换处','link blue')}</div>
    <div class="options">
    ${c.slots.map((s,i)=>`<div class="option-line theme${i}">
      <b>${esc(s.label)}</b><div class="choices">
      ${[...s.options,...(e.extra[i]||[])].map((v,j)=>button('choose','',esc(v.display||v.word),'choice',`data-slot="${i}" data-index="${j}" aria-pressed="${values[i].word===v.word}" title="${esc(v.cn||v.word)}"`)).join('')}
      ${ib('word','add','自填'+s.label,'data-slot="'+i+'"','addword')}</div></div>`).join('')}
    </div>
    <div class="result" aria-live="polite">
      <div><div class="new-en" lang="en">${colorful(c,values)}</div>${sample.zh?`<div class="new-zh">${esc(sample.zh)}</div>`:''}</div>
      <div class="try-sentence">${say(sample.en,'result-audio')}${button('ai-try','','练发音','link blue','data-id="variant"')}</div>
    </div>
    <details class="tip" ${introOpen?'open':''}><summary>${ico('bulb',17)}<span>${esc(noteFor(c))}</span>${ico('down',15)}</summary>
    <div>${c.id==='c0-0'?esc(c.note):'对照下面的句子，先读固定部分，再把标色的部分换成自己的内容。'}
    ${M.samples(c).slice(0,3).map(v=>`<p>${colorful(c,v.values)} ${say(v.en,'micro')}</p>`).join('')}</div></details>
    <div class="build-footer">
      <button class="count" data-act="notes" title="查看造句记录">${[0,1,2].map(i=>`<i class="${i<n?'hit':''}"></i>`).join('')}<span>已造 <b>${n}</b> / 3 句</span></button>
      <div>${button('write','pen','自己写','secondary')}${button('keep',dupe?'check':'add',first?'先换个词':dupe?'已记下':'记下这句','primary',dupe||first?'disabled':'')}</div>
    </div>
    ${n?`<section class="saved-list"><div class="flex"><h3>我的造句</h3>${button('notes','','全部记录 '+ico('right',15),'link')}</div>
      ${lines.slice(-3).map(v=>`<div class="saved-row"><span lang="en">${esc(v.en)}</span>${say(v.en,'mini')}</div>`).join('')}
      ${n>=3?button('finish','check',done().includes(current)?'继续练习下一组':'完成本组，继续练习','primary wide'):''}</section>`:''}
    ${!tasks().includes(current)?button('toqueue','add','加入今日练习','secondary wide'):''}`;
}
function daily(){
  const n=done().filter(id=>tasks().includes(id)).length;
  return `<section class="card daily"><div class="flex"><h2>今日语块</h2><span class="ratio"><strong>${n}</strong> / ${tasks().length}</span></div>
  <div class="track"><i style="width:${n/tasks().length*100}%"></i></div>
  <div class="queue">${tasks().map((id,i)=>{
    const c=byId(id),active=current===id,completed=done().includes(id);
    const zh={'c1-0':'我在……之间纠结。','c2-0':'问题是……'}[id]||originals(c).zh;
    return `<button data-act="study" data-id="${id}" class="unit ${active?'chosen':''} ${completed?'complete':''}" ${active?'aria-current="step"':''}>
      <span class="num">${completed?ico('check',16):'0'+(i+1)}</span>
      <span class="unit-text"><b lang="en">${esc(c.short)}</b><small>${esc(zh)}</small></span>
      ${active?bars():ico('right',17)}</button>`;
  }).join('')}</div>
  <div class="queue-bottom">${button('swap','swap','更换语块','link')}${button('nav','','语块库'+ico('right',15),'link','data-id="library"')}</div></section>`;
}
function recBlock(key,secs,label){
  const row=Media.files.get(key), url=Media.urls.get(key);
  return `<div class="rec" data-key="${key}" data-limit="${secs}" data-label="${label}">
    ${button('record','mic',row?'重新录音':label,'record-btn',`data-key="${key}" data-limit="${secs}"`)}
    ${row?`<div class="rec-tools">${button('replay','play','回听 '+fmt(row.seconds),'link','data-key="'+key+'"')}
    <a class="icon mini" href="${url}" title="下载录音" download="拾句-${key}.${row.blob.type.includes('mp4')?'m4a':row.blob.type.includes('ogg')?'ogg':'webm'}">${ico('download',17)}</a>
    ${ib('remove-audio','trash','删除录音','data-key="'+key+'"','mini')}</div>`:''}
    ${row?Tutor.recordActions(key):''}
  </div>`;
}
function refreshRecorders(){
  $$('.rec').forEach(el=>{el.outerHTML=recBlock(el.dataset.key,el.dataset.limit,el.dataset.label)});
}
function shadow(c){
  const user=Media.files.get('clip-'+c.id),clip=user||VOICE.clips[c.id];
  return `<section class="card shadow"><div class="flex">
    <h2>${ico('headset',22)}短句跟读</h2>
    <label class="rate"><select id="speed" aria-label="跟读速度">${[.6,.8,1,1.2].map(n=>`<option value="${n}" ${state.rate===n?'selected':''}>${n}×</option>`).join('')}</select>${ico('down',14)}</label></div>
    <div class="player">
      ${ib('clip','play','播放示范','data-id="'+c.id+'"','play')}
      ${clip?`<div class="timeline">
        <div class="wave" data-seconds="${clip.seconds}" role="slider" aria-label="示范播放位置" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" tabindex="0">
          ${clip.peaks.map(v=>`<i style="height:${Math.max(12,v*.91)}%"></i>`).join('')}</div>
        <div class="time"><span class="position">00:00</span><span>${fmt(Math.round(clip.seconds))}</span></div></div>`:'<span class="muted">系统合成朗读</span>'}
      ${ib('loop','loop','循环播放','aria-pressed="'+isLoop+'"','mini loop')}
    </div>
    <div class="clip-source">${user?button('remove-audio','redo','恢复示范','link','data-key="clip-'+c.id+'"'):button('script','book','跟读文本','link')}${button('import-audio','upload','导入原声','link')}</div>
    ${recBlock('echo-'+c.id,15,'录音跟读')}
    ${button('ai-try','target',Pair.ready('speech')?'逐词发音评分':'跟读与节奏分析','link blue score-link','data-id="original"')}
  </section>`;
}
function home(){
  const c=curr();
  const allDone=tasks().every(id=>done().includes(id));
  return speakingMenu()+
    `${allDone?`<div class="success">${ico('check')}今天的语块都练过了，试着把它们串成一段话。${button('nav','','去开口练习 '+ico('next',16),'link','data-id="talk"')}</div>`:''}
    <div class="layout">
      <div class="card lesson">${hero(c)}<section id="builder">${builder(c)}</section><div class="oral-footer">${button('review-one','redo','回想这个语块','link blue','data-id="'+c.id+'"')}${button('nav','', '去限时复述 '+ico('next',16),'link blue','data-id="retell"')}${button('nav','', '进入阅读 '+ico('next',16),'link blue','data-id="read"')}</div></div>
      <aside>${daily()}${shadow(c)}
      <button class="talk-promo" data-act="nav" data-id="talk"><span class="promo-icon">${ico('mic',23)}</span><span><b>10 分钟自言自语</b><small>把今天的语块用进生活里</small></span>${ico('right',19)}</button>
      </aside>
    </div>`;
}


function filtered(){
  const q=lib.query.trim().toLowerCase();
  return courses().filter(c=>(lib.scene==='全部'||lib.scene===c.scene)&&(lib.kind==='全部'||lib.kind===c.kind)
    &&(lib.topic==='全部'||lib.topic===groupName(c))&&(lib.level==='全部'||lib.level===(c.core?'必背':'进阶'))
    &&(lib.source==='全部'||(lib.source==='收藏'?state.favorites.includes(c.id):c.id.startsWith('u')))
    &&(!q||[c.short,c.cue,c.note,groupName(c),c.scene,c.kind,entry(c.id).anchor,...M.variants(c).map(v=>v.en+' '+v.zh),...entry(c.id).personal.map(v=>v.en)].join(' ').toLowerCase().replace(/[’‘]/g,"'").includes(q.replace(/[’‘]/g,"'"))));
}
function library(){
  const all=filtered();
  return title('语块库',`<div class="actions">${button('hide',lib.hide?'eye':'hide',lib.hide?'显示英文':'遮英文','secondary')}${button('print','print','打印','secondary')}${button('series','play','连播','primary',all.length?'':'disabled')}</div>`,bank.length+' 组常用句型')+
    `<div class="lib-top card">
    <div class="flex"><div class="tabs">${['全部','收藏','收录'].map(v=>button('source','',({'全部':'全部语块','收藏':'我的收藏','收录':'我的收录'})[v],v===lib.source?'on':'','data-id="'+v+'"')).join('')}</div>
    <label class="search">${ico('search',18)}<input type="search" aria-label="搜索语块" id="query" value="${esc(lib.query)}" placeholder="搜索英文、中文或场景"></label></div>
    <div class="filters">${[['scene','生活场景',Object.values(M.scenes)],['topic','话题',M.topics],['kind','语块类型',Object.values(M.kinds)],['level','难度',['必背','进阶']]].map(([k,label,opts])=>`<label>${label}<select data-filter="${k}">${opt(['全部',...opts],lib[k])}</select></label>`).join('')}${button('filter-clear','redo','重置','link')}</div></div>
    <div id="results">${results(all)}</div>`;
}
function results(all){
  const list=all.slice(0,lib.limit);
  return `<div class="flex results-line"><span>共 <b>${all.length}</b> 组语块</span><span>${lib.hide?'看画面回想，再点卡片揭晓':'点开语块，换词造句'}</span></div>
  <div class="grid">${list.map(c=>{
    const v=originals(c);
    return `<article class="card course-card ${lib.hide?'covered':''}">
      <div class="flex"><div class="tags"><span>${ico(sceneIcon(c.scene),15)}${c.scene}</span><span>${c.kind}</span></div>${fav(c.id)}</div>
      <div class="english"><b lang="en">${esc(v.en)}</b>${say(v.en,'mini')}</div>
      ${button('reveal','eye','点击显示英文','reveal')}
      <div class="gloss">${esc(v.zh)}</div><p>${esc(entry(c.id).anchor||c.cue)}</p>
      <div class="flex card-bottom"><span>${groupName(c)} · ${c.core?'必背':'进阶'}</span>${button('study','','练习'+ico('next',16),'link blue','data-id="'+c.id+'"')}</div>
    </article>`;
  }).join('')}</div>
  ${list.length?'':`<div class="empty card">${ico('book',36)}<h2>${lib.source==='收藏'?'这里还没有符合条件的收藏':lib.source==='收录'?'从遇到的第一句话开始':'没有找到匹配的语块'}</h2>${lib.source==='收录'?button('new','add','收录语块','primary'):button('all','','查看全部语块','secondary')}</div>`}
  ${all.length>list.length?button('more','','再看 '+Math.min(12,all.length-list.length)+' 组 '+ico('down',16),'secondary more'):''}`;
}
const modes=[['自言自语',600,'想象正在和朋友聊天。把今天的语块串起来，说说自己刚经历的事。'],['睡前录音',180,'回想今天遇见的人和事。试着用上今天的三个语块，录下这段回顾。'],['即兴独白',60,'选一个生活话题，从练过的语块中挑选想用的表达，试着不停顿地讲一分钟。']];
const prompts=['下班后和朋友约饭','今天遇到的一点小麻烦','我的通勤和早餐','最近让我开心的事','我理想中的周末','一次临时改变的计划','明天想完成的一件事'];
function talk(){
  const [name,secs,desc]=modes[talkMode],key=now+'-'+talkMode;
  const ids=talkMode===2?[...new Set([...Object.keys(state.entries).filter(id=>entry(id).made.length||entry(id).personal.length),...Object.values(state.days).flatMap(d=>d.done),...tasks(),...state.favorites])].filter(id=>byId(id)).slice(-20):tasks();
  const memory=state.talk[key]||{text:'',used:[]};
  return speakingMenu()+
  `<div class="talk-layout">
    <section class="card studio">
      <div class="flex"><h2>自由独白</h2>${button('history','clock','过往录音','link blue')}</div>
      <div class="tabs">${modes.map(([s],i)=>button('mode','',s,talkMode===i?'on':'','data-id="'+i+'"')).join('')}</div>
      <div class="studio-top"><div class="studio-art art friends"></div><div><small>今天聊什么</small>
      <h2>${esc(memory.topic||prompts[promptIndex])}</h2>${button('prompt','shuffle','换个话题','link blue')}${ib('topic','pen','自定话题','','mini')}</div></div>
      <p>${desc}</p>
      <div class="talk-time"><div id="talk-clock">${fmt(talkClock.left)}</div>${button('start-talk',talkClock.end?'pause':'play',talkClock.end?'暂停计时':talkClock.left===secs?'开始计时':'继续计时','primary')}${ib('reset-talk','redo','重置计时')}</div>
      ${recBlock('talk-'+key,secs,'录下独白 · 最长 '+secs/60+' 分钟')}
      <label class="field">随手记<textarea id="talk-note" placeholder="记下你刚说过的句子，或下次想说得更自然的地方…" rows="4">${esc(memory.text)}</textarea></label>
      <small class="muted">笔记自动保存在本机。录音完成后可回听或下载。</small>
    </section>
    <section class="card banklist"><div class="flex"><h2>${talkMode===2?'本月语块':'今日语块'}</h2>${button('cue-hide','eye','遮英文','link')}</div>
      <p>${talkMode===2?'最多展示 20 组练过或收藏的表达。':''}每用上一句，就勾选一次。</p>
      ${ids.map(id=>{
        const c=byId(id),v=todaysLines(entry(id)).at(-1)||entry(id).personal.at(-1)||entry(id).made.at(-1)||originals(c);
        return `<label class="used"><input type="checkbox" value="${id}" ${memory.used.includes(id)?'checked':''}><span><b lang="en">${esc(v.en)}</b><small>${esc(v.zh||c.cue)}</small></span></label>`
      }).join('')}
    </section>
  </div>`;
}
const weeks=[
  ['分类建库','从熟悉的画面出发','先听懂谁在做什么。每天挑 2–3 组想用的表达，给它们配上自己的场景。从中选一组，换词说出 3 句。','today','换词练习'],
  ['声音绑定','找出总漏听的几个词','选出故事大意，逐句听写。听不清时降到 0.8 倍速，对照原文模仿连读和重音。隔天重听错句。','listen','逐句精听'],
  ['每日微输出','读完故事，写给一个人','通读后找出支持答案的句子，用一句英文概括。借用一个语块写条消息，补上具体细节，再读给自己听。','write','去写一条消息'],
  ['复盘重组','同一件事，越讲越顺','分三轮复述，逐轮缩短时间，回听第一轮和末轮。周末从本月积累的 20 组中选几组，串成一分钟即兴独白。','retell','限时复述']
];
function plan(){
  const dayNum=M.dayNo(now)-M.dayNo(state.start)+1;
  const learned=new Set(Object.values(state.days).flatMap(d=>d.done));
  const total=Object.values(state.entries).reduce((n,e)=>n+e.made.length+e.personal.length,0);
  return title('四周计划',button('guide','help','使用指南与备份','secondary'),'第 '+dayNum+' 天')+
  `<section class="card stats">${[['连续学习',streak(),'天'],['完成语块',learned.size,'组'],['造句记录',total,'句'],['录音',Array.from(Media.files.keys()).filter(k=>!k.startsWith('clip-')).length,'段']].map(([s,n,u])=>`<div><span>${s}</span><b>${n}</b> ${u}</div>`).join('')}</section>
  ${skillsProgress()}
  <div class="week-grid">${weeks.map(([name,goal,detail,target,act],i)=>{
    const block=Array.from({length:7},(_,d)=>new Date((M.dayNo(state.start)+i*7+d)*86400000).toISOString().slice(0,10));
    const active=block.includes(now);
    return `<section class="card week ${active?'current':''}"><div class="flex"><span class="blue">第 ${i+1} 周 · ${name}</span>${active?'<span class="this-week">本周</span>':''}</div>
    <h2>${goal}</h2><p>${detail}</p>
    <div class="dates">${block.map(k=>`<div title="${k}" class="${now===k?'present':''} ${hasActivity(state.days[k])?'checked':''}"><small>${+k.slice(5,7)}/${+k.slice(-2)}</small>${hasActivity(state.days[k])?ico('check',16):'<i></i>'}</div>`).join('')}</div>
    ${button('week','',act+ico('next',17),'link blue','data-id="'+target+'"')}</section>`;
  }).join('')}</div><div class="flex history"><span>完成任一项练习或复习，就能点亮当天。</span><div class="actions">${button('portfolio','pen','我的作品','secondary')}${button('journal','book','造句本','secondary')}${button('catalog','list','课程目录','primary')}</div></div>`;
}
function sayLater(text){setTimeout(()=>toast(text),80)}
const dlg=$('#modal');
function modal(name,html,cls=''){
  dlg.className=cls;
  dlg.innerHTML=`<div class="dialog-head flex"><h2>${esc(name)}</h2>${ib('close','close','关闭')}</div><div class="dialog-body">${html}</div>`;
  if(!dlg.open)dlg.showModal();
  dlg.scrollTop=0;
}
function close(){dlg.close()}
dlg.addEventListener('close',()=>{if(previewURL)URL.revokeObjectURL(previewURL);previewURL=null;clipBuffer=null;if(!dlg.open)dlg.innerHTML=''});
function field(label,key,val='',placeholder='',other='required',type='text'){
  return `<label class="field">${esc(label)}<input type="${type}" name="${key}" value="${esc(val)}" placeholder="${esc(placeholder)}" maxlength="180" ${other}></label>`;
}
const submitButton=s=>`<div class="dialog-foot">${button('close','','取消','secondary')}<button type="submit" class="primary">${s}</button></div>`;
const form=(kind,html,label='保存')=>`<form data-action="${kind}">${html}<p class="error" role="alert"></p>${submitButton(label)}</form>`;
function showNotes(all=false){
  const ids=all?Object.keys(state.entries).filter(id=>entry(id).made.length+entry(id).personal.length):[current];
  modal(all?'我的造句本':'我的造句',ids.map(id=>{
    const c=byId(id),e=entry(id);
    return `<h3>${esc(c.short)}</h3><p>${esc(e.anchor||c.cue)}</p>${['made','personal'].map(k=>e[k].map((v,i)=>`<div class="saved-row"><div><b lang="en">${esc(v.en)}</b><small>${esc(v.zh)} · ${k==='made'?'换词':'自写'} · ${esc(v.date)}</small></div>${say(v.en,'mini')}${ib('remove-note','trash','移除这句',`data-id="${id}" data-index="${i}" data-type="${k}" data-all="${+all}"`,'mini')}</div>`).join('')).join('')}`;
  }).join('')+(!ids.length||(!all&&!(entry().made.length+entry().personal.length))?'<p>还没记下句子。先试着换一个词，再大声说一遍。</p>':'')+(all?'':button('write','pen','自己造句','primary wide')));
}
function guide(){
  modal('怎么用拾句',`<div class="guide"><h3>用一个场景练听说读写</h3>
    <p>听完先选大意，再听写三句。口语可以换词造句、分析自己的跟读录音，或把故事讲三遍。阅读带着两个问题回原文找证据。最后写一条消息，核对、修改并存入作品集。四项可自由切换。</p>
    ${button('portal-show','share','安装到手机或电脑 · 分享给朋友','link blue')}
    <div class="actions">${button('catalog','books','选择课程','link blue')}${button('methods','book','方法与开源来源','link blue')}${button('due-list','plan','复习安排','link blue')}</div>
    <h3>先记一整块，再找哪里能换</h3>
    <p>朋友拿起账单，你想请客。先说 <b>It's on me.</b> 然后问自己，换成饮料呢？如果是公司请晚饭呢？</p>
    <div class="example" lang="en"><span class="ink0">Drinks are</span> on <span class="ink1">me</span>.<br><span class="ink0">Dinner's</span> on <span class="ink1">the company</span>.</div>
    <p>两句都留下了 on。前面是付钱的项目和相应的 is 或 are，后面是买单的人。这就是下一次能用的句型。</p>
    <h3>试试每天 15 分钟</h3><ol>
    <li>听 3 分钟。盲听一遍选主旨，再听写关键句。漏听的词会标绿，错句会留下来，等你回到错句本独立听写。</li>
    <li>说 4 分钟。用 0.8 倍速跟读，点「找替换处」比较两句话。把新句子说出口再记下，记满三句点「完成本组」。也可以把同一故事讲三遍。</li>
    <li>读 3 分钟。先通读，再回原文找证据。选中想用的表达就能收录。写下一句概括，写作时可以调出来。</li>
    <li>写 5 分钟。挑一个语块写进自己的消息，比较初稿和改稿，保存到作品集。隔一段时间只看中文回想，用实际难度安排复习。</li></ol>
    <p>时间按需要调整。四周计划会记录练习日，课程目录能回到之前的进度。</p>
    <h3>${Edition.web?'随身版练习':'本机 AI 助教'}</h3><p>${Edition.web?'在写作训练中逐条核对常见用法。在口语表达中对照示范，分析自己的跟读节奏与停顿。':'双击项目里的「启动拾句AI.cmd」，在写作页点「AI 批改」，或在口语页选「发音评分」。短句一次只读一遍。长段录音可在限时复述和自由独白里评估。'}</p>
    ${button('ai-help','target',Edition.web?'查看两种版本的功能':'AI 使用说明与运行状态','link blue')}
    ${button('pair-open','device','设备配对与同步','link blue')}
    <h3>数据保存在本机</h3><p>配对后会自动同步学习进度。请用同一浏览器和地址打开。清除站点数据或使用隐私窗口可能丢失进度。备份包含文字、收藏和进度，录音请单独下载。${Edition.web?'可在「安装与分享」保存离线音频。':'内置音频可离线使用。'}自填内容的朗读需要本机英文语音。</p>
    <div class="actions">${button('export','download','导出学习数据','primary')}${button('restore','upload','恢复备份','secondary')}</div>
  </div>`);
}


function addDialog(){
  modal('收录语块',form('add',`<div class="flex"><p>把能换的部分用 [ ] 圈起来，最多标两处。</p>${button('demo','','填入示例','link blue')}</div>
    ${field('英文原句','en','','I’m looking for [a charger].')}
    <div class="actions">${button('bracket','pen','标记选中文字','link blue')}${button('suggest','bulb','找可替换处','link blue')}</div>
    ${field('中文意思','zh','','我在找[充电器]。')}
    <small>中英文方括号一一对应。英文里的第一个位置会标成蓝色。</small>
    ${field('第一处替换 · 多个用 / 分开','first','','a book=一本书 / a gift=一份礼物','')}
    ${field('第二处替换 · 选填','second','','英文=中文 / 英文=中文','')}
    ${field('触发画面','cue','','手机快没电了，向店员求助。')}
    <div class="form-grid"><label class="field">场景<select name="scene">${opt(Object.values(M.scenes),'日常')}</select></label>
    <label class="field">类型<select name="kind">${opt(Object.values(M.kinds),'框架块')}</select></label></div>
    <label class="field">话题<select name="topic">${opt(M.topics,'求助询问')}</select></label>
    ${field('我的造句 · 选填','personal','','I’m looking for a map.','')}`,'收录并练习'),'big');
}
function suggest(input){
  const raw=input.value.trim().replace(/[\[\]【】]/g,'').replaceAll('’',"'");
  delete input.form.dataset.reversed;
  const match=bank.find(c=>M.variants(c).some(s=>M.norm(s.en)===M.norm(raw)));
  if(match){
    const s=M.variants(match).find(s=>M.norm(s.en)===M.norm(raw));
    input.value=M.fill(match.en,s.values.map(v=>'['+v.word+']'));
    const els=input.form.elements;
    els.zh.value=M.fill(match.zh,s.values.map(v=>'['+v.cn+']'));
    if(match.zh.indexOf('{1}')>=0&&match.zh.indexOf('{1}')<match.zh.indexOf('{0}'))input.form.dataset.reversed='yes';
    if(match.slots.length===1)els.second.value='';
    match.slots.forEach((slot,i)=>els[i?'second':'first'].value=slot.options.filter(v=>v.word!==s.values[i].word).map(v=>v.word+'='+v.cn).join(' / '));
    els.kind.value=match.kind;els.scene.value=match.scene;els.topic.value=groupName(match);
    if(!els.cue.value)els.cue.value=match.cue;
    return '已找到库中的句型。确认标记后再收录。';
  }
  const payment=raw.match(/^((?:It|Drinks|Dinner|Coffee|Lunch|Breakfast|Dessert|The drinks|The meal|The tickets|The bill|The pizza|This round)(?:'s| is| are)) on (.+?)([.!?]*)$/i);
  if(payment){
    input.value='['+payment[1]+'] on ['+payment[2]+']'+payment[3];
    return '保留 on，替换前面的消费项目和后面的付款人。请在中文里标出对应的两处。';
  }
  const guess=raw.match(/^(I'm torn between |The thing is, |I can't wait to |I(?:'d like| want| need| have) to |I(?:'m| am) (?:really )?(?:into|looking for|interested in|worried about|going to) |Would you mind |How about |Could you |I'd rather |I'm |Let's |Can I |I (?:love|like|need|have|want) )(.+?)([.?!]*)$/i);
  if(guess){
    input.value=guess[1]+'['+guess[2]+']'+guess[3];
    return '已按常见开头标出建议位置。请核对，并在中文里标出对应内容。';
  }
  return '请在英文框里选中想换的部分，再点「标记选中文字」。';
}
function custom(f){
  const parse=s=>{
    const arr=[];
    const tpl=s.replaceAll('【','[').replaceAll('】',']').replace(/\[([^\[\]]+)\]/g,(_,v)=>'{'+(arr.push(v.trim())-1)+'}');
    if(tpl.match(/[\[\]]/)||s.match(/[{}]/)||arr.some(x=>!x))throw Error('请用一对 [ ] 圈出每个位置。');
    return {tpl,arr};
  };
  const en=parse(f.en),zh=parse(f.zh);
  if(f.reversed && zh.arr.length===2){
    zh.arr.reverse();zh.tpl=zh.tpl.replace(/\{([01])\}/g,(_,i)=>'{'+(1-i)+'}');
  }
  if(!en.arr.length||en.arr.length>2||zh.arr.length!==en.arr.length)throw Error('请给中英文标出相同数量的 [可替换内容]，一到两处。');
  if(f.second&&!en.arr[1])throw Error('请先标记第二处，或清空第二处替换。');
  const slots=en.arr.map((word,i)=>{
    const options=[{word,cn:zh.arr[i]}];
    for(const p of f[i?'second':'first'].split('/').filter(s=>s.trim())){
      const [w,cn]=p.split(/[=＝]/).map(s=>s.trim());
      if(!w||!cn)throw Error('请用 英文=中文 填写替换词。');
      if(!options.some(o=>o.word===w))options.push({word:w,cn});
    }
    return {label:'替换 '+(i+1),options};
  });
  const c={id:'u'+Date.now(),group:M.topics.indexOf(f.topic),core:true,scene:f.scene,kind:f.kind,short:M.fill(en.tpl,['…','…']),cue:f.cue,en:en.tpl,zh:zh.tpl,slots,note:''};
  if(!M.valid(c))throw Error('请补全语块内容。');
  state.own.unshift(c);
  if(f.personal && M.norm(f.personal)!==M.norm(originals(c).en))entry(c.id).personal.push({en:f.personal,zh:'',date:now});
  close();select(c.id);go('today');toast('已收录到语块库。点选项旁的加号，可以随时补充替换词。');
}
function swapDialog(id){
  const slots=tasks().filter(k=>!done().includes(k)&&k!==id);
  modal(id?'加入今日练习':'更换今日语块',`<p>${slots.length?'选择今天还没完成的一组来替换。已记下的句子会保留。':'今天的目标已经完成。你仍然可以在语块库里自由练习。'}</p>
    ${slots.map(k=>button('replace','swap',esc(byId(k).short),'secondary wide',`data-id="${k}" data-new="${id||''}"`)).join('')}
    ${!id?button('nav','books','去语块库挑选','link blue wide','data-id="library"'):''}`);
}
function clipDialog(){
  clipBuffer=null;
  modal('导入原声',form('clip',`<p>选择包含本组语块的本地音频，截取 10–15 秒跟读。仅在本机处理。</p>
    <label class="field">原声文件<input type="file" required id="audio-file" accept="audio/*,.mp3,.wav,.m4a,.ogg"></label>
    <div id="file-status" class="muted"></div>
    <div class="form-grid">${field('起点（秒）','start','0','','min="0" step="0.01" required','number')}${field('长度（秒）','length','10','','min="10" max="15" step="0.01" required','number')}</div>
    ${button('preview','play','试听片段','secondary wide')}<div id="preview"></div>`,'使用片段'));
}
function clipFrom(f){
  if(!clipBuffer)throw Error('请先选择有效的音频。');
  if(+f.start<0 || +f.start + +f.length >clipBuffer.duration+.001)throw Error('片段超过音频长度，请调整起点或时长。');
  return Media.trim(clipBuffer,+f.start,+f.length);
}
function keep(v,manual=false){
  const c=curr(), e=entry();
  if(!/[a-z]/i.test(v.en)||M.norm(originals(c).en)===M.norm(v.en))throw Error('试着换一个位置，再记下新句子。');
  if(todaysLines(e).some(s=>M.norm(s.en)===M.norm(v.en)))throw Error('这句已经记下了，试试不同的组合。');
  e[manual?'personal':'made'].push({...v,date:now,when:Date.now()});save();
  const n=todaysLines(e).length;
  if(n===3)countdown.end=0;
  if(manual)close();
  markValue();toast(n===3?'三句完成！回听一下，再继续下一组。':'已记下，试着不看英文再说一遍。');
  if(n===3)$('#builder [data-act="finish"]').scrollIntoView({block:'nearest',behavior:'smooth'});
}
function updateTime(clock){
  if(!clock.end)return false;
  clock.left=Math.max(0,Math.ceil((clock.end-Date.now())/1000));
  if(!clock.left){
    clock.end=0;toast(clock===countdown?'一分钟到了。慢慢说完这一句就好。':'时间到！回听一下自己的表达吧。');return true;
  }
  return false;
}
function toggleTime(clock){
  if(clock.end){updateTime(clock);clock.end=0}
  else {clock.left=clock.left||clock.total;clock.end=Date.now()+clock.left*1000}
}
function tick(){
  if(!readStart&&!oralTimer.end&&!countdown.end&&!talkClock.end)return;
  skillTick();
  const t=updateTime(countdown),s=updateTime(talkClock);
  const timer=$('.timer');
  if(timer&&(countdown.end||t)&&timer.dataset.seconds!==String(countdown.left)){
    timer.dataset.seconds=String(countdown.left);
    timer.innerHTML=ico('timer',18)+(t?'再来 1 分钟':fmt(countdown.left)+' 暂停');
  }
  const talk=$('#talk-clock');if(talk&&talk.textContent!==fmt(talkClock.left))talk.textContent=fmt(talkClock.left);
  if(s&&!Edition.web){Wing.check('talk');save()}
  if(s&&page==='talk')$('[data-act="start-talk"]').innerHTML=ico('play',17)+'重新计时';
}
function saveTalk(){
  const k=now+'-'+talkMode;
  state.talk[k]={text:$('#talk-note').value,topic:state.talk[k]?.topic||prompts[promptIndex],used:$$('.used input:checked').map(el=>el.value)};save();
}
function setMode(mode){
  talkMode=mode;talkClock={total:modes[mode][1],left:modes[mode][1],end:0};page='talk';render(true);
}
function backup(data=state,label='备份'){
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='拾句'+label+'-'+now+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function validate(v){
  if(!Edition.web&&!Wing.valid(v?.wing))return false;
  const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
  const date=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(M.dayNo(s));
  if(!record(v)||v.version!==1||!date(v.start)||!Array.isArray(v.own)||!v.own.every(c=>M.valid(c)&&/^u\d+$/.test(c.id)))return false;
  const ids=new Set([...bank,...v.own].map(c=>c.id));
  const known=s=>typeof s==='string'&&ids.has(s);
  const validList=x=>Array.isArray(x)&&x.every(known);
  const phrase=p=>record(p)&&typeof p.word==='string'&&typeof p.cn==='string';
  const sentence=p=>record(p)&&typeof p.en==='string'&&typeof p.zh==='string';
  return Coach.verify(v.learn)&&Object.keys(v.learn?.cards||{}).every(known)&&validList(v.favorites)&&[.6,.8,1,1.2].includes(v.rate)&&record(v.days)&&record(v.talk)&&record(v.entries)
    && Object.entries(v.days).every(([k,d])=>date(k)&&(Edition.web||Wing.validDay(d))&&known(d.active)&&validList(d.queue)&&d.queue.length===3&&validList(d.done)&&record(d.practice)
      &&(d.unit===undefined||Number.isInteger(d.unit)&&!!stories[d.unit])&&(d.work===undefined||Array.isArray(d.work)&&d.work.every(w=>steps.includes(w)))&&(d.reviewed===undefined||validList(d.reviewed))
      &&(d.visited===undefined||Array.isArray(d.visited)&&d.visited.every(n=>Number.isInteger(n)&&!!stories[n]))
      && Object.entries(d.practice).every(([id,a])=>known(id)&&Array.isArray(a)&&a.length===[...bank,...v.own].find(c=>c.id===id).slots.length&&a.every(phrase)))
    && Object.entries(v.entries).every(([id,e])=>known(id)&&record(e)&&Array.isArray(e.made)&&e.made.every(sentence)&&Array.isArray(e.personal)&&e.personal.every(sentence)&&typeof e.anchor==='string'&&Array.isArray(e.extra)&&e.extra.every(a=>!a||Array.isArray(a)&&a.every(phrase)))
    && Object.entries(v.talk).every(([k,t])=>/^\d{4}-\d\d-\d\d-[012]$/.test(k)&&validList(t.used)&&typeof t.text==='string');
}
function refreshLibrary(){
  Media.stop();lib.limit=12;
  const all=filtered();$('#results').innerHTML=results(all);
  $('[data-act="series"]').disabled=!all.length;
}
function fail(e){const p=$('dialog[open] .error');if(p)p.textContent=e.message;else toast(e.message)}
dlg.addEventListener('submit',async ev=>{
  ev.preventDefault();const form=ev.target;
  const f=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,typeof v==='string'?v.trim():v]));
  try{
    for(const x of form.querySelectorAll('input[required]'))if(!x.value.trim())throw Error('请补全必填信息。');
    switch(form.dataset.action){
      case 'word':{
        const i=customStep, s=curr().slots[i],e=entry(),word=f.word;
        if(!/[a-z]/i.test(word))throw Error('请填写英文词块。');
        e.extra[i]??=[];
        let v=[...s.options,...e.extra[i]].find(o=>M.norm(o.word)===M.norm(word)||M.norm(o.display||'')===M.norm(word));
        if(!v){
          let en=word;
          if(current==='c0-0'&&i===0&&!/(\s(is|are)|['’]s)$/i.test(word))en=word+' '+f.verb;
          v={word:en,display:word,cn:f.cn};e.extra[i].push(v);
        }
        values[i]=v;close();markValue();break;
      }
      case 'write':keep({en:f.en,zh:f.zh},true);break;
      case 'anchor':entry().anchor=f.cue;save();close();render();break;
      case 'topic':saveTalk();state.talk[now+'-'+talkMode].topic=f.topic;save();close();render();break;
      case 'add':custom({...f,reversed:form.dataset.reversed==='yes'});break;
      case 'clip':{
        const clip=clipFrom(f);Media.stop(true);
        const ok=await Media.store('clip-'+current,clip);
        close();render();toast(ok?'已保存这段原声。':'当前浏览器只能在本次打开期间使用这段原声。');break;
      }
      case 'restore':{
        if(f.file.size>10000000)throw Error('备份过大，请检查文件。');
        const next=JSON.parse(await f.file.text());if(!validate(next))throw Error('这不是有效的拾句学习备份。');
        if(Pair.paired())Pair.detach();state=next;begin();close();go(page);toast('已恢复学习数据。');break;
      }
    }
  }catch(e){fail(e)}
});
document.addEventListener('input',ev=>{
  skillInput(ev.target);
  if(ev.target.id==='query'){lib.query=ev.target.value;refreshLibrary()}
  if(ev.target.id==='talk-note'||ev.target.closest('.used'))saveTalk();
});
document.addEventListener('change',async ev=>{
  const el=ev.target;
  if(el.id==='pron-file'){await Tutor.file(el);return}
  if(el.id==='speed'){state.rate=+el.value;save();Media.speed(state.rate)}
  if(el.dataset.filter){lib[el.dataset.filter]=el.value;refreshLibrary()}
  if(el.id==='audio-file'){
    clipBuffer=null;const msg=$('#file-status');msg.textContent='正在读取声音…';
    try{
      const audio=await Media.decode(el.files[0]);
      if(!msg.isConnected)return;
      if(audio.duration<10)throw Error('音频不足 10 秒，请选一个稍长的文件。');
      clipBuffer=audio;msg.textContent='全长 '+audio.duration.toFixed(2)+' 秒';$('.error').textContent='';
    }catch(e){msg.textContent=e.message}
  }
});
function seek(wave,p){Media.seek(curr(),state.rate,isLoop,Math.min(1,Math.max(0,p)))}
document.addEventListener('keydown',ev=>{
  if(!Edition.web&&Wing.intercept(ev))return;
  if(!Edition.web&&Desktop.key(ev))return;
  if(ev.target.id==='error-input'&&ev.key==='Enter'&&!ev.isComposing){ev.preventDefault();$('[data-act="check-error"]').click();return}
  if(ev.target.id==='dictate'&&ev.key==='Enter'&&!ev.isComposing&&!ev.shiftKey){ev.preventDefault();$('[data-act="check-dict"]').click();return}
  if(ev.target.matches('.wave')&&['ArrowRight','ArrowLeft'].includes(ev.key)){
    ev.preventDefault();seek(ev.target,(+ev.target.getAttribute('aria-valuenow')+(ev.key==='ArrowRight'?5:-5))/100);
  }
});
document.addEventListener('toggle',e=>{if(e.target.matches('.tip')&&e.target.isConnected)introOpen=e.target.open},true);


document.addEventListener('click',async ev=>{
  const wave=ev.target.closest('.wave');
  if(wave){const box=wave.getBoundingClientRect();seek(wave,(ev.clientX-box.left)/box.width);return}
  const b=ev.target.closest('button[data-act]');
  if(!b)return;
  const {act,id,key,slot,index}=b.dataset, i=+slot, c=curr();
  if(act!=='record'&&act!=='close'&&Media.busy())return;
  try{
    if(!Edition.web&&act.startsWith('desk-')){await Desktop.action(b);return}
    if(!Edition.web&&act.startsWith('wing-')){Wing.actions(b);return}
    switch(act){
      case 'pocket-word':if(Edition.web)Pocket.chooseWord(b);break;
      case 'pocket-phone':if(Edition.web)Pocket.chooseSound(b);break;
      case 'close':close();break;
      case 'nav':if(dlg.open)close();go(id);break;
      case 'study':{
        if(dlg.open)close();
        const source=stories.find(s=>s.ids.includes(id));
        if(source&&page==='library'&&source.id!==day().unit)switchLesson(source.id);
        select(id);go('today');break;
      }
      case 'new':addDialog();break;
      case 'contrast':Media.stop();discover.start(c);break;
      case 'contrast-pick':discover.choose(b);break;
      case 'contrast-next':discover.next();break;
      case 'contrast-answer':discover.answer(b);break;
      case 'contrast-use':discover.use();break;
      case 'guide':guide();break;
      case 'favorites':Object.assign(lib,{source:'收藏',query:'',scene:'全部',level:'全部',kind:'全部',topic:'全部',limit:12});go('library');break;
      case 'favorite':{
        const exists=state.favorites.includes(id);
        state.favorites=exists?state.favorites.filter(k=>k!==id):[id,...state.favorites];save();
        if(page==='library'&&lib.source==='收藏')refreshLibrary();
        else b.outerHTML=fav(id,page==='today'?'hero-star':'');
        toast(exists?'已取消收藏。':'已加入我的收藏。');break;
      }
      case 'say':Media.say(b.dataset.text,b);break;
      case 'anchor':modal('我的触发画面',form('anchor',field('什么情境会让你想到这句话？','cue',entry().anchor||c.cue)));break;
      case 'choose':values[i]=[...c.slots[i].options,...(entry().extra[i]||[])][+index];markValue();break;
      case 'random':{
        const options=M.variants(c).filter(v=>v.en!==M.sentence(c,values).en&&v.en!==originals(c).en);
        const fresh=options.filter(v=>!todaysLines(entry()).some(s=>s.en===v.en));
        const pool=fresh.length?fresh:options;
        if(!pool.length){toast('先点加号补充几个替换词。');break}
        values=pool[Math.floor(Math.random()*pool.length)].values;markValue();break;
      }
      case 'timer':toggleTime(countdown);markValue();break;
      case 'word':
        customStep=i;
        modal('自填 · '+c.slots[i].label,form('word',`<div class="example">${colorful(c,null,true)}</div>
          ${field('英文词块','word','',c.slots[i].options[0].display||c.slots[i].options[0].word)}
          ${current==='c0-0'&&!i?'<label class="field">搭配的动词<select name="verb"><option value="is">is · 单数或不可数</option><option value="are">are · 复数</option></select></label>':''}
          ${field('中文意思 · 选填','cn','',c.slots[i].options[0].cn,'')}`,'加入并使用'));break;
      case 'keep':keep(M.sentence(c,values));break;
      case 'write':
        modal('用自己的话说',form('write',`<div class="example">${colorful(c,null,true)}</div><p>${esc(entry().anchor||c.cue)}</p>${field('我的英文句子','en','','换成身边的人和事，先说一遍。')}${field('中文意思或使用场景 · 选填','zh','','','')}`,'记下这句'));break;
      case 'finish':{
        if(todaysLines(entry()).length<3)break;
        if(!done().includes(current))done().push(current);
        if(unit().ids.includes(current)||tasks().includes(current))complete('today');
        let next=tasks().find(k=>!done().includes(k));
        if(!next&&tasks().every(k=>done().includes(k))&&b.textContent.includes('下一组')){go('talk');break}
        if(next)select(next);
        save();render(true);toast(next?'完成一组，试试下一句。':'今日目标完成，去开口练习吧！');break;
      }
      case 'notes':case 'journal':showNotes(act==='journal');break;
      case 'remove-note':{
        if(!b.dataset.confirm){b.dataset.confirm='1';b.textContent='确认';return}
        entry(id)[b.dataset.type].splice(+index,1);save();render();showNotes(!!+b.dataset.all);break;
      }
      case 'swap':case 'toqueue':swapDialog(act==='toqueue'?current:'');break;
      case 'replace':{
        const pool=bank.filter(x=>!tasks().includes(x.id)&&!done().includes(x.id));
        const next=b.dataset.new||pool[Math.floor(Math.random()*pool.length)].id;
        tasks()[tasks().indexOf(id)]=next;close();select(next);render(true);break;
      }
      case 'script':{
        const lines=VOICE.clips[current]?.lines||M.samples(c).map(v=>v.en);
        modal('跟读文本',`<p>合成示范 · 先听整句，第二遍跟读，留意变化处的重音。</p>${lines.map(line=>`<div class="saved-row"><span lang="en">${esc(line)}</span>${say(line,'mini')}</div>`).join('')}<p>${esc(c.note)}</p>`);break;
      }
      case 'clip':Media.clip(c,state.rate,isLoop);break;
      case 'loop':isLoop=!isLoop;Media.repeat(isLoop);b.setAttribute('aria-pressed',String(isLoop));toast(isLoop?'已开启循环播放。':'已关闭循环播放。');break;
      case 'record':Media.record(key,+b.dataset.limit,b);break;
      case 'replay':Media.replay(key,b);break;
      case 'remove-audio':modal(key.startsWith('clip-')?'恢复内置示范':'移除这段录音',`<p>移除后无法恢复，文字记录会保留。</p><div class="dialog-foot">${button('close','','取消','secondary')}${button('confirm-audio','trash','确认移除','primary','data-key="'+key+'"')}</div>`);break;
      case 'confirm-audio':Media.stop(true);await Media.store(key,null);close();render();break;
      case 'import-audio':Media.stop(true);clipDialog();break;
      case 'preview':{
        const part=clipFrom(Object.fromEntries(new FormData(b.form)));
        if(previewURL)URL.revokeObjectURL(previewURL);
        previewURL=URL.createObjectURL(part.blob);$('#preview').innerHTML=`<audio controls autoplay src="${previewURL}"></audio>`;$('.error').textContent='';break;
      }
      case 'series':Media.playList(filtered().map(c=>originals(c).en),state.rate);break;
      case 'hide':lib.hide=!lib.hide;render();break;
      case 'reveal':b.closest('article').classList.remove('covered');break;
      case 'source':lib.source=id;lib.limit=12;Media.stop();render();break;
      case 'all':lib.source='全部';
      case 'filter-clear':Object.assign(lib,{query:'',scene:'全部',level:'全部',kind:'全部',topic:'全部',limit:12});Media.stop();render();break;
      case 'more':lib.limit+=12;$('#results').innerHTML=results(filtered());break;
      case 'print':{
        const n=lib.limit;lib.limit=10000;$('#results').innerHTML=results(filtered());window.print();lib.limit=n;$('#results').innerHTML=results(filtered());break;
      }
      case 'mode':Media.stop();setMode(+id);break;
      case 'start-talk':toggleTime(talkClock);render();break;
      case 'reset-talk':setMode(talkMode);break;
      case 'prompt':saveTalk();promptIndex=(Math.max(prompts.indexOf(state.talk[now+'-'+talkMode].topic),0)+1)%prompts.length;state.talk[now+'-'+talkMode].topic=prompts[promptIndex];save();render();break;
      case 'topic':modal('自定话题',form('topic',field('你今天想聊什么？','topic',state.talk[now+'-'+talkMode]?.topic||prompts[promptIndex])));break;
      case 'cue-hide':{
        const hidden=$('.banklist').classList.toggle('hide-cues');
        b.innerHTML=ico(hidden?'hide':'eye',17)+(hidden?'显示英文':'遮英文');break;
      }
      case 'history':{
        const recordings=[...Media.files.entries()].filter(([k])=>k.startsWith('talk-')).sort((a,b)=>b[1].when-a[1].when);
        modal('过往独白',recordings.map(([k,v])=>`<div class="saved-row"><div>${k.slice(5,-2)} · ${modes[+k.slice(-1)][0]}<small>${fmt(v.seconds)}</small></div>${ib('replay','play','回听','data-key="'+k+'"')}<a class="icon" href="${Media.urls.get(k)}" download="${k}.${v.blob.type.includes('mp4')?'m4a':'webm'}" title="下载">${ico('download',17)}</a></div>`).join('')||'<p>录完第一段独白后，就可以在这里回听。</p>');break;
      }
      case 'week':go(id);break;
      case 'export':backup();break;
      case 'restore':modal('从备份恢复',form('restore','<p>这会用备份中的文字和进度替换当前学习数据。录音不受影响。'+(Pair.paired()?'恢复会先解除配对，避免覆盖另一台设备。':'')+'</p><input name="file" type="file" accept=".json" required>','确认恢复'));break;
      case 'bracket':{
        const a=b.form.elements.en;
        if(a.selectionStart===a.selectionEnd)throw Error('请先在英文框里选中要替换的词。');
        a.setRangeText('['+a.value.slice(a.selectionStart,a.selectionEnd)+']',a.selectionStart,a.selectionEnd,'end');
        a.focus();$('.error').textContent='';break;
      }
      case 'suggest':$('.error').textContent=suggest(b.form.elements.en);break;
      case 'demo':delete b.form.dataset.reversed;Object.entries({en:"I'm looking for [a charger].",zh:'我在找[充电器]。',cue:'手机快没电了，向店员求助。',first:'a gift=一份礼物 / a notebook=一本笔记本 / a map=一张地图',second:''}).forEach(([k,v])=>b.form.elements[k].value=v);break;
      default:if(act.startsWith('pair-'))await Pair.action(act);else if(act.startsWith('portal-'))await Portal.action(act);else if(act.startsWith('ai-'))await Tutor.action(b);else skillAction(b);
    }
  }catch(e){fail(e)}
});
Portal.start();
begin();if(Edition.web)render();else Desktop.start();
Media.init().then(()=>{if(page==='today'&&!dlg.open&&!Media.busy()){$('.shadow').outerHTML=shadow(curr());Media.paint()}else if(page==='score'&&!dlg.open&&!Media.busy()){Tutor.refreshVoice()}else refreshRecorders()});
Pair.start();
setInterval(tick,250);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)finishReading();
  if(!document.hidden&&today()!==now&&!dlg.open&&!Media.busy()){begin();render(true)}
});
