import {icon} from './icons.js?v=16'

const groups={all:'全部',normal:'一般',elite:'精英',boss:'首領'}
const areas={密林:'第一章 · 密林',暗港:'第一章 · 暗港',蟲巢:'第二章 · 蟲巢',榮耀:'第三章 · 榮耀',事件:'特殊事件',夥伴:'夥伴',特殊:'特殊單位'}
const zoneOrder=a=>Math.min(...a.region.map(r=>Object.keys(areas).indexOf(r)))
const locationText=a=>a.region.map(r=>areas[r]).join('、')
const src=a=>'art/monsters/'+a.id.toLowerCase()+'.webp'
const img=(a,lazy=true)=>`<img src="${src(a)}" alt="${a.name}" ${lazy?'loading="lazy"':''} decoding="async">`
const tag=a=>`<span class="mKind">${icon(a.type==='Normal'?'monsters':a.type.toLowerCase())}${groups[a.type.toLowerCase()]}</span>`
const clean=s=>s.toLowerCase().replace(/[\s_·・（）()#-]/g,'')
const title=a=>a.name+'（'+a.cn+'）'
const amount=(n,high)=>high==null||n===high?n:n+' → '+high
const partyKey='spire-monster-players-v1'
const sizes=[1,2,3,4]
let players=1
try{
  const saved=Number(localStorage.getItem(partyKey))
  if(sizes.includes(saved))players=saved
}catch{}
const chapter={密林:1,暗港:1,蟲巢:2,榮耀:3}
const eventChapter={PUNCH_CONSTRUCT:1,WRIGGLER:1,MYSTERIOUS_KNIGHT:2,BATTLE_FRIEND_V1:3,BATTLE_FRIEND_V2:3,BATTLE_FRIEND_V3:3}
// Keep tenths exact until the game truncates the final HP, including each range endpoint and form.
const multiplier=(size,act,boss=false)=>size===1?10:size*(act===1?11:act===3&&boss?13:12)
const scale=(n,tenths)=>Math.floor(n*tenths/10)
const scaledText=(text,tenths)=>text.replace(/\d+/g,n=>scale(n,tenths))
export function healthRows(a,size,zone=''){
  const base=label=>[{label,hp:a.hp,high:a.high}]
  if(size===1)return base('')
  if(a.region.includes('夥伴'))return base('夥伴 · 基礎值')
  if(a.id==='FAKE_MERCHANT_MONSTER')return base('限單人事件')
  const acts=[...new Set((zone?[zone]:a.region).map(z=>z==='事件'?eventChapter[a.id]:chapter[z]).filter(Boolean))].sort()
  if(!acts.length)return base('特殊單位 · 基礎值')
  return acts.map(act=>{
    const factor=multiplier(size,act,a.type==='Boss')
    const prefix=acts.length>1?'第'+'一二三'[act-1]+'章':size+' 人'
    return {label:prefix+' ×'+factor/10,hp:scaledText(a.hp,factor),high:scaledText(a.high,factor)}
  })
}
function health(a){
  return healthRows(a,players,region).map(({label,hp,high})=>`<div class="mHealth${hp.includes('→')?' mPhases':''}">
    ${label?'<strong>'+label+'</strong>':''}
    ${hp===high?`<span class="mSame">生命值<b>${hp}</b></span>`:`<span>一般生命<b>${hp}</b></span><span>晉階 8 以上<b>${high}</b></span>`}
  </div>`).join('')
}
function partyControl(){
  return `<div class="mParty"><span>隊伍人數</span><div class="switch" role="group" aria-label="隊伍人數">
    ${sizes.map(n=>`<button type="button" data-players="${n}" aria-pressed="${players===n}" class="${players===n?'on':''}">${n===1?'單人':n+' 人'}</button>`).join('')}
  </div></div>`
}
function partyHint(){
  if(players===1)return '切換人數可查看多人戰鬥的怪物生命值。'
  return [['第一章',1],['第二、三章',2],['第三章首領戰',3]].map(([label,act])=>
    `<span>${label} <b>×${multiplier(players,act,true)/10}</b></span>`).join('')
}
export function hit(d,high){
  const n=high?d.ascension??d.normal:d.normal
  const count=(high?d.hit_count_ascension:null)??d.hit_count??1
  return count>1?n+' × '+count+' = '+n*count:String(n)
}
const reattachHP=n=>scale(n,multiplier(players,2))
const powerValue=q=>q.id==='REATTACH'?reattachHP(q.n):q.n
const toughness=new Set(['PLATING','CURL_UP','SKITTISH','SHRIEK','SLIPPERY'])
function powerRow(q,effects){
  const effect=effects[q.id],n=amount(powerValue(q),q.high)
  const text=q.id==='REATTACH'?effect.text.replace(/\d+ 點生命/,n+' 點生命'):effect.text
  const target=q.when||(q.target==='player'?'玩家':q.target==='self'?'自身':'')
  return `<div class="mPower"><b>${target?target+' · ':''}${effect.name} ${n}</b>${q.high?' <small>晉階 '+(toughness.has(q.id)?8:9)+' 起提高</small>':''}
    <p>${text.replaceAll('#',String(n))}</p></div>`
}
function moveRow(a,r,effects,status){
  const d=r.damage
  const normal=d&&hit(d,false),high=d&&hit(d,true)
  const dmg=!d?'':normal===high?`<div class="mDamage"><span>傷害 <b>${normal}</b></span></div>`:
    `<div class="mDamage"><span>一般 <b>${normal}</b></span><span>晉階 9 以上 <b>${high}</b></span></div>`
  const blockTier=['LAGAVULIN_MATRIARCH','MAGI_KNIGHT','NIBBIT','SEAPUNK','TUNNELER'].includes(a.id)?8:9
  const buff=[r.block?'格擋 '+amount(r.block,r.highBlock)+(r.highBlock?'（晉階 '+blockTier+' 起提高）':''):'',
    r.heal?'回復 '+amount(r.heal*players,r.highHeal&&r.highHeal*players)+' 生命'+(r.highHeal?'（晉階 8 起提高）':''):''].filter(Boolean)
  let note=r.note||''
  if(Array.isArray(note)){
    const egg=a.id==='TOUGH_EGG'
    const [base,upgraded]=egg?note.map(t=>scaledText(t,multiplier(players,2))):note
    note=base===upgraded?base:'一般 '+base+' 晉階 '+(egg?8:9)+' 以上 '+upgraded
  }else if(a.id.startsWith('DECIMILLIPEDE_')){
    note=note.replace(/\d+(?= 點生命復活)/,reattachHP)
  }
  const linked=Object.entries(status).filter(([name])=>note.includes(name))
  return `<section class="mMove"><div class="mMoveTitle"><h4>${r.name}</h4><span>${r.intent.join(' · ')}</span></div>
    ${dmg}${buff.map(t=>'<p class="mBlock">'+t+'</p>').join('')}
    ${r.ps.map(q=>powerRow(q,effects)).join('')}${note?'<p>'+note+'</p>':''}
    ${linked.map(([name,text])=>'<p class="mStatus">'+name+' · '+text+'</p>').join('')}</section>`
}
function details(a,db){
  const note=a.id==='AXEBOT'?scaledText(a.note,multiplier(players,3)):a.note
  return `<div class="mDetails">
    ${a.encounter.length?'<p>相關遭遇　'+a.encounter.join('、')+'</p>':''}
    ${note?'<p class="mNote">'+note+'</p>':''}
    <h3>初始能力</h3>${a.innate.map(q=>powerRow(q,db.effects)).join('')||'<p>未列出初始能力</p>'}
    <h3>招式與效果 · ${a.moves.length}</h3>
    ${a.style?'<p>'+a.style+(a.first?'　起手招式 · '+a.first:'')+'</p>':''}
    ${a.moves.map(r=>moveRow(a,r,db.effects,db.status)).join('')}
    <p class="mFoot">生命值依隊伍人數換算，小數捨去。傷害、格擋及其他能力列出基礎值，實際效果依戰況而定。</p>
  </div>`
}
function tile(a,db,full){
  const badges=a.innate.map(p=>db.effects[p.id].name+' '+powerValue(p))
  const summary=badges.length?badges.join('、'):a.moves.flatMap(r=>r.intent).filter((v,i,l)=>l.indexOf(v)===i).join(' · ')
  return `<article class="mEntry ${a.type}">
    <button class="mOpen" data-monster="${a.id}" aria-label="查看${title(a)}的招式與效果" aria-haspopup="dialog">
    <span class="mArt">${img(a)}${tag(a)}<span class="mArea">${locationText(a)}</span></span>
    <span class="mName">${a.name}<small>（${a.cn}）</small></span>
    ${health(a)}
    ${a.artNote?'<small class="mSource">'+a.artNote+'</small>':''}
    <span class="mSummary">${summary}</span>
    <span class="mMore">${a.moves.length} 個招式 · 查看效果 <b>›</b></span></button>
    ${full?details(a,db):''}</article>`
}
async function load(){
  const response=await fetch('./monsters.json?v=16')
  if(!response.ok)throw Error('讀取失敗')
  return response.json()
}
let catalog,query='',region='',full=false
export async function mount(host,group,show){
  const db=catalog??=await load()
  if(!host.isConnected)return
  const monsters=[...db.monsters].sort((a,b)=>zoneOrder(a)-zoneOrder(b)||a.name.localeCompare(b.name,'zh-Hant'))
  const haystack=new Map(monsters.map(a=>[a.id,clean([a.name,a.cn,a.en,a.id,...a.aliases,...a.encounter,locationText(a),a.note,
    ...a.moves.flatMap(r=>[r.name,...r.intent,r.note||'']),...[...a.innate,...a.moves.flatMap(r=>r.ps)].flatMap(p=>[db.effects[p.id].name,db.effects[p.id].text])].join(' '))]))
  const $=selector=>host.querySelector(selector)
  const byType=k=>k==='all'?monsters:monsters.filter(a=>a.type.toLowerCase()===k)
  const entries=byType(group)
  document.querySelector('#sub').textContent='Beta '+db.version+'　收錄 '+monsters.length+' 筆資料，包含不同部位、召喚物和夥伴。'
  host.innerHTML=`<div class="mFilters panel">
    <div class="mTabs">${Object.entries(groups).map(([id,name])=>`<a class="${id}" href="#monsters${id==='all'?'':'/'+id}" ${id===group?'aria-current="page"':''}>${icon({all:'cards',normal:'monsters'}[id]||id)}${name}<span>${byType(id).length}</span></a>`).join('')}</div>
    <div class="mPartyBar">${partyControl()}<div class="mHint" role="status"></div></div>
    <div class="filters"><input id="monsterSearch" type="search" placeholder="搜尋繁簡名稱、英文、招式或效果" aria-label="搜尋怪物">
      <select aria-label="篩選章節與區域"><option value="">所有區域</option>${Object.entries(areas).map(([r,text])=>'<option value="'+r+'">'+text+'</option>').join('')}</select>
      <label><input type="checkbox" id="allMoves"> 展開全部效果</label></div></div>
    <div class="mMatches"><span role="status"></span><button class="link">清除篩選</button></div>
    <div class="mGrid"></div>`
  const search=$('#monsterSearch'),zone=$('select'),expand=$('#allMoves')
  search.value=query;zone.value=region;expand.checked=full
  const grid=$('.mGrid')
  function render(){
    $('.mHint').innerHTML=partyHint()
    const term=clean(query)
    const rows=entries.filter(a=>(!region||a.region.includes(region))&&haystack.get(a.id).includes(term))
    $('.mMatches span').textContent=(group==='all'?'全部單位':groups[group])+'　'+rows.length+' / '+entries.length+' 筆'
    $('.mMatches button').disabled=!region&&!query
    grid.classList.toggle('expanded',full)
    grid.innerHTML=rows.map(a=>tile(a,db,full)).join('')||'<p class="mEmpty">沒有符合的怪物，請更換關鍵字或清除篩選。</p>'
  }
  search.oninput=()=>{query=search.value;render()}
  zone.onchange=()=>{region=zone.value;render()}
  expand.onchange=()=>{full=expand.checked;render()}
  $('.mMatches button').onclick=()=>{search.value=zone.value=query=region='';render();search.focus()}
  function bindParty(control,onChange){
    control.onclick=e=>{
      const button=e.target.closest('[data-players]')
      if(!button||Number(button.dataset.players)===players)return
      players=Number(button.dataset.players)
      try{localStorage.setItem(partyKey,String(players))}catch{}
      for(const b of host.querySelectorAll('[data-players]')){
        const active=Number(b.dataset.players)===players
        b.classList.toggle('on',active)
        b.setAttribute('aria-pressed',String(active))
      }
      render()
      onChange?.()
    }
  }
  bindParty($('.mParty'))
  grid.onclick=e=>{
    const target=e.target.closest('[data-monster]')
    if(!target)return
    const a=entries.find(a=>a.id===target.dataset.monster)
    openEntry(a)
  }
  function openEntry(a){
    show(title(a),`<section class="mSheet ${a.type}">${partyControl()}<div class="mHero"><div>${img(a,false)}</div>
      <div>${tag(a)}<p>${locationText(a)}</p><small>${a.en}${a.artNote?' · '+a.artNote:''}</small>${health(a)}</div></div>
      ${details(a,db)}</section>`)
    const modal=document.querySelector('#modal')
    modal.scrollTop=0
    bindParty(modal.querySelector('.mParty'),()=>{
      openEntry(a)
      modal.querySelector('[aria-pressed="true"]').focus({preventScroll:true})
    })
  }
  render()
}
