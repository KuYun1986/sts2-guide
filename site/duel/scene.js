const scene = `<svg class="land" viewBox="0 0 1100 352" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs>
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="#152643"/><stop offset=".65" stop-color="#496387"/><stop offset="1" stop-color="#eda17a"/></linearGradient>
<linearGradient id="water" x2="0" y2="1"><stop stop-color="#527797"/><stop offset="1" stop-color="#102039"/></linearGradient>
<linearGradient id="fur" x2=".6" y2="1"><stop stop-color="#ffe498"/><stop offset=".55" stop-color="#ed8650"/><stop offset="1" stop-color="#922f35"/></linearGradient>
<linearGradient id="wing" x2=".2" y2="1"><stop stop-color="#89f4eb"/><stop offset=".42" stop-color="#37869b"/><stop offset="1" stop-color="#302c59"/></linearGradient>
<radialGradient id="glow"><stop stop-color="#ffe8aa" stop-opacity=".68"/><stop offset="1" stop-color="#ffd489" stop-opacity="0"/></radialGradient>
<radialGradient id="ice"><stop stop-color="#9bf5ff" stop-opacity=".68"/><stop offset="1" stop-color="#7ce8ff" stop-opacity="0"/></radialGradient>
<path id="pine" d="M0 0l-12 37 6-3-13 26 8-2-16 29 21-5-2 20H5L4 82l22 6-16-29 9 3L6 34l6 2Z"/>
<g id="lamp"><path d="M0 0v61" stroke="#182138" stroke-width="2"/><circle cy="78" r="48" fill="url(#glow)"/><path d="M0 54l-10 9 2 20 8 6 8-6 2-20Z" fill="#ffb266" stroke="#6d403c" stroke-width="3"/><path d="M0 59l-4 9 4 15 4-15Z" fill="#fff4ba"/><path d="M0 89v12" stroke="#ef9854" stroke-width="2"/></g>
<g id="feather"><path d="M0 0Q-48-52-122-69L-99-27-61-5-100-15-82 7-27 22-71 25-52 44-18 31Z" fill="url(#wing)" stroke="#abdce3" stroke-width="2"/><path d="M-116-64L-49-26-11 7-83-27ZM-94-9l65 22-35-4Z" fill="#103453"/><path d="M-93-48l34 14 13 12-29-9Z" fill="#f8cf83"/><path d="M-72 7l-13 18 28-12M-38 40l-5 26 20-30" fill="#4f93a7"/></g>
</defs>
<rect width="1100" height="270" fill="url(#sky)"/><g id="stars"></g>
<circle cx="550" cy="131" r="166" fill="url(#glow)"/><circle cx="550" cy="131" r="87" fill="none" stroke="#ffe2a6" opacity=".42" stroke-dasharray="2 6"/><circle cx="550" cy="131" r="68" fill="#ffe3ad"/>
<path d="M0 145L95 95l103 64 52-19 59 35 95-48 64 52 26-15 58 49 45-39 23 10 96-77 86 55 46-23 109 36 64-43 79 25v118H0Z" fill="#596485"/>
<path d="M0 175L105 130l124 84 150-49 73 37 41-11 62 47 66-40 46 12 99-53 155 38 125-75 54 42v112H0Z" fill="#324769"/>
<path d="M0 217Q156 153 300 212L356 202 502 245 552 251 681 217 745 219 880 181 1100 211V275H0Z" fill="#213752"/>
<g id="forest"></g><rect y="251" width="1100" height="101" fill="url(#water)"/><g id="sparkles"></g>
<path d="M0 0h50q-2 70 18 115l52-31-41 47-20 8 39 133 299 16 55 23-26 18 28 23H0Zm1100 0h-62l-18 115-78-34 64 51-44 143-234 14-82 25 56 15-34 23h432Z" fill="#101b32"/>
<path d="M0 276l135-15 241 16 76 34-165-15-158 8L0 290Zm1100-16-137 2-201 15-116 37 200-18 137 10 117-18Z" fill="#253750"/>
<path d="M0 276l135-15 241 16 76 34M1100 260l-137 2-201 15-116 37" stroke="#8298b3" opacity=".7" stroke-width="3" fill="none"/>
<g fill="#111b32"><use href="#pine" transform="translate(85 110) scale(1.7)"/><use href="#pine" transform="translate(1011 87) scale(2)"/></g>
<path d="M0 115Q186 151 283 0M1100 115Q970 145 831 0" stroke="#121d32" stroke-width="3" fill="none"/>
<use href="#lamp" transform="translate(76 112) scale(.85)"/><use href="#lamp" transform="translate(131 95) scale(.55)"/><use href="#lamp" transform="translate(1016 111) scale(.8)"/><use href="#lamp" transform="translate(963 87) scale(.5)"/>
<ellipse cx="240" cy="279" rx="126" ry="11" fill="#0d162c" opacity=".8"/>
<g id="player" transform="translate(245 224)">
<path d="M-22 27Q-117 57-127-41Q-105-19-95-18Q-127-78-79-103Q-91-66-39-43Q-10-30-22 27" fill="url(#fur)" stroke="#703e48" stroke-width="3"/>
<path d="M-127-41Q-123-2-96 19l-1-19 22 8-21-26ZM-79-103Q-106-82-105-47l12-10 8 19 3-20 24 17Q-89-76-79-103" fill="#fff0bc"/>
<path d="M-12-28l-39-33 7 45-34 24 56 10Z" fill="#ffb65e"/>
<path d="M-35 2L-54 52h28L-8 20 9 27 22 54H49L30 31 24-23-12-35Z" fill="url(#fur)" stroke="#562f3a" stroke-width="3"/>
<path d="M-18-22l24 45 24-14-7-33Z" fill="#ffebb6"/>
<path d="M-33-46l-9-51 39 28 42-7 22-24-3 53 28 19-50 20-52-7-27-20Z" fill="url(#fur)" stroke="#64333b" stroke-width="3"/>
<path d="M-34-83l21 20-16 12ZM55-86L42-70l11 10Z" fill="#62273b"/>
<path d="M1-40l22 8 20-6 32 11-41 16-47-6Z" fill="#fff1c7"/>
<path d="M6-53l31 7-17 7ZM74-34l12 6-12 6Z" fill="#261e32"/>
<path d="M-37-21L1-9 40-15 32-2-7 6l-26-9-28 31 2-23-34-3Z" fill="#23868e" stroke="#143b54" stroke-width="2"/>
<path d="M12-9l8 7-8 10-8-10Z" fill="#ffe08b"/>
<circle cx="-24" cy="-57" r="4" fill="#ffe69b"/>
</g>
<ellipse cx="855" cy="282" rx="86" ry="9" fill="#101c36"/>
<g id="foe">
<circle cx="850" cy="211" r="119" fill="url(#ice)" opacity=".5"/>
<g transform="translate(850 207)"><use href="#feather"/><use href="#feather" transform="scale(-1 1)"/>
<path d="M-18 10l-30 42 29-6 19 32 17-34 32 9-29-43Z" fill="#234562" stroke="#79b8d1" stroke-width="2"/>
<path d="M-36-50L0-26 36-50 22-14 35 5 0 42-35 5-22-14Z" fill="#18233c" stroke="#f6cb8b" stroke-width="3"/>
<path d="M0-34l29 32L0 29-29-2Z" fill="url(#wing)" stroke="#97e6de" stroke-width="2"/>
<path d="M-22-5Q0-22 22-5Q0 19-22-5" fill="#0f2036"/><path d="M0-17l6 12L0 8-6-5Z" fill="#ffe3a0"/>
<path d="M0-72l8 17-8 15-8-15Z" fill="#ffde9b"/>
</g></g>
</svg>`
const star=(x,y,r)=>'<path fill="#ffdda1" d="M'+x+' '+(y-r)+'l'+[r*.23,r*.77,r*.77,r*.23,-r*.77,r*.23,-r*.23,r*.77,-r*.23,-r*.77,-r*.77,-r*.23,r*.77,-r*.23].join(' ')+'Z"/>'
export function art(c,i){
 return '<svg viewBox="0 0 200 104" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="200" height="104" fill="'+(c.hot?'#401c2b':'#102e48')+'"/><circle cx="108" cy="55" r="88" fill="url(#'+(c.hot?'glow':'ice')+')"/><g opacity=".44" stroke="currentColor" fill="none"><circle cx="108" cy="52" r="45"/><circle cx="108" cy="52" r="51" stroke-dasharray="2 4"/></g>'+star(41+i*3,77,5)+star(168-i,22,4)+'<path fill-rule="evenodd" fill="#10162b" opacity=".45" transform="translate(2 5)" d="'+c.path+'"/><path fill-rule="evenodd" fill="currentColor" stroke="'+(c.hot?'#fff3b5':'#e5fffb')+'" stroke-width="1.5" d="'+c.path+'"/></svg>'
}
export function decorate($){
$('stars').innerHTML=Array.from({length:110},(_,i)=>star((i*97)%1100,(i*i*139)%185,1+i%4*.64)).join('')
$('forest').innerHTML=Array.from({length:92},(_,i)=>{
  const x=(i*83)%1100,s=(.07+Math.abs(x-550)/780)*(.5+(i%7)/10)
  return '<use href="#pine" fill="#172d45" transform="translate('+x+' '+(260-s*100)+') scale('+s+')"/>'
}).join('')
$('sparkles').innerHTML=Array.from({length:65},(_,i)=>'<rect fill="#ffe4af" opacity="'+(.1+i%6*.09)+'" width="'+(i%8*5+6)+'" height="2" x="'+(470+(i*37)%124)+'" y="'+(252+i*23%100)+'"/>').join('')
}

