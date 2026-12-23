/* Only the local host reads a session key or contacts loopback. */
const Tutor=(()=>{
  const ORIGIN='http://127.0.0.1:48681';
  const offline='本机 AI 未连接。请双击项目里的「启动拾句AI.cmd」，然后重试。';
  let linking=null;
  function session(){
    if(location.protocol!=='file:'&&location.origin!==ORIGIN)throw Error(offline);
    if(linking)return linking;
    linking=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='./.ai/session.js?v='+Date.now();
      const end=()=>{
        script.remove();
        const key=window.ChunklySession;
        delete window.ChunklySession;
        if(/^[a-f0-9]{64}$/.test(key))resolve(key);else reject(Error(offline));
      };
      script.onload=script.onerror=end;
      document.head.appendChild(script);
    }).finally(()=>{linking=null});
    return linking;
  }
  async function request(name,input,ref=''){
    if(Edition.web)return Pair.request(name,input,ref);
    const key=await session(),controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),name==='status'||name==='quit'?3000:320000);
    let res;
    try{
      res=await fetch(ORIGIN+'/api/'+name,{method:'POST',cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',
        headers:{'Content-Type':name==='speech'?'application/octet-stream':'application/json','X-Chunkly-Key':key,'X-Reference':encodeURIComponent(ref)},
        signal:controller.signal,body:name==='speech'?input:JSON.stringify(input||{})});
      const result=await res.json();
      if(!res.ok)throw Error(result.error||offline);
      return result;
    }catch(err){
      if(err.name==='AbortError')throw Error('本次分析超时，请稍后重试。');
      throw res?err:Error(offline);
    }finally{clearTimeout(timeout)}
  }
  function relay(data,meta){
    if(Edition.web)throw Error('只有电脑端可处理请求。');
    if(meta?.kind==='writing'&&typeof data?.draft==='string'&&data.draft.length<=3500&&typeof data.task==='string'&&data.task.length<=1000){
      return request('writing',{draft:data.draft,task:data.task});
    }
    if(meta?.kind==='speech'&&data instanceof Uint8Array&&data.byteLength&&!(data.byteLength%2)&&
      typeof meta.ref==='string'&&meta.ref.length<=200&&data.byteLength<=32000*(meta.ref?25:606)){
      return request('speech',data,meta.ref);
    }
    throw Error('仅支持作文和指定格式的录音，请检查内容长度。');
  }
  const helpButton=()=>button('ai-help','help',Edition.web?'功能说明':'本机 AI 说明','link blue');
  const loading=message=>`<div class="ai-loading" role="status"><i></i><span>${esc(message)}</span></div>`;
  const warning=message=>`<div role="alert" class="ai-error">${esc(message)} ${helpButton()}</div>`;
  async function help(){
    if(Edition.web)return Pocket.help();
    modal('本机 AI 助教',`<div class="guide">
      <div id="ai-state">${loading('正在检查本机服务…')}</div>
      <h3>从哪里启动</h3>
      <p>双击「启动拾句AI.cmd」会开启本地服务，并打开原来的学习页。请继续使用同一浏览器和文件位置，保留之前的进度。服务空闲两小时后会退出。</p>
      <p>浏览器若禁止本地文件连接，可在服务启动后打开 <a class="blue" target="_blank" rel="noopener" href="${ORIGIN}/">本机网页版</a>。网页版与本地文件的学习记录分开保存，文字进度可通过指南里的备份功能迁移。</p>
      <h3>作文与录音如何处理</h3>
      <p>点批改时，当前写作任务和正文交给本机 Qwen3 处理。点发音评分时，本机 OpenGOP 分析目标句和录音。两个模型都在电脑上运行，首次使用需等待加载。没有外部评分请求。</p>
      <p>AI 可能判断失误。方言、姓名、连读和环境噪声都会影响评分，请结合回听判断。这些练习分不能折算成考试成绩。</p>
      <p class="ai-sources"><a target="_blank" rel="noopener noreferrer" href="https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF">Qwen3 4B</a> · <a target="_blank" rel="noopener noreferrer" href="https://github.com/ggml-org/llama.cpp">llama.cpp</a> · <a target="_blank" rel="noopener noreferrer" href="https://github.com/minhiungan2608/opengop">OpenGOP</a></p>
    </div>`);
    const target=$('#ai-state');
    try{
      const info=await request('status');
      target.innerHTML=`<div class="ai-state">${ico('check',17)}本机服务在线 · 写作${info.writing?'就绪':'缺少资源'} · 发音${info.speech?'就绪':'缺少资源'} ${button('ai-quit','','退出服务','link')}</div>`;
    }catch{target.innerHTML='本机服务尚未连接。'}
  }

  const currentText=p=>p.editing?p.revision:p.draft;
  const writeJobs=new WeakSet(),writeErrors=new WeakMap();
  const writingBusy=()=>writeJobs.has(progress());
  const anyWriting=()=>Object.values(state.learn.units).some(p=>writeJobs.has(p));
  function validFeedback(a){
    if(!a||typeof a.base!=='string'||a.base.length>3500||!Array.isArray(a.issues)||a.issues.length>6||
       !['task','practice'].every(k=>typeof a[k]==='string'&&a[k].length<=400))return false;
    return a.issues.every((x,i)=>x&&['before','after','kind','why'].every(k=>typeof x[k]==='string'&&x[k].length<=600)&&x.before.length&&
      Number.isInteger(x.start)&&Number.isInteger(x.stop)&&x.start>=0&&x.stop<=a.base.length&&x.start<x.stop&&
      (!i||a.issues[i-1].stop<=x.start)&&a.base.slice(x.start,x.stop)===x.before&&typeof x.accept==='boolean');
  }
  function rebuilt(a){
    let s=a.base;
    for(const x of a.issues.slice().reverse())if(x.accept)s=s.slice(0,x.start)+x.after+s.slice(x.stop);
    return s;
  }
  const offsetAt=(a,i)=>a.issues.slice(0,i).reduce((d,v)=>d+(v.accept?v.after.length-v.before.length:0),0);
  function readBack(a,i){
    const item=a?.issues[i];
    if(!item?.accept)return '';
    // Offer a single, fully reviewed sentence, with earlier edits accounted for.
    const text=rebuilt(a),at=item.start+offsetAt(a,i);
    for(const m of text.matchAll(/[^.!?\n]+[.!?]*/g)){
      if(at<m.index||at>=m.index+m[0].length)continue;
      const s=m[0].trim();
      if(s.length>200||!/[a-z]/i.test(s)||s.split(/\s+/).length>25||/[\d\u4e00-\u9fff]/.test(s))return '';
      if(a.issues.some((x,j)=>{
        const start=x.start+offsetAt(a,j);
        return start>=m.index&&start<m.index+m[0].length&&(j<i||!x.accept);
      }))return '';
      return s;
    }
    return '';
  }
  function writePanel(p){
    if(writeJobs.has(p))return loading(Edition.web?'配对电脑正在逐句批改，请保持两端在线…':'Qwen 正在本机逐句检查。首次加载可能需要几十秒，期间可以继续学习。');
    const a=p.ai,err=writeErrors.get(p);
    const status=err?warning(err):'';
    if(!a)return status+`<div class="ai-note"><span>${ico('target',15)}${!Pair.ready('writing')?'用本地规则标出常见语法和搭配问题':Edition.web?'将任务和正文发给配对电脑，逐句批改并解释':'逐句找问题，给出改法和中文解释'}</span>${helpButton()}</div>`;
    if(currentText(p)!==rebuilt(a))return status+`<div class="ai-note ai-old"><span>正文已改动，请重新批改。上次建议已暂停。</span>${helpButton()}</div>`;
    const left=a.issues.filter(x=>!x.accept).length;
    return status+`<section class="review-sheet">
      <div class="flex"><h3>${ico('pen',17)}${a.rules?'逐句检查':'逐句批改'}</h3><small>${a.rules?'本地规则':'Qwen3 · 电脑'}</small></div>
      <p class="task-note"><b>核对任务</b>　${esc(a.task)}</p>
      ${!Edition.web&&a.issues.length?Desktop.editingTools(a):''}
      ${a.issues.length?`<div class="ai-count">${left?'还有 '+left+' 处建议待看':'已采纳全部建议，可以再检查一次'}</div>`:
        '<p class="ai-count">这次没有定位到明确需要修改的片段。再核对一遍时态和任务要求。</p>'}
      ${a.issues.map((item,i)=>{
        const attr='data-id="'+i+'"';
        const diff=Coach.rewrite(item.before,item.after);
        const phrase=updated=>diff.filter(x=>!(updated?x.removed:x.added)).map(x=>`<span class="${x.added?'addition':x.removed?'removal':''}">${esc(x.value)}</span>`).join('');
        const line=a.base.slice(0,item.start).split('\n').length;
        return `<article class="review-item ${item.accept?'adopted':''}">
          <div class="flex"><span class="edit-type">${esc(item.kind)}</span>
            ${button('ai-locate','target','定位第 '+line+' 行','link blue',attr)}</div>
          <div class="edit-pair"><span lang="en">${phrase(false)}</span>${ico('next',15)}<b lang="en">${phrase(true)||'删除此处'}</b></div>
          <p>${esc(item.why)}</p>
          ${!Edition.web?Desktop.tryButton(item,i):''}
          <div class="adopt-buttons">${readBack(a,i)?button('ai-read-back','mic','练这句发音','link blue read-back',attr):''}${item.accept?'已采纳':''}${button('ai-adopt',item.accept?'redo':'check',item.accept?'撤销这处':'采纳这处',item.accept?'link blue':'secondary',attr)}</div>
        </article>`;
      }).join('')}
      ${a.skipped?'<small>无法和原文可靠对应的建议已略过。</small>':''}
      <div class="practice-tip"><b>${ico('bulb',16)}再试一句</b>${esc(a.practice)}</div>
      <div class="ai-note"><span>只改你采纳的片段。${a.rules?'规则只覆盖常见问题。':'AI 也可能出错。'}</span>${helpButton()}</div>
    </section>`;
  }
  function refreshWrite(){
    const el=$('#ai-edits');
    if(!el)return;
    el.innerHTML=writePanel(progress());
    const control=$('[data-act="ai-write"]');
    if(control)control.disabled=writingBusy();
  }
  function draftChanged(){
    const p=progress();
    if(writeErrors.delete(p)||p.ai)refreshWrite();
  }
  async function review(){
    const p=progress(),base=currentText(p),task=unit().prompt;
    if(writeJobs.has(p))return;
    if(!/[A-Za-z]/.test(base)){toast('先写下一两句英文。');$('#composition').focus();return}
    writeJobs.add(p);writeErrors.delete(p);refreshWrite();focusPart('#ai-edits');
    try{
      const rules=!Pair.ready('writing');
      const reply=rules?Pocket.review(base,task):await request('writing',{task,draft:base});
      if(currentText(p)!==base)throw Error('批改期间正文有改动。已保留最新内容，请重新批改。');
      const result={base,rules,task:reply.task,practice:reply.practice,skipped:!!reply.skipped,issues:reply.issues.map(x=>({...x,accept:false}))};
      if(!validFeedback(result))throw Error('反馈没有和原文对齐。请重新批改。');
      if(!p.editing){p.editing=true;p.revision=base}
      p.ai=result;save();
    }catch(err){writeErrors.set(p,err.message)}
    finally{
      writeJobs.delete(p);
      if(page==='write'&&p===progress()){
        if(writeErrors.has(p))refreshWrite();else render();
        focusPart('#ai-edits');
      }
    }
  }
  function change(i,locate){
    const p=progress(),a=p.ai,x=a?.issues[i];
    if(!x||p.revision!==rebuilt(a)){refreshWrite();return}
    const offset=offsetAt(a,i);
    const editor=$('#composition');
    if(locate){
      let start=x.start+offset,length=(x.accept?x.after:x.before).length;
      if(!Edition.web){
        const span=Desktop.changeSpan(x);
        start+=span.left;length=x.accept?span.delta.length:span.old.length;
      }
      editor.focus();editor.setSelectionRange(start,start+length);
      editor.scrollIntoView({block:'center',behavior:'smooth'});return;
    }
    x.accept=!x.accept;
    const text=rebuilt(a);
    if(text.length>editor.maxLength){x.accept=!x.accept;toast('采纳后内容过长，请先缩短正文。');return}
    p.revision=text;editor.value=text;$('#word-count').textContent=Coach.words(text).length;
    clearTimeout(draftTimer);save();refreshWrite();updateDraft();
    toast(x.accept?'已更新修改稿，初稿仍然保留。':'已撤销这处修改。');
  }

  let mode='original',modeFor=null,custom='',source='mic',picked=null,trial=null;
  let pending=null,activeWord=-1,lastTake=null,scoreError='',freeTake=null;
  let decoded=new WeakMap();
  const promptText=()=>mode==='custom'?custom:mode==='variant'?M.sentence(curr(),values).en:originals(curr()).en;
  const takeKey=()=>`pron-${current}-${mode}`;
  const echoKey=()=>'echo-'+current;
  const selectedTake=()=>source==='demo'?trial:source==='upload'?picked:Media.files.get(source==='echo'?echoKey():takeKey());
  const isFree=key=>key.startsWith('talk-')||key.startsWith('retell-');
  const recordActions=key=>isFree(key)?button('ai-free','target',!Pair.ready('speech')?'分析录音节奏':Edition.web?'发至电脑点评':'AI 录音点评','link blue score-link','data-key="'+key+'"'):
    key.startsWith('echo-')?button('ai-echo','headset',!Pair.ready('speech')?'分析跟读录音':'用跟读录音评分','link blue score-link'):'';
  function recordInfo(key){
    if(!key.startsWith('pron-'))return {};
    const reference=promptText(),old=Media.files.get(key);
    const same=old?.assessment?.target===reference.replace(/[’‘]/g,"'");
    return {reference,previous:same?old.assessment.scores?.total:undefined,
      previousWords:!Edition.web&&same?old.assessment.words?.map(w=>({word:w.word,score:w.score})):undefined};
  }
  function resetSource(){
    activeWord=-1;lastTake=null;trial=picked=null;source='mic';scoreError='';
  }
  function choose(next){
    Media.stop(true);
    mode=next;modeFor=current;resetSource();
    if(mode==='custom')custom=Media.files.get(takeKey())?.reference||'';
  }
  function rememberPrompt(){
    if(Edition.web)return;
    const before=day().studio,text=mode==='custom'?custom:'';
    if(before?.id===current&&before.mode===mode&&before.text===text)return;
    day().studio={id:current,mode,text};save();
  }
  function restorePrompt(){
    const last=day().studio;
    if(last?.id===current&&['original','variant','custom'].includes(last.mode)&&typeof last.text==='string'&&last.text.length<=200){
      choose(last.mode);if(last.mode==='custom')custom=last.text;
    }else choose('original');
  }
  function speaker(){
    if(modeFor!==current)choose('original');
    rememberPrompt();
    const c=curr(),text=promptText(),zh=mode==='variant'?M.sentence(c,values).zh:originals(c).zh;
    return speakingMenu()+`<div class="layout skills-layout"><div class="card lesson stage voice-studio">
      <div class="skill-pad">
        <div class="flex"><h2>${ico('target',21)}${!Pair.ready('speech')?'跟读节奏分析':'跟读发音评分'}</h2>${helpButton()}</div>
        <p class="assignment">先听一遍，再单独读出这句话。${!Pair.ready('speech')?'对照示范节奏，点开单词练习口型。':'评分后可以点每个词，回听自己的发音。'}</p>
        <div class="score-switch">${[['original','原句'],['variant','换词句'],['custom','自己写一句']].map(([id,label])=>button('ai-mode','',label,id===mode?'on':'','aria-pressed="'+(id===mode)+'" data-id="'+id+'"')).join('')}</div>
        <section class="voice-target">
          ${mode==='custom'?`<label class="field">目标句 · 最多 25 词<input id="pron-ref" lang="en" maxlength="200" autocomplete="off" placeholder="Write one sentence to read aloud." value="${esc(custom)}"></label>`:
            `<h3 lang="en">${esc(text)}</h3><p>${esc(zh||c.cue)}</p>`}
          <div class="voice-controls">${button('ai-listen','audio','听示范','link blue','data-id="1"')}${button('ai-listen','play','0.8× 慢速','link blue','data-id="0.8"')}
          ${button('nav','swap','回去换词','link','data-id="today"')}</div>
        </section>
        ${Edition.web?Pair.badge():''}
        <div id="voice-box">${voiceBox()}</div>
        ${lastScore()}
        <div id="pron-feedback" aria-live="polite">${voicePanel()}</div>
      </div></div>${sideBar()}</div>`;
  }
  function lastScore(){
    const v=progress().voice;
    return v?`<p class="score-history">本课上次评分 · ${esc(v.date)}　<b>${esc(v.score)} 分</b><br><span lang="en">${esc(v.target)}</span>${v.word?'　建议再练 '+esc(v.word):''}</p>`:'';
  }
  function voiceBox(){
    const text=promptText(),key=takeKey(),row=selectedTake();
    const other=source!=='mic';
    const wrong=row?.reference&&row.reference!==text;
    const caption={demo:!Pair.ready('speech')?'内置示范音 · 不计入进度':'示范音试评 · 不计入你的成绩',upload:'已选本机音频',echo:'使用上次跟读录音'}[source];
    const locked=!!pending;
    return `<div class="capture">
      <div class="flex"><b>${other?caption:'我的录音'}</b>${other?button('ai-mic','mic','切回录音','link blue'):'<small>最多 20 秒</small>'}</div>
      ${other?`<div class="sample-audio"><span>${esc(source==='demo'?text:source==='upload'?(row?.blob.name||'上次的录音'):'请确认跟读录音只读了上方这句话')}</span>
        ${row?button('ai-replay','play','回听','link blue'):''}</div>`:recBlock(key,20,'录一句')}
      ${wrong?`<p class="ai-error">最近一次录的是 “${esc(row.reference)}”。切回这句话或重新录音。${button('ai-old-target','','使用录音原句','link blue')}</p>`:''}
      <div class="capture-foot">
        <div>${button('ai-file','upload','选音频','link blue')}<input type="file" id="pron-file" accept="audio/*,.m4a,.wav,.webm,.mp3" hidden>
          ${Media.files.has(echoKey())?button('ai-echo','','用跟读录音','link blue'):''}
          ${Object.hasOwn(VOICE.words,text)&&source!=='demo'?button('ai-demo','',!Pair.ready('speech')?'用示范音体验':'用示范音试评','link blue'):''}</div>
        ${button('ai-score','target',!Pair.ready('speech')?(row?.assessment?'重新分析':'分析节奏'):row?.assessment?.target===text.replace(/[’‘]/g,"'")?'重新评分':'开始评分','primary',!row||wrong||locked?'disabled':'')}
      </div>
      <small>${source==='upload'?'导入的声音只用于本次分析，不覆盖已有录音。':!Pair.ready('speech')?'录音在本设备分析，建议在安静处跟读。':Edition.web?'点评分将本段声音和目标句发送至配对电脑，由 OpenGOP 分析。':'本机 OpenGOP 分析 · 请在安静处录制，避免把示范音一起录进去。'}</small>
    </div>`;
  }
  function refreshVoice(){
    if(page!=='score')return;
    if($('#voice-box'))$('#voice-box').innerHTML=voiceBox();
    if($('#pron-feedback'))$('#pron-feedback').innerHTML=voicePanel();
  }
  function finishRecord(){resetSource();refreshVoice()}
  function updateCustom(el){
    custom=el.value.trim();
    rememberPrompt();
    scoreError='';
    refreshVoice();
  }
  function voicePanel(){
    if(pending)return loading(!Pair.ready('speech')?'正在分析录音节奏…':Edition.web?'配对电脑正在分析发音，请保持两端在线…':'正在本机分析发音，请稍候…');
    if(scoreError)return warning(scoreError);
    const row=selectedTake();
    if(!row?.assessment||row.assessment.target!==promptText().replace(/[’‘]/g,"'"))return '';
    return report(row,source==='demo');
  }
  async function file(el){
    const f=el.files?.[0];
    if(!f)return;
    el.value='';
    if(f.size>40*1024*1024){toast('请选取 40 MB 以内的短句录音。');return}
    Media.stop();picked={blob:f};source='upload';scoreError='';refreshVoice();
  }
  const shade=n=>n<60?'low':n<80?'mid':'good';
  function scoreHead(r,prior,demo){
    const {total}=r.scores;
    return `<div class="voice-marks">
      <div class="mark-total"><div class="score-wheel" style="--angle:${total*3.6}deg"><strong>${total}</strong></div>
      <div><h3>${demo?'示范音试评':'本次发音'} <small>/ 100</small></h3>
        <small>${typeof prior==='number'?`上次 ${prior} 分 · ${total===prior?'持平':(total>prior?'+':'')+(total-prior)+' 分'}`:'OpenGOP · 练习参考'}</small></div></div>
      <div class="mark-bars">${[['accuracy','准确度'],['fluency','流利度'],['prosody','韵律']].map(([key,label])=>`<div><span>${label}</span><i><i style="width:${r.scores[key]}%"></i></i><b>${r.scores[key]}</b></div>`).join('')}</div>
    </div>`;
  }
  function wordExplanation(r,i){
    const w=r.words[i];
    if(!w)return '';
    const weak=w.phones.filter(x=>x.score<80||x.missed).sort((a,b)=>a.score-b.score).slice(0,2);
    let explain=w.unclear?'这一整词没有听清。先确认是否漏读，再慢读这个词，最后把前后两个词连起来。':
      weak.length?'先练下方标出的音，慢读一遍，再放回句子里。':'这一词整体比较清晰。接下来把它和相邻的词连起来，保持自然语速。';
    return `<div class="word-detail">
      <div class="flex"><div><b lang="en">${esc(w.word)}</b> <span class="ipa">/${esc(w.ipa)}/</span></div>
      ${button('ai-slice','play','回听这处','link blue',`data-start="${w.start}" data-end="${w.end}"`)}</div>
      <div class="phones">${w.phones.map((x,j)=>`<button class="${shade(x.score)}" data-act="ai-phone" data-id="${j}" aria-label="音素 ${esc(x.ipa)}，${x.score} 分"><b>/${esc(x.ipa)}/</b><small>${x.score}</small></button>`).join('')}</div>
      <p>${explain}</p>
      ${w.stress&&!w.unclear?`<p>试试调整单词重音。音标中 ˈ 后的音节可以更响、更长，非重读音节轻轻带过。</p>`:''}
      <div id="sound-cue">${!w.unclear&&weak.length?weak.map(soundCue).join(''):'<small>点任一音素看口型和练习建议。</small>'}</div>
      ${button('say','audio','听这个词','link blue','data-text="'+esc(w.word)+'"')}
      ${button('ai-listen','waves','慢听整句','link blue','data-id="0.8"')}
    </div>`;
  }
  function soundCue(ph){
    const play=!Edition.web&&!ph.missed&&Number.isFinite(ph.start)&&Number.isFinite(ph.end)&&ph.end>ph.start?
      button('ai-slice','headset','慢听这个音及前后音','link blue','data-phone="1" data-start="'+ph.start+'" data-end="'+ph.end+'"'):'';
    return `<div class="phone-tip"><b>${esc(ph.pos)} /${esc(ph.ipa)}/</b>${ph.missed?'这个音没有听清。':ph.near?'可能更接近 /'+esc(ph.near)+'/，回听确认。':''}${esc(ph.cue)} ${play}</div>`;
  }
  function advice(r){
    const choices=[['accuracy','下一句先放慢速度，把重读词的元音读清楚。也可以选一句原话做逐词评分。'],
      ['fluency','先把想说的内容分成短语，每个短语连起来说。重复同一个故事，试着少停顿一次。'],
      ['prosody','每个意群挑一个关键词读得更响、更长，其余词轻读。跟着原声模仿一遍升降调。']];
    return choices.sort((a,b)=>r.scores[a[0]]-r.scores[b[0]])[0][1];
  }
  function report(row,demo=false){
    if(row.assessment?.engine==='pace')return Pocket.report(row.assessment,demo);
    const r=row.assessment,scripted=!!r.target;
    if(scripted&&(row!==lastTake||!r.words[activeWord])){
      lastTake=row;
      if(!Edition.web)activeWord=Desktop.weakest(r)?.i??0;
      else{
        const ranked=r.words.map((w,i)=>({i,score:w.unclear?0:Math.min(w.score,...w.phones.map(p=>p.score))}));
        activeWord=ranked.sort((a,b)=>a.score-b.score)[0]?.i??0;
      }
    }
    return `<section class="score-report">
      ${scoreHead(r,row.previous,demo)}
      ${demo?'<p class="ai-error">分析的是内置合成示范音。点「切回录音」可以测试自己的发音。</p>':''}
      ${r.notes.map(text=>`<p class="score-note">${esc(text)}</p>`).join('')}
      ${!Edition.web&&scripted&&!demo?Desktop.advice(r,row.previousWords):''}
      ${scripted?`<h3>逐词回听</h3><div class="word-scores">${r.words.map((w,i)=>`<button data-act="ai-word" class="${shade(w.score)}" data-id="${i}" aria-pressed="${i===activeWord}"><b lang="en">${esc(w.word)}</b><span>${w.score}</span></button>`).join('')}</div>
      <div class="score-legend">绿色 80 分起 · 橙色 60–79 分 · 红色低于 60 分</div>
      ${wordExplanation(r,activeWord)}`:''}
      ${r.pauses.length?`<div class="gaps"><h3>停顿回听</h3><small>回听句中超过 0.8 秒的停顿，判断停在这里是否自然。</small>
        ${r.pauses.map(([start,end])=>button('ai-slice','play',fmt(Math.floor(start/1000))+' · '+((end-start)/1000).toFixed(1)+' 秒','link blue',`data-start="${start}" data-end="${end}" data-gap="1" data-free="${scripted?0:1}"`)).join('')}</div>`:''}
      <div class="practice-tip"><b>${ico('bulb',16)}下一遍怎么练</b>${advice(r)}</div>
      <p class="ai-note">总分由模型单独预测。噪声、口音和自然连读都可能影响判断，请结合录音核对。</p>
    </section>`;
  }

  async function samples(row){
    if(decoded.has(row))return decoded.get(row);
    const wave=await Media.decode(row.blob);
    if(!isFinite(wave.duration)||wave.duration>606)throw Error('请选择 10 分钟以内的录音。');
    const ctx=new OfflineAudioContext(1,Math.max(1,Math.round(wave.duration*16000)),16000);
    const src=ctx.createBufferSource();src.buffer=wave;src.connect(ctx.destination);src.start();
    const out=await ctx.startRendering(),data=out.getChannelData(0),pcm=new Int16Array(data.length);
    for(let i=0;i<data.length;i++)pcm[i]=Math.max(-32768,Math.min(32767,Math.round(data[i]*32767)));
    decoded.set(row,pcm);return pcm;
  }
  function wavBlob(pcm){
    const head=new DataView(new ArrayBuffer(44));
    const str=(i,t)=>[...t].forEach((c,j)=>head.setUint8(i+j,c.charCodeAt(0)));
    str(0,'RIFF');head.setUint32(4,36+pcm.byteLength,true);str(8,'WAVEfmt ');
    head.setUint32(16,16,true);head.setUint16(20,1,true);head.setUint16(22,1,true);
    head.setUint32(24,16000,true);head.setUint32(28,32000,true);head.setUint16(32,2,true);
    head.setUint16(34,16,true);str(36,'data');head.setUint32(40,pcm.byteLength,true);
    return new Blob([head.buffer,pcm],{type:'audio/wav'});
  }
  async function hearPart(b){
    const {free,gap,start,end}=b.dataset,row=free==='1'?freeTake:selectedTake();
    if(!row)return;
    const pcm=await samples(row),phone=b.dataset.phone==='1',pad=gap?1000:phone?78:115;
    const from=Math.max(0,(Number(start)-pad)*16),to=Math.min(pcm.length,(Number(end)+pad+70)*16);
    if(b.isConnected)await Media.playSample(wavBlob(pcm.subarray(from,to)),b,phone ? .72 : 1);
  }
  function freeReport(row,key){
    return report(row)+button('ai-regrade','redo',Edition.web&&Pair.ready('speech')?'发至电脑重新分析':'重新分析这段录音','link blue wide','data-key="'+key+'"');
  }
  async function assess(key='',again=false){
    if(pending){toast('正在处理上一段录音。');return}
    const free=!!key,ref=free?'':promptText().trim(),row=free?Media.files.get(key):selectedTake(),lesson=unit();
    if(!row)return;
    if(!free&&!/[A-Za-z]/.test(ref)){toast('请先写下要读的英文句子。');return}
    if(!free&&row.reference&&row.reference!==ref){toast('请重新录制当前句子。');return}
    const storeKey=free?key:source==='mic'?takeKey():'';
    const demo=!free&&source==='demo',full=Pair.ready('speech');
    let el;
    Media.stop(true);
    if(free){
      freeTake=row;
      modal('本段录音点评','<div id="speech-check"></div>');
      el=$('#speech-check');
      if(row.assessment&&!again&&!(full&&row.assessment.engine==='pace')){el.innerHTML=freeReport(row,key);return}
      el.innerHTML=loading('正在分析整段录音，长录音需要多等一会儿。');
    }
    pending=row;scoreError='';
    if(!free){refreshVoice();focusPart('#pron-feedback')}
    try{
      const raw=await samples(row);
      if(!free&&raw.length>25*16000)throw Error('单句请使用 25 秒内的录音。');
      const result=full?await request('speech',raw,ref):await Pocket.speech(raw,ref,samples,demo);
      if(full&&!validScore(result))throw Error('评分结果不完整，请再试一次。');
      row.assessment=result;activeWord=-1;
      if(storeKey&&Media.files.get(storeKey)===row)await Media.store(storeKey,row);
      if(!free&&!demo&&full){
        const focus=!Edition.web&&Desktop.weakest(result);
        const weak=Edition.web?result.words.filter(w=>w.score<80).sort((a,b)=>a.score-b.score)[0]:focus?.value<80?focus.w:null;
        progress(lesson.id).voice={date:now,target:ref,score:result.scores.total,word:weak?.word||''};
        save();
      }
      if(!free&&!demo&&unit()===lesson)complete('today');
      if(free&&el.isConnected)el.innerHTML=freeReport(row,key);
    }catch(err){
      if(free){if(el.isConnected)el.innerHTML=warning(err.message)}
      else if(selectedTake()===row)scoreError=err.message;
    }finally{
      pending=null;
      if(page==='score'){
        if(!free&&selectedTake()===row){
          if(!demo&&!scoreError)render();else refreshVoice();
          focusPart('#pron-feedback');
        }else refreshVoice();
      }
    }
  }
  function validScore(r){
    const n=x=>Number.isFinite(x)&&x>=0&&x<=100;
    return r?.scores&&['total','accuracy','fluency','prosody'].every(k=>n(r.scores[k]))&&
      Array.isArray(r.words)&&r.words.every(w=>typeof w.word==='string'&&w.word.length<=200&&n(w.score)&&Number.isFinite(w.start)&&Number.isFinite(w.end)&&Array.isArray(w.phones)&&w.phones.every(p=>n(p.score)))&&
      Array.isArray(r.notes)&&Array.isArray(r.pauses)&&r.pauses.every(a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite));
  }
  function practice(text){
    choose('custom');custom=text;go('score');
  }
  function refreshLabels(){
    const control=$('[data-act="ai-write"]');
    if(control)control.innerHTML=ico('pen',18)+(Pair.ready('writing')?'AI 批改':'逐句检查');
    if(page==='score')refreshVoice();
    if(page==='write'&&$('#ai-edits'))refreshWrite();
  }
  function validRef(){
    const t=promptText().trim();
    if(!t||!/[a-z]/i.test(t)){toast('请先输入英文目标句。');return false}
    if(t.split(/\s+/).length>25||/[\d\u4e00-\u9fff]/.test(t)){toast('请输入 25 词以内的英文，把数字拼成单词。');return false}
    return true;
  }
  async function action(b){
    const {act,key,id}=b.dataset;
    switch(act){
      case 'ai-help':await help();break;
      case 'ai-quit':{
        const status=$('#ai-state');await request('quit');
        if(!Edition.web)setTimeout(()=>Desktop.probe(),900);
        if(status)status.textContent='本机 AI 已关闭，常规练习仍可使用。';break;
      }
      case 'ai-write':await review();break;
      case 'ai-read-back':{
        const a=progress().ai,s=readBack(a,+id);
        if(!s||rebuilt(a)!==currentText(progress())){refreshWrite();break}
        choose('custom');custom=s;go('score');break;
      }
      case 'ai-adopt':change(+id,false);break;
      case 'ai-locate':change(+id,true);break;
      case 'ai-try':choose(id);go('score');break;
      case 'ai-mode':if(mode!==id){choose(id);render()}break;
      case 'ai-listen':if(validRef())Media.say(promptText(),b,Number(id));break;
      case 'ai-echo':
        if(page!=='score')choose('original');
        source='echo';scoreError='';go('score');break;
      case 'ai-file':if(validRef())$('#pron-file').click();break;
      case 'ai-mic':Media.stop(true);resetSource();refreshVoice();break;
      case 'ai-demo':{
        const data=VOICE.words[promptText()];
        if(!data||(!Sounds.ready(data)&&!await Sounds.prepare(data))||page!=='score'||data!==VOICE.words[promptText()])return;
        trial={blob:Sounds.blob(data)};
        source='demo';scoreError='';await assess();break;
      }
      case 'ai-old-target':{
        const row=selectedTake();mode='custom';custom=row.reference;
        if(Media.files.get(takeKey())!==row){picked=row;source='upload'}
        scoreError='';render();break;
      }
      case 'ai-score':if(validRef())await assess();break;
      case 'ai-free':case 'ai-regrade':await assess(key,act==='ai-regrade');break;
      case 'ai-again':if(source!=='mic'){resetSource();refreshVoice()}focusPart('.capture');break;
      case 'ai-replay':await Media.playSample(selectedTake().blob,b);break;
      case 'ai-slice':await hearPart(b);break;
      case 'ai-word':activeWord=+id;$('#pron-feedback').innerHTML=voicePanel();focusPart('.word-detail');break;
      case 'ai-phone':$('#sound-cue').innerHTML=soundCue(selectedTake().assessment.words[activeWord].phones[+id]);break;
    }
  }
  return {action,file,writePanel,writingBusy,speechBusy:()=>!!pending,validFeedback,rebuilt,draftChanged,speaker,recordActions,recordInfo,refreshVoice,finishRecord,updateCustom,validRef,report,wavBlob,
    localStatus:()=>request('status'),relay,anyWriting,refreshLabels,validScore,practice,restorePrompt,
    localHistory:(name,input)=>!Edition.web&&['save','load','list'].includes(name)?request(name,input):Promise.reject(Error('仅电脑版可使用本机备份。'))};
})();
