/* Windows workspace. The installed web edition does not load this module. */
const Desktop=(()=>{
  let started=false,lastRaw='',stale=false,dirty=false,diskTimer,online=null,checking=false,issue='',recent='',lastProbe=0;
  let picked=null,recovered='',unavailable=false;
  let copying=false,backups=[],sample=0,example=0,exampleLesson=-1;
  const pref='chunkly.local.snapshots',skip=()=>{try{return localStorage.getItem(pref)==='off'}catch{return false}};
  const dataId=x=>'data-id="'+esc(x)+'"';
  const skill=()=>modes4[steps.indexOf(activeSkill())];
  function navItem(act,icon,name,id,hot=false,count=null){
    return button(act,icon,`<span>${name}</span>${count!==null?`<small>${count}</small>`:''}`,
      'dc-nav-item'+(hot?' here':''),(id?dataId(id):'')+(hot?' aria-current="page"':'')+' title="'+esc(name)+'"');
  }
  function status(){
    const healthy=online?.writing&&online?.speech;
    return `<span class="dc-dot ${healthy?'good':online===null?'checking':'down'}"></span>
      <span>${healthy?'本机 AI 就绪':online===null?'正在检查 AI':online?'AI 组件不全':'AI 未连接'}</span>${ico('right',14)}`;
  }
  function navigation(){
    return `${stale?button('desk-conflict','redo','当前窗口已暂停保存 · 查看解决方法','dc-warning'):''}<div class="dc-rail">
      <button type="button" class="brand" data-act="nav" data-id="desk" aria-label="拾句学习首页">${$('#logo').innerHTML}<strong>语翼</strong><b>英语</b></button>
      <div class="dc-sections">
        ${navItem('nav','desk','学习首页','desk',page==='desk')}
        ${navItem('wing-stats','target','四项能力')}
        <div class="dc-label">专项练习</div>
        ${steps.map((k,i)=>navItem('nav',modes4[i][1],modes4[i][0],k,k===activeSkill())).join('')}
        <div class="dc-label">学习资料</div>
        ${navItem('catalog','list','课程目录')}
        ${navItem('nav','books','语块库','library',page==='library')}
        ${navItem('desk-drills','target','纠错练习','',false,drills().length||null)}
        ${navItem('portfolio','pen','我的作品')}
        ${navItem('nav','plan','四周计划','plan',page==='plan')}
      </div>
      <div class="dc-bottom">
        ${button('desk-ai','',status(),'dc-state','title="本机 AI 运行状态"')}
        ${navItem('desk-backup','save','进度与备份')}
        ${navItem('desk-settings','help','工具与设置')}
        ${navItem('wing-feedback','bubble','意见箱')}
      </div></div>
      <div class="dc-compact"><button data-act="nav" data-id="desk" class="brand">${$('#logo').innerHTML}<strong>语翼</strong></button>
      <div>${steps.map((k,i)=>button('nav',modes4[i][1],'<span>'+modes4[i][0].slice(0,2)+'</span>',k===activeSkill()?'here':'',dataId(k)+' aria-label="'+modes4[i][0]+'"')).join('')}</div>
      <div class="dc-utilities">${button('desk-ai','',status(),'dc-state','title="本机 AI 运行状态"')}${ib('desk-settings','list','工具与设置')}</div></div>`;
  }
  function heading(){
    return title(skill()?.[0]||'本课练习',`<div class="dc-actions">${button('catalog','list','课程目录','link') }${button('new','add','收录语块','secondary')}</div>`,
      page==='listen'&&Wing.external()?'独立听力练习 · 单独记录':'第 '+no(unit().id)+' 课 · '+unit().title);
  }
  function hint(i,p=progress(),s=unit()){
    const count=focusIds(s).filter((n,j)=>p.attempts[j]&&Coach.compare(p.dict[j],s.lines[n].en).correct).length;
    if(i===0)return [p.listen?'回到精听':p.answers[0]===0?'继续听写':'盲听主旨',count+' / 3 句听写',+(p.answers[0]===0)+count,4];
    if(i===1){
      const lines=s.ids.reduce((n,id)=>n+todaysLines(state.entries[id]||{made:[],personal:[]}).length,0);
      return [p.voice?'再练发音':p.rounds.some(Boolean)?'继续复述':'换词跟读',p.voice?'上次 '+p.voice.score+' 分':lines?'今天造了 '+lines+' 句':'造句与复述',Math.min(3,lines)||p.rounds.filter(Boolean).length,3];
    }
    if(i===2){
      const n=p.answers.slice(1).filter(x=>x===0).length;
      return [p.read?'重读故事':p.readMs||n?'继续阅读':'通读故事',n+' / 2 题正确',n,2];
    }
    const words=Coach.words(p.editing?p.revision:p.draft).length;
    return [p.final?'回看作品':p.editing?'修改短文':words?'继续起草':'写一段话',words?'已写 '+words+' 词':'建议 25–60 词',p.editing?2:words?1:0,3];
  }
  function resume(){
    const d=day(),p=progress();
    const pick=d.screen||'listen',section=['score','talk','retell'].includes(pick)?'today':pick;
    if(steps.includes(section)&&!p[section])return pick;
    return steps.find(k=>!p[k])||'';
  }
  function week(){
    const days=[];
    for(let i=6;i>=0;i--){
      const time=new Date();time.setDate(time.getDate()-i);
      const date=M.stamp(time),d=state.days[date];
      days.push(`<div class="${!i?'dc-now':''}"><small>${i?'日一二三四五六'[time.getDay()]:'今'}</small><b class="${hasActivity(d)?'dc-did':''}" title="${date}">${hasActivity(d)?ico('check',15):time.getDate()}</b></div>`);
    }
    const complete=stories.filter(s=>numDone(state.learn.units[s.id])===4).length;
    return `<article class="card dc-week"><div class="flex"><h2>学习足迹</h2>${button('nav','','四周计划 '+ico('right',14),'link',dataId('plan'))}</div>
      <div class="dc-days">${days.join('')}</div><div class="dc-counts">
      <div><small>连续学习</small><b>${streak()} <small>天</small></b></div>
      <div><small>完成课程</small><b>${complete} <small>/ 30</small></b></div>
      <div><small>收藏语块</small><b>${state.favorites.length} <small>组</small></b></div></div></article>`;
  }
  function phrase(){
    if(exampleLesson!==unit().id){exampleLesson=unit().id;sample=example=0;picked=null}
    const c=byId(unit().ids[sample]),v=picked||M.samples(c)[example]||M.samples(c)[0];
    const english=c.en.split(/(\{[01]\})/).map(t=>{
      if(!/^\{[01]\}$/.test(t))return esc(t);
      const i=+t[1],selected=v.values[i];
      return button('desk-slot','',esc(selected.word),'dc-slot ink'+i,dataId(i)+' title="换一个词 · '+esc(c.slots[i].label)+'"');
    }).join('');
    return `<div class="flex"><h2>${ico('swap',19)}语块变一变</h2>
      <div class="dc-picker">${unit().ids.map((id,i)=>button('desk-sample','',String(i+1),i===sample?'on':'',dataId(i)+' aria-label="第 '+(i+1)+' 个语块"')).join('')}</div></div>
      <p class="dc-cue">${esc(c.cue)}</p>
      <div class="dc-phrase"><div lang="en">${english}</div>${say(v.en,'mini')}</div>
      <div class="dc-trans">${esc(v.zh)}</div>
      <div class="dc-apply">${button('desk-variant','shuffle','换个例句','link blue')}${button('desk-apply','mic','用这句练发音','link blue')}</div>`;
  }
  function dashboard(){
    const s=unit(),p=progress(),n=numDone(p),target=resume(),list=drills(),due=dueIds();
    const work=target?steps.indexOf(['retell','score','talk'].includes(target)?'today':target):-1;
    const again=target&&!!day().screen;
    const previous=Object.keys(state.days).sort().reverse().map(k=>[k,state.days[k]]).find(([date,d])=>{
      const a=state.learn.units[d.unit];
      return date<now&&d.unit!==s.id&&a&&numDone(a)!==4&&(numDone(a)||a.draft||a.memo||a.answers.some(v=>v!=null)||a.dict.some(Boolean)||a.rounds.some(Boolean));
    });
    return `<div class="dc-home">
    <header class="dc-title"><div><h1>今日学习</h1><span>${dateLabel(new Date())}</span></div>
      <div class="dc-actions"><span data-saved>${savingText()}</span>${button('new','add','收录语块','primary')}</div></header>
    <div class="dc-summary">
      <article class="card hero dc-main"><div class="art ${s.art}"></div>
        <div class="dc-main-text">
          ${button('catalog','books','第 '+no(s.id)+' 课 '+ico('down',14),'lesson-select')}<small>${n===4?'已完成':'已完成 '+n+' / 4 项'}</small>
          <h2>${esc(s.title)}</h2><p lang="en">${esc(s.name)}</p>
          <div class="dc-actions">${target?button(target==='listen'?'wing-go':'nav','play',(again?'继续':'开始')+({score:'发音评分',talk:'自由独白',retell:'限时复述'}[target]||modes4[work][0]),'primary',dataId(target)):
            button('next-unit','next',s.id===29?'浏览课程':'学习下一课','primary')}
            ${button('catalog','','换一课 '+ico('right',14),'link')}</div>
        </div>
      </article>
      ${week()}
    </div>
    <div class="dc-section"><h2>听说读写</h2><span>${n===4?'本课已完成，可随时回练':'本课还需约 '+modes4.reduce((m,r,i)=>m+(p[steps[i]]?0:r[3]),0)+' 分钟'}</span></div>
    <div class="dc-four">${steps.map((k,i)=>{
      const [label,icon,,minutes]=modes4[i],[task,desc,got,max]=hint(i),done=!!p[k];
      return button('nav','',`<div><i>${ico(icon,21)}</i><small>${done?'已完成':minutes+' 分钟'}</small></div><b>${label}${ico('right',16)}</b><span>${task} · ${desc}</span>
        <div class="dc-bar">${Array.from({length:max},(_,j)=>`<em class="${done||j<got?'fill':''}"></em>`).join('')}</div>`,'card dc-path path'+i,dataId(k));
    }).join('')}</div>
    ${Wing.panel()}
    <div class="dc-lower">
      <article class="card dc-practice" id="dc-practice">${phrase()}</article>
      <article class="card dc-follow"><div class="flex"><h2>回顾与巩固</h2>${button('desk-drills','','全部练习 '+ico('right',14),'link')}</div>
        ${follow('review','redo','语块回想',due.length?due.length+' 组到期':'用中文提示回想英文')}
        ${follow('mistakes','headset','听写错句',errorsList().length?errorsList().length+' 句需重听':'暂无错句')}
        ${follow('desk-drills','target','写作与发音',list.length?list.length+' 条建议待练':'查看练习方法')}
      </article>
    </div>
    ${previous?button('desk-previous','clock','接着练第 '+no(previous[1].unit)+' 课 · '+esc(stories[previous[1].unit].title)+' '+ico('right',16),'link blue',dataId(previous[1].unit)):''}
    </div>`;
  }
  function follow(act,icon,name,note,id){
    return button(act,icon,`<b>${name}</b><span>${note}</span>${ico('right',15)}`,'dc-line',id?dataId(id):'');
  }

  function savingText(){
    if(stale)return '进度有冲突';
    if(unavailable)return '浏览器未保存，请导出';
    if(issue)return issue;
    if(copying)return '正在备份…';
    if(recent&&!dirty&&!skip())return '已备份 · '+recent.slice(11,16);
    return '进度已在本机保存';
  }
  function read(){
    let raw;
    try{
      raw=localStorage.getItem(KEY);
      if(raw==null)return null;
      const value=JSON.parse(raw);
      if(validate(value))return value;
    }catch{if(raw==null){unavailable=true;return null}}
    // Keep the original bytes before letting begin() initialize a new record.
    recovered=KEY+'.unreadable.'+Date.now();
    try{localStorage.setItem(recovered,raw)}
    catch{unavailable=true;recovered=''}
    return null;
  }
  function paintStatus(){
    for(const el of $$('.dc-state'))el.innerHTML=status();
    for(const el of $$('[data-saved]'))el.textContent=savingText();
    const panel=$('#dc-ai-info');if(panel)panel.innerHTML=aiInfo();
  }
  async function probe(){
    if(checking)return;
    checking=true;lastProbe=Date.now();
    try{online=await Tutor.localStatus()}
    catch{online=false}
    finally{checking=false;paintStatus()}
    if(online&&dirty&&!skip())queue();
  }
  function aiInfo(){
    const renderModel=(key,icon,title,desc)=>`<div class="dc-model">${ico(icon,22)}<div><b>${title}</b><small>${desc}</small></div><span class="${online?.[key]?'up':''}">${online?.[key]?'可使用':online?'资源不全':'未连接'}</span></div>`;
    return `<p>${online?'本机服务已连接。首次使用模型时会稍等几秒。':'请双击桌面的「拾句 AI」或项目内的「启动拾句AI.cmd」，再检测连接。'}</p>
      ${renderModel('writing','pen','写作批改 · Qwen3','逐句定位、中文解释、改后复练')}
      ${renderModel('speech','mic','发音评分 · OpenGOP','逐词回听、音素定位、对比重读')}
      <div class="actions">${button('desk-check','redo','重新检测','secondary') }${button('ai-help','help','服务说明与退出','link blue')}</div>
      <p>写作和语音在本机处理。未启动 AI 时，课程、录音、写作自查和浏览器内保存仍可使用。</p>`;
  }
  function aiModal(){modal('本机 AI',`<div class="guide" id="dc-ai-info">${aiInfo()}</div>`);void probe()}
  function settings(){
    modal('工具与设置',`<div class="dc-options">
      ${follow('wing-profile','pen','学习档案','调整起点和目标')}
      ${follow('wing-plan','list','每日任务','安排顺序')}
      ${follow('wing-stats','target','四项能力','经验与复习')}
      ${follow('wing-tour','book','新手指引','第 '+Wing.guideVersion+' 版')}
      ${follow('wing-theme','sun','动画与节日','待机与预览')}
      ${follow('wing-feedback','bubble','GitHub 意见箱','预览后发布')}
      ${follow('desk-ai','target','本机 AI',online?'检查模型':'检测服务')}
      ${follow('desk-backup','save','进度与备份','保存与恢复')}
      ${follow('catalog','list','课程目录','30 课')}
      ${follow('nav','books','语块库','查看语块','library')}
      ${follow('desk-drills','target','纠错练习','写作与发音')}
      ${follow('portfolio','pen','我的作品','已保存的修改稿')}
      ${follow('nav','plan','四周计划','学习记录','plan')}
      ${follow('guide','help','使用指南','学习方法')}
      ${follow('portal-show','share','安装与分享','设备配对')}
      <p class="dc-keys">Alt + 0 回到首页　Alt + 1–4 切换听说读写<br>Ctrl + Enter 核对听写或批改作文</p>
    </div>`);
  }
  function queue(){
    clearTimeout(diskTimer);
    if(!stale&&!skip()&&online&&dirty&&!copying)diskTimer=setTimeout(()=>void snapshot(false),2400);
  }
  function unsaved(){
    unavailable=true;paintStatus();
  }
  function blocked(){
    if(!stale){stale=true;clearTimeout(diskTimer);header();paintStatus()}
    modal('另一个窗口已保存新进度',`<p>为避免互相覆盖，当前窗口已暂停保存。可以先导出本窗口内容，再载入最新进度。建议只保留一个拾句学习窗口。</p>
    <div class="actions">${button('export','download','导出本窗口','secondary')}${button('desk-reload','redo','载入最新进度','primary')}</div>`);
  }
  function canWrite(raw){
    if(stale||unavailable)return false;
    if(!started)return true;
    const live=localStorage.getItem(KEY);
    if(live!==lastRaw&&raw!==live){
      blocked();return false;
    }
    return true;
  }
  function saved(raw){
    if(!started||lastRaw===raw)return;
    lastRaw=raw;dirty=true;issue='';paintStatus();queue();
  }
  async function snapshot(manual){
    if(stale||copying||(!manual&&(!dirty||skip())))return false;
    if(!canWrite(JSON.stringify(state)))return false;
    const raw=JSON.stringify(state);
    copying=true;paintStatus();
    try{
      if(!validate(state))throw Error('请检查学习数据');
      const stored=await Tutor.localHistory('save',{progress:state,manual});
      if(!stored.time)throw Error('备份失败');
      recent=stored.time;dirty=raw!==JSON.stringify(state);issue='';
      if(manual)toast('已创建本机备份。');
      return true;
    }catch{
      issue='已存浏览器，备份未完成';
      if(manual)toast('请先启动最新版电脑服务，或选择导出文件。');
      return false;
    }finally{
      copying=false;paintStatus();
      if(dirty&&!issue)queue();
    }
  }
  async function fetchBackups(){
    const data=await Tutor.localHistory('list',{});
    if(!Array.isArray(data.items))throw Error('无法读取备份');
    backups=data.items;paintStatus();
    return backups;
  }
  async function archive(){
    modal('进度与备份',`<div class="guide dc-archive"><div class="flex"><b data-saved>${savingText()}</b>
      ${button('desk-auto','',skip()?'开启自动备份':'关闭自动备份','link blue')}</div>
      <p>练习会立即保存在浏览器。${skip()?'自动备份已关闭。':'本机服务连接时，停止编辑约 2 秒后会另外保存到项目的 .ai/progress 文件夹。'}备份包括作文、批改和练习记录。录音请在练习页单独下载。</p>
      <div class="actions">${button('desk-save','save','立即备份','primary',copying||stale?'disabled':'')}${button('export','download','导出文件','secondary')}${button('restore','upload','导入','link blue')}</div>
      <h3>历史版本</h3><div id="dc-history">正在读取…</div>
      <p>保留最近 3 次自动保存、最近 7 个有保存记录的日期各 1 份，以及最近 5 份手动备份。请妥善保管电脑上的备份文件。</p></div>`,'big');
    const dest=$('#dc-history');
    try{
      const list=await fetchBackups();
      if(dest.isConnected)dest.innerHTML=list.map((b,i)=>`<div class="dc-snapshot"><span>${esc(b.time)}</span><small>${b.manual?'手动':'自动'} · ${Math.ceil(b.size/1024)} KB</small>${button('desk-view','','查看','link blue',dataId(i))}</div>`).join('')||'目前还没有本机备份。';
    }catch{dest.textContent='请通过桌面的拾句 AI 启动新版服务。当前仍可导出和导入文件。'}
  }
  async function load(i,restore){
    if(stale||copying||Tutor.anyWriting()||Tutor.speechBusy()){toast('当前有练习或备份正在处理，请稍后再试。');return}
    const info=backups[i];if(!info)return;
    const id=info.id;
    const {progress:doc}=await Tutor.localHistory('load',{id});
    if(!validate(doc)||!doc.learn)throw Error('此备份不完整，已保留原有进度。');
    if(!restore){
      const units=Object.values(doc.learn.units);
      modal('恢复这个版本',`<div class="guide"><h3>${esc(info.time)}</h3><p>包含 ${units.filter(x=>numDone(x)).length} 课的完成记录、${units.filter(x=>x.final).length} 篇作品和 ${doc.favorites.length} 个收藏。</p>
      <p>将先备份当前进度，再恢复所选版本。现有录音不变。${Pair.paired()?'为避免覆盖其他设备的进度，将先解除配对。':''}</p>
      <div class="actions">${button('desk-backup','left','返回','secondary')}${button('desk-restore','redo','确认恢复','primary',dataId(i))}</div><p class="error"></p></div>`);return;
    }
    if(!await snapshot(true)||!canWrite(JSON.stringify(state)))throw Error('旧进度未能备份，已取消恢复。');
    if(Pair.paired())Pair.detach();
    state=doc;begin();close();go('desk');toast('已恢复，恢复前的进度也已保存。');
  }
  function start(){
    document.title='语翼英语 · LingoWing '+Wing.guideVersion;
    try{lastRaw=localStorage.getItem(KEY)}catch{unavailable=true}
    started=true;page='desk';render();
    if(recovered||unavailable){
      modal('检查学习进度',`<div class="guide"><p>${recovered?'原来的学习记录无法读取，已在浏览器中另存原始内容。可以从本机历史版本或导出文件恢复进度。':'浏览器未能保存进度。请检查可用空间和浏览器的存储权限。恢复存储后重新打开拾句。'}</p>
        ${button('desk-backup','save','进度与备份','primary')}</div>`);
    }
    void probe().then(async()=>{
      if(!online)return;
      try{
        const items=await fetchBackups();
        const hasWork=state.wing?.since||state.wing?.plan||state.wing?.notes||state.favorites.length||state.own.length||Object.values(state.days).some(hasActivity)||
          Object.keys(state.entries).length||Object.keys(state.talk).length||
          Object.values(state.learn.units).some(p=>p.draft||p.plan||p.memo||p.answers.some(a=>a!=null)||p.dict.some(Boolean)||p.rounds.some(Boolean)||p.readMs);
        if(hasWork&&!unavailable&&!skip()&&!stale){dirty=true;queue()}
        else if(items.length&&!hasWork&&!dlg.open)
          toast('电脑里已有备份，可以在「进度与备份」找回。');
      }catch{issue='请重启新版服务以启用备份';paintStatus()}
    });
    window.addEventListener('focus',()=>{if(Date.now()-lastProbe>30000)void probe()});
    window.addEventListener('storage',e=>{if((e.key===KEY||e.key===null)&&e.newValue!==lastRaw&&!stale)blocked()});
    Wing.startup();
    const layout=window.matchMedia('(min-width: 1120px)');
    layout.addEventListener?.('change',()=>placeFeedback(layout.matches));
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&online&&dirty)void snapshot(false)});
    setInterval(()=>{if(!document.hidden&&Date.now()-lastProbe>=60000)void probe()},60000);
  }
  function placeFeedback(wide){
    const side=$('.lesson-side'),edits=$('#ai-edits'),bar=$('.post-editor');
    if(!side||!edits||!bar)return;
    edits.classList.toggle('dc-edits',wide);
    if(wide)side.prepend(edits);
    else bar.after(edits);
  }
  function painted(){
    if(!started)return;
    document.body.dataset.page=page;
    Wing.ready();
    if(page==='desk')paintStatus();
    if(page==='write'&&$('#composition')){
      $('#composition').setAttribute('aria-keyshortcuts','Control+Enter');
      placeFeedback(window.matchMedia('(min-width: 1120px)').matches);
    }
  }
  function key(e){
    if(!started||e.isComposing||e.repeat)return false;
    if(e.key==='Enter'&&e.target.id==='dc-answer'){
      e.preventDefault();$('[data-act="desk-verify"]')?.click();return true;
    }
    if(dlg.open)return false;
    const idx=Number(e.key);
    if(e.altKey&&!e.ctrlKey&&!e.shiftKey&&Number.isInteger(idx)&&idx>=0&&idx<=4&&/^[0-4]$/.test(e.key)){
      e.preventDefault();go(['desk',...steps][idx]);return true;
    }
    if(e.ctrlKey&&e.key==='Enter'&&['composition','dictate'].includes(e.target.id)){
      e.preventDefault();$('[data-act="'+(e.target.id==='composition'?'ai-write':'check-dict')+'"]')?.click();return true;
    }
    return false;
  }

  // Trim unchanged words only. Keep the original offset for the actual edit.
  function changeSpan(x){
    const diff=Coach.rewrite(x.before,x.after),same=part=>part&&!part.added&&!part.removed;
    const left=same(diff[0])?diff[0].value.length:0;
    const right=diff.length>1&&same(diff.at(-1))?diff.at(-1).value.length:0;
    const delta=x.after.slice(left,x.after.length-right),old=x.before.slice(left,x.before.length-right);
    return {left,right,delta,old};
  }
  function exercise(a,i){
    const x=a.issues[i],{left,right,delta,old}=changeSpan(x),mini=/[a-z]/i.test(delta)&&delta.trim().length<90;
    const start=x.start+(mini?left:0),end=x.stop-(mini?right:0);
    const previous=a.base.slice(0,start).split(/[.!?\n]/).at(-1).slice(-105);
    const next=a.base.slice(end).match(/^[^.!?\n]*[.!?]?/)[0].slice(0,105);
    return {answer:mini?delta.trim():x.after.trim(),given:mini?old.trim():x.before.trim(),before:previous,after:next};
  }
  function drills(){
    const list=[];
    for(const [id,p] of Object.entries(state.learn?.units||{})){
      if(p.ai)for(const [i,x] of p.ai.issues.entries()){
        if(!x.practiced&&x.after.trim())list.push({id:+id,i,x});
      }
      if(p.voice?.word)list.push({id:+id,voice:p.voice});
    }
    return list;
  }
  function review(){
    const list=drills();
    modal('纠错练习',`<div class="guide dc-drills"><p>用自己的错句填空，再回到原句练习发音。这里保留各课最近一份批改和最近一次单句评分的待练内容。</p>
    ${list.length?list.map(({id,i,x,voice})=>`<button data-act="${voice?'desk-repeat':'desk-cloze'}" data-id="${id}" data-index="${i??0}">
      ${ico(voice?'mic':'pen',19)}<span><small>第 ${no(id)} 课 · ${voice?'跟读 '+esc(voice.word):esc(x.kind)}</small>
      <b lang="en">${esc(voice?voice.target:x.before)}</b></span>${ico('right',16)}</button>`).join(''):
      `<div class="dc-empty"><b>目前没有待练的错句</b><p>在写作页用 AI 批改一段英文，或在发音评分里录下自己的声音。</p>
        <div class="actions">${button('nav','pen','去写作','secondary',dataId('write'))}${button('nav','mic','去跟读','secondary',dataId('score'))}</div></div>`}
      ${button('mistakes','headset','听写错句本 · '+errorsList().length,'link blue wide')}</div>`,'big');
  }
  function cloze(id,i){
    const a=state.learn.units[id]?.ai,x=a?.issues[i];
    if(!x)return;
    const item=exercise(a,i);
    modal('换你改一次',`<div class="guide"><p>第 ${no(id)} 课 · ${esc(x.kind)}</p>
      <div class="example dc-fill" lang="en">${esc(item.before)}<b> ____ </b>${esc(item.after)}</div>
      <label class="field">${item.given?'原文写的是 “'+esc(item.given)+'”':'这里需要补什么？'}
      <input id="dc-answer" lang="en" autocomplete="off" spellcheck="false" maxlength="600" placeholder="填入更合适的写法，按 Enter 核对"></label>
      <div class="actions">${button('desk-verify','check','核对','primary',dataId(id)+' data-index="'+i+'"')}
        ${button('desk-hint','bulb','看提示','link blue',dataId(id)+' data-index="'+i+'"')}</div>
      <div id="dc-response" role="status"></div></div>`);
    $('#dc-answer').focus();
  }
  function verify(id,i,hintOnly){
    const a=state.learn.units[id]?.ai,x=a?.issues[i],el=$('#dc-answer'),out=$('#dc-response');
    if(!x||!el)return;
    const item=exercise(a,i);
    if(hintOnly){out.innerHTML=`<p>${esc(x.why)}</p><details><summary>查看参考写法</summary><p lang="en">${esc(item.answer)}</p></details>`;return}
    const norm=t=>t.trim().replace(/[’‘]/g,"'").replace(/\s+/g,' ');
    const ok=norm(el.value)===norm(item.answer);
    if(!ok){out.innerHTML=`<p>和参考写法有差异，再检查一下大小写、搭配和词形。</p><p>${esc(x.why)}</p><details><summary>查看参考写法</summary><p lang="en">${esc(item.answer)}</p></details>`;el.focus();return}
    x.practiced=true;Wing.check('repair');Wing.earn(3,10);save();
    const sentence=(item.before+' '+item.answer+' '+item.after).trim().replace(/\s+([,!?;.])/g,'$1').replace(/\s+/g,' ');
    out.innerHTML=`<div class="inline-good">${ico('check',16)}这次写对了。</div><p>${esc(x.why)}</p>
      <p lang="en">${esc(sentence)} ${say(sentence,'mini')}</p>${button('desk-drills','next','回到纠错练习','link blue')}`;
    if(page==='desk')render();else header();
  }
  function editingTools(a){
    return `<div class="dc-proof"><b>原稿定位</b><p lang="en">${a.issues.reduce((html,x,i)=>{
      const start=i?a.issues[i-1].stop:0;
      const {left,right,old}=changeSpan(x);
      return html+esc(a.base.slice(start,x.start))+esc(x.before.slice(0,left))+
        button('ai-locate','',esc(old||'＋'),x.accept?'accepted':'',dataId(i)+' title="定位到第 '+(i+1)+' 处"')+
        esc(x.before.slice(x.before.length-right));
    },'')+esc(a.base.slice(a.issues.at(-1).stop))}</p></div>`;
  }
  function tryButton(x,i){
    if(!x.after.trim())return '';
    return button('desk-cloze','pen',x.practiced?'再练一次':'自己改一次','link blue',dataId(unit().id)+' data-index="'+i+'"');
  }
  function weakest(r){
    return r.words.map((w,i)=>{
      const ph=w.phones.slice().sort((x,y)=>Number(y.missed)-Number(x.missed)||x.score-y.score)[0];
      const value=w.unclear||ph?.missed?0:Math.min(w.score,ph?.score??100);
      return {w,ph,i,value};
    }).sort((a,b)=>a.value-b.value)[0];
  }
  function advice(r,previous){
    if(!r.target||!r.words.length)return '';
    const {w,ph,i,value}=weakest(r),old=previous?.[i];
    const diff=old?.word===w.word?w.score-old.score:null;
    const task=w.unclear?'先确认这个词有没有漏读。把前后两个词一起放慢再读。':
      value<80&&ph?`注意${esc(ph.pos)}的 /${esc(ph.ipa)}/。${esc(ph.cue)}`:
      value<80?'先听示范，再把这个词和后一个词连起来读。':'逐词表现较稳。下一遍试着让重读词更清晰，停顿更自然。';
    return `<article class="dc-sound-tip"><div class="flex"><b>${value<80?'先练这个词':'再读一遍'}　<button class="link blue" data-act="ai-word" data-id="${i}" lang="en">${esc(w.word)} ${ico('right',14)}</button></b>
      ${diff==null?'':`<span>这个词比上次${diff===0?'持平':(diff>0?'高 ':'低 ')+Math.abs(diff)+' 分'}</span>`}</div>
      <p>${task}</p><div class="actions">${say(w.word,'mini')}${button('ai-slice','headset','回听这个词','link blue','data-start="'+w.start+'" data-end="'+w.end+'"')}
        ${button('ai-again','mic','回到录音区','link blue')}</div></article>`;
  }
  function pickSlot(i){
    const c=byId(unit().ids[sample]),v=picked||M.samples(c)[example],opts=c.slots[i].options,slots=v.values.slice();
    slots[i]=opts[(opts.findIndex(o=>o.word===slots[i].word)+1)%opts.length];
    picked={...M.sentence(c,slots),values:slots};
  }
  async function action(b){
    const {act,id,index}=b.dataset,i=Number(id),j=Number(index);
    switch(act){
      case 'desk-ai':aiModal();break;
      case 'desk-conflict':blocked();break;
      case 'desk-check':await probe();break;
      case 'desk-settings':settings();break;
      case 'desk-drills':review();break;
      case 'desk-cloze':cloze(i,j);break;
      case 'desk-hint':case 'desk-verify':verify(i,j,act==='desk-hint');break;
      case 'desk-repeat':{
        const line=progress(i).voice?.target;
        if(!line)break;
        close();if(unit().id!==i)switchLesson(i);Tutor.practice(line);break;
      }
      case 'desk-previous':{
        const last=Object.keys(state.days).sort().reverse().map(d=>state.days[d]).find(d=>d.unit===i);
        const to=last?.screen;
        switchLesson(i);
        if([...steps,'retell','score','talk'].includes(to))go(to);
        break;
      }
      case 'desk-sample':case 'desk-variant':case 'desk-slot':{
        Media.stop(true);
        if(act==='desk-sample'){sample=i;example=0;picked=null}
        else if(act==='desk-slot')pickSlot(i);
        else{example=(example+1)%M.samples(byId(unit().ids[sample])).length;picked=null}
        $('#dc-practice').innerHTML=phrase();break;
      }
      case 'desk-apply':{
        const c=byId(unit().ids[sample]),v=picked||M.samples(c)[example];
        select(c.id);values=v.values.slice();markValue();
        Tutor.action({dataset:{act:'ai-try',id:'variant'}});break;
      }
      case 'desk-dictate':{
        Wing.setSource('course');
        const p=progress();p.step=1;p.track=i;go('listen');
        StoryPlayer.play(focusIds(unit())[i],true);$('#dictate').focus();break;
      }
      case 'desk-reload':location.reload();break;
      case 'desk-auto':localStorage.setItem(pref,skip()?'on':'off');queue();await archive();break;
      case 'desk-save':b.disabled=true;await snapshot(true);await archive();break;
      case 'desk-backup':await archive();break;
      case 'desk-view':case 'desk-restore':await load(i,act==='desk-restore');break;
    }
  }
  return {navigation,heading,dashboard,action,start,painted,read,canWrite,saved,unsaved,key,probe,changeSpan,exercise,tryButton,editingTools,advice,weakest,drills,resume};
})();
