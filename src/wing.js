/* Desktop learning plans. All dates are local calendar dates. */
const Wing=(()=>{
  const stages=['零基础','刚学会字母和简单单词','小学阶段','初中阶段','高中阶段','大学基础 / 四级','大学进阶 / 六级','研究生 / 海外学习','职场使用者','熟练使用者','其他 / 不确定'];
  const goals=['日常交流','校园学习','考试备考','工作沟通','旅行与留学','均衡提升'];
  const levels=['起步','入门','基础','进阶','熟练','拓展'],skills=['听力','口语','阅读','写作'];
  const base=[0,0,1,1,2,2,3,3,2,4,1],minutes=[5,10,15,25,40];
  const ids=['review','listen','read','today','write','real','exam','retell','score','talk','mistakes','repair','recall'];
  const names=['回想语块','盲听与听写','读懂故事','换词跟读','短文与改稿','真人会话','考试听力','限时复述','发音评分','自由独白','听写错句','写作与发音纠错','专项复测'];
  const times=[2,3,3,4,5,4,8,3,2,10,2,3,2];
  const label=k=>names[ids.indexOf(k)],minute=k=>times[ids.indexOf(k)]||0;
  const pick=(k,i)=>' data-'+k+'="'+i+'"';
  const btn=(a,t,id='',css='secondary',icon='')=>button('wing-'+a,icon,t,css,pick('id',esc(id)));
  const selectBox=(id,label,options,selected)=>`<label class="field">${label}<select id="w-${id}">${options.map((v,i)=>`<option value="${i}" ${selected===i?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`;
  const conf=()=>state.wing||{stage:10,goal:5,time:2,initial:[0,0,0,0],events:{},mute:false,idle:2};
  const ensure=()=>state.wing??=conf();
  const dayKey=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(M.dayNo(s));
  const task=t=>typeof t==='string'&&(ids.includes(t)||/^user:.{1,60}$/.test(t));
  const validDay=d=>!!d&&(d.wingPlan===undefined||Array.isArray(d.wingPlan)&&d.wingPlan.every(t=>ids.includes(t)))&&
    (d.wingDone===undefined||Array.isArray(d.wingDone)&&d.wingDone.every(task));
  function valid(w){
    if(w===undefined)return true;
    const ix=(n,len)=>Number.isInteger(n)&&n>=0&&n<len;
    return !!w&&ix(w.stage,stages.length)&&ix(w.goal,goals.length)&&ix(w.time,minutes.length)&&
      Array.isArray(w.initial)&&w.initial.length===4&&w.initial.every(n=>ix(n,5))&&w.events&&typeof w.events==='object'&&!Array.isArray(w.events)&&
      Object.entries(w.events).every(([d,row])=>dayKey(d)&&Array.isArray(row)&&row.length===4&&row.every(n=>ix(n,21)))&&
      (w.since===undefined||dayKey(w.since))&&(w.idle===undefined||ix(w.idle,5))&&
      (w.exam===undefined||ix(w.exam,exams.length))&&(w.real===undefined||ix(w.real,live.length))&&
      (w.notes===undefined||w.notes&&typeof w.notes==='object'&&!Array.isArray(w.notes)&&Object.entries(w.notes).every(([id,v])=>/^(real\d|exam[0-3])$/.test(id)&&typeof v==='string'&&v.length<=1600))&&
      (w.plan==null||Array.isArray(w.plan)&&w.plan.length<=25&&w.plan.every(task)&&new Set(w.plan).size===w.plan.length);
  }
  function earn(i,n){
    const row=ensure().events[now]??=[0,0,0,0];
    row[i]=Math.max(row[i],Math.min(20,Math.max(1,Math.round(n)))); // strongest evidence per skill per day
  }
  function completed(key){
    const i=steps.indexOf(key),p=progress();
    if(i===0)earn(0,p.attempts.every(a=>a===1)?18:12);
    if(i===1&&p.voice?.date===now){check('score');check('recall')}
    if(i===1&&page==='retell'&&p.rounds.every(Boolean))check('retell');
    if(i===1)earn(1,p.voice?.date===now?Math.min(20,Math.round(p.voice.score/5)):12);
    if(i===2)earn(2,p.memo.trim()?18:12);
    if(i===3)earn(3,Coach.words(p.final).length>=25?16:6);
  }
  function meter(i,asOf=now){
    const w=conf(),events=new Map(),num=M.dayNo(asOf);
    for(const [d,x] of Object.entries(state.days))if(x.work?.includes(steps[i]))events.set(d,12);
    for(const [d,row] of Object.entries(w.events))if(row[i])events.set(d,row[i]);
    const seed=w.initial[i]*100;
    let score=seed,last=w.since||state.start,loss=0,total=0;
    const age=d=>Math.max(0,M.dayNo(d)-M.dayNo(last));
    const decay=d=>{
      const days=Math.max(0,age(d)-7);
      const delta=Math.round(Math.max(0,score-seed*.65)*(1-Math.pow(.985,days)));
      score-=delta;loss+=delta;
    };
    for(const [d,n] of [...events].sort(([a],[b])=>a.localeCompare(b))){
      if(M.dayNo(d)>num)continue;
      decay(d);score+=n;total+=n;if(d>last)last=d;
    }
    decay(asOf);
    const rank=Math.min(5,Math.floor(score/100));
    return {score,rank,level:levels[rank],loss,total,days:age(asOf),last,fill:rank===5?100:score%100};
  }
  const meters=()=>steps.map((_,i)=>meter(i));
  function focus(){
    const m=meters();
    return [0,1,2,3].sort((i,j)=>(m[j].days>=7)-(m[i].days>=7)||m[i].score-m[j].score||m[j].days-m[i].days)[0];
  }
  function suggest(){
    const {stage,goal,time,initial}=conf(),limit=minutes[time],list=[];
    const simple=base[stage]===0||stage===2;
    const add=k=>{if(!list.includes(k)&&list.reduce((s,x)=>s+minute(x),0)+minute(k)<=limit)list.push(k)};
    if(dueIds().length)add('review');
    const weak=focus(),over=meter(weak).days>=7;
    if(over)add('recall');
    if(errorsList().length)add('mistakes');
    if(goal===2)add('exam');
    if([0,3,4].includes(goal)&&!simple)add('real');
    if(!over&&(Math.max(...initial)>Math.min(...initial)||meter(weak).score<Math.max(...meters().map(m=>m.score))))add(steps[weak]);
    const path=simple?['listen','today','read','review','write','score']:goal===2?['listen','read','write','today','retell']:goal===1?['read','listen','today','write','retell']:['listen','read','today','write','retell'];
    if(goal===3&&!simple)add('write');
    if(goal===4&&!simple)add('today');
    if(base[stage]>=3&&limit>=25)add('retell');
    if(Desktop.drills().length)add('repair');
    for(const k of [...path,'score','review','talk','real']){
      if(k==='review'&&!dueIds().length&&!unit().ids.some(id=>!state.learn.cards[id]))continue;
      add(k);
    }
    return list.sort((a,b)=>['review','recall','mistakes','listen','real','exam','read','today','score','retell','write','repair','talk'].indexOf(a)-['review','recall','mistakes','listen','real','exam','read','today','score','retell','write','repair','talk'].indexOf(b));
  }
  function plan(){
    return conf().plan||(Array.isArray(day().wingPlan)&&day().wingPlan.every(k=>ids.includes(k))?day().wingPlan:suggest());
  }
  function doneTask(k){
    return (day().wingDone||[]).includes(k)||day().work?.includes(k)||k==='review'&&day().reviewed?.length>0||
      k==='score'&&progress().voice?.date===now||k==='retell'&&progress().rounds.every(Boolean)&&progress().today===now;
  }
  function check(k){
    const a=day().wingDone??=[];
    if(!a.includes(k))a.push(k);
  }
  const name=k=>k.startsWith('user:')?k.slice(5):label(k);
  const total=p=>p.reduce((n,k)=>n+minute(k),0);
  function panel(){
    const list=plan(),n=list.filter(doneTask).length,next=list.find(k=>!doneTask(k)),m=meters();
    return `<div class="wg-grid">
      <section class="card wg-plan"><div class="flex"><h2>每日任务 <small>${n} / ${list.length}</small></h2>${btn('plan','调整任务','','link blue','list')}</div>
      <div class="wg-tasks">${list.map(k=>btn('do',`<b>${doneTask(k)?ico('check',14):list.indexOf(k)+1}</b>${esc(name(k))}`,k,doneTask(k)?'passed':k===next?'current':'')).join('')||'今天留给自由练习。'}</div>
      <div class="flex"><span>${conf().plan?'自定计划':goals[conf().goal]} · ${total(list)?'约 '+total(list)+' 分钟':'自主计时'}${list.some(k=>k.startsWith('user:'))&&total(list)?' ＋ 自选':''}</span>${next?btn('do','开始下一项 '+ico('right',14),next,'link blue'):btn('plan',n?'今日已完成':'添加任务','','link blue')}</div></section>
      <section class="card wg-stats"><div class="flex"><h2>四项能力</h2>${btn('stats','查看详情 '+ico('right',14),'','link blue')}</div>
      ${m.map((a,i)=>btn('stats',`${skills[i]}<span><i style="width:${Math.min(a.score/5,100)}%"></i></span><b>${a.level}</b>`,i,'wg-row path'+i)).join('')}</section></div>`;
  }
  let editing=[];
  function editPlan(){
    modal('调整每日任务',`<div class="wg-box"><p>勾选、添加或调整顺序。保存后每天沿用，完成情况每天重新计算。自定义任务手动勾选，不增加能力经验。</p>
      <div class="wg-queue">${editing.map((k,i)=>`<div>${btn('tick',esc(name(k)),i,doneTask(k)?'link good':'link',doneTask(k)?'check':'clock')}<small>${minute(k)?minute(k)+' 分钟':'自选'}</small>
      ${i?btn('up','上移',i,'link blue'):''}${btn('remove','移除',i,'link')}</div>`).join('')}</div>
      <div class="wg-add"><input aria-label="自定义任务" id="w-custom" maxlength="60" placeholder="例如，跟同事用英语聊午餐">${btn('add','添加')}</div>
      <div class="wg-chips">${ids.filter(k=>!editing.includes(k)).map(k=>btn('add','＋ '+label(k),k,'')).join('')}</div>
      <p class="error"></p><div class="actions">${btn('keep','保存计划 · '+total(editing)+' 分钟','','primary') }${btn('smart','恢复每日推荐','','link blue')}</div></div>`,'big');
  }
  function stats(){
    const w=conf();
    modal('四项能力与复习',`<div class="wg-box"><p>${w.since?stages[w.stage]+' · '+goals[w.goal]:'未设起点'}　${btn('profile','调整学习档案','','link blue')}</p>
      <div class="wg-cards">${meters().map((a,i)=>`<section class="path${i}"><div class="flex"><b>${skills[i]} · ${a.level}</b><strong>${a.score} XP</strong></div>
      <progress value="${a.fill}" max="100"></progress>
      <small>自评 ${w.initial[i]*100} ＋ 练习 ${a.total} − 遗忘 ${a.loss}</small><p>${a.days>=7?'已隔 '+a.days+' 天，建议复习':a.rank>=5?'进入拓展练习':'距下一级还有 '+(100-a.fill)+' XP'}</p>
      ${btn('test',i===1?'跟读评分':'专项复测',i,'link blue')} ${btn('go','去练习',steps[i],'link')}</section>`).join('')}</div>
      <p>这是应用内练习等级，无法换算为考试成绩。每 100 XP 提升一级，起点来自四项自评。每项每天只取最高一次练习经验，最高 20 XP。手动打卡不计分。</p>
      <details><summary>怎么算遗忘和复习？</summary><p>每项单独计算。连续 7 天未练后，超过自评起点 65% 的经验每天减少 1.5%，可能降级。完成任务或复测可重新积累经验。历史作品和完成记录始终保留。这个规则用于提醒复习，不能测量实际遗忘程度。</p></details>
      <div class="actions">${btn('do','回想语块 · '+dueIds().length+' 组到期','review','primary')}${button('due-list','plan','复习安排','link blue')}</div></div>`,'big');
  }
  let quiz,round=0;
  function question(i,seed){
    const chunks=unit().ids.map(byId),c=chunks[seed%chunks.length],pool=M.variants(c);
    const sample=pool[Math.floor(seed/chunks.length)%pool.length];
    if(i===3){
      const slot=seed%c.slots.length,answer=sample.values[slot];
      return [sample.zh,M.fill(c.en,sample.values.map((v,j)=>j===slot?'____':v.word)),answer.word,slot,sample.en];
    }
    const choices=[...new Set([...pool,...chunks.flatMap(M.variants)].map(v=>v.zh))].filter(s=>s&&s!==sample.zh);
    const at=(Math.floor(seed/5)+seed)%3,answers=choices.slice(0,2);
    answers.splice(at,0,sample.zh);
    return [sample.en,i===0?'听这句课程示范音，选出它的意思。':'留意可替换的部分，选出最贴切的意思。',answers,at,sample.en];
  }
  function test(i){
    if(i===1){close();go('score');return}
    const q=question(i,M.dayNo(now)+unit().id+i+round++);
    quiz={i,q,answered:false};
    modal(skills[i]+'复测',`<div class="wg-box"><div class="example">${i===0?button('say','audio','播放题目','secondary','data-text="'+esc(q[0])+'"'):esc(q[0])}</div>
      <h3>${q[1]}</h3>${i===3?'<input id="w-answer" aria-label="填写英文"><div class="actions">'+btn('answer','核对','','primary')+'</div>':q[2].map((s,j)=>btn('answer',s,j,'secondary wide')).join('')}
      <p id="w-result" role="status"></p></div>`);
  }
  function answer(id){
    const {q,i}=quiz;if(quiz.answered)return;
    const right=i===3?Coach.normal($('#w-answer').value)===Coach.normal(q[2]):+id===q[3];
    quiz.answered=true;
    if(right){earn(i,20);check('recall');save();if(page==='desk')render()}
    dlg.querySelectorAll('[data-act="wing-answer"],#w-answer').forEach(el=>el.disabled=true);
    $('#w-result').innerHTML=(right?'答对了，今日该项取最高 20 XP。':'本次不加分。对照例句再试一道。')+`<br>${esc(q[4])}<br>${esc(i===3?q[0]:q[2][q[3]])}<br>${btn('test','再练一题',i,'link blue')} ${btn('stats','查看能力','','link blue')}`;
  }

  function profile(){
    const w=conf();
    modal('找到你的起点',`<div class="wg-box"><p>仅保存在本机。阶段用来推荐任务，不代表实际能力。可以随时调整。</p>
      <div class="wg-fields">${selectBox('stage','目前阶段',stages,w.stage)}${selectBox('goal','主要目标',goals,w.goal)}${selectBox('time','每天可用时间',minutes.map(n=>n+' 分钟'),w.time)}</div>
      <h3>四项分别估一估</h3><div class="wg-fields halves">${skills.map((s,i)=>selectBox('base'+i,s,['按所选阶段建议',...['刚开始','能抓住关键词','能理解短对话','能听懂常速对话','能跟上长讲座'].map((a,j)=>[a,['刚开始','能说单词','能简单问答','能讲经历','能讨论复杂话题'][j],['刚开始','能认单词','能读短文','能读长篇报道','能读专业文章'][j],['刚开始','能写单词','能写短消息','能写完整邮件','能写论述文章'][j]][i])],w.since?w.initial[i]+1:0)).join('')}</div>
      <p>更改起点会重算等级，保留你之前的练习。可以在「四项能力」做复测，或在口语页用真实录音评分。</p>
      <div class="actions">${btn('submit','生成学习安排','','primary')}${btn('later','稍后设置','','link')}</div></div>`,'big');
  }
  function submit(){
    const val=k=>+$('#w-'+k).value,w=ensure();
    w.stage=val('stage');w.goal=val('goal');w.time=val('time');w.since??=now;
    w.initial=steps.map((_,i)=>val('base'+i)?val('base'+i)-1:base[w.stage]);
    w.real??=w.initial[0]<2?0:w.initial[0]===2?3:6;
    w.exam??=w.initial[0]>=3?2:0;
    day().wingPlan=suggest();
    if(!progress().attempts.some(Boolean))state.learn.speed=base[w.stage]<2?.8:1;
    save();render();tour(0);
    if(w.plan)toast('已保留自定计划。想按新档案学习，可在调整任务中恢复每日推荐。');
  }
  // Increment when a new desktop release adds or changes a learning route.
  const guideVersion='6.0';
  const guideRevision=guideVersion+'-'+GUIDE_ID;
  const chapters=[
    ['每天从首页开始','plan','今日安排',()=>`按照你的目标和时间，推荐先练「${plan().map(name).map(esc).join(' → ')}」。在每日任务里可以调整顺序、删减或补充自己的任务。`,'plan'],
    ['先听大意，再听细节','headset','听力精练',()=> '在听力页切换三种音源。课程故事可盲听、逐句听写。真人会话先听人物意图，考试样题先看问题。按 Ctrl + Enter 核对听写，错句会进入错句本。','listen'],
    ['用原文找依据','book','阅读理解',()=> '通读后回答两题。点「标出语块」看固定部分和可替换处，遇到没听懂的句子点「听写这句」。用自己的话写一行概括。','read'],
    ['把一句话变成三句','mic','口语表达',()=> '点首页彩色词块，从 It’s on me. 换到 Drinks are on me. 和 Dinner’s on the company.。跟读后录一句，评分时点音标慢听。再用限时复述或自由独白说出来。','today'],
    ['写完再改一次','pen','写作训练',()=> '用本课语块起草短文。可快速自查，或启动本机 AI 后按 Ctrl + Enter 批改。逐条决定是否采纳，点「自己改一次」复练，最后保存到作品集。','write'],
    ['复习与保存','target','四项能力',()=> '用能力页寻找最久没练的一项，做一次复测。语块回想按难度安排下次复习。语块库可收录自己的表达。进度与备份能恢复历史版本，重要录音请另行下载。工具与设置里可重看本教程、预览节日或提交反馈。','stats']
  ];
  function tour(i=0){
    const [title,icon,route,text]=chapters[i];
    modal(Edition.name+' · 使用指引 '+guideVersion,`<div class="wg-box"><small>第 ${i+1} 步 / ${chapters.length}　${route}</small><progress class="wg-progress" value="${i+1}" max="${chapters.length}"></progress>
      <h2>${ico(icon,24)} ${title}</h2><p>${text()}</p>
      <div class="actions">${i?btn('tour','上一步',i-1,'link'):''}${btn('tour',i===chapters.length-1?'完成指引':'下一步',i+1,'primary')}${btn('visit','去'+route,i,'link blue')}${btn('later','跳过','','link')}</div></div>`);
    if(i===0&&ensure().tutorial!==guideRevision){ensure().tutorial=guideRevision;save()}
  }
  function feedback(){
    modal('GitHub 意见箱',`<div class="wg-box"><p>写下使用场景、复现步骤或希望改善的体验。人和协作 AI 都可以使用同一份模板。</p>
      ${selectBox('type','类型',['问题报告','功能建议','课程纠错','AI 协作建议'],0)}
      <label class="field">标题<input id="w-title" maxlength="85" placeholder="一句话描述"></label>
      <label class="field">内容<textarea id="w-detail" rows="5" maxlength="550" placeholder="在哪个页面？做了什么？实际和预期分别是什么？"></textarea></label>
      <p>仓库公开。请勿包含姓名、联系方式、录音、作文或配对码。点击后标题和内容会传给 GitHub 预填，登录并确认发布后才会创建公开议题。</p>
      <p class="error"></p><div class="actions">${btn('issue','前往 GitHub 预览','','primary')}<a class="link blue" href="${Edition.repo}/issues" target="_blank" rel="noopener noreferrer">查看已有意见</a></div></div>`);
  }
  function issueUrl(type,title,detail){
    return Edition.repo+'/issues/new?'+new URLSearchParams({title:'['+type+'] '+title,body:Edition.name+' '+Edition.version+' · Windows\n\n'+detail});
  }
  function visit(k){
    if(dlg.open)close();
    if(k==='plan'){editing=plan().slice();editPlan()}
    else if(k==='stats')stats();
    else if(k==='review')startReview();
    else if(k==='recall')test(focus());
    else if(k==='repair')Desktop.action({dataset:{act:'desk-drills'}});
    else if(k==='mistakes')mistakes();
    else if(k==='exam'||k==='real'){audioMode=k;go('listen')}
    else if(k.startsWith('user:')){
      modal('自定任务',`<div class="wg-box"><h2>${esc(name(k))}</h2>${btn('finish',doneTask(k)?'取消完成':'我已完成',k,'primary')}</div>`);
    }else{
      if(k==='listen')audioMode='course';
      go(k);
    }
  }
  function actions(b){
    const a=b.dataset.act.slice(5),id=b.dataset.id,i=Number(id);
    switch(a){
      case 'profile':profile();break;
      case 'submit':submit();break;
      case 'later':ensure().tutorial=guideRevision;save();close();break;
      case 'visit':visit(chapters[i][4]);break;
      case 'tour':if(i>=chapters.length){close();go('desk')}else tour(i);break;
      case 'stats':stats();break;
      case 'answer':answer(id);break;
      case 'test':test(i);break;
      case 'go':case 'do':visit(id);break;
      case 'plan':editing=plan().slice();editPlan();break;
      case 'tick':case 'finish':{
        const k=a==='finish'?id:editing[i];
        if(!plan().includes(k)){toast('先保存计划，再勾选任务。');break}
        if(day().wingDone?.includes(k))day().wingDone=day().wingDone.filter(t=>t!==k);
        else if(doneTask(k)){toast('练习已自动完成，保留实际记录。');break}
        else check(k);
        save();render();if(a==='tick')editPlan();else close();break;
      }
      case 'up':[editing[i-1],editing[i]]=[editing[i],editing[i-1]];editPlan();break;
      case 'remove':editing.splice(i,1);editPlan();break;
      case 'add':{
        const k=id||'user:'+$('#w-custom').value.trim();
        if(k==='user:'||editing.includes(k)||editing.length>=25)throw Error('请输入不同的任务，最多 25 项。');
        editing.push(k);editPlan();break;
      }
      case 'smart':case 'keep':{
        const w=ensure();if(a==='smart')delete w.plan;else w.plan=editing.slice();
        day().wingPlan=suggest();save();close();go('desk');break;
      }
      case 'feedback':feedback();break;
      case 'issue':{
        const t=$('#w-title').value.trim(),d=$('#w-detail').value.trim(),s=$('#w-type');
        if(!t||!d)throw Error('请填写标题和内容。');
        window.open(issueUrl(s.selectedOptions[0].text,t,d),'_blank','noopener,noreferrer');break;
      }
      default:other(a,id,i,b);
    }
  }

  const live=[
    ['A1 · 初次见面','A1-01-AimeeTodd-Intros-BeVerb','A1-01-Be-Verbs-Aimee-Todd-Introductions','从对话里记下一个介绍自己的说法。'],
    ['A1 · 颜色','A1-02-MegTodd-Colors','A1-02-Be-Verbs-Meg-Todd-Colors','找出两种颜色，换成你喜欢的颜色。'],
    ['A1 · 兴趣偏好','A1-03-NatTodd-Farorites','A1-03-Likes-Natalie-Todd-Farorites','听清喜欢的事物，试着接一句追问。'],
    ['A2 · 怎样省钱','A2-01-AbidemiTodd-SavingMoney','A2-01-Present-Simple-Abidemi-Saving-Money','记下一个习惯，再说说你的方法。'],
    ['A2 · 家人近况','A2-03-PresentContinuous-DanielHanna-Everyone','A2-03-Present-Continuous-Hana-Daniel-Family','谁在做什么？试着把人物换成你的家人。'],
    ['A2 · 假日安排','A2-04-Will-Holiday-Plans','A2-04-Future-Will-Sarah-Holidays','听听如何用 will 描述安排。'],
    ['B1 · 学习语言','B1-01-Do-Emphasis-Sarah-Languages','B1-01-Do-Emphasis','留意对方用什么方式强调自己的看法。'],
    ['B1 · 教学工作','B1-02-Causative-Verbs-Sarah-Teaching-Job','B1-02-Causative-Verbs','找一个表达请别人做事的句型。'],
    ['B1 · 农场生活','B1-03-Used-To-Rachel-Farm','B1-03-Used-To','过去的习惯和现在有什么不同？'],
    ['B1 · 情人节回忆','B1-04-Would-Mel-Valentines-Day','B1-04-Would-Past','复述一个过去常做的动作。']
  ].map(([name,m,p,task])=>[name,'https://elllo.org/Audio/AGTK/'+m+'.mp3','https://elllo.org/english/grammar/'+p+'.htm',task]);
  const exams=[
    ['A2 Key','707994-a2-key','key'],['A2 Key for Schools','506891-a2-key-for-schools','key'],
    ['B1 Preliminary','505234-b1-preliminary','preliminary'],['B1 Preliminary for Schools','709695-b1-preliminary-for-schools','preliminary']
  ].map(([name,m,p])=>[name,'https://www.cambridgeenglish.org/Images/'+m+'-handbook-for-teachers-listening-audio-files.mp3','https://www.cambridgeenglish.org/exams-and-tests/'+p+'/preparation/','先到官方页面打开对应样题，按录音指示完成一节，记录时间、地点和数字等易混信息。']);
  let audioMode='course',localUrl='',lastPlayer=null;
  function setSource(mode){audioMode=mode}
  const tabs=()=>`<div class="wg-tabs">${['course','real','exam'].map((k,i)=>btn('source',['课程精听','真人会话','考试听力'][i],k,k===audioMode?'here':'')).join('')}</div>`;
  const shelf=()=>audioMode==='exam'?exams:live;
  const chosen=()=>Math.min(shelf().length-1,Math.max(0,Math.floor(Number(conf()[audioMode])||0)));
  const noteKey=()=>audioMode+chosen();
  function audio(){
    const type=audioMode==='exam',item=shelf()[chosen()];
    return deck(`<div class="wg-audio ${type?'exam':''}"><small>${type?'CAMBRIDGE ENGLISH  /  LISTENING':'ELLLO  /  CONVERSATIONS'}</small>
      <h2>${item[0]}</h2><p>${type?'剑桥英语官方样题 · 原速训练':'分级真人录音 · 听懂对话并接话'}</p></div>
      <div class="skill-pad wg-box">${selectBox('track',type?'选择考试样题':'选择情境',shelf().map(x=>x[0]),chosen())}
      <p>${item[3]}</p><audio id="w-player" controls preload="none" aria-label="${item[0]}"></audio>
      <div id="w-audio-note" role="status">点击播放时连接 ${type?'Cambridge English':'ELLLO'}。网络不稳定时可使用本地录音。</div>
      <div class="flex"><a class="link blue" href="${item[2]}" target="_blank" rel="noreferrer">${type?'官方试题与答案':'原站文本和练习'} ↗</a>
      ${btn('file',type?'选用自己的考试原声':'选用自己的对话录音','','link blue','upload')}<input hidden id="w-file" type="file" accept="audio/*"></div>
      <label class="field">${type?'作答与错因':'听到的语块和我的回应'}<textarea id="w-notes" maxlength="1600" rows="4" placeholder="${type?'记录题号和答案，对照后写下易错点。':'记下整句，再换一个人或动作说一遍。'}">${esc(conf().notes?.[noteKey()]||'')}</textarea></label>
      <p>笔记随所选素材保存在本机。自选音频只在当前页面播放。${type?'其他考试可选用自己的听力文件。':'想练发音时，把一句英文带到自填跟读。'}</p>
      <div class="actions">${btn('audio-done',doneTask(audioMode)?'今日已练 · 再记一次':'完成本次练习','','primary')}${btn('echo','练习选中的英文','','link blue')}</div></div>`);
  }
  function release(){
    if(lastPlayer){lastPlayer.pause();lastPlayer.removeAttribute('src');lastPlayer.load();lastPlayer=null}
    if(localUrl){URL.revokeObjectURL(localUrl);localUrl=''}
  }
  function hook(){
    if(page!=='listen'||audioMode==='course')return;
    const a=$('#w-player');if(!a)return;
    lastPlayer=a;a.src=shelf()[chosen()][1];
    a.onplay=()=>Media.stop(true);
    a.onerror=()=>{if(a.isConnected)$('#w-audio-note').textContent='未能加载录音。请检查网络，打开来源页或选用本地文件。'};
    $('#w-track').onchange=e=>{ensure()[audioMode]=+e.target.value;save();render()};
    $('#w-file').onchange=e=>{
      const file=e.target.files?.[0];if(!file)return;
      if(localUrl)URL.revokeObjectURL(localUrl);
      localUrl=URL.createObjectURL(file);a.src=localUrl;
      $('#w-audio-note').textContent='仅本机播放 · '+file.name+'。笔记保存在上方所选条目中，可另起一行记录。';
    };
    $('#w-notes').oninput=e=>{(ensure().notes??={})[noteKey()]=e.target.value;save()};
  }
  function other(a,id,i,b){
    switch(a){
      case 'source':Media.stop(true);audioMode=id;render();break;
      case 'file':$('#w-file').click();break;
      case 'audio-done':{
        if(!$('#w-notes').value.trim()){toast('先记一句听到的内容或一道题的答案。');return}
        check(audioMode);if(lastPlayer?.played?.length&&lastPlayer.played.end(0)-lastPlayer.played.start(0)>=10)earn(0,6);
        save();go('desk');toast('已记录本次听力练习。');break;
      }
      case 'echo':{
        const el=$('#w-notes'),text=(el.value.substring(el.selectionStart,el.selectionEnd)||el.value).trim();
        if(!/[a-z]/i.test(text)||text.length>200||text.split(/\s+/).length>25||/[\d\u4e00-\u9fff]/.test(text)){toast('请选中一句 25 词内的纯英文。');return}
        Tutor.practice(text);break;
      }
      case 'rest':rest(id);break;
      case 'enter':enter();break;
      case 'theme':themes();break;
      case 'prefs':{
        const w=ensure();w.idle=+$('#w-idle').value;w.noIntro=!$('#w-intro').checked;w.mute=!$('#w-move').checked;
        document.body.classList.toggle('wg-still',w.mute);save();close();toast('已保存动画与待机偏好。');break;
      }
    }
  }
  const terms='小寒 大寒 立春 雨水 惊蛰 春分 清明 谷雨 立夏 小满 芒种 夏至 小暑 大暑 立秋 处暑 白露 秋分 寒露 霜降 立冬 小雪 大雪 冬至'.split(' ');
  const festival=['春节','元宵节','端午节','七夕','中秋节','重阳节'];
  function occasion(d){
    const key=M.stamp(d).slice(5),month=d.getMonth(),date=d.getDate(),cal=ALMANAC[d.getFullYear()];
    const lunar=festival[cal?.[1].indexOf(key)];
    const tomorrow=new Date(d);tomorrow.setDate(date+1);
    if(lunar)return lunar;
    if(ALMANAC[tomorrow.getFullYear()]?.[1][0]===M.stamp(tomorrow).slice(5))return '除夕';
    const fixed={'01-01':'元旦','02-14':'情人节','04-22':'世界地球日','05-01':'劳动节','06-01':'儿童节','09-10':'教师节','10-01':'国庆节','10-31':'万圣夜','12-24':'平安夜','12-25':'圣诞节','12-31':'跨年夜'};
    if(fixed[key])return fixed[key];
    const j=cal?.[0].findIndex((n,index)=>Math.floor(index/2)===month&&n===date);
    return terms[j]||['冬日','春日','夏日','秋日'][Math.floor(((month+1)%12)/3)];
  }
  const wishes={
    '冬至':['A warm bowl for a long night.','饺子暖胃，汤圆暖心。愿你冬至团圆，长夜有灯。'],
    '春节':['A new year, a fresh start.','新春快乐，愿这一年有团圆、有欢笑，也有新的故事。'],
    '除夕':['Home is where we gather.','灯火可亲，阖家团圆。除夕快乐！'],
    '圣诞节':['Merry Christmas!','愿你有热可可、有惊喜，还有想一起分享的人。'],
    '平安夜':['All is calm, all is bright.','愿今夜平安，明早有小小的惊喜。'],
    '中秋节':['Under the same moon.','月满人间，愿你和想念的人共赏一轮月。'],
    '元宵节':['Light up the night.','一盏花灯，一碗汤圆。愿你元宵喜乐。'],
    '端午节':['A taste of home.','粽叶飘香，祝你端午安康。'],
    '冬日':['Stay warm, stay curious.','冬日天冷，给自己留杯热茶和一点读书的时间。'],
    '春日':['Every leaf starts small.','春风正好，今天学一句明天用得上的英语。'],
    '夏日':['Make time for sunshine.','夏日悠长，说说今天最喜欢的瞬间。'],
    '秋日':['Look how far you’ve come.','秋风起了，回想一句最近学会的表达。']
  };
  function themes(){
    modal('动画与节日',`<div class="wg-box"><label><input id="w-intro" type="checkbox" ${conf().noIntro?'':'checked'}> 打开应用时显示欢迎页</label>
      <label><input id="w-move" type="checkbox" ${conf().mute?'':'checked'}> 播放动画（跟随系统减少动态效果设置）</label>
      ${selectBox('idle','无操作多久后进入待机',['关闭','1 分钟','5 分钟','10 分钟','20 分钟'],conf().idle)}
      <p>录音、播放、计时或编辑时不会自动打断。按 Esc 或点击按钮返回。</p>
      <div class="actions">${btn('prefs','保存设置','','primary')}${btn('rest','立即待机','','link blue')}</div>
      <h3>预览节日</h3><div class="wg-chips">${['春节','冬至','圣诞节','中秋节','春日','夏日','秋日','冬日'].map(t=>btn('rest',t,t,'')).join('')}</div></div>`);
  }
  let preview='',lastActive=Date.now(),opened=false;
  function rest(name='',initial=false){
    if(dlg.open)close();
    preview=name;opened=initial;
    const root=$('#wing-cover');
    if(!root)return;
    const d=new Date(),occasionName=name||occasion(d),season=['冬日','春日','夏日','秋日'][Math.floor(((d.getMonth()+1)%12)/3)];
    const [en,zh]=wishes[occasionName]||wishes[season];
    root.dataset.kind=occasionName;root.dataset.date=M.stamp(d);
    root.innerHTML=Scenery.draw(occasionName,season)+`<div class="wg-welcome"><div class="wg-wordmark">${$('#logo').innerHTML}${Edition.name}</div>
    <span>${name?'主题预览':dateLabel(d)}　·　${occasionName}</span>
    <h1 lang="en">${en}</h1><p>${zh}</p>
    ${btn('enter',(initial?'开始学习':name?'返回设置':'继续学习')+' '+ico('right',18),'','wg-enter')}</div>`;
    root.hidden=false;
    for(const el of [$('#top'),$('#main')])el.inert=true;
    root.querySelector('button').focus({preventScroll:true});
  }
  function enter(){
    const root=$('#wing-cover');if(!root||root.hidden)return;
    root.hidden=true;root.innerHTML='';lastActive=Date.now();
    for(const el of [$('#top'),$('#main')])el.inert=false;
    if(!dlg.open&&today()!==now){begin();go('desk')}
    if(preview){themes();return}
    if(opened&&conf().tutorial!==guideRevision&&!dlg.open){
      if(conf().since||hasHistory())tour();else profile();
    }
    opened=false;
  }
  const hasHistory=()=>Object.values(state.days).some(hasActivity)||state.own.length||state.favorites.length;
  function startup(){
    const root=$('#wing-cover');if(!root||!document.getElementById)return;
    document.body.classList.toggle('wg-still',!!conf().mute);
    const activity=()=>{lastActive=Date.now()};
    for(const event of ['pointermove','pointerdown','keydown','wheel','input'])document.addEventListener(event,activity,{passive:true});
    if(!conf().noIntro&&!dlg.open)rest('',true);
    else if(!dlg.open&&conf().tutorial!==guideRevision)tour();
    setInterval(()=>{
      if(document.hidden||dlg.open)return;
      if(!root.hidden){if(!preview&&root.dataset.date!==M.stamp(new Date()))rest('',opened);return}
      const mins=[0,1,5,10,20][conf().idle];
      if(!mins||Date.now()-lastActive<mins*60000||Media.isRecording()||Media.isPlaying()||StoryPlayer.running()||Tutor.anyWriting()||Tutor.speechBusy()||
         readStart||oralTimer.end||talkClock.end||countdown.end||lastPlayer&&!lastPlayer.paused||
         $$('audio,video').some(media=>!media.paused&&!media.ended)||document.activeElement?.matches?.('textarea,input,select,[contenteditable]'))return;
      rest();
    },5000);
  }
  function ready(){
    if(!day().wingPlan&&!conf().plan){day().wingPlan=suggest();save()}
    hook();
  }
  function intercept(e){
    const root=$('#wing-cover');
    if(!root||root.hidden!==false)return false;
    if(e.key==='Escape'){e.preventDefault();enter()}
    return true;
  }
  return {startup,actions,valid,validDay,question,completed,check,meter,focus,plan,suggest,earn,stats,panel,ready,tabs,audio,release,setSource,intercept,occasion,issueUrl,guideVersion,external:()=>audioMode!=='course'};
})();
