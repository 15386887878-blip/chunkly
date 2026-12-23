/* Audio is inline in the local edition. On Pages each reference is [lesson, byte offset, length]. */
const Sounds=(()=>{
  const loaded=new Map(),pending=new Map(),urls=new Map();
  const name=()=> 'chunkly-audio-'+new URL('./',location.href).href;
  async function cache(){
    try{return await caches.open(name())}catch{return null}
  }
  async function valid(buffer,item){
    if(buffer.byteLength!==item.size)return false;
    if(!globalThis.crypto?.subtle)return true;
    const digest=await crypto.subtle.digest('SHA-256',buffer);
    return [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('')===item.hash;
  }
  async function loadPack(id){
    const item=Edition.packs[id],store=await cache();
    const hit=await store?.match(item.path).catch(()=>null);
    if(hit){
      const data=await hit.arrayBuffer();
      if(await valid(data,item))return data;
      await store.delete(item.path);
    }
    const res=await fetch(item.path,{credentials:'omit',cache:'no-store'});
    if(!res.ok)throw Error('音频未下载');
    const data=await res.arrayBuffer();
    if(!await valid(data,item))throw Error('音频不完整');
    if(store)await store.put(item.path,new Response(data,{headers:{'Content-Type':'application/octet-stream'}})).catch(()=>{});
    return data;
  }
  function ensure(id){
    if(!pending.has(id))pending.set(id,loadPack(id).finally(()=>pending.delete(id)));
    return pending.get(id);
  }
  const ready=ref=>!Array.isArray(ref)||loaded.has(ref[0]);
  async function prepare(ref,silent=false){
    if(ready(ref))return true;
    try{loaded.set(ref[0],await ensure(ref[0]));return true}
    catch{
      if(!silent)toast('这段音频尚未保存，请联网重试或到「安装与分享」下载全部音频。');
      return false;
    }
  }
  function blob(ref){
    if(!Array.isArray(ref))return new Blob([Uint8Array.from(atob(ref),c=>c.charCodeAt(0))],{type:'audio/mpeg'});
    return new Blob([new Uint8Array(loaded.get(ref[0]),ref[1],ref[2])],{type:'audio/mpeg'});
  }
  function source(ref){
    if(!Array.isArray(ref))return 'data:audio/mpeg;base64,'+ref;
    const id=ref.join(':');
    if(!urls.has(id))urls.set(id,URL.createObjectURL(blob(ref)));
    return urls.get(id);
  }
  async function status(){
    const store=await cache();
    if(!store)return -1;
    const keys=new Set((await store.keys()).map(req=>req.url));
    return Edition.packs.filter(p=>keys.has(new URL(p.path,location.href).href)).length;
  }
  async function offline(onProgress){
    const store=await cache();
    if(!store)throw Error('该浏览器暂不支持离线缓存，可以继续在线学习。');
    const list=Edition.packs.map((_,i)=>i);
    let n=0;
    await Promise.all([0,1,2].map(async()=>{
      while(list.length){
        const id=list.shift();
        try{await ensure(id);if(await store.match(Edition.packs[id].path))onProgress(++n)}
        catch{/* Other lessons can still be downloaded. */}
      }
    }));
    if(n<Edition.packs.length)throw Error('部分课程没能保存。请检查网络和剩余空间，再点继续下载。');
    const keep=new Set(Edition.packs.map(p=>new URL(p.path,location.href).href));
    for(const req of await store.keys())if(!keep.has(req.url))await store.delete(req);
  }
  return {ready,prepare,source,blob,status,offline};
})();

const Portal=(()=>{
  let installEvent=null,installed=false,ready=false,updated=false,downloading=false,downloaded=null,warning='';
  const standalone=()=>installed||!!(Edition.web&&(window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone));
  function refresh(){
    const el=$('#app-download');
    if(el)el.innerHTML=panel();
    const info=$('#app-install');
    if(info)info.innerHTML=installPanel();
  }
  function start(){
    if(!Edition.web)return;
    window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;refresh()});
    window.addEventListener('appinstalled',()=>{installed=true;installEvent=null;refresh();toast('已添加拾句，今后可以从桌面打开。')});
    if(!('serviceWorker' in navigator))return;
    navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(reg=>{
      const watch=()=>{if(reg.waiting&&navigator.serviceWorker.controller){updated=true;refresh()}};
      watch();
      reg.addEventListener('updatefound',()=>reg.installing?.addEventListener('statechange',watch));
      return navigator.serviceWorker.ready;
    }).then(()=>{ready=true;refresh()}).catch(()=>{warning='浏览器未能缓存应用，请检查网络和网站存储权限。';refresh()});
  }
  function installPanel(){
    if(!Edition.web)return `<p>在手机上扫码，或打开下方网址，再添加到主屏幕。配对后可自动同步学习进度。</p><a class="primary portal-open" href="${Edition.url}" target="_blank" rel="noopener noreferrer">打开网页版 ${ico('right',16)}</a>`;
    if(standalone())return `<p class="portal-done">${ico('check',17)} 正在使用独立应用模式</p>`;
    const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1);
    const android=/Android/.test(navigator.userAgent);
    const msg=ios?'用 Safari 打开，点分享，选择「添加到主屏幕」，再点「添加」。':
      android?'用 Chrome 打开，点右上角菜单，选择「安装应用」或「添加到主屏幕」。':
      '用 Edge 或 Chrome 打开，点地址栏的安装图标，或在浏览器菜单里选择安装。Mac 也可用 Safari 的「添加到程序坞」。';
    return `${installEvent?button('portal-install','download','安装拾句','primary wide'):''}<p>${msg}</p>
      ${ios||android?'<small>如果在微信内，请先点右上角菜单，在系统浏览器中打开。</small>':''}`;
  }
  function panel(){
    const count=Edition.packs.length,n=downloaded||0,full=n===count;
    const size=(Edition.packs.reduce((s,p)=>s+p.size,0)/1000000).toFixed(1);
    const message=updated?'有新版本，关闭所有拾句窗口后重新打开即可更新。':ready?'应用和文字课程已离线保存。':'正在确认离线支持，首次使用请保持联网。';
    return `<div class="flex"><b>离线学习</b><small>${downloaded===null?'正在检查':downloaded===-1?'当前仅在线可用':n+' / '+count+' 课音频'}</small></div>
      <div class="portal-meter"><i style="width:${Math.max(0,n/count*100)}%"></i></div>
      <p>${message}${full?'全部内置音频已保存。':'打开课程时会自动保存该课音频，也可一次下载完整课程。'}</p>
      ${warning?`<p role="alert" class="portal-warning">${esc(warning)}</p>`:''}
      ${full||downloaded===-1?'':button('portal-download','download',downloading?'下载中…':(n>1?'继续下载':'下载全部音频')+' · 共 '+size+' MB','secondary wide',downloading?'disabled':'')}`;
  }
  async function show(){
    modal('安装与分享',`<div class="portal">
      <div class="portal-share"><img src="${Edition.qr}" alt="拾句应用二维码" width="132" height="132">
        <div><h3>手机扫码，打开拾句</h3><p>免费使用，无需注册。每位学习者的进度和录音保存在自己的设备上。</p>
        <div class="actions">${button('portal-copy','copy','复制链接','primary')}${navigator.share?button('portal-share','share','分享','secondary'):''}</div></div>
      </div>
      <a id="portal-link" target="_blank" rel="noopener noreferrer" href="${Edition.url}">${Edition.url}</a>
      <section><h3>${ico('device',18)} 安装到桌面或主屏幕</h3><div id="app-install">${installPanel()}</div></section>
      ${Edition.web?`<section id="app-download" aria-live="polite">${panel()}</section>`:''}
      ${Pair.badge()}
      <section><h3>手动备份</h3><p>在旧设备导出备份，传到新设备后恢复。请先备份新设备上的已有记录。录音请单独下载。</p>
        <div class="actions">${button('export','download','导出进度','link blue')}${button('restore','upload','恢复备份','link blue')}${button('guide','help','使用指南','link blue')}</div></section>
      <div class="portal-footer"><a target="_blank" rel="noopener noreferrer" href="${Edition.repo}">GitHub 项目</a>${button('ai-help','target','了解批改与发音功能','link blue')}</div>
    </div>`);
    if(Edition.web&&!downloading){
      try{downloaded=await Sounds.status()}catch{downloaded=-1}
      refresh();
    }
  }
  function warm(){
    if(!Edition.web)return;
    const ref=TRACKS[unit().id].src;
    if(!Sounds.ready(ref))void Sounds.prepare(ref,true);
    const clip=VOICE.clips[current]?.src;
    if(page==='today'&&clip&&clip[0]!==ref[0])void Sounds.prepare(clip,true);
  }
  async function action(act){
    if(act==='portal-show')return show();
    if(act==='portal-copy'){
      try{await navigator.clipboard.writeText(Edition.url);toast('已经复制应用链接。')}
      catch{const range=document.createRange();range.selectNodeContents($('#portal-link'));const s=window.getSelection();s.removeAllRanges();s.addRange(range);toast('已选中网址，请复制或长按复制。')}
    }
    if(act==='portal-share'){
      try{await navigator.share({title:Edition.title,text:'一起用拾句练习英语听说读写',url:Edition.url})}
      catch(e){if(e.name!=='AbortError')toast('请改用复制链接分享。')}
    }
    if(act==='portal-install'&&installEvent){
      const prompt=installEvent;installEvent=null;
      try{await prompt.prompt();await prompt.userChoice}finally{refresh()}
    }
    if(act==='portal-download'&&!downloading){
      downloading=true;warning='';refresh();
      try{
        await Sounds.offline(n=>{downloaded=Math.max(n,downloaded||0);refresh()});
        toast('30 课音频已保存在这台设备上。');
      }catch(err){warning=err.message}
      finally{downloading=false;downloaded=await Sounds.status().catch(()=>-1);refresh()}
    }
  }
  return {start,warm,action};
})();
