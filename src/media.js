/* Only user-initiated recording requests a microphone. Paired scoring is opt-in. */
const Media = (() => {
  let db, playing, segment, stream, rec, recTimeout, recTimer, loading=false, epoch=0, speechDone, series=false;
  const urls = new Map(), files = new Map();
  const audioSrc = Sounds.source;
  function attach(key,row){
    if(urls.has(key)) URL.revokeObjectURL(urls.get(key));
    urls.delete(key); files.delete(key);
    if(row){ urls.set(key,URL.createObjectURL(row.blob));files.set(key,row) }
  }
  function init(){
    return new Promise(resolve=>{
      try {
        const open=indexedDB.open('chunkly-audio-1',1);
        open.onupgradeneeded=()=>open.result.createObjectStore('sounds');
        open.onblocked=open.onerror=()=>resolve();
        open.onsuccess=()=>{
          db=open.result;
          const read=db.transaction('sounds').objectStore('sounds').openCursor();
          read.onerror=()=>resolve();
          read.onsuccess=()=>{
            const c=read.result;
            if(!c) return resolve();
            if(c.value?.blob instanceof Blob)attach(c.key,c.value);
            c.continue();
          };
        };
      }catch{resolve()}
    });
  }
  async function store(key,row){
    attach(key,row);
    if(!db)return false;
    return new Promise(resolve=>{
      try{
        const tx=db.transaction('sounds','readwrite'),sounds=tx.objectStore('sounds');
        tx.oncomplete=()=>resolve(true);
        tx.onabort=tx.onerror=()=>resolve(false);
        if(row)sounds.put(row,key);else sounds.delete(key);
      }catch{resolve(false)}
    });
  }
  function stop(clear=false){
    StoryPlayer.pause(clear);
    epoch++; series=false;speakingId=null;
    if(playing){
      const a=playing; playing=null; a.pause(); a.oncancel?.();
    }
    if(speechDone){const resolve=speechDone;speechDone=null;window.speechSynthesis?.cancel();resolve(false)}
    if(clear){segment=null}
    paint();
  }
  function paint(){
    const current=segment && playing===segment;
    document.querySelectorAll('[data-act="clip"]').forEach(b=>{
      const running=current||b.dataset.id===speakingId;
      if(b.dataset.live===String(running))return;
      b.dataset.live=String(running);b.innerHTML=ico(running?'pause':'play',23);
      b.title=running?'暂停':'播放示范';
      b.setAttribute('aria-label',b.title);
    });
    document.querySelectorAll('[data-act="series"]').forEach(b=>b.innerHTML=ico(series?'stop':'play',17)+(series?'停止连播':'连播'));
    const elapsed=segment?.currentTime||0;
    const wave=document.querySelector('.wave');
    if(wave){
      const d=segment?.duration||Number(wave.dataset.seconds);
      const count=wave.children.length;
      Array.from(wave.children).forEach((bar,i)=>bar.classList.toggle('passed',i/count<elapsed/d));
      wave.setAttribute('aria-valuenow',String(Math.round(elapsed/d*100)||0));
      document.querySelector('.position').textContent=fmt(Math.floor(elapsed));
    }
    document.querySelectorAll('.speaking').forEach(b=>b.classList.remove('speaking'));
    if(playing?.control)playing.control.classList.add('speaking');
  }
  let speakingId=null;
  function once(src,rate,control){
    return new Promise(resolve=>{
      const a=playing=new Audio(src);
      a.control=control;a.playbackRate=rate;
      function settle(ok){
        if(playing===a)playing=null;
        paint(); resolve(ok);
      }
      a.oncancel=()=>settle(false);
      a.onended=()=>settle(true);
      a.play().catch(()=>{toast('当前音频无法播放，请检查浏览器的声音设置。');settle(false)});
      paint();
    });
  }
  async function speak(line,rate,button){
    const ref=Object.hasOwn(VOICE.words,line)&&VOICE.words[line],token=epoch;
    if(ref){
      if(!Sounds.ready(ref)&&(!await Sounds.prepare(ref)||token!==epoch))return false;
      return once(audioSrc(ref),rate,button);
    }
    return new Promise(resolve=>{
      if(!window.speechSynthesis){toast('此浏览器没有可用的朗读服务，可导入本地原声。');return resolve(false)}
      const u=new SpeechSynthesisUtterance(line);
      u.lang='en-US';u.rate=rate;
      const voices=window.speechSynthesis.getVoices();
      const voice=voices.find(v=>v.localService&&/^en[-_]/i.test(v.lang));
      if(voice)u.voice=voice;
      if(!voice){toast('系统未提供本地英文语音。请稍后重试，或导入原声。');return resolve(false)}
      speechDone=resolve;
      u.onend=u.onerror=e=>{
        if(speechDone!==resolve)return;
        speechDone=null;
        if(e.type==='error')toast('系统英文朗读不可用，可以导入原声。');
        resolve(e.type==='end');
      };
      window.speechSynthesis.speak(u);
    });
  }
  async function say(line,button,rate=1){
    const repeat=button&&playing?.control===button;
    stop(); if(repeat||busy())return;
    await speak(line,rate,button);
  }
  async function playList(lines,rate){
    const cancel=series;
    stop(); if(cancel||busy())return;
    series=true;paint();
    const id=epoch;
    for(const text of lines){
      if(id!==epoch || !await speak(text,rate))break;
      await new Promise(resolve=>setTimeout(resolve,500));
    }
    if(epoch===id){series=false;paint()}
  }
  function prepare(c,rate,loop){
    if(segment?.unit===c.id)return segment;
    const src=urls.get('clip-'+c.id) || (VOICE.clips[c.id]&&audioSrc(VOICE.clips[c.id].src));
    if(!src)return;
    const a=segment=new Audio(src);
    a.unit=c.id;a.playbackRate=rate;a.loop=loop;
    a.ontimeupdate=paint;
    a.onended=()=>{if(playing===a)playing=null; paint()};
    return a;
  }
  async function clip(c,rate,loop){
    if(busy())return;
    const cancel=(segment&&playing===segment)||speakingId===c.id;
    speakingId=null;stop();if(cancel)return;
    const ref=VOICE.clips[c.id]?.src,serial=epoch;
    if(ref&&!urls.has('clip-'+c.id)&&!Sounds.ready(ref)&&(!await Sounds.prepare(ref)||serial!==epoch))return;
    const a=prepare(c,rate,loop);
    if(!a){
      const token=epoch;
      speakingId=c.id;paint();
      do {
        for(const s of ChunkModel.samples(c)){
          if(token!==epoch || !await speak(s.en,rate)){ if(speakingId===c.id)speakingId=null;paint();return }
        }
      }while(token===epoch&&isLoop);
      speakingId=null;paint();return;
    }
    playing=a;paint();
    try{await a.play()}catch{if(playing===a){toast('音频未能播放，请再试一次。');stop(true)}}
  }
  async function seek(c,rate,loop,pct){
    const ref=VOICE.clips[c.id]?.src,serial=epoch;
    if(ref&&!urls.has('clip-'+c.id)&&!Sounds.ready(ref)&&(!await Sounds.prepare(ref)||serial!==epoch))return;
    const a=prepare(c,rate,loop);
    if(!a)return;
    const move=()=>{a.currentTime=Math.min(a.duration,Math.max(0,pct*a.duration));paint()};
    if(isFinite(a.duration))move();else a.addEventListener('loadedmetadata',move,{once:true});
  }
  function speed(r){ if(segment)segment.playbackRate=r }
  function repeat(on){ if(segment)segment.loop=on }
  function busy(){
    if(rec||loading){toast('请先结束当前录音。');return true}
    return false;
  }
  async function record(key,limit,button){
    if(rec){finish();return}
    if(loading)return;
    if(Tutor.speechBusy()){toast('请等上一段录音分析完成再录制。');return}
    if(key.startsWith('pron-')&&!Tutor.validRef())return;
    stop();
    if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder){toast('此浏览器不支持录音。请用 Safari、Edge 或 Chrome 打开拾句。');return}
    let chunks=[],began;
    const info=Tutor.recordInfo(key);
    const target=document.querySelector('#pron-ref');
    if(target)target.disabled=true;
    try{
      loading=true;button.disabled=true;
      stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
      if(!button.isConnected){stream.getTracks().forEach(t=>t.stop());return}
      rec=new MediaRecorder(stream);
      rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
      rec.onstop=async()=>{
        const mime=rec.mimeType||'audio/webm';
        const secs=Math.round((Date.now()-began)/1000);
        clearTimeout(recTimeout);clearInterval(recTimer);
        stream.getTracks().forEach(t=>t.stop());stream=rec=null;
        if(target)target.disabled=false;
        if(chunks.length){
          const blob=new Blob(chunks,{type:mime});
          const ok=await store(key,{blob,seconds:secs,when:Date.now(),...info});
          toast(ok?'录音已保存在这个浏览器里。':'浏览器存储不可用，请及时下载录音。');
        }else toast('没有录到声音，请检查麦克风。');
        if(page==='score')Tutor.finishRecord();else refreshRecorders();
      };
      rec.start();began=Date.now();
      button.classList.add('live');
      const tick=()=>button.innerHTML=ico('stop',16)+'停止录音 '+fmt(Math.ceil(Math.max(0,limit-(Date.now()-began)/1000)));
      tick(); recTimer=setInterval(tick,250); recTimeout=setTimeout(finish,limit*1000);
    }catch(e){
      stream?.getTracks().forEach(t=>t.stop());rec=stream=null;
      toast(e.name==='NotAllowedError'?'未获得麦克风权限。仍可播放示范或手动造句。':'未能录音，请检查麦克风是否可用。');
    }finally{loading=false;button.disabled=false;if(target&&!rec)target.disabled=false}
  }
  function finish(){if(rec?.state==='recording')rec.stop()}
  function replay(key,button){
    if(busy())return;
    const repeated=playing?.control===button;
    stop();if(!repeated&&urls.has(key))once(urls.get(key),1,button);
  }
  async function decode(file){
    if(!file || file.size>100*1024*1024)throw Error('请选择 100 MB 以内的音频。');
    const ctx=new AudioContext();
    try{return await ctx.decodeAudioData(await file.arrayBuffer())}
    catch{throw Error('无法读取这段声音，请使用浏览器支持的 MP3、WAV 或 M4A 文件。')}
    finally{await ctx.close()}
  }
  // Save only the chosen mono excerpt, without retaining the original file.
  function trim(buffer,start,length){
    const sr=buffer.sampleRate, offset=Math.round(start*sr), n=Math.min(Math.round(length*sr),buffer.length-offset);
    if(n<sr*9.99||n>sr*15)throw Error('请从音频中选择 10 至 15 秒。');
    const data=new DataView(new ArrayBuffer(44+n*2));
    const str=(i,s)=>[...s].forEach((ch,j)=>data.setUint8(i+j,ch.charCodeAt(0)));
    str(0,'RIFF');data.setUint32(4,n*2+36,true);str(8,'WAVEfmt ');
    data.setUint32(16,16,true);data.setUint16(20,1,true);data.setUint16(22,1,true);data.setUint32(24,sr,true);data.setUint32(28,2*sr,true);
    data.setUint16(32,2,true);data.setUint16(34,16,true);str(36,'data');data.setUint32(40,n*2,true);
    const peaks=Array(52).fill(0),channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
    for(let i=0;i<n;i++){
      let sample=0;
      for(const ch of channels)sample+=ch[offset+i];
      sample=Math.max(-1,Math.min(1,sample/channels.length));
      data.setInt16(44+i*2,sample*32767,true);
      const p=Math.floor(i*52/n);peaks[p]=Math.max(peaks[p],Math.round(100*Math.sqrt(Math.abs(sample))));
    }
    return {blob:new Blob([data.buffer],{type:'audio/wav'}),peaks,seconds:n/sr};
  }
  window.addEventListener('pagehide',()=>{finish();stop(true)});
  async function playSample(blob,control,rate=1){
    if(busy())return;
    const wasPlaying=playing?.control===control;
    stop();if(wasPlaying)return;
    const url=URL.createObjectURL(blob);
    try{await once(url,rate,control)}finally{URL.revokeObjectURL(url)}
  }
  return {isPlaying:()=>!!(playing||speechDone||series),init,store,files,urls,stop,paint,say,playList,clip,seek,speed,repeat,busy,record,finish,replay,decode,trim,playSample,isRecording:()=>!!(rec||loading)};
})();
