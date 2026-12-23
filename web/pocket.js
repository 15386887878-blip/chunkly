/* Private, deterministic checks for the static installation. No calls to the PC, telemetry or remote inference. */
const Pocket=(()=>{
  const lexicon=@@LEXICON@@;
  const rules=[
    [/\bdrinks (?:is|was) on\b/gi,s=>s.replace(/is|was/i,v=>v.toLowerCase()==='is'?'are':'were'),'主谓一致','Drinks 是复数。饮料我请，用 Drinks are on me.'],
    [/\b(dinner|lunch|coffee|breakfast) (?:are|were) on\b/gi,s=>s.replace(/are|were/i,v=>v.toLowerCase()==='are'?'is':'was'),'主谓一致','这里把一餐饭或咖啡当作整体，用单数形式。'],
    [/\b(?:is|are|['’]s) on (I|we|she|he|they)(?=[.!?,]|$)/gi,(s,p)=>s.slice(0,-p.length)+({i:'me',we:'us',she:'her',he:'him',they:'them'})[p.toLowerCase()],'代词','on 后面的付款人要用宾格，比如 on me、on us。'],
    [/\b(?:I am|I['’]m) agree\b/gi,()=>'I agree','动词','agree 本身就是动词。表达赞同时可以直接说 I agree.'],
    [/\b(?:I|we|they|you) (?:need|want|plan|hope|decide) (?:discuss|meet|go|make|visit|finish|buy|leave|take|learn|improve|bring|see|write|try|change|check|tell|ask)\b/gi,s=>s.replace(/ (\S+)$/,' to $1'),'动词','这里需要 to 引出接下来要做的动作，比如 need to discuss。'],
    [/\blook(?:s|ing|ed)? forward to (?:meet|see|hear|work|travel|visit|go|learn|get|talk|join|receive|spend)\b/gi,s=>s.replace(/\w+$/,w=>({get:'getting',receive:'receiving'})[w.toLowerCase()]||w+'ing'),'搭配','look forward to 中的 to 是介词，接动作时用 -ing 形式。'],
    [/\b(?:do|did|doing|does) (?:a|the) decision\b/gi,s=>s.replace(/^\w+/,v=>({do:'make',did:'made',doing:'making',does:'makes'})[v.toLowerCase()]),'搭配','做决定通常说 make a decision。过去式用 made。'],
    [/\b(?:eat|ate|eating|eats) (?:my |some |the |your )?medicine\b/gi,s=>s.replace(/^\w+/,v=>({eat:'take',ate:'took',eating:'taking',eats:'takes'})[v.toLowerCase()]),'搭配','吃药在英语里常用 take medicine。'],
    [/\bvery rain\b/gi,()=>'heavy rain','搭配','形容雨大，用 heavy rain。very 一般用来修饰形容词或副词。'],
    [/\b(?:she|he|it) (?:go|do|have|want|like|need|work|take|make|play|try|enjoy|look|speak|say|study)\b/gi,s=>s.replace(/\w+$/,v=>({go:'goes',do:'does',have:'has',try:'tries',study:'studies'})[v.toLowerCase()]||v+'s'),'主谓一致','一般现在时中第三人称单数通常要变化动词形式。请确认这里没有省略助动词。'],
    [/\b(?:did|didn['’]t|did not) (went|ate|saw|met|took|had|made|bought|came|wrote|knew|said|got)\b/gi,(s,p)=>s.slice(0,-p.length)+({went:'go',ate:'eat',saw:'see',met:'meet',took:'take',had:'have',made:'make',bought:'buy',came:'come',wrote:'write',knew:'know',said:'say',got:'get'})[p.toLowerCase()],'时态','did 已经表示过去，后面的实义动词用原形。'],
    [/\b(?:discuss|discussed|discussing) about (?=the\b|our\b|this\b|it\b)/gi,s=>s.replace(/ about /i,' '),'搭配','discuss 直接接讨论的内容。也可以说 talk about。'],
    [/\b(?:can|could|should|must|will|would) to (?:go|do|meet|help|join|bring|make|be|see|write|send|call|talk|give|take|come|try|have)\b/gi,s=>s.replace(/ to /i,' '),'动词','情态动词后直接跟动词原形。'],
    [/\b(?:a (?:apple|hour|idea|umbrella|orange|egg)|an (?:university|user|bus|coffee|meeting|book))\b/gi,s=>s.replace(/^an?/i,v=>v.length===1?'an':'a'),'冠词','根据后面单词的第一个音选择 a 或 an。元音音素前用 an。'],
    [/\b(?:recieve|tomorow|definately|becuase|seperate|teh|adress|freind|alot)\b/gi,s=>({recieve:'receive',tomorow:'tomorrow',definately:'definitely',becuase:'because',seperate:'separate',teh:'the',adress:'address',freind:'friend',alot:'a lot'})[s.toLowerCase()],'拼写','请对照字母顺序和单词间的空格，再写一遍。'],
    [/\bi(?=\s|[’'](?:ve|m|ll|d)\b)/g,()=>'I','大小写','指自己的代词 I 在句中也要大写。']
  ];
  function review(draft,task){
    const items=[];
    for(const [pattern,change,kind,why] of rules){
      for(const m of draft.matchAll(pattern)){
        const before=m[0],start=m.index,stop=start+before.length;
        if(kind==='主谓一致'&&/\b(?:does|did|can|could|will|would|should|must|might|may|let|make|that)\s+$/i.test(draft.slice(0,start)))continue;
        if(items.some(x=>start<x.stop&&stop>x.start))continue;
        let after=change(...m);
        if(/^[A-Z]/.test(before))after=after[0].toUpperCase()+after.slice(1);
        if(after&&after!==before)items.push({before,after,start,stop,kind,why});
      }
    }
    const issues=items.sort((a,b)=>a.start-b.start).slice(0,6);
    return {engine:'rules',issues,task,practice:'选一句话，把人物、时间或地点换成你今天遇到的情况，再读给自己听。'};
  }
  function measure(pcm,free=false){
    if(pcm.length<(free?3:.42)*16000)throw Error(free?'请先连续说 3 秒以上。':'请把这句话完整地读一遍。');
    const intensities=[];
    let peak=0;
    for(let i=0;i+320<=pcm.length;i+=320){
      let sum=0;
      for(let j=i;j<i+320;j++)sum+=pcm[j]**2;
      const amp=Math.sqrt(sum/320)/32768;
      intensities.push(amp);peak=Math.max(peak,amp);
    }
    const sorted=[...intensities].sort((a,b)=>a-b);
    const loud=sorted[Math.floor(sorted.length*.96)],quiet=sorted[Math.floor(sorted.length*.13)];
    if(loud<.003||peak<.006)throw Error('声音太轻。靠近麦克风，确认收音后重新录制。');
    if(loud<1.3*quiet)throw Error('背景声音可能太强，没法分辨停顿。请在安静处再试。');
    const cutoff=Math.max(.002,loud*.085,Math.min(quiet*1.55,loud*.28));
    let start=-1,end=-1,count=0;
    const pauses=[];
    for(const [i,v] of intensities.entries()){
      if(v<cutoff)continue;
      if(start<0)start=i;
      if(end>=0&&i-end>=(free?41:26))pauses.push([(end+1)*20,i*20]);
      end=i;count++;
    }
    if(count<(free?50:9))throw Error('录到的有效声音太短，先确认录音里能听清自己。');
    const size=64,levels=[];
    for(let i=0;i<size;i++){
      const from=start+Math.floor(i*(end-start+1)/size);
      const to=start+Math.ceil((i+1)*(end-start+1)/size);
      const height=Math.max(...intensities.slice(from,to));
      levels.push(height<cutoff?0:Math.round(Math.min(100,100*Math.sqrt(height/loud))));
    }
    return {seconds:(end-start+1)/50,pauses,levels};
  }
  async function speech(raw,ref,samples,demo){
    const target=ref.replace(/[’‘]/g,"'"),spoken=measure(raw,!ref);
    const audio=Object.hasOwn(VOICE.words,target)&&VOICE.words[target];
    let model=null;
    if(!demo&&audio&&await Sounds.prepare(audio,true)){
      try{model=measure(await samples({blob:Sounds.blob(audio)}))}catch{}
    }
    return {engine:'pace',target,spoken,model};
  }
  function wave(data,label,ref=false){
    return `<div class="pace-readout"><span>${label}</span><b>${data.seconds.toFixed(2)} 秒</b></div>
      <div class="pace-line ${ref?'ref':''}" aria-hidden="true">${data.levels.map(n=>`<i class="${n?'':'silent'}" style="height:${n||5}%"></i>`).join('')}</div>`;
  }
  function study(target){
    const words=[...new Set(VoiceWords(target))];
    return words.length?`<h3>逐词练音</h3><p class="pace-summary">点词查看参考音标，再点单个音练口型。多音词请结合语境核对。</p>
    <div class="word-scores">${words.map(w=>`<button class="guide-word" data-act="pocket-word" data-word="${esc(w)}" aria-pressed="false">${esc(w)}</button>`).join('')}</div>
    <div id="pocket-word" class="word-detail" hidden></div>`:'';
  }
  function VoiceWords(t){return Coach.words(t).filter(w=>Object.hasOwn(lexicon.words,w.toLowerCase()))}
  function chooseWord(b){
    const w=b.dataset.word,[ipa,phones]=lexicon.words[w.toLowerCase()];
    for(const item of $$('[data-act="pocket-word"]'))item.setAttribute('aria-pressed',String(item===b));
    const el=$('#pocket-word');
    el.hidden=false;
    el.innerHTML=`<div class="flex"><b lang="en">${esc(w)} /${esc(ipa)}/</b>${button('say','audio','听这个词','link blue','data-text="'+esc(w)+'"')}</div>
      <div class="phones">${phones.map(p=>`<button data-act="pocket-phone" data-phone="${esc(p)}" class="guide-word">/${esc(p)}/</button>`).join('')}</div>
      <div id="pocket-tip" class="phone-tip">点一个音标，看看怎么发音。</div>`;
    focusPart('#pocket-word');
  }
  function chooseSound(b){
    const p=b.dataset.phone;
    $('#pocket-tip').textContent='/'+p+'/　'+(lexicon.tips[p]||'先慢读这个音，再放回整个词里连读。');
  }
  function report(result,demo){
    const {spoken,model,target}=result;
    const delta=model?spoken.seconds-model.seconds:0;
    const spans=spoken.pauses.slice().sort((a,b)=>(b[1]-b[0])-(a[1]-a[0])).slice(0,4);
    const advice=spans.length?'回听下面标出的停顿。如果它切断了一个语块，就把那一小段连起来多说两遍。':
      model&&Math.abs(delta)>.23*model.seconds?(delta>0?'比示范用时长。试着把功能词轻读，先连成语块，再连成一句。':'比示范用时短。先核对有没有少读词尾，再按自然速度读一次。'):
      '重读你最想强调的词，把其余词轻轻带过。再录一遍，听听重音有没有更清楚。';
    return `<section class="score-report">
      <h3>${demo?'示范音的节奏':'说话节奏'}</h3>
      <p class="pace-summary">去掉开头和结尾的静音，保留中间的停顿。竖线越高代表声音越响。</p>
      ${wave(spoken,demo?'内置示范':'本次录音')}${model?wave(model,'原速示范',true):''}
      ${model?`<p class="pace-summary">用时比示范${delta>=0?'长':'短'} ${Math.abs(delta).toFixed(2)} 秒。自然语速因人而异。</p>`:''}
      <div class="practice-tip"><b>${ico('bulb',16)} 下一遍怎么练</b>${advice}</div>
      ${spans.length?`<div class="gaps"><h3>停顿回听</h3>${spans.map(([a,b])=>button('ai-slice','play',fmt(Math.floor(a/1000))+' · '+((b-a)/1000).toFixed(1)+' 秒','link blue',`data-start="${a}" data-end="${b}" data-gap="1" data-free="${target?0:1}"`)).join('')}</div>`:''}
      ${study(target)}
      <p class="ai-note">随身版在设备上分析音量和停顿，不判定读对了哪些音。配对自己的 AI 电脑后可进行逐音评分。</p>
    </section>`;
  }
  function help(){
    modal('随身版与 Windows AI 版',`<div class="guide">
      <h3>当前设备 · 随身版</h3>
      <p>30 课听说读写都能练。逐句检查用常见搭配和语法规则定位问题，可能漏掉错误，也可能把合适的表达标出来。请结合原意决定是否采纳。</p>
      <p>录音节奏图显示音量随时间的变化，可以对照示范时长、回听停顿、按音标练口型。环境噪声也会被计入。</p>
      <h3>Windows 电脑 · 本地 AI 版</h3>
      <p>在 Windows 上按项目说明安装额外的本地模型，可使用 Qwen 作文批改和 OpenGOP 逐词、逐音素评分。用手机连接自己的电脑后，批改和评分由这台电脑执行。</p>
      <p>两端配对后，进度、作文和批改建议会自动同步。点评分才会把这段录音发给电脑，平时录音只留在这台设备。</p>
      ${Pair.badge()}
      <a class="link blue" href="${Edition.repo}#windows-ai" target="_blank" rel="noopener noreferrer">查看 Windows AI 安装说明</a>
      <p><a class="blue" target="_blank" href="./CMUDICT_LICENSE.txt">CMU 发音词典许可</a></p>
    </div>`);
  }
  return {review,measure,speech,report,help,chooseWord,chooseSound};
})();
