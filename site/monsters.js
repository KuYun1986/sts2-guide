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
const health=a=>`<div class="mHealth"><span>一般生命<b>${a.hp}</b></span><span>晉階 8 以上<b>${a.high}</b></span></div>`
export function hit(d,high){
  const n=high?d.ascension??d.normal:d.normal
  const count=(high?d.hit_count_ascension:null)??d.hit_count??1
  return count>1?n+' × '+count+' = '+n*count:String(n)
}
const toughness=new Set(['PLATING','CURL_UP','SKITTISH','SHRIEK','SLIPPERY'])
function powerRow(q,effects){
  const effect=effects[q.id],n=amount(q.n,q.high)
  const target=q.when||(q.target==='player'?'玩家':q.target==='self'?'自身':'')
  return `<div class="mPower"><b>${target?target+' · ':''}${effect.name} ${n}</b>${q.high?' <small>晉階 '+(toughness.has(q.id)?8:9)+' 起提高</small>':''}
    <p>${effect.text.replaceAll('#',String(n))}</p></div>`
}
function moveRow(a,r,effects,status){
  const d=r.damage
  const dmg=d?`<div class="mDamage"><span>一般 <b>${hit(d,false)}</b></span><span>晉階 9 以上 <b>${hit(d,true)}</b></span></div>`:''
  const blockTier=['LAGAVULIN_MATRIARCH','MAGI_KNIGHT','NIBBIT','SEAPUNK','TUNNELER'].includes(a.id)?8:9
  const buff=[r.block?'格擋 '+amount(r.block,r.highBlock)+(r.highBlock?'（晉階 '+blockTier+' 起提高）':''):'',
    r.heal?'回復 '+amount(r.heal,r.highHeal)+' 生命'+(r.highHeal?'（每名玩家，晉階 8 起提高）':''):''].filter(Boolean)
  const note=Array.isArray(r.note)?'一般 '+r.note[0]+' 晉階 9 以上 '+r.note[1]:r.note||''
  const linked=Object.entries(status).filter(([name])=>note.includes(name))
  return `<section class="mMove"><div class="mMoveTitle"><h4>${r.name}</h4><span>${r.intent.join(' · ')}</span></div>
    ${dmg}${buff.map(t=>'<p class="mBlock">'+t+'</p>').join('')}
    ${r.ps.map(q=>powerRow(q,effects)).join('')}${note?'<p>'+note+'</p>':''}
    ${linked.map(([name,text])=>'<p class="mStatus">'+name+' · '+text+'</p>').join('')}</section>`
}
function details(a,db){
  return `<div class="mDetails">
    ${a.encounter.length?'<p>相關遭遇　'+a.encounter.join('、')+'</p>':''}
    ${a.note?'<p class="mNote">'+a.note+'</p>':''}
    <h3>初始能力</h3>${a.innate.map(q=>powerRow(q,db.effects)).join('')||'<p>未列出初始能力</p>'}
    <h3>招式與效果 · ${a.moves.length}</h3>
    ${a.style?'<p>'+a.style+(a.first?'　起手招式 · '+a.first:'')+'</p>':''}
    ${a.moves.map(r=>moveRow(a,r,db.effects,db.status)).join('')}
    <p class="mFoot">顯示單人基礎數值。箭頭代表數值變化。實際傷害受強化、弱化與戰鬥條件影響。</p>
  </div>`
}
function tile(a,db,full){
  const badges=a.innate.map(p=>db.effects[p.id].name+' '+p.n)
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
    <div class="filters"><input id="monsterSearch" type="search" placeholder="搜尋繁簡名稱、英文、招式或效果" aria-label="搜尋怪物">
      <select aria-label="篩選章節與區域"><option value="">所有區域</option>${Object.entries(areas).map(([r,text])=>'<option value="'+r+'">'+text+'</option>').join('')}</select>
      <label><input type="checkbox" id="allMoves"> 展開全部效果</label></div></div>
    <div class="mMatches"><span role="status"></span><button class="link">清除篩選</button></div>
    <div class="mGrid"></div>`
  const search=$('#monsterSearch'),zone=$('select'),expand=$('#allMoves')
  search.value=query;zone.value=region;expand.checked=full
  const grid=$('.mGrid')
  function render(){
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
  grid.onclick=e=>{
    const target=e.target.closest('[data-monster]')
    if(!target)return
    const a=entries.find(a=>a.id===target.dataset.monster)
    show(title(a),`<section class="mSheet ${a.type}"><div class="mHero"><div>${img(a,false)}</div>
      <div>${tag(a)}<p>${locationText(a)}</p><small>${a.en}${a.artNote?' · '+a.artNote:''}</small>${health(a)}</div></div>
      ${details(a,db)}</section>`)
    document.querySelector('#modal').scrollTop=0
  }
  render()
}
