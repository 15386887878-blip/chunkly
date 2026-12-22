/* One contrast at a time, then an English-free recall prompt. */
const discover=(()=>{
  let rounds=[],recall,n;
  const tokens=(c,v)=>c.en.split(/(\{[01]\})/g).filter(x=>x.trim().replace(/[.!?,]/g,'')).map(part=>{
    const variable=/^\{[01]\}$/.test(part);
    const i=variable?+part[1]:-1;
    return {i,text:variable?v[i].word:part.trim()};
  });
  function start(c){
    const slots=c.slots.map((s,i)=>({...s,options:[...s.options,...(entry(c.id).extra[i]||[])]}));
    const unit={...c,slots};
    rounds=[];n=0;
    slots.forEach((slot,i)=>{
      if(slot.options.length<2)return;
      const base=M.picks(unit);
      if(c.id==='c0-0'&&i===1)base[0]=slots[0].options[2];
      const next=base.slice();
      next[i]=slot.options[c.id==='c0-0'&&i===1?2:1];
      rounds.push({base,next,i});
    });
    const target=slots.map(s=>s.options[Math.min(s.options.length-1,2)]);
    if(c.id==='c0-0'){target[0]=slots[0].options[4];target[1]=slots[1].options[1]}
    if(target.some(o=>!o.cn)){toast('请先给替换词填写中文意思，再练习对比。');return}
    recall=target;
    if(!rounds.length){toast('先用选项旁的加号添加一个替换词。');return}
    show();
  }
  function show(){
    const c=curr(),r=rounds[n];
    if(!r){
      const v=M.sentence(c,recall);
      modal('换个情境，自己说',`<p>最后一步 · 先看中文，用刚才的句型大声说一遍。</p>
        <div class="example">${esc(v.zh)}</div>
        <div id="answer" hidden><div class="saved-row"><b lang="en">${colorful(c,recall)}</b>${say(v.en,'mini')}</div><p>${esc(c.note)}</p></div>
        <div class="dialog-foot">${button('contrast-answer','eye','看参考句','primary')}${button('contrast-use','check','带回造句区','primary','hidden')}</div>`);
      return;
    }
    modal('找替换处 · '+(n+1)+' / '+rounds.length,`<p>对照上面这句，点出下面变了的部分。</p>
      <div class="saved-row"><b lang="en">${esc(M.sentence(c,r.base).en)}</b>${say(M.sentence(c,r.base).en,'mini')}</div>
      <div class="contrast-row">${tokens(c,r.next).map(t=>button('contrast-pick','',esc(t.text),'choice',`data-index="${t.i}"`)).join('')}</div>
      <p id="feedback" role="status">${esc(M.sentence(c,r.next).zh)}</p>
      <div class="dialog-foot">${button('contrast-next','',n+1===rounds.length?'试试脱稿说':'下一组对比','primary','disabled')}</div>`);
  }
  function choose(el){
    const c=curr(),{base,next,i}=rounds[n],out=$('#feedback');
    if(+el.dataset.index!==i){out.textContent='这一块保留了。再看一遍，哪一块和上面说得不一样？';return}
    el.classList.add('theme'+i);
    el.setAttribute('aria-pressed','true');
    $$('.contrast-row button').forEach(b=>{b.disabled=true});
    const detail=c.id==='c0-0'?(i?'on 留在原位，后面接买单的人。':'It’s 里的 ’s 是 is。Drinks 是复数，所以一起换成 are。'):c.note;
    out.innerHTML=`<b>${esc(base[i].word)} → ${esc(next[i].word)}</b><br>${esc(detail)}<div class="example" lang="en">${colorful(c,next)} ${say(M.sentence(c,next).en,'mini')}</div>`;
    $('[data-act="contrast-next"]').disabled=false;
  }
  function answer(el){
    $('#answer').hidden=false;el.hidden=true;$('[data-act="contrast-use"]').hidden=false;
  }
  function use(){values=recall;close();markValue()}
  return {start,choose,next:()=>{n++;show()},answer,use};
})();
