/* The local edition hosts. The web edition initiates all AI and sync requests.
   No local API URL, session key, microphone access or remote commands on this wire. */
const Pair=(()=>{
  const HOST=!Edition.web,side=HOST?0:1,appId='chunkly-pair-v1:'+Edition.url;
  const storage='chunkly.device.v1',backupKey=storage+'.before',editsKey=storage+'.edits';
  const alphabet='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const clean=s=>s.toUpperCase().replace(/[\s-]/g,'');
  const valid=s=>typeof s==='string'&&s.length===26&&[...s].every(c=>alphabet.includes(c));
  const grouped=s=>s.match(/.{6}$|.{5}/g).join(' ');
  const createCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(26)),n=>alphabet[n%32]).join('');
  const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
  const disconnected='电脑已断开。请在两端打开拾句，连接后再试。';
  let lib,config,packet,link,queued,expires,heartbeat,incoming='',qr='',warn='',notice='',lastResult='';
  let flags={},busyAI=false,hostStatusAt=0,hostCheck,reviewCount=0;
  const paired=()=>!!config?.peer;
  const online=()=>!!(paired()&&link?.ok&&link.peer===config.peer);
  const ready=kind=>HOST||online()&&!!flags[kind];
  const helper=()=>lib??=loadPairLibrary();
  const safeToApply=()=>!(Media.isRecording()||Tutor.speechBusy()||Tutor.anyWriting()||
    (dlg.open&&!$('#pair-panel'))||document.activeElement?.matches?.('input,textarea,select,[contenteditable="true"]'));
  const persist=()=>localStorage.setItem(storage,JSON.stringify({...config,ver:packet.ver}));
  const matches=(c,id)=>c===link&&paired()&&id===config.peer&&c.peer===id;
  function failSync(msg='同步暂停，请检查存储空间并导出备份。'){
    warn=msg;refresh();
  }
  function capture(){
    if(!paired()||!packet)return false;
    const next=Progress.capture(Progress.pack(state),packet.data,packet.ver,side);
    if(Object.keys(next.ver).every(k=>next.ver[k]===packet.ver[k]))return false;
    packet=next;persist();
    return true;
  }
  function changed(){
    if(!paired())return;
    try{
      if(!capture())return;
      if(link)link.dirty=true;
      if(online())schedule(850);
      refresh();
    }catch{failSync()}
  }
  function apply(remote){
    capture();
    const result=Progress.merge(packet,remote,side);
    if(result.dirty){
      const next=result.changed?Progress.unpack(state,result.packet.data):null;
      if(result.conflicts.length){
        const saved=[...result.conflicts,...(read(editsKey)||[])].slice(0,12);
        localStorage.setItem(editsKey,JSON.stringify(saved));reviewCount=saved.length;
        toast('两端改动有重叠，已在「设备配对」保留两份文字。');
      }
      if(next){
        const raw=JSON.stringify(next);
        if(!Edition.web&&!Desktop.canWrite(raw))return failSync('电脑进度暂时无法保存，请检查学习窗口。');
        localStorage.setItem(KEY,raw);state=next;
        if(!Edition.web)Desktop.saved(raw);
      }
      packet=result.packet;
      persist();
      if(next)render();
    }
    warn='';lastResult=new Date().toLocaleTimeString('zh-CN',{hour12:false});
    refresh();
  }
  function accept(c,id){
    if(!link||link!==c||id!==c.peer||paired()||Date.now()>c.until)return false;
    const base=Progress.pack(state);
    packet=Progress.capture(base,{},Object.create(null),side);
    try{
      localStorage.setItem(backupKey,JSON.stringify(state));
      config={code:c.code,peer:id,host:HOST};
      persist();
    }catch{
      config=packet=null;failSync('空间不足，未配对。请先导出进度并腾出存储空间。');return false;
    }
    qr='';clearTimeout(expires);c.dirty=true;
    notice='';refresh();return true;
  }
  async function checkAI(force=false){
    if(!HOST)return;
    if(!force&&Date.now()-hostStatusAt<30000)return;
    if(hostCheck)return hostCheck;
    hostCheck=Tutor.localStatus().then(s=>{flags={writing:!!s.writing,speech:!!s.speech}})
      .catch(()=>{flags={writing:false,speech:false}})
      .finally(()=>{hostStatusAt=Date.now();hostCheck=null;refresh()});
    return hostCheck;
  }
  function setOnline(c,ok){
    if(c!==link)return;
    if(!ok||!c.ok)c.dirty=true;
    c.ok=ok;c.seen=Date.now();refresh();
  }
  function schedule(ms=0){
    clearTimeout(queued);queued=setTimeout(()=>{
      const c=link;
      if(!c?.peer)return;
      if(HOST){
        if(paired())c.wake.send(true,{target:c.peer}).catch(()=>{if(link===c)c.dirty=true});
      }else void poll(c);
    },ms);
  }
  async function poll(c){
    if(c!==link||!c.peer||HOST)return;
    if(c.running){c.repeat=true;return}
    c.running=true;
    const target=c.peer;
    try{
      const result=await c.hello.request(1,{target,timeoutMs:10000});
      if(c!==link||target!==c.peer)return;
      if(result?.waiting){notice='请在电脑上核对下方识别码并确认。';refresh();return}
      if(!result?.ok){notice='此电脑已绑定其他设备。请在电脑上重新配对。';refresh();return}
      if(!paired()&&!accept(c,target))return;
      if(!matches(c,target))return;
      flags=result.flags||{};notice='';setOnline(c,true);
      if(!c.dirty&&!result.dirty&&Date.now()-(c.synced||0)<120000)return;
      capture();
      c.dirty=false;
      const ret=await c.sync.request(packet,{target,timeoutMs:30000});
      if(!matches(c,target))return;
      if(ret?.wait||!safeToApply()){
        c.dirty=true;c.wait=true;schedule(2000);refresh();return;
      }
      c.wait=false;
      if(!ret?.packet){c.dirty=true;failSync('电脑未能合并，请在电脑上检查提示。');return}
      try{apply(ret.packet);c.synced=Date.now()}catch{c.dirty=true;failSync('进度未合并。请检查两端版本与存储空间。')}
    }catch{
      if(c===link&&c.peer===target)setOnline(c,false);
    }finally{
      c.running=false;
      if(c===link&&c.repeat){c.repeat=false;schedule(350)}
    }
  }
  async function receiveAI(c,body,{userId,metadata}){
    if(!HOST||!matches(c,userId)||!c.ok)throw Error('未授权的设备。');
    if(busyAI)throw Error('电脑正在分析上一份练习，请稍后再试。');
    busyAI=true;refresh();
    try{
      const res=await Tutor.relay(body,metadata);
      if(!matches(c,userId))throw Error(disconnected);
      return {value:res};
    }catch(e){return {error:String(e.message).slice(0,300)}}
    finally{busyAI=false;refresh()}
  }
  async function request(kind,body,ref=''){
    if(HOST||!online()||!ready(kind))throw Error(disconnected);
    const c=link,target=c.peer;
    let result;
    try{
      result=await c.ai.request(kind==='speech'?new Uint8Array(body.buffer,body.byteOffset,body.byteLength):body,
        {target,timeoutMs:345000,metadata:{kind,ref}});
    }catch{throw Error('与电脑通信中断或超时。请检查两端连接后重试。')}
    if(!matches(c,target))throw Error(disconnected);
    if(result.error)throw Error(result.error);
    return result.value;
  }
  function listen(c){
    const room=c.room,rpc=name=>room.makeAction(name,{kind:'request'});
    c.hello=rpc('hello');c.ai=rpc('assist');c.sync=rpc('sync');c.wake=room.makeAction('wake');
    if(HOST){
      c.hello.onRequest(async (v,{userId})=>{
        if(link!==c||v!==1||c.peer!==userId)return {ok:false};
        if(!paired())return {waiting:true};
        if(!matches(c,userId))return {ok:false};
        await checkAI();
        if(!matches(c,userId))return {ok:false};
        setOnline(c,true);return {ok:true,flags,dirty:c.dirty};
      });
      c.ai.onRequest((data,ctx)=>receiveAI(c,data,ctx));
      c.sync.onRequest((data,{userId})=>{
        if(!matches(c,userId)||!c.ok)return {ok:false};
        if(!safeToApply()){c.wait=true;refresh();return {wait:true}}
        try{
          c.wait=false;c.dirty=false;apply(data);return {packet};
        }catch{
          c.dirty=true;failSync('进度未合并。请检查两端版本与存储空间。');return {ok:false};
        }
      });
    }else{
      c.wake.onMessage((_,{userId})=>{if(c===link&&userId===c.peer){c.dirty=true;schedule(80)}});
    }
    room.onUserJoin(({userId})=>{
      if(c!==link||c.peer&&c.peer!==userId)return;
      if(paired()&&config.peer!==userId){
        notice='检测到不同的设备身份，连接已拒绝。更换浏览器后需双方重新配对。';refresh();return;
      }
      c.peer=userId;c.dirty=true;
      if(!paired()){
        notice=HOST?'请和手机核对识别码，确认后才会同步。':'正在等待电脑确认…';
        if(HOST&&!$('#pair-panel'))toast('收到手机配对请求，请打开设备配对核对。');
      }
      refresh();if(!HOST)schedule(50);
    });
    room.onUserLeave(({userId})=>{
      if(c!==link||userId!==c.peer)return;
      c.peer='';notice='';setOnline(c,false);
    });
  }
  function stop(){
    clearTimeout(queued);clearTimeout(expires);clearInterval(heartbeat);
    const c=link;link=null;
    c?.room?.leave().catch(()=>{});
    if(!HOST)flags={};
    notice=warn=lastResult=qr='';
  }
  function detach(){
    stop();config=packet=null;incoming='';
    localStorage.removeItem(storage);refresh();
  }
  async function connect(code){
    stop();incoming='';
    const c=link={code,until:Date.now()+300000,dirty:true,peer:'',ok:false};
    if(!paired()){
      expires=setTimeout(()=>{
        if(link===c&&!paired()){stop();notice='配对已超时，请在电脑上重新生成配对码。';refresh()}
      },300000);
    }
    try{
      if(!globalThis.crypto?.subtle||!globalThis.RTCPeerConnection)throw Error();
      if(HOST&&!paired()){
        const image=helper().qr(0,'M');
        image.addData(Edition.url+'#join='+code);image.make();
        qr=image.createDataURL(4,16);
      }
      refresh();
      const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(appId+'/'+code));
      if(link!==c)return;
      const topic=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
      c.room=helper().joinRoom({appId,password:code,identity:'local',maxUsers:2,maxReceiveBytes:21*1024*1024,
        relayConfig:{urls:['wss://relay.primal.net','wss://nos.lol','wss://nostr.mom','wss://relay.nostr.net'],redundancy:4},
        rtcConfig:{iceServers:[{urls:['stun:stun.cloudflare.com:3478','stun:stun.l.google.com:19302']}]}
      },topic);
      listen(c);
      const me=await c.room.getSelf();
      if(c!==link)return;
      c.self=me.userId;c.temporary=me.identityPersistence!=='local';refresh();
      heartbeat=setInterval(()=>{
        if(c!==link)return;
        if(c.ok&&Date.now()-c.seen>65000)setOnline(c,false);
        if(!HOST&&c.peer&&!c.running&&(!c.ok||Date.now()-c.seen>15000))void poll(c);
        if(!c.peer&&Date.now()>c.until-270000&&!notice){
          notice='尚未连上。建议两端使用同一 Wi-Fi，保持页面打开。部分网络会限制直连，可以换网络重试。';refresh();
        }
      },2500);
    }catch{
      if(c===link){stop();failSync('此浏览器无法建立直连。请使用新版 Safari、Edge 或 Chrome，并允许网站存储。')}
    }
  }
  function start(){
    const q=location.hash.match(/^#join=([A-Z2-9]{26})$/);
    if(q&&Edition.web){
      if(valid(q[1]))incoming=q[1];
      history.replaceState(null,'',location.pathname+location.search);
    }
    reviewCount=read(editsKey)?.length||0;
    const saved=read(storage);
    if(saved?.host===HOST&&valid(saved.code)&&typeof saved.peer==='string'&&saved.peer){
      config={code:saved.code,peer:saved.peer,host:HOST};
      const data=Progress.pack(state);
      packet=Progress.capture(data,data,saved.ver||{},side);void connect(config.code);
    }
    if(q)show();
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden&&paired()){
        if(!link)void connect(config.code);
        else if(link.peer){link.dirty=true;schedule(200)}
      }
    });
    window.addEventListener('online',()=>{if(paired()&&!online())void connect(config.code)});
    window.addEventListener('storage',ev=>{
      if(ev.key===storage&&paired()&&read(storage)?.peer!==config.peer){
        stop();config=packet=null;refresh();
      }
    });
    window.addEventListener('pagehide',()=>stop());
    window.addEventListener('pageshow',e=>{if(e.persisted&&paired()&&!link)void connect(config.code)});
  }
  function titleText(){
    if(warn)return '需要检查同步';
    if(online())return flags.writing&&flags.speech?'AI 已连接':'设备已连接';
    if(paired())return '等待'+(HOST?'手机':'电脑')+'上线';
    if(link)return '等待配对确认';
    return HOST?'连接我的手机':'连接我的电脑';
  }
  function badgeInner(){
    const detail=online()?(link.wait?'编辑或录音结束后继续同步':link.dirty?'进度同步中…':lastResult?'已同步 · '+lastResult:'正在核对进度…'):
      paired()?'离线可练，重连后自动同步':HOST?'让手机使用本机 AI，自动同步进度':'启用 AI 批改、发音评分和自动同步';
    return `<span class="pair-device">${ico('device',19)}</span><span><b>${titleText()}</b><small>${detail}</small></span>${ico('right',16)}`;
  }
  const badge=()=>button('pair-open','',badgeInner(),'pair-badge','data-linked="'+online()+'"');
  const privacy=()=>`<p class="pair-privacy">仅与自己的设备配对。两端会自动同步练习记录、收藏、笔记、作文及反馈。录音留在原设备，点 AI 评分时才把所选声音发往配对电脑。配对使用公共信令和 STUN 服务协助联网，这些服务可看到网络地址。学习内容通过 WebRTC 加密直传。</p>`;
  function status(){
    const computer=HOST?'本机':'电脑';
    const known=HOST||online();
    const label=known?flags.writing&&flags.speech?'两项模型已安装':flags.writing?'发音模型不可用':flags.speech?'写作模型不可用':hostCheck?'正在检查本机 AI…':'等待启动电脑 AI 服务':paired()?'重连后可使用电脑 AI':'配对后可使用电脑 AI';
    return `<div class="pair-summary" data-linked="${online()}">
      <div class="pair-label">${ico('device',20)}<b>${titleText()}</b></div>
      <div class="pair-features"><span class="${flags.writing&&known?'ok':''}">${ico('pen',16)} Qwen3 批改</span><span class="${flags.speech&&known?'ok':''}">${ico('mic',16)} OpenGOP 评分</span></div>
      <small>${busyAI?'正在处理手机端的练习…':label}${paired()?' · '+(link?.wait?'编辑或录音结束后继续同步':online()&&link?.dirty?'正在同步':lastResult?'上次同步 '+lastResult:'等待同步'):''}</small>
    </div>
    ${warn?`<p class="portal-warning" role="alert">${esc(warn)}</p>`:''}
    ${notice?`<p>${esc(notice)}</p>`:''}
    ${link?.temporary?'<p class="portal-warning">浏览器未能持久保存身份，下次使用可能需要重新配对。</p>':''}
    ${paired()&&known&&(!flags.writing||!flags.speech)?`<p>请在${computer}上双击「启动拾句AI.cmd」，保持学习页打开。服务未启动时仍可同步记录。</p>`:''}`;
  }
  function view(){
    const c=link,joined=paired();
    let body='';
    if(joined){
      body=`<p>请保持电脑唤醒，并在两端打开拾句。重新上线会自动合并进度。正在看的页面、播放速度和录音各自保留。</p>
        <div class="actions">${button('pair-retry','redo',online()?'立即同步':'重新连接','primary')}${button('pair-forget','','解除配对','link')}</div>`;
    }else if(c){
      const fingerprint=(HOST?c.peer:c.self)?.slice(-6);
      body=(c.peer&&fingerprint?`<div class="pair-confirm">手机识别码<strong>${esc(fingerprint)}</strong><small>核对两端的 6 位字符，注意大小写。</small></div>
        ${HOST?button('pair-approve','check','一致，允许这台手机连接','primary wide'):''}`:
        HOST?`<p>用手机系统相机扫码，打开拾句并点「确认连接」。如果已经添加到主屏幕，请在应用里输入下方配对码。</p>
          ${qr?`<img class="pair-qr" src="${qr}" alt="本次配对二维码">`:''}
          <label class="field">私人配对码 · 5 分钟内确认<input readonly autocomplete="off" id="pair-code" value="${grouped(c.code)}"></label>
          ${button('pair-copy','copy','复制配对码','link blue')}<small>请勿分享这张二维码或配对码。</small>`:
          '<p>正在寻找电脑。请保持电脑上的配对窗口打开。</p>')+
        button('pair-forget','','取消配对','link wide');
    }else if(HOST){
      body=`<p>先双击「启动拾句AI.cmd」，再生成配对码。手机连接后即可使用这台电脑的模型，无需下载到手机。</p>${button('pair-create','device','生成配对二维码','primary wide')}`;
    }else{
      body=`<p>在自己的电脑上打开拾句 Windows 版，点右上角的设备图标，生成配对二维码。也可在这里输入电脑显示的 26 位配对码。</p>
        <label class="field">电脑配对码<input id="pair-input" aria-describedby="pair-error" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="60" placeholder="粘贴或输入配对码" value="${incoming?grouped(incoming):''}"></label>
        <span id="pair-error" role="alert"></span>
        ${button('pair-join','device','确认连接','primary wide')}
        <p><a class="blue" target="_blank" rel="noopener noreferrer" href="${Edition.repo}/releases/latest">下载 Windows 版</a>　<a class="blue" target="_blank" rel="noopener noreferrer" href="${Edition.repo}#windows-ai">安装说明</a></p>`;
    }
    return `<div id="pair-status" aria-live="polite">${status()}</div>
      ${body}${privacy()}
      <div class="pair-rescue">${reviewCount?button('pair-edits','books','查看两端的文字版本 · '+reviewCount,'link blue'):''}${localStorage.getItem(backupKey)?button('pair-archive','download','下载本机配对前备份','link blue'):''}${button('export','download','导出当前进度','link blue')}</div>`;
  }
  function show(){
    modal('设备配对与同步',`<div class="portal" id="pair-panel">${view()}</div>`);
    if(HOST)void checkAI(true);
  }
  let oldMode='',oldAI='';
  function refresh(){
    const pane=$('#pair-panel');
    if(pane){
      const mode=[paired(),!!link,link?.peer,link?.self,online(),reviewCount].join(':');
      if(oldMode!==mode&&!$('#pair-input'))pane.innerHTML=view();
      else if($('#pair-status'))$('#pair-status').innerHTML=status();
      oldMode=mode;
    }
    for(const btn of $$('.pair-badge')){
      btn.dataset.linked=String(online());btn.innerHTML=badgeInner();
    }
    const tool=$('[data-act="pair-open"].icon');
    if(tool)tool.dataset.linked=String(online());
    const ai=[ready('writing'),ready('speech')].join(',');
    if(oldAI!==ai&&Edition.web&&typeof current!=='undefined'&&current&&!Media.isRecording()){
      oldAI=ai;
      if(!document.activeElement?.matches?.('input,textarea,select')&&!Tutor.speechBusy()&&!Tutor.anyWriting())render();
      else Tutor.refreshLabels();
    }
  }
  function editVersions(){
    const list=read(editsKey)||[];
    const showText=v=>v===undefined?'（已删除）':typeof v==='string'?v:Array.isArray(v)?v[0]:v.revision||v.draft||v.text||'（空白）';
    modal('两端的文字版本',`<div class="portal"><p>以下保留最近 12 处重叠修改。选中需要的文字可复制回练习。</p>${list.map(x=>`<section class="pair-versions"><b>${x.key.startsWith('unit/')?'第 '+(+x.key.split('/')[1]+1)+' 课 · ':''}${esc(new Date(x.at).toLocaleString('zh-CN'))}</b><h3>电脑</h3><p lang="en">${esc(showText(x.computer))}</p><h3>手机</h3><p lang="en">${esc(showText(x.phone))}</p></section>`).join('')}${button('pair-open','','返回配对设置','link blue')}</div>`);
  }
  async function action(act){
    if(act==='pair-open')return show();
    if(act==='pair-create'&&HOST&&!paired()){
      if(!globalThis.crypto?.getRandomValues)throw Error('请更新浏览器后重试。');
      return connect(createCode());
    }
    if(act==='pair-join'&&!HOST&&!paired()){
      const code=clean($('#pair-input').value);
      if(!valid(code)){
        $('#pair-error').textContent='配对码应为 26 位字母和数字，请核对电脑上的配对码。';
        $('#pair-input').focus();return;
      }
      $('#pair-input').blur();$('#pair-input').remove();oldMode='';return connect(code);
    }
    if(act==='pair-copy'&&link&&!paired()){
      try{await navigator.clipboard.writeText(link.code);toast('已复制私人配对码，请妥善保管。')}
      catch{$('#pair-code').select();toast('已选中，请手动复制。')}
    }
    if(act==='pair-approve'&&HOST&&link?.peer&&!paired()&&accept(link,link.peer))schedule();
    if(act==='pair-retry'&&paired()){
      if(!online())return connect(config.code);
      link.dirty=true;if(HOST)await checkAI(true);schedule();refresh();
    }
    if(act==='pair-forget'){
      if(paired())modal('解除配对',`<p>这台设备的进度和录音会保留。解除后不再自动同步或提供远程 AI。另一台设备也可在此解除配对。</p><div class="actions">${button('pair-open','','返回','secondary')}${button('pair-clear','','确认解除','primary')}</div>`);
      else{stop();incoming='';show()}
    }
    if(act==='pair-clear'){detach();show()}
    if(act==='pair-edits')editVersions();
    if(act==='pair-archive'){const old=read(backupKey);if(old)backup(old,'配对前备份')}
  }
  return {start,ready,request,changed,show,action,badge,online,paired,detach,refresh};
})();
