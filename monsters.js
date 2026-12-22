import {hit,healthRows,scaledText,multiplier,blockTier,blockRows,powerTier,powerAmount,tierValue,stunGoal} from './monsterStats.js?v=18'
import {combatTip} from './monsterTips.js?v=18'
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
const sizes=[1,2,3,4]
const tiers={compare:'對照',0:'0–7',8:'8',9:'9–10'}
const partyKey='spire-monster-players-v1',tierKey='spire-monster-tier-v1'
function preference(key,allowed){
  try{
    const value=localStorage.getItem(key)
    return allowed.find(n=>String(n)===value)??allowed[0]
  }catch{return allowed[0]}
}
const levels=['compare',0,8,9]
let players=preference(partyKey,sizes),level=preference(tierKey,levels)
const value=(base,high,threshold)=>tierValue(base,high,threshold,level)
const compare=(base,high)=>level==='compare'&&high!=null&&base!==high
function health(a){
  return healthRows(a,players,region).map(({label,hp,high})=>`<div class="mHealth${hp.includes('→')?' mPhases':''}">
    ${label?'<strong>'+label+'</strong>':''}
    ${compare(hp,high)?`<span>一般生命<b>${hp}</b></span><span>晉階 8 以上<b>${high}</b></span>`:`<span class="mSame">生命值<b>${value(hp,high,8)}</b></span>`}
  </div>`).join('')
}
function control(label,key,options,selected,format){
  return `<div class="mParty"><span>${label}</span><div class="switch" role="group" aria-label="${label}">
    ${options.map(n=>`<button type="button" data-${key}="${n}" aria-pressed="${selected===n}" class="${selected===n?'on':''}">${format(n)}</button>`).join('')}
  </div></div>`
}
function settings(){
  return `<div class="mPartyBar">
    ${control('隊伍人數','players',sizes,players,n=>n===1?'單人':n+' 人')}
    ${control('晉階等級','tier',levels,level,n=>tiers[n])}
  </div>`
}
function partyHint(){
  if(players===1)return '晉階 8 起提高生命，晉階 9 起強化攻擊。選「對照」可比較差異。'
  return '<b>生命倍率</b>'+[['第一章',1],['第二、三章',2],['第三章首領戰',3]].map(([label,act])=>
    `<span>${label} <b>×${multiplier(players,act,true)/10}</b></span>`).join('')
}
function powerValues(a,q){
  const base=powerAmount(a,q.id,q.n,players),high=powerAmount(a,q.id,q.high,players)
  const tier=powerTier(q.id)
  return {n:value(base,high,tier),increase:compare(base,high)?'晉階 '+tier+' 起提高':''}
}
function powerRow(a,q,effects){
  const effect=effects[q.id],{n,increase}=powerValues(a,q)
  const text=q.id==='PLATING'?`敵方回合結束時獲得 # 點格擋。從第二回合起，每個敵方回合開始時減少 ${players} 層鍍甲。`:effect.text
  const target=q.when||(q.target==='player'?'玩家':q.target==='self'?'自身':'')
  return `<div class="mPower"><b>${target?target+' · ':''}${effect.name} ${n}</b>${increase?' <small>'+increase+'</small>':''}
    <p>${text.replaceAll('#',String(n))}</p></div>`
}
function moveRow(a,r,effects,status){
  const next=[...new Set((a.next?.[a.moves.indexOf(r)]||[]).map(i=>a.moves[i]?.name).filter(Boolean))]
  const d=r.damage
  const normal=d&&hit(d,false),high=d&&hit(d,true)
  const dmg=!d?'':compare(normal,high)?
    `<div class="mDamage"><span>一般 <b>${normal}</b></span><span>晉階 9 以上 <b>${high}</b></span></div>`:
    `<div class="mDamage"><span>傷害 <b>${value(normal,high,9)}</b></span></div>`
  const buff=blockRows(a,r,players,region).map(({label,base,high})=>{
    const tier=blockTier(a)
    return label+' '+value(base,high,tier)+(compare(base,high)?'（晉階 '+tier+' 起提高）':'')
  })
  if(r.heal){
    const base=r.heal*players,high=r.highHeal&&r.highHeal*players
    buff.push('回復 '+value(base,high,8)+' 生命'+(compare(base,high)?'（晉階 8 起提高）':''))
  }
  let note=r.note||''
  if(Array.isArray(note)){
    const egg=a.id==='TOUGH_EGG',tier=egg?8:9
    const [base,upgraded]=egg?note.map(t=>scaledText(t,multiplier(players,2))):note
    note=compare(base,upgraded)?'一般 '+base+' 晉階 '+tier+' 以上 '+upgraded:value(base,upgraded,tier)
  }else if(a.id.startsWith('DECIMILLIPEDE_')){
    note=note.replace(/\d+(?= 點生命復活)/,n=>powerAmount(a,'REATTACH',Number(n),players))
  }
  const linked=Object.entries(status).filter(([name])=>note.includes(name))
  return `<section class="mMove"><div class="mMoveTitle"><h4>${r.name}</h4><span>${r.intent.join(' · ')}</span></div>
    ${dmg}${buff.map(t=>'<p class="mBlock">'+t+'</p>').join('')}
    ${r.ps.map(q=>powerRow(a,q,effects)).join('')}${note?'<p>'+note+'</p>':''}
    ${linked.map(([name,text])=>'<p class="mStatus">'+name+' · '+text+'</p>').join('')}
    ${next.length?'<p class="nextMove">可能接續 · '+next.join('、')+'</p>':''}</section>`
}
function details(a,db){
  const note=a.id==='AXEBOT'?scaledText(a.note,multiplier(players,3)):a.note
  const tip=combatTip(a),goal=stunGoal(a,players,level)
  const threshold=goal?`<p class="mGoal"><span>擊暈門檻　生命 ≤ ${goal.target}</span> <span>從滿血需扣 ${goal.loss} 點</span></p>`:''
  return `<div class="mDetails">
    ${tip?'<div class="mTip"><b>應對建議</b>'+threshold+'<p>'+tip+'</p></div>':''}
    ${a.encounter.length?'<p>相關遭遇　'+a.encounter.join('、')+'</p>':''}
    ${note?'<p class="mNote">'+note+'</p>':''}
    <h3>初始能力</h3>${a.innate.map(q=>powerRow(a,q,db.effects)).join('')||'<p>未列出初始能力</p>'}
    <h3>招式與效果 · ${a.moves.length}</h3>
    ${a.style?'<p>'+a.style+(a.first?'　起手招式 · '+a.first:'')+'</p>':''}
    ${a.moves.map(r=>moveRow(a,r,db.effects,db.status)).join('')}
    <p class="mFoot">傷害為招式基礎值，未計入力量、虛弱或易傷。多人生命、格擋與能力依各自規則換算，特殊單位依標示為準。</p>
  </div>`
}
function tile(a,db,full){
  const badges=a.innate.map(p=>db.effects[p.id].name+' '+powerValues(a,p).n)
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
  const response=await fetch('./monsters.json?v=19')
  if(!response.ok)throw Error('讀取失敗')
  return response.json()
}
let catalog,query='',region='',full=false
export async function mount(host,group,show){
  const db=catalog??=await load()
  if(!host.isConnected)return
  const monsters=[...db.monsters].sort((a,b)=>zoneOrder(a)-zoneOrder(b)||a.name.localeCompare(b.name,'zh-Hant'))
  const haystack=new Map(monsters.map(a=>[a.id,clean([a.name,a.cn,a.en,a.id,...a.aliases,...a.encounter,locationText(a),a.note,combatTip(a),
    ...a.moves.flatMap(r=>[r.name,...r.intent,r.note||'']),...[...a.innate,...a.moves.flatMap(r=>r.ps)].flatMap(p=>[db.effects[p.id].name,db.effects[p.id].text])].join(' '))]))
  const $=selector=>host.querySelector(selector)
  const byType=k=>k==='all'?monsters:monsters.filter(a=>a.type.toLowerCase()===k)
  const entries=byType(group)
  document.querySelector('#sub').textContent='Beta '+db.version+'　收錄 '+monsters.length+' 筆資料，包含不同部位、召喚物和夥伴。'
  host.innerHTML=`<div class="mFilters panel">
    <div class="mTabs">${Object.entries(groups).map(([id,name])=>`<a class="${id}" href="#monsters${id==='all'?'':'/'+id}" ${id===group?'aria-current="page"':''}>${icon({all:'cards',normal:'monsters'}[id]||id)}${name}<span>${byType(id).length}</span></a>`).join('')}</div>
    ${settings()}<div class="mHint" role="status"></div>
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
  function bindSettings(control,onChange){
    control.onclick=e=>{
      const button=e.target.closest('[data-players],[data-tier]')
      if(!button||button.getAttribute('aria-pressed')==='true')return
      const party=button.hasAttribute('data-players')
      const key=party?'players':'tier'
      const selected=button.dataset[key]
      if(party)players=Number(selected)
      else level=selected==='compare'?selected:Number(selected)
      try{localStorage.setItem(party?partyKey:tierKey,selected)}catch{}
      for(const b of host.querySelectorAll('[data-'+key+']')){
        const active=b.dataset[key]===selected
        b.classList.toggle('on',active)
        b.setAttribute('aria-pressed',String(active))
      }
      render()
      onChange?.(key)
    }
  }
  bindSettings($('.mPartyBar'))
  grid.onclick=e=>{
    const target=e.target.closest('[data-monster]')
    if(!target)return
    const a=entries.find(a=>a.id===target.dataset.monster)
    openEntry(a)
    document.querySelector('#modal').addEventListener('close',()=>{
      grid.querySelector('[data-monster="'+a.id+'"]')?.focus({preventScroll:true})
    },{once:true})
  }
  function openEntry(a){
    show(title(a),`<section class="mSheet ${a.type}">${settings()}<div class="mHero"><div>${img(a,false)}</div>
      <div>${tag(a)}<p>${locationText(a)}</p><small>${a.en}${a.artNote?' · '+a.artNote:''}</small>${health(a)}</div></div>
      ${details(a,db)}</section>`)
    const modal=document.querySelector('#modal')
    modal.scrollTop=0
    bindSettings(modal.querySelector('.mPartyBar'),key=>{
      openEntry(a)
      modal.querySelector('[data-'+key+'][aria-pressed="true"]').focus({preventScroll:true})
    })
  }
  render()
}

// A read-only view from the hand planner uses the run's settings, not the catalog filters.
export function quickSheet(a,db,count,asc,show){
  const saved={players,level,region}
  try{
    players=count;level=asc;region=''
    show(title(a),`<section class="mSheet ${a.type}"><div class="mHero"><div>${img(a,false)}</div>
      <div>${tag(a)}<p>${locationText(a)}</p><small>${count} 人 · 晉階 ${asc}</small>${health(a)}</div></div>
      ${details(a,db)}</section>`)
    document.querySelector('#modal').scrollTop=0
  }finally{({players,level,region}=saved)}
}
