/* Original animated landscape, mounted only on the welcome screen. */
const Scenery=(()=>{
  const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
  function draw(name,season){
    const ny=['春节','元宵节','除夕','国庆节','元旦','跨年夜'].includes(name),snow=['圣诞节','平安夜'].includes(name),food=['冬至','元宵节'].includes(name),moon=['中秋节','七夕'].includes(name);
    const kind=ny?'red':snow?'navy':food?'warm':moon?'moon':['春日','夏日','秋日','冬日'].includes(name)?name:season;
    const [sky,haze,land,front,dark]=({
      red:['#851830','#f86439','#962344','#582042',1],navy:['#0e244e','#3375aa','#315583','#daf1ff',1],warm:['#443466','#ce8c71','#825662','#fff1db',1],moon:['#161d4b','#5e549a','#383575','#212447',1],
      '冬日':['#cee5ff','#fff1d7','#759fbf','#fffefa',0],'春日':['#ffe1ea','#fff8e5','#77a99e','#b4deaf',0],
      '夏日':['#b7e6ff','#fff9d7','#389990','#91d9ab',0],'秋日':['#ffe1aa','#fff2d9','#c57951','#edba87',0]
    })[kind];
    const pine=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-6-45H6V6H-6" fill="#713933"/>${repeat(3,i=>`<g transform="translate(0 ${-i*46})scale(${1-i*.18})"><path d="M0-122Q-40-56-75-15Q0 8 75-15Q40-56 0-122" fill="${['#144c6a','#226282','#338496'][i]}"/><path d="M-59-31Q-31-76 0-122L56-36Q30-54 19-48Q4-45-1-60Q-18-41-28-57Z" fill="#fff"/></g>`)}</g>`;
    const house=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-85 0V-100L0-186 91-100V0Z" fill="#bb6450"/><path d="M0-186h115l85 86H87Z" fill="#624361"/><path d="M91-100H190V0H91Z" fill="#873b45"/><path d="M119-136V-207h26v96" fill="#a54848"/><path d="M-104-90L-1-193 100-90M0-193H112L199-100H90" fill="none" stroke="#fff1db" stroke-width="15" stroke-linejoin="round"/><path fill="#ffd278" d="M-55-72h34v44h-34zM21-72h34v44H21zM119-72h40v44h-40z"/><circle cy="-115" r="17" fill="#fff4b5"/></g>`;
    const lantern=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><g class="wg-swing"><path d="M0-420V110" stroke="#ffcb71" stroke-width="3"/><path d="M0 32V105" stroke="#fa9e40" stroke-width="14"/><ellipse rx="61" ry="52" fill="#ed5130"/><ellipse rx="42" ry="52" fill="#ff7545" stroke="#ffc24d" stroke-width="2"/><ellipse rx="19" ry="52" fill="#ff9b55" stroke="#ffd274" stroke-width="2"/><path d="M-21-51h42M-21 51h42" stroke="#ffcf65" stroke-width="12"/></g></g>`;
    const bowl=`<g transform="translate(1068 595)">
      ${repeat(3,i=>`<path class="wg-steam" style="animation-delay:-${i}s" d="M${-64+i*60}-60q-34-36 0-68t0-65" stroke="#fff9ec" stroke-width="9" stroke-linecap="round" fill="none"/>`)}
      <path d="M-183 0Q-155 145-44 148H44Q155 145 183 0" fill="#fff7dd"/><ellipse rx="186" ry="55" fill="#ca6a39" stroke="#fff" stroke-width="10"/>
      ${repeat(5,i=>`<circle cx="${-110+i*52}" cy="${i%2?-17:11}" r="28" fill="${i%2?'#fff7e3':'#ffc4aa'}"/>`)}
      ${[-92,35].map((x,i)=>`<g transform="translate(${x} -33) rotate(${i?12:-14})"><path d="M-71 25Q-32-88 14-44Q40-57 75 25Q14 53-71 25" fill="#ffe4ae" stroke="#fff8d9" stroke-width="7"/><path d="M-39-23l10 21M-12-46l10 30M14-44l8 22" stroke="#dda678" stroke-width="5" fill="none"/></g>`).join('')}
      <path d="M-176 34Q0 115 176 34M-161 68Q0 138 161 68" stroke="#568aca" stroke-width="9" fill="none"/></g>`;
    const tree=pine(1080,666,2.12)+`<path transform="translate(1080 274)" d="M0-40 10-12 41-10 16 9 24 39 0 22 -24 39 -16 9 -41-10 -10-12Z" fill="#ffdc5c"/>
      ${repeat(26,i=>`<circle class="wg-light" style="animation-delay:-${i/3}s" cx="${1080+Math.sin(i*2.4)*(23+i*4)}" cy="${358+10*i}" r="7" fill="${i%2?'#ffdc55':'#ff6d58'}"/>`)}
      ${repeat(3,i=>`<g transform="translate(${927+i*91} ${614+i%2*20})"><rect width="79" height="74" rx="5" fill="${['#e04456','#d69031','#be2538'][i]}"/><path d="M-4 8H83M39 0V74" stroke="#ffdf7c" stroke-width="11"/></g>`)}`;
    const bird=`<g class="wg-fly"><path d="M925 315q60-14 106 28 64-96 160-91-52 31-72 71 60 48 97 20-40 61-99 34-23 51-102 45l-69 32 37-61q-18-50-58-78" fill="#345bc4"/><path d="M991 403q87-18 88-77 64 51 103 34-72 84-191 43" fill="#fffcf2"/><circle cx="1128" cy="355" r="5" fill="#12295e"/></g>`;
    return `<div class="wg-canvas ${dark?'night':''}" style="--sky:${sky};--haze:${haze}">
    <svg viewBox="0 0 1440 830" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <circle cx="1090" cy="270" r="185" fill="#fff7b9" opacity=".13"/><circle cx="1090" cy="270" r="151" fill="#fff2b4" opacity=".28"/><circle cx="1090" cy="270" r="130" fill="#fff3c0"/>
    <g class="wg-cloud" opacity=".65" fill="#fff">${repeat(4,i=>`<path transform="translate(${680+i%2*465},${223+i*80})scale(${.5+i*.14})" d="M0 0Q5-40 58-32C66-102 155-99 169-40Q227-52 250 0Z"/>`)}</g>
    <path d="M0 622Q155 452 394 567T824 512T1192 433T1440 428V830H0" fill="${land}" opacity=".58"/>
    <path d="M0 651Q305 574 643 636T1077 551T1440 465V830H0" fill="${land}"/>
    ${repeat(19,i=>pine(600+i*51,648-4*i,.34+(i*13%9)/30))}
    ${house(867,631,.68)}${house(1260,619,.84)}
    <path d="M0 633Q322 601 724 684C1000 715 1275 522 1440 585V830H0" fill="${front}"/>
    ${pine(1430,697,1.6)}${pine(63,753,.92)}
    <path d="M0 732Q494 624 890 714T1440 682V830H0" fill="#fff" opacity=".32"/>
    ${snow?tree:''}${ny||moon?lantern(826,138,.9)+lantern(1260,225,1.3)+lantern(1380,110,.68):''}
    ${food?bowl:!ny&&!moon&&!snow?bird:''}
    </svg>
    ${repeat(28,i=>`<i class="wg-particle" style="left:${(i*37)%101}%;top:${i*17%100}%;animation-delay:-${i*.7}s;animation-duration:${7+i%7}s;background:${ny?'#ffcd77':snow||food||kind==='冬日'?'#fff':kind==='春日'?'#f987a9':'#ffce67'}"></i>`)}
    </div>`;
  }
  return {draw};
})();
