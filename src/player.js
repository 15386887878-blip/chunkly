/* Use a single local MP3 per story. A bounded region replays one turn exactly. */
const StoryPlayer=(()=>{
  let a=null, track, active=-1, range=-1, loop=false, timer, frame, until, start, run=0,advance;
  document.addEventListener('visibilitychange',()=>{
    if(!advance||!a||a.paused)return;
    clearTimeout(timer);
    if(frame!=null)cancelAnimationFrame(frame);
    frame=null;
    advance();
  });
  function paint(){
    const live=a&&!a.paused;
    const used=a?Math.max(0,a.currentTime-start):0;
    const span=a?until-start:1;
    const index=a?track.cuts.findLastIndex(t=>t<=a.currentTime+.02):-1;
    document.querySelectorAll('[data-act="story-play"],[data-act="story-line"]').forEach(b=>{
      const n=Number(b.dataset.index);
      const enabled=live&&range===n;
      if(b.dataset.live!==String(!!enabled)){
        b.dataset.live=String(!!enabled);b.innerHTML=ico(enabled?'pause':'play',n<0?23:18);
        const label=enabled?'暂停':n===-1?'播放全文':(b.dataset.proof?'回听依据 · 第 ':'播放第 ')+(n+1)+' 句';
        b.setAttribute('aria-label',label);b.title=label;
      }
    });
    document.querySelectorAll('.segment').forEach((el,i)=>{
      const hot=!!live&&index===i;
      if(el.classList.contains('playing')!==hot)el.classList.toggle('playing',hot);
    });
    const r=document.querySelector('#story-seek');
    if(r&&a&&range===+r.dataset.index){
      const progress=Math.max(0,Math.min(1,used/span));
      const val=String(Math.floor(progress*1000));
      if(r.value!==val)r.value=val;
      const time=document.querySelector('#story-current'),stamp=fmt(Math.floor(used));
      if(time.textContent!==stamp)time.textContent=stamp;
      const bars=document.querySelectorAll('.track-bars i');
      const passed=Math.ceil(bars.length*progress),prev=+r.dataset.passed||0;
      if(prev!==passed){
        for(let i=Math.min(prev,passed);i<Math.max(prev,passed);i++)bars[i]?.classList.toggle('played',i<passed);
        r.dataset.passed=String(passed);
      }
    }
  }
  function pause(reset=false){
    ++run;clearTimeout(timer);advance=null;
    if(frame!=null){cancelAnimationFrame(frame);frame=null}
    if(a)a.pause();
    if(reset){a=null;active=-1;range=-1}
    paint();
  }
  function prepare(n){
    const s=unit();
    if(!a||active!==s.id){
      pause(true);active=s.id;track=TRACKS[s.id];
      a=new Audio(Sounds.source(track.src));
      a.onended=()=>{
        if(loop&&a){a.currentTime=start;void play(range,true)}
        else pause();
      };
      a.onerror=()=>{pause(true);toast('浏览器无法读取当前音频。')};
      range=-2;
    }
    if(range!==n){
      range=n;start=n===-1?0:track.cuts[n];
      until=track.cuts[n+1]&&n!==-1?track.cuts[n+1]:track.seconds;
      a.currentTime=start;
    }
    a.playbackRate=state.learn.speed;
    return a;
  }
  async function play(n,force=false){
    if(Media.busy())return;
    if(!force&&a&&!a.paused&&range===n){pause();return}
    const again=range===n&&!!a;
    Media.stop();
    const ref=TRACKS[unit().id].src,serial=run;
    if(!Sounds.ready(ref)&&(!await Sounds.prepare(ref)||run!==serial))return;
    const src=prepare(n);
    if(force||!again||src.currentTime>=until-.08||src.currentTime<start)src.currentTime=start;
    const uid=++run;
    try{
      await src.play();
      if(run!==uid)return;
      advance=()=>{
        if(run!==uid||a!==src)return;
        if(src.currentTime>=until){
          if(loop){src.currentTime=start}
          else {pause();return}
        }
        if(document.hidden)timer=setTimeout(advance,40);
        else{paint();frame=requestAnimationFrame(advance)}
      };
      advance();
    }catch(e){if(uid===run){pause();toast('播放未能开始，请再点一次播放。')}}
  }
  async function seek(n,fraction){
    if(n!==range)pause();
    const ref=TRACKS[unit().id].src,serial=run;
    if(!Sounds.ready(ref)&&(!await Sounds.prepare(ref)||run!==serial))return;
    const src=prepare(n);src.currentTime=start+fraction*(until-start);paint();
  }
  function speed(rate){if(a)a.playbackRate=rate}
  function toggle(el){loop=!loop;el.setAttribute('aria-pressed',String(loop));toast(loop?'开始循环播放当前音频':'已关闭循环')}
  function player(n=-1){
    const tr=TRACKS[unit().id],left=n===-1?0:tr.cuts[n],right=n===-1?tr.seconds:tr.cuts[n+1]||tr.seconds;
    const data=n===-1?tr.peaks:tr.parts[n];
    return `<div class="story-player">
      ${ib('story-play','play',n===-1?'播放全文':'播放这句话','data-index="'+n+'"','play')}
      <div class="seek-block">
        <div class="track-bars">${data.map(h=>`<i style="height:${Math.max(9,h*.94)}%"></i>`).join('')}</div>
        <input type="range" min="0" max="1000" step="1" value="0" id="story-seek" aria-label="调整播放位置" data-index="${n}">
      </div>
      <div class="track-time"><b id="story-current">00:00</b> / ${fmt(Math.round(right-left))}</div>
      <label class="rate"><select id="story-rate" aria-label="故事语速">${[.6,.8,1,1.2].map(speed=>`<option value="${speed}" ${speed===state.learn.speed?'selected':''}>${speed}×</option>`).join('')}</select>${ico('down',14)}</label>
      ${ib('story-loop','loop','循环当前音频','aria-pressed="'+loop+'"','loop mini')}
    </div>`;
  }
  return {pause,play,paint,seek,speed,toggle,player,running:()=>!!a&&!a.paused};
})();
