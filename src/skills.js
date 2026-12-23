const steps=['listen','today','read','write'];
const modes4=[
  ['听力精练','headset','盲听与听写',3],
  ['口语表达','mic','换词与复述',4],
  ['阅读理解','book','细读找依据',3],
  ['写作训练','pen','起草与修改',5]
];
const no=n=>String(n+1).padStart(2,'0');
const unit=()=>stories[day().unit];
const activeSkill=()=>['talk','retell','score'].includes(page)?'today':page;
const focusIds=s=>s.lines.map((l,i)=>l.key?i:-1).filter(i=>i>=0);
function createProgress(){
  return {track:0,step:0,dict:['','',''],attempts:[0,0,0],answers:[null,null,null],rounds:[false,false,false],round:0,plan:'',draft:'',revision:'',final:'',memo:'',readMs:0};
}
const progress=(id=day().unit)=>state.learn.units[id]??=createProgress();
function setupSkills(){
  state.learn??={units:{},cards:{},speed:1};
  if(!stories[day().unit])day().unit=Math.max(0,stories.findIndex(s=>s.ids.includes(tasks()[0])));
  const p=progress();
  if(unit().ids.some(id=>done().includes(id)))p.today??=now;
  day().work??=[];
}
function complete(skill){
  if(!Edition.web)Wing.completed(skill);
  progress()[skill]=now;
  if(!day().work.includes(skill))day().work.push(skill);
  save();
}
function hasActivity(d){return !!((!Edition.web&&d?.wingDone?.length)||d?.done.length||d?.work?.length||d?.reviewed?.length)}
function switchLesson(id){
  if(!Edition.web)Wing.setSource('course');
  const s=stories[id];
  if(!s)return;
  finishReading();StoryPlayer.pause(true);resetLocal();
  day().unit=id;day().queue=s.ids.slice();
  if(!day().visited.includes(id))day().visited.push(id);
  select(s.ids.find(k=>!done().includes(k))||s.ids[0]);setupSkills();
  day().screen='listen';page='listen';save();render(true);
}
function numDone(p){return steps.filter(k=>p?.[k]).length}
function skillStatus(key){
  const units=state.learn.units;
  const remaining=stories.filter(s=>!units[s.id]?.[key]);
  const partial=remaining.filter(s=>{
    const p=units[s.id];
    if(!p)return false;
    if(key==='write')return !!(p.plan||p.draft||p.revision);
    if(key==='listen')return p.answers[0]!=null||p.dict.some(Boolean);
    if(key==='read')return !!(p.memo||p.readMs||p.answers[1]!=null||p.answers[2]!=null);
    return p.rounds.some(Boolean)||p.otherRounds?.some(Boolean)||s.ids.some(id=>state.entries[id]?.made.length||state.entries[id]?.personal.length);
  });
  const options=partial.length?partial:remaining;
  const target=options.find(s=>s===unit())||options.find(s=>numDone(units[s.id])>0)||options[0];
  return {count:stories.length-remaining.length,target};
}
function skillsProgress(){
  return `<section class="card course-progress">
    <div class="flex"><h2>分项进度</h2>${button('catalog','list','课程目录','link blue')}</div>
    <div class="course-skills">${steps.map((key,i)=>{
      const {count,target}=skillStatus(key),[name,icon]=modes4[i];
      return `<button class="route-${i}" data-act="continue-skill" data-id="${key}">
        <span>${ico(icon,17)}<b>${name}</b><small>${count} / ${stories.length} 课</small></span>
        <span class="course-meter"><i style="width:${100*count/stories.length}%"></i></span>
        <span>${target?'去练第 '+no(target.id)+' 课':'已全部完成 · 再练一课'}${ico('right',14)}</span>
      </button>`;
    }).join('')}</div>
  </section>`;
}
function subTitle(){
  if(!Edition.web)return Desktop.heading();
  return title('今日练习',`<button class="streak" data-act="nav" data-id="plan">${ico('fire',21)}连续学习 <strong>${streak()}</strong> 天 ${ico('right',14)}</button>`,dateLabel(new Date()));
}
function chooseLesson(){
  const completed=stories.filter(s=>numDone(state.learn.units[s.id])===4).length;
  modal('课程目录',`<p>已完成 ${completed} / 30 课。选择一课会切换当前的三个练习语块，历史记录保留。</p>
  <div class="course-picker">${stories.map(s=>{
    const i=s.id,count=numDone(state.learn.units[i]);
    return `<button data-act="unit" data-id="${i}" class="${i===day().unit?'now':''}">
      <span class="num">${no(i)}</span><span>${s.title}<small>${s.name}</small></span><small>${count===4?'已完成':count+' / 4'}</small>${ico('right',15)}</button>`;
  }).join('')}</div>`,'big');
}
const dueIds=()=>Object.keys(state.learn.cards).filter(id=>byId(id)&&state.learn.cards[id].date<=now).sort((a,b)=>state.learn.cards[a].date.localeCompare(state.learn.cards[b].date));
function nextReview(){
  const dates=Object.values(state.learn.cards).map(c=>c.date).sort();
  if(!dates.length)return '先看中文回想，再安排下次复习。';
  const date=dates[0];return (date<=now?'今天':date.slice(5).replace('-',' 月 ')+' 日')+'有语块到期。';
}
function sideBar(){
  const p=progress(),n=numDone(p),s=unit(),due=dueIds(),pending=s.ids.filter(id=>!state.learn.cards[id]);
  const skill=activeSkill();
  return `<aside class="lesson-side">
    <section class="card route-box">
      <div class="flex"><h2>本课进度</h2><span class="ratio"><strong>${n}</strong> / 4</span></div>
      <div class="meter">${steps.map((k,i)=>`<i class="${p[k]?'filled':''}"></i>`).join('')}</div>
      ${steps.map((k,i)=>`<button data-act="nav" data-id="${k}" class="route route-${i} ${skill===k?'present':''}" ${skill===k?'aria-current="step"':''}>
        <span class="route-icon">${ico(modes4[i][1],19)}</span><span><b>${modes4[i][0]}</b><small>${modes4[i][2]}</small></span>
        ${p[k]?`<span class="route-done">${ico('check',17)}已完成</span>`:`<small>${modes4[i][3]} 分钟</small>${ico('right',14)}`}</button>`).join('')}
      <div class="queue-bottom">${button('catalog','list','课程目录','link')}${button('nav','plan','四周计划','link','data-id="plan"')}</div>
    </section>
    <section class="card review-box"><div class="flex"><h2>${ico('redo',19)}间隔复习</h2>${button('due-list','',Object.keys(state.learn.cards).length+' 组在练 '+ico('right',14),'link')}</div>
      <p>${due.length?'今天有 '+due.length+' 组到期。先回想，再翻面核对。':pending.length?'本课有 '+pending.length+' 个新语块，试着看中文回想英文。':nextReview()}</p>
      ${button('review','',due.length?'复习到期语块 '+ico('next',16):pending.length?'回想本课语块 '+ico('next',16):'查看复习安排','record-btn')}
    </section>
    <section class="card quick-links">
      <button data-act="mistakes">${ico('headset',19)}<b>听写错句本</b><span>${errorsList().length} 句</span>${ico('right',16)}</button>
      <button data-act="nav" data-id="library">${ico('books',19)}<b>场景语块库</b><span>${courses().length} 组</span>${ico('right',16)}</button>
    </section>
  </aside>`;
}
function deck(main){return subTitle()+`<div class="layout skills-layout"><div class="card lesson stage">${main}</div>${sideBar()}</div>`}
function banner(s,kind){
  return `<div class="hero lesson-banner ${kind==='listen'?'':'compact'}">
    <div class="art ${s.art}"></div>
    <div class="hero-content">
      <button class="lesson-select" data-act="catalog">${ico('books',15)}第 ${no(s.id)} 课 ${ico('down',14)}</button>
      <h2>${s.title}</h2><p lang="en">${s.name}</p>
      <div class="banner-meta">${ico(kind==='listen'?'headset':kind==='write'?'pen':'book',16)}${kind==='listen'?'美式英语 · 合成示范':kind==='read'?'情境短文 · '+s.count+' 词':'情境短写 · 建议 25–60 词'}</div>
    </div></div>`;
}
let reviewQueue=[],reviewTotal=0;
function reviewStudy(id){
  const c=byId(id),v=originals(c);
  const lead=`<div class="review-cue"><small>${c.scene} · ${c.kind}</small><h2>${esc(v.zh)}</h2><p>${esc(entry(id).anchor||c.cue)}</p></div>`;
  modal('语块回想 · '+(reviewTotal-reviewQueue.length+1)+' / '+reviewTotal,
    lead+`<div id="review-answer"><p>先凭情境说出英文，再换一个人或一件事说一遍。</p>${button('flip','eye','核对答案','primary wide')}</div>`);
}
function startReview(one){
  reviewQueue=one?[one]:[...dueIds(),...unit().ids.filter(id=>!state.learn.cards[id])].slice(0,3);
  reviewTotal=reviewQueue.length;
  if(!reviewTotal){showDue();return}
  reviewStudy(reviewQueue[0]);
}
function flipReview(){
  const id=reviewQueue[0],c=byId(id),v=originals(c);
  const sample=M.variants(c)[1];
  const options=Coach.forecast(state.learn.cards[id],now);
  $('#review-answer').innerHTML=`<div class="example" lang="en">${colorful(c,M.picks(c))} ${say(v.en,'mini')}</div>
    ${sample?`<div class="saved-row"><span>${esc(sample.en)}</span>${say(sample.en,'mini')}</div>`:''}
    <p>${esc(c.note)}</p><h3>刚才回想起来有多容易？</h3><div class="ratings">${options.map((x,i)=>`<button data-act="grade" data-id="${i}"><b>${['没想起','有点难','想起来了','很轻松'][i]}</b><small>${x.scheduled_days} 天后</small></button>`).join('')}</div>`;
}
function gradeReview(i){
  const id=reviewQueue.shift();
  if(!id)return;
  state.learn.cards[id]=Coach.forecast(state.learn.cards[id],now)[i];
  (day().reviewed??=[]).push(id);save();render();
  if(reviewQueue.length)reviewStudy(reviewQueue[0]);
  else modal('本轮已完成',`<p>已按回想难度安排 ${reviewTotal} 组语块。${nextReview()}</p>${button('close','check','继续学习','primary wide')}${button('due-list','plan','查看复习安排','link blue wide')}`);
}
function showDue(){
  const ids=Object.keys(state.learn.cards).filter(byId).sort((a,b)=>state.learn.cards[a].date.localeCompare(state.learn.cards[b].date));
  modal('复习安排',`<p>先根据中文情境回想，再按实际难度选择。FSRS 根据每次反馈计算下次复习日期，每轮最多练三组。</p>
    ${ids.map(id=>`<div class="saved-row"><span>${esc(originals(byId(id)).zh)}</span><small>${state.learn.cards[id].date}</small></div>`).join('')}
    ${dueIds().length||unit().ids.some(k=>!state.learn.cards[k])?button('review','play','开始回想','primary wide'):''}`);
}
function optionsHtml(items,qid,selection){
  // Stable choices on reload. Reorder the key, including between lessons.
  const seed=(unit().id*17+(qid+1)*7+1)%6,order=[[0,2,1],[2,0,1],[1,0,2],[2,1,0],[1,2,0],[0,1,2]][seed];
  return `<div class="answer-choices">${order.map((idx,i)=>{
    const chosen=selection===idx;
    return `<button data-act="answer" data-index="${qid}" data-id="${idx}" ${selection===0?'disabled':''} class="${chosen?idx===0?'right-answer':'wrong-answer':''}">
    <span>${String.fromCharCode(65+i)}</span>${esc(items[idx])}${chosen?ico(idx===0?'check':'close',18):''}</button>`
  }).join('')}</div>`;
}
function assessListening(){
  const p=progress(),s=unit();
  return p.answers[0]===0&&focusIds(s).every((idx,i)=>Coach.compare(p.dict[i],s.lines[idx].en).correct&&p.attempts[i]>0);
}
function paintDiff(diff){
  return diff.edits.map(t=>`<span class="${t.added?'addition':t.removed?'removal':''}">${esc(t.value.join(' '))}</span>`).join(' ');
}
function errorsList(){
  const errors=state.learn.errors||{};
  return Object.keys(errors).filter(id=>byId(id)).sort((a,b)=>errors[b].day.localeCompare(errors[a].day));
}
function mistakes(){
  const ids=errorsList();
  modal('听写错句本 · '+ids.length+' 句',ids.length?`<p>当堂改对后，错句会留在这里。隔一会儿再听写一次，独立写对后这句就会移出。</p>
    <div class="course-picker">${ids.map(id=>{
      const s=stories.find(x=>x.ids.includes(id));
      return `<button data-act="repeat-error" data-id="${id}">
        <span class="num">${no(s.id)}</span><span>${esc(s.title)}<small>第 ${focusIds(s).findIndex(i=>s.lines[i].key===id)+1} 句听写</small></span>
        <small>${esc(state.learn.errors[id].day.slice(5))}</small>${ico('headset',18)}</button>`;
    }).join('')}</div>`:`<p>现在没有待重练的错句。在「逐句听写」中核对后，听错的句子会自动收进来。</p>${button('close','check','继续学习','primary wide')}`);
}
function errorDrill(id){
  const entry=state.learn.errors[id];
  if(!entry)return mistakes();
  modal('重听这一句',`<div class="flex">${button('mistakes','list','全部错句','link blue')}<small>${esc(entry.day)} 收录</small></div>
    <p>不看原文，听一遍再写。需要时可以重播。</p>
    ${button('error-play','play','播放错句 · '+state.learn.speed+'×','secondary wide','data-id="'+id+'"')}
    <label class="field">英文听写<input id="error-input" maxlength="800" autocomplete="off" autocapitalize="off" spellcheck="false" lang="en" placeholder="写下听到的英文"></label>
    ${button('check-error','check','核对错句','primary wide','data-id="'+id+'"')}
    <div id="error-feedback" aria-live="polite"></div>`);
}
function checkError(id){
  const el=$('#error-input'),old=state.learn.errors[id],c=byId(id),v=originals(c);
  if(!el.value.trim()){el.focus();$('#error-feedback').textContent='先写下你听到的词。';return}
  const diff=Coach.compare(el.value,v.en);
  if(!diff.correct){
    $('#error-feedback').innerHTML=`<div class="diagnostic"><b>再听听有差异的地方</b>
      <div class="edits" lang="en">${paintDiff(diff)}</div><p>绿色是漏写的词，删除线表示多写。修改时会收起提示。</p></div>`;
    el.focus();return;
  }
  if(!Edition.web){Wing.check('mistakes');Wing.earn(0,10)}
  delete state.learn.errors[id];save();render();
  const next=errorsList()[0];
  modal('听写正确',`<div class="example" lang="en">${esc(v.en)} ${say(v.en,'mini')}</div><p>${esc(v.zh)}　${esc(c.note)}</p>
    <details><summary>看看上次哪里没听清</summary><div class="edits" lang="en">${paintDiff(Coach.compare(old.attempt,v.en))}</div></details>
    <p>这句话已移出错句本。${next?'还剩 '+errorsList().length+' 句。':'所有错句都练完了。'}</p>
    ${next?button('repeat-error','headset','重听下一句','primary wide','data-id="'+next+'"'):button('close','check','继续学习','primary wide')}`);
}
let revealDict=false,checked=false,shownTranslations=false,showFocus=false,readStart=0;
function listen(){
  const s=unit(),p=progress(),n=focusIds(s)[p.track],status=p.answers[0];
  const content=p.step===0?
    `<div class="question-top"><h2>这段故事主要讲了什么？</h2>${button('show-text','eye','看原文','link')}</div>
      ${optionsHtml(s.gist,0,status)}
      ${status===0?`<div class="inline-good">${ico('check',17)}听懂大意了。再听一遍，留意三处关键表达。</div>`:status!==null?'<p class="retry">再听一次，留意人物在做什么，以及最后发生了什么。</p>':'<p class="advice">'+ico('bulb',16)+'第一遍先抓住大意，不必听清每个词。</p>'}
      <div class="stage-foot">${button('story-again','redo','重新播放','link','data-index="-1"')}${button('step','',status===0?'开始逐句听写 '+ico('next',16):'去听写 '+ico('next',16),'primary','data-id="1"')}</div>`:
    p.step===1?dictation(s,p,n):`<div class="question-top"><h2>对照原文精听</h2>${button('translations',shownTranslations?'hide':'eye',shownTranslations?'收起中文':'显示中文','link')}</div>
      ${transcript(s,true)}
      ${p.listen?`<div class="stage-foot">${button('redo-lesson','redo','重练听力','link')}${button('nav','','开始口语表达 '+ico('next',16),'primary','data-id="today"')}</div>`:button('step','',status===0?'回到听写':'回到主旨题','secondary wide','data-id="'+(status===0?1:0)+'"')}`;
  return deck(banner(s,'listen')+StoryPlayer.player(p.step===1?n:-1)+
    `<div class="skill-pad"><div class="step-bar">${['盲听大意','逐句听写','原文精听'].map((v,i)=>button('step','',`<em>0${i+1}</em>${v}`,p.step===i?'on':'','data-id="'+i+'"')).join('')}</div>${content}</div>`);
}
function dictation(s,p,n){
  const i=p.track,exact=s.lines[n].en;
  const diff=Coach.compare(p.dict[i],exact);
  const submitted=checked||p.attempts[i]&&diff.correct;
  const next=focusIds(s).findIndex((id,j)=>!p.attempts[j]||!Coach.compare(p.dict[j],s.lines[id].en).correct);
  return `<div class="question-top"><h2>听一听，写下这句话</h2>
    <div class="switches">${focusIds(s).map((j,k)=>button('dict-next','',p.attempts[k]&&Coach.compare(p.dict[k],s.lines[j].en).correct?ico('check',17):String(k+1),i===k?'on':'','data-id="'+k+'"')).join('')}</div></div>
    <textarea class="practice-field" id="dictate" lang="en" spellcheck="false" autocomplete="off" autocapitalize="off" rows="2" maxlength="800" aria-label="英文听写" placeholder="写下听到的英文，按 Enter 核对">${esc(p.dict[i])}</textarea>
    <div class="stage-foot">
    ${button('story-again','redo','再听一次','link','data-index="'+n+'"')}${button('dict-answer','eye',revealDict?'隐藏提示':'提示','link')}
    ${button('check-dict','check','核对听写','primary')}</div>
    ${revealDict?`<div class="example"><b>${esc(s.lines[n].zh)}</b><p>${esc(exact)}</p></div>`:''}
    ${submitted?`<div class="diagnostic"><b>${diff.correct?'听写正确':'对照原句，再听一遍'}</b>
      ${diff.correct?`<p>${esc(exact)}　${esc(s.lines[n].zh)}</p>`:`<div class="edits" lang="en">${paintDiff(diff)}</div><p>绿色是需要补上的词，删除线标出多写的词。已加入听写错句本。</p>`}
      <p>${esc(byId(s.lines[n].key).note)}</p>
      ${diff.correct?next===-1?button('step','',p.answers[0]===0?'对照原文精听':'完成主旨题','primary wide','data-id="'+(p.answers[0]===0?2:0)+'"'):button('dict-next','', '下一句 '+ico('next',16),'primary wide','data-id="'+next+'"'):''}
    </div>`:'<p class="advice">忽略大小写和标点，可用常见缩写。完成主旨题和三句听写后点亮听力。</p>'}`;
}
function transcript(s,audioOnly=false){
  return `<div class="passage ${showFocus||audioOnly?'with-marks':''}">${s.lines.map((l,i)=>`<div class="segment ${l.key?'keyline':''}">
    ${ib('story-line','play','播放第 '+(i+1)+' 句','data-index="'+i+'"','mini')}
    <div>${l.speaker?`<b class="speaker-name">${esc(l.speaker)}</b>`:''}<span lang="en">${esc(l.en)}</span>${shownTranslations?`<small>${esc(l.zh)}</small>`:''}
    ${l.key&&(showFocus||audioOnly)?`<div class="mark-actions">${button('explain','bulb','拆句型','link blue','data-id="'+l.key+'"')}${!Edition.web?button('desk-dictate','headset','听写这句','link blue','data-id="'+focusIds(s).indexOf(i)+'"'):''}${fav(l.key,'mini')}</div>`:''}</div></div>`).join('')}</div>`;
}