const crab=`<g transform="translate(850 216)" stroke="#ffc58a" stroke-width="3">
<g id="pincer" fill="#77394f"><path d="M-19 18L-86 16-109 59-65 35-41 49-76 64-5 51Z"/>
<path fill="#cb5249" d="M-52 11L-101-9-127-55-120-78-93-50-79-74-65-27-39-10Z"/>
<path fill="#ffad62" d="M-120-72L-103-15-95-47Z"/></g><use href="#pincer" transform="scale(-1 1)"/>
<path d="M-72-7L-39-41H40L72-7 47 40 0 55-47 40Z" fill="url(#fur)"/>
<path d="M-56-8L0 9 56-8 39 23 0 39-39 23Z" fill="#291f3e"/>
<path d="M-40 2L-10 14-28 16ZM40 2L10 14 28 16Z" fill="#ffe891"/>
<path d="M0-61L18-32 0-11-18-32Z" fill="#77394f"/></g>`
const spirit=`<g transform="translate(850 204)" stroke="#c5a9ff" stroke-width="3">
<path d="M-27-52Q-101-34-63 33L-97 71-42 56-29 37-8 72 10 58 83 81 57 47Q105-42 26-52Z" fill="#452a6c"/>
<path d="M-45-59L0-82 45-59 70-4 37 39 0 61-37 39-70-4Z" fill="#221b41"/>
<path d="M-69-47L-20-21 0-55 20-21 69-47 45-5 18 6 0 37-18 6-45-5Z" fill="#be86e1"/>
<path d="M-36-14L-8-5-20-2ZM36-14L8-5 20-2Z" fill="#fff1b1" stroke="#fff1b1"/>
<path fill="#9e67c2" d="M-113 42L-126 6-100-31-83 6ZM113 42L126 6 100-31 83 6Z"/>
<path d="M0-76L11-58 0-39-11-58Z" fill="#ffd376"/></g>`
const crown=`<path d="M809 104l7 22h68l7-22-23 10-18-23-18 23Z" fill="#ffce73" stroke="#754633" stroke-width="3"/>`
export function landscape(act=0,shape=0,boss=false){
  let svg=scene
  if(shape)svg=scene.slice(0,scene.indexOf('<g transform="translate(850 207)'))+(shape===1?crab:spirit)+'</g></svg>'
  if(boss)svg=svg.replace('<g id="foe">','<g id="foe">'+crown)
  if(act===1)svg=svg.replace('#496387','#2f8987').replace('#eda17a','#a3fffd').replace('#596485','#88c5df').replace('#324769','#365d88').replace('#ffe3ad','#ddffff').replace('#527797','#61b7cb')
  if(act===2)svg=svg.replace('#152643','#451d43').replace('#496387','#b24545').replace('#eda17a','#ffcd75').replace('#596485','#963c55').replace('#324769','#5a2851').replace('#527797','#e76f42').replace('#ffe3ad','#ffbd64')
  return svg
}