function finishReading(){
  if(readStart){progress().readMs+=Date.now()-readStart;readStart=0;save()}
}
function readingClock(){
  return fmt(Math.round((progress().readMs+(readStart?Date.now()-readStart:0))/1000));
}
function evidenceBlock(story,q,ans){
  if(ans==null)return '';
  const label=ans===0?'答对了':'再想一想';
  const lines=q.evidence.map(n=>{
    const l=story.lines[n];
    return `<div class="proof-row">
      ${ib('story-line','play','回听依据 · 第 '+(n+1)+' 句','data-proof="true" data-index="'+n+'"','mini')}
      <div><p lang="en">${esc(l.en)}</p><small>${esc(l.zh)}</small></div>
    </div>`;
  }).join('');
  const note=ans===0&&q.note?`<div class="explain-proof">${esc(q.note)}</div>`:'';
  return `<div class="evidence"><b>${label} · 原文第 ${q.evidence.map(n=>n+1).join('、')} 句</b>${lines}${note}</div>`;
}
function reader(){
  const s=unit(),p=progress(),ok=p.answers.slice(1).filter(a=>a===0).length;
  return deck(banner(s,'read')+`<div class="skill-pad">
    <div class="reading-tools">
      ${button('reading-time',readStart?'pause':'timer',`<span id="r-clock">${readingClock()}</span>${readStart?'读完':'计时阅读'}`,'link blue')}
      ${button('highlight','bulb',showFocus?'收起语块':'标出语块','link')}
      ${button('translations',shownTranslations?'hide':'eye',shownTranslations?'隐藏中文':'显示中文','link')}
    </div>
    <p class="advice">先快速通读，再带着问题找细节。点击段落旁的播放键，听这句话。</p>
    ${transcript(s)}
    <div class="stage-foot">${button('capture','add','收录选中内容','secondary')}${button('reading-done','', '读完，回答问题 '+ico('down',16),'primary')}</div>
    <div class="reading-quiz" id="questions"><div class="flex"><h2>阅读理解</h2><span class="muted">${ok} / 2</span></div>
    ${!readStart&&p.readMs?`<p class="advice">${p.readMs>=10000?'约 '+Math.round(s.count*60000/p.readMs)+' 词 / 分钟 · ':''}用时 ${readingClock()}　${button('reading-reset','redo','重新计时','link')}</p>`:''}
    ${s.questions.map((q,i)=>{
      const ans=p.answers[i+1];
      return `<section id="read-q${i}"><small class="blue">0${i+1}　${i?'结合上下文':'定位细节'}</small><h3>${esc(q.q)}</h3>
      ${optionsHtml(q.options,i+1,ans)}
      ${evidenceBlock(s,q,ans)}</section>`;
    }).join('')}
    <label class="field">一句话概括 · 选填<textarea id="memo" rows="2" maxlength="1000" placeholder="试着用英文说清谁做了什么。">${esc(p.memo)}</textarea></label>
    <div class="stage-foot">${button('retry-read','redo','重做两题','link')}${button('nav','', '进入写作 '+ico('next',16),'primary','data-id="write"')}</div></div>
    </div>`);
}
function explain(id){
  const c=byId(id),v=M.samples(c);
  modal('拆开这个语块',`<div class="example">${colorful(c,null,true)}</div><p>${esc(c.note)}</p>
    ${v.slice(0,3).map(a=>`<div class="saved-row"><div lang="en">${colorful(c,a.values)}<small>${esc(a.zh)}</small></div>${say(a.en,'mini')}</div>`).join('')}
    ${button('study','mic','去换词跟读','primary wide','data-id="'+id+'"')}`);
}
function modelsList(s,hits=[]){
  return `<div class="word-list">${s.ids.map((id,i)=>{
    const c=byId(id);return `<button type="button" data-act="explain" data-id="${id}">${ico(hits[i]?'check':'book',16)}${esc(c.short)}</button>`;
  }).join('')}</div>`;
}
function diagnostics(text){
  const s=unit(),d=Coach.check(text,s.ids.map(byId));
  return `<div class="diagnostic"><div class="flex"><h3>快速自查</h3><small>识别到 ${d.hits.filter(Boolean).length} / 3 个目标表达</small></div>
    ${modelsList(s,d.hits)}
    ${d.notes.length?`<ul>${d.notes.map(note=>`<li>${esc(note)}</li>`).join('')}</ul>`:'<p>没有触发当前规则。再读一遍，读者能否看出你想让对方做什么？</p>'}
    <small>本地规则只检查部分搭配、句型线索和书写习惯，不能判断全文语法或内容是否正确。</small>
  </div>`;
}
function draftDiff(p){
  return Coach.rewrite(p.draft,p.revision).map(t=>`<span class="${t.added?'addition':t.removed?'removal':''}">${esc(t.value)}</span>`).join('');
}
function spokenExamples(s){
  const examples=s.ids.flatMap(id=>{
    const e=state.entries[id];
    return e?[...e.made,...e.personal]:[];
  }).sort((a,b)=>(b.when||0)-(a.when||0));
  const seen=new Set();
  return examples.filter(ex=>{
    const key=M.norm(ex.en);
    if(!key||seen.has(key))return false;
    seen.add(key);return true;
  }).slice(0,9);
}
function speakingNotes(s){
  const rows=spokenExamples(s);
  if(!rows.length)return '';
  return `<details class="spoken-examples"><summary>我的口语造句 · ${rows.length} 句</summary>
    <p>先试着自己写，再从最近的造句里挑一句，改成适合这次任务的说法。</p>
    ${rows.map((line,i)=>`<div class="saved-row"><span lang="en">${esc(line.en)}</span>${say(line.en,'mini')}
      ${button('reuse-example','add','加到文末','link blue','data-index="'+i+'"')}</div>`).join('')}
  </details>`;
}
function addExample(n){
  const line=spokenExamples(unit())[n],editor=$('#composition');
  if(!line||!editor)return;
  const text=editor.value.trimEnd();
  if((' '+M.norm(text)+' ').includes(' '+M.norm(line.en)+' ')){toast('文中已经有这句话了。');return}
  const joined=text?text+' '+line.en:line.en;
  if(joined.length>editor.maxLength){toast('加入后会超出字数限制，请先缩短正文。');return}
  editor.value=joined;skillInput(editor);
  editor.focus();editor.setSelectionRange(joined.length,joined.length);editor.scrollTop=editor.scrollHeight;
}
function writer(){
  const s=unit(),p=progress(),revising=!!p.editing;
  const text=p[revising?'revision':'draft'];
  return deck(banner(s,'write')+`<div class="skill-pad writing">
    <div class="question-top"><h2>${ico('pen',21)}本课任务</h2>${button('portfolio','books','我的作品','link blue')}</div>
    <p class="assignment">${esc(s.prompt)}</p>
    ${p.memo?`<details><summary>查看我的阅读概括</summary><p>${esc(p.memo)}</p></details>`:''}
    ${speakingNotes(s)}
    <div class="word-list-label">试着用上其中一组，点击可查看替换方法。</div>
    ${modelsList(s)}
    <label class="field">构思 · 选填<input id="outline" maxlength="400" value="${esc(p.plan)}" placeholder="写给谁？想表达什么？要补哪个细节？"></label>
    ${revising?`<details class="draft-old"><summary>查看保留的初稿</summary><p lang="en">${esc(p.draft)}</p></details>`:''}
    <label class="field">${revising?'修改稿':'初稿'}<textarea id="composition" rows="6" spellcheck="true" lang="en" maxlength="3500" placeholder="Write in English…">${esc(text)}</textarea></label>
    <div class="flex post-editor"><small><b id="word-count">${Coach.words(text).length}</b> 词 · 自动保存</small>
      <div class="actions">${button('analyse','check',revising?'再次自查':'快速自查','secondary')}${button('ai-write','pen',Pair.ready('writing')?'AI 批改':'逐句检查','primary',Tutor.writingBusy()?'disabled':'')}</div></div>
    ${Edition.web?Pair.badge():''}
    <div id="ai-edits" aria-live="polite">${Tutor.writePanel(p)}</div>
    ${revising?`<div id="diagnostics">${diagnostics(text)}</div>
      <details class="model-letter"><summary>看一篇参考范文</summary><p lang="en">${esc(s.example)}</p><p>和你的稿子比一比，挑一个能用到自己生活里的表达。</p></details>
      <details class="model-letter" open><summary>对照初稿看改动</summary><div id="version-change" lang="en" class="edits">${draftDiff(p)}</div></details>
      <p class="advice">检查读者是否明确、信息是否完整、语块是否适合这个场景。</p>
      <div class="stage-foot">${button('listen-draft','audio','朗读修改稿','link')}${button('publish-local','check','保存到作品集','primary')}</div>`:''}
    ${p.final?`<div class="success saved-final">${p.final===p.revision?'已保存到本机作品集':'本次改动还未存入作品集'}${button('portfolio','','查看作品','link')}</div>`:''}
    ${p.write?`<div class="stage-foot">${button('review','redo','回想本课语块','link blue')}${button('next-unit','',s.id===29?'回到课程目录':'下一课 '+ico('next',16),'secondary')}</div>`:''}
  </div>`);
}
function portfolio(){
  const list=stories.filter(s=>state.learn.units[s.id]?.final);
  modal('我的作品 · '+list.length+' 篇',list.map(s=>{
    const p=progress(s.id);
    return `<article class="work"><h3>${s.title}</h3><small>${esc(p.write)} · ${Coach.words(p.final).length} 词</small><p lang="en">${esc(p.final)}</p>
      <details><summary>对照初稿</summary><div lang="en" class="edits">${draftDiff({...p,revision:p.final})}</div></details>
      ${button('reopen','','回到这篇 '+ico('next',16),'link blue','data-id="'+s.id+'"')}</article>`;
  }).join('')||'<p>在「写作训练」里写完初稿、做一次修改，再保存到这里。草稿会单独保留。</p>','big');
}


function speakingMenu(){
  return `<div class="oral-heading"><div class="tabs">${[['today','换词跟读'],['score',Pair.ready('speech')?'发音评分':'跟读分析'],['retell','限时复述'],['talk','自由独白']].map(([k,label])=>button('nav','',label,page===k?'on':'','data-id="'+k+'"')).join('')}</div>
    ${button('catalog','list',no(unit().id)+' · '+unit().title+ico('down',15),'link blue')}</div>`;
}
const durations=()=>progress().full?[240,180,120]:[60,45,30];
let oralTimer={total:60,left:60,end:0},roundShown=false;
function prepareRound(){
  oralTimer.total=durations()[progress().round];oralTimer.left=oralTimer.total;oralTimer.end=0;
}
function resetLocal(){revealDict=checked=shownTranslations=showFocus=roundShown=false;oralTimer.total=oralTimer.end=0;readStart=0}
function retell(){
  const s=unit(),p=progress(),dur=durations(),r=p.round;
  if(!oralTimer.end&&oralTimer.total!==dur[r])prepareRound();
  const audioKey=i=>'retell-'+s.id+'-'+(p.full?'long-':'short-')+i;
  const first=Media.files.get(audioKey(0));
  return speakingMenu()+`<div class="layout skills-layout">
    <div class="card lesson stage">${banner(s,'speak')}
    <div class="skill-pad"><div class="question-top"><h2>同一个故事，讲三遍</h2>${button('length','timer',p.full?'改用短练':'改用 4 / 3 / 2 分钟','link blue')}</div>
    <p class="assignment">用英文给朋友讲讲这件事。说清起因、经过和结果，每轮都保留关键信息，试着减少停顿。</p>
    <div class="rounds">${dur.map((secs,i)=>button('round',p.rounds[i]?'check':'',`第 ${i+1} 轮 <b>${fmt(secs)}</b>`,r===i?'on':'','data-id="'+i+'"')).join('')}</div>
    <div class="round-aid"><div class="flex"><h3>${['先把事情说完整','只看三个语块复述','收起提示，独立复述'][r]}</h3>${button('round-hint','eye','切换提示','link')}</div>
      ${(r===0&&!roundShown||r>0&&roundShown)?`<p>${s.lines[0].zh} → ${s.lines[Math.floor(s.lines.length/2)].zh} → ${s.lines.at(-1).zh}</p>`:''}
      ${r===1||(r===0&&!roundShown)||roundShown?modelsList(s):''}</div>
    <div class="talk-time"><div id="oral-clock">${fmt(oralTimer.left)}</div>${button('start-round',oralTimer.end?'pause':'play',oralTimer.end?'暂停计时':'开口计时','primary')}${ib('reset-round','redo','重新计时')}</div>
    ${recBlock(audioKey(r),dur[r],'录下第 '+(r+1)+' 轮 · '+fmt(dur[r]))}
    ${r&&first?button('replay','headset','回听第一轮作比较','link blue wide','data-key="'+audioKey(0)+'"'):''}
    <p class="advice">计时和录音可任选。录音会单独倒计时。短练和长练分别记录三轮进度。${p.rounds.every(Boolean)?button('repeat-rounds','redo','再练三轮','link blue'):''}</p>
    <div class="stage-foot">${button('nav','book','回看故事','link','data-id="read"')}${button('round-done','check',p.rounds.every(Boolean)?'已完成，去阅读':'我已说完这一轮','primary')}</div>
    </div></div>${sideBar()}</div>`;
}
function skillTick(){
  const clock=readStart&&$('#r-clock');
  if(clock&&clock.textContent!==readingClock())clock.textContent=readingClock();
  if(oralTimer.end){
    oralTimer.left=Math.max(0,Math.ceil((oralTimer.end-Date.now())/1000));
    const oral=$('#oral-clock');if(oral&&oral.textContent!==fmt(oralTimer.left))oral.textContent=fmt(oralTimer.left);
    if(!oralTimer.left){
      oralTimer.end=0;toast('本轮时间到，讲完最后一句再继续。');
      if($('[data-act="start-round"]'))$('[data-act="start-round"]').innerHTML=ico('play',18)+'重新计时';
    }
  }
}
let draftTimer;
function updateDraft(){
  const p=progress();if(!$('#version-change'))return;
  $('#version-change').innerHTML=draftDiff(p);
  $('#diagnostics').innerHTML=diagnostics(p.revision);
  if(p.final&&$('.saved-final'))$('.saved-final').firstChild.textContent=p.revision===p.final?'已保存到本机作品集':'本次改动还未存入作品集';
}
function skillInput(el){
  if(el.id==='pron-ref'){Tutor.updateCustom(el);return}
  if(el.id==='story-seek'){StoryPlayer.seek(+el.dataset.index,el.value/1000);return}
  const p=progress();
  switch(el.id){
    case 'error-input':$('#error-feedback').textContent='';return;
    case 'story-rate':state.learn.speed=+el.value;StoryPlayer.speed(state.learn.speed);break;
    case 'dictate':
      if(checked||p.attempts[p.track])$('.diagnostic')?.remove();
      checked=false;p.dict[p.track]=el.value;break;
    case 'memo':p.memo=el.value;break;
    case 'outline':p.plan=el.value;break;
    case 'composition':p[p.editing?'revision':'draft']=el.value;
      $('#word-count').textContent=Coach.words(el.value).length;
      Tutor.draftChanged();
      if(p.editing){clearTimeout(draftTimer);draftTimer=setTimeout(updateDraft,250)}
      break;
    default:return;
  }
  save();
}
function focusPart(selector){
  const el=$(selector);el?.scrollIntoView({block:'nearest',behavior:'smooth'});
}
function skillAction(b){
  const {act,id,index}=b.dataset,i=+id,j=+index,p=progress(),s=unit();
  switch(act){
    case 'catalog':chooseLesson();break;
    case 'continue-skill':{
      const {target}=skillStatus(id);
      if(!target){chooseLesson();break}
      if(target!==unit())switchLesson(target.id);
      const u=progress();
      go(id==='today'&&(u.rounds.some(Boolean)||u.round>0)?'retell':id);
      break;
    }
    case 'unit':close();switchLesson(i);break;
    case 'next-unit':if(s.id===29)chooseLesson();else switchLesson(s.id+1);break;
    case 'review':startReview();break;
    case 'review-one':startReview(id);break;
    case 'flip':flipReview();break;
    case 'grade':gradeReview(i);break;
    case 'due-list':showDue();break;
    case 'story-play':case 'story-line':case 'story-again':StoryPlayer.play(j,act==='story-again');break;
    case 'story-loop':StoryPlayer.toggle(b);break;
    case 'step':case 'show-text':{
      StoryPlayer.pause(true);p.step=act==='show-text'?2:i;
      revealDict=checked=false;save();render();
      if(p.step===1)StoryPlayer.play(focusIds(s)[p.track],true);
      break;
    }
    case 'translations':shownTranslations=!shownTranslations;render();break;
    case 'highlight':showFocus=!showFocus;render();break;
    case 'answer':{
      if(j>0)finishReading();
      p.answers[j]=i;
      if(assessListening()&&!p.listen)complete('listen');
      if(j&&p.answers[1]===0&&p.answers[2]===0)complete('read');
      save();render();
      if(j)focusPart('#read-q'+(j-1)+' .evidence');
      else focusPart('.stage-foot');
      break;
    }
    case 'dict-next':p.track=i;checked=revealDict=false;save();StoryPlayer.pause(true);render();StoryPlayer.play(focusIds(s)[i],true);$('#dictate').focus();break;
    case 'dict-answer':revealDict=!revealDict;render();if(revealDict)focusPart('.example');break;
    case 'check-dict':{
      if(!p.dict[p.track].trim()){toast('先写下听到的几个词，再核对。');$('#dictate').focus();break}
      p.attempts[p.track]++;checked=true;revealDict=false;
      const target=s.lines[focusIds(s)[p.track]];
      if(!Coach.compare(p.dict[p.track],target.en).correct){
        (state.learn.errors??={})[target.key]={day:now,attempt:p.dict[p.track]};
      }
      if(assessListening())complete('listen');
      save();render();focusPart('.diagnostic');break;
    }
    case 'reading-time':if(readStart)finishReading();else readStart=Date.now();render();break;
    case 'reading-reset':readStart=0;p.readMs=0;save();render(true);break;
    case 'reading-done':finishReading();render();$('#questions').scrollIntoView({behavior:'smooth'});break;
    case 'retry-read':p.answers[1]=p.answers[2]=null;save();render();focusPart('#read-q0');break;
    case 'capture':{
      const sel=window.getSelection();
      const text=sel&&$('.passage').contains(sel.anchorNode)?sel.toString().trim():'';
      addDialog();const f=$('dialog form').elements;
      if(text)f.en.value=text.slice(0,180);
      f.cue.value=s.title;f.en.focus();break;
    }
    case 'explain':explain(id);break;
    case 'round-hint':roundShown=!roundShown;render();break;
    case 'round':p.round=i;roundShown=false;prepareRound();save();render();break;
    case 'length':{
      p.full=!p.full;
      [p.rounds,p.otherRounds]=[p.otherRounds||[false,false,false],p.rounds];
      [p.round,p.otherRound]=[p.otherRound??0,p.round];
      roundShown=false;prepareRound();save();render();break;
    }
    case 'repeat-rounds':p.round=0;p.rounds=[false,false,false];roundShown=false;prepareRound();save();render();break;
    case 'reset-round':prepareRound();render();break;
    case 'start-round':toggleTime(oralTimer);render();break;
    case 'round-done':{
      if(p.rounds.every(Boolean)){go('read');break}
      p.rounds[p.round]=true;roundShown=false;
      if(p.rounds.every(Boolean)){complete('today');toast('三轮完成。回听首轮和末轮，比较停顿与信息完整度。')}
      else p.round=p.rounds.indexOf(false);
      prepareRound();save();render();break;
    }
    case 'reuse-example':addExample(j);break;
    case 'analyse':
      if(Tutor.writingBusy()){toast('请等待本次批改完成。');break}
      if(!Coach.words(p.editing?p.revision:p.draft).length){toast('先写一两句英文。');break}
      if(!p.editing){p.editing=true;p.revision=p.draft}
      save();render();focusPart('#diagnostics');break;
    case 'listen-draft':Media.say(p.revision,b);break;
    case 'publish-local':{
      if(!/[a-zA-Z]/.test(p.revision)){toast('请先写下你的英文内容。');break}
      p.final=p.revision;complete('write');render();focusPart('.saved-final');toast('已保存这篇作品。');break;
    }
    case 'portfolio':portfolio();break;
    case 'reopen':close();switchLesson(i);go('write');break;
    case 'redo-lesson':modal('重练听力',`<p>本次主旨题和三句听写会清空，保留已完成标记和错句本。</p>${button('restart-listen','redo','重新开始','primary wide')}`);break;
    case 'restart-listen':close();p.answers[0]=null;p.dict=['','',''];p.attempts=[0,0,0];p.track=p.step=0;checked=revealDict=false;StoryPlayer.pause(true);save();render(true);break;
    case 'mistakes':mistakes();break;
    case 'repeat-error':errorDrill(id);break;
    case 'error-play':Media.say(originals(byId(id)).en,b,state.learn.speed);break;
    case 'check-error':checkError(id);break;
    case 'methods':methods();break;
  }
}
function methods(){
  modal('练习方法与来源',`<div class="guide"><h3>听懂、表达、关注形式、练熟</h3>
  <p>课程把理解、表达、有意识地学语言和练流利度分散到听、说、读、写里。每天 15 分钟是一个可调整的起点。</p>
  <p>听力先听主旨，再定位语块并听写。口语用同一个故事逐轮缩短时间。读时先通读，再找支持答案的句子。写作先起草、核对，再修改。</p>
  <p>下面是课程设计参考，打开链接需要联网。</p>
  <ul>${[
    ['Paul Nation · The Four Strands','https://www.victoria.ac.nz/__data/assets/pdf_file/0019/1626121/2007-Four-strands.pdf'],
    ['British Council · 分阶段听力','https://www.teachingenglish.org.uk/professional-development/teachers/planning-lessons-and-courses/framework-planning-listening-skills'],
    ['de Jong 与 Perfetti · 限时重复表达','https://eric.ed.gov/?id=EJ928532'],
    ['British Council · 略读与查读','https://www.teachingenglish.org.uk/professional-development/teachers/teaching-knowledge-database/q-s/skimming'],
    ['British Council · 过程写作','https://www.teachingenglish.org.uk/professional-development/teachers/knowing-subject/approaches-process-writing'],
    ['Kim 与 Webb · 二语间隔练习综述','https://doi.org/10.1111/lang.12479'],
    ['ts-fsrs 5.4.2 · MIT · 复习调度','https://github.com/open-spaced-repetition/ts-fsrs'],
    ['jsdiff 9.0.0 · BSD 3-Clause · 文本对比','https://github.com/kpdecker/jsdiff']
  ].map(([name,url])=>`<li><a class="blue" target="_blank" rel="noopener noreferrer" href="${url}">${name}</a></li>`).join('')}</ul></div>`);
}
