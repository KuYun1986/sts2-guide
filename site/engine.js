import {activeBoss,readiness,matchup} from './bossGuide.js?v=19'
import {routes,builds} from './builds.js?v=8'
export const styles = {
  fool:[],
  ironclad:['力量','消耗','格擋','失血'],
  silent:['中毒','小刀','棄牌','敏捷'],
  regent:['星辰','鑄劍','無色'],
  necrobinder:['召喚','惡兆','靈魂','虛無'],
  defect:['閃電','冰霜','充能球','零費']
}
for(const {hero,style} of builds)if(!styles[hero].includes(style))styles[hero].push(style)
const traits = {
  '力量':/力量|造成 [2-9] 次|造成 X 次/,'消耗':/消耗/,'格擋':/格擋|壁壘/,
  '失血':/失去.{0,5}生命|失去生命時/,'中毒':/中毒/,'小刀':/小刀/,'棄牌':/丟棄|奇巧/,
  '敏捷':/敏捷|格擋/,'星辰':/星辰/,'鑄劍':/鑄造|君王之劍/,'無色':/無色/,
  '召喚':/召喚|奧斯提/,'惡兆':/惡兆/,'靈魂':/靈魂/,'虛無':/虛無/,
  '閃電':/閃電|集中/,'冰霜':/冰霜|集中/,'充能球':/充能球|凝聚|集中|激發/,
  '旋律':/旋律|哇|啾|嘰/,'瞄準':/瞄準|射擊|射出/,'拔箭':/箭矢|貫穿|拔除/,'悲喜':/悲傷|喜悅/,'伸展':/伸展|格擋/,
  '零費':/爪擊|0 能量/
}
export function describe(c,plus=false) {
  if(!c.type) return c.text
  const tags=new Set(c.keywords)
  if(plus){
    if(c.up?.add_innate) tags.add('固有')
    if(c.up?.add_retain) tags.add('保留')
    if(c.up?.remove_exhaust) tags.delete('消耗')
    if(c.up?.remove_ethereal) tags.delete('虛無')
  }
  return [...tags, (plus && c.improved)||c.text].filter(Boolean).join('。')
}
export const cost=(c,plus)=>plus && c.up?.cost!=null ? c.up.cost : c.cost
export const canUpgrade=c=>!!c.up && !!Object.keys(c.up).length && ['能力','攻擊','技能'].includes(c.type)
const egg={攻擊:'MOLTEN_EGG',技能:'TOXIC_EGG',能力:'FROZEN_EGG'}
export const autoUpgrade=(c,s)=>canUpgrade(c)&&s.relics.includes(egg[c.type])
function features(c,plus) {
  const t=describe(c,plus), energy=cost(c,plus), attack=c.type==='攻擊'
  const has=k=>traits[k]?.test(c.color==='fool'?c.name+t:t)|| (k==='零費'&&energy===0) || (k==='星辰'&&!!c.stars)
  return {t,energy,attack,has,power:c.type==='能力',guard:/獲得.{0,6}格擋|虛弱|冰霜|召喚|鍍甲|無實體/.test(t)&&!t.startsWith('使另一名玩家'),
    draw:/抽.{0,4}張牌/.test(t), multi:/造成 (?:[2-9]|X) 次|小刀/.test(t)}
}
function relicEffect(id,f,c) {
  const {attack,power,energy,multi,t}=f
  switch(id){
    case 'SONG_BOW':case 'STORYTELLER':case 'WHITTLING_KNIFE':return /射出|瞄準/.test(t)?9:0
    case 'TWINE':return /拔出|拔除/.test(t)?14:0
    case 'CONDUCTORS_BATON':case 'OCARINA':return f.has('旋律')?10:0
    case 'FERTILIZER':case 'BIZARRE_LAMP':return f.has('悲喜')?12:0
    case 'EXERCISE_MAT':return f.guard?7:0
    case 'SHURIKEN': case 'KUNAI': case 'ORNAMENTAL_FAN': case 'NUNCHAKU':
      return /小刀/.test(t)||attack&&energy<=1 ? 14:0
    case 'CHARONS_ASHES': return /消耗/.test(t)?14:0
    case 'TOUGH_BANDAGES': case 'TINGSHA': return /丟棄/.test(t)?15:0
    case 'SNECKO_SKULL': case 'TWISTED_FUNNEL':return /中毒/.test(t)?14:0
    case 'PAPER_PHROG':return /易傷/.test(t)?12:0
    case 'PAPER_KRANE':return /虛弱/.test(t)?12:0
    case 'MUMMIFIED_HAND': return power?15:0
    case 'CHEMICAL_X': return energy==='X'?18:0
    case 'SNECKO_EYE': case 'FAKE_SNECKO_EYE': return energy>=2?12:energy===0?-14:0
    case 'VELVET_CHOKER': return /小刀/.test(t)||energy===0?-14:0
    case 'STRIKE_DUMMY': return c.name.includes('打擊')?10:0
    case 'BRIMSTONE': case 'VAJRA': case 'AKABEKO': return multi?12:attack?3:0
    case 'BONE_FLUTE': return /奧斯提.*造成/.test(t)?13:0
    case 'PHYLACTERY_UNBOUND':case 'BOUND_PHYLACTERY':return /奧斯提/.test(t)?6:0
    case 'GALACTIC_DUST': case 'DIVINE_DESTINY':case 'DIVINE_RIGHT':return c.stars?9:0
    case 'DATA_DISK':case 'RUNIC_CAPACITOR':return /凝聚/.test(t)?11:0
    case 'INFUSED_CORE':case 'CRACKED_CORE':return /激發|集中/.test(t)?7:0
    case 'TUNGSTEN_ROD': case 'SELF_FORMING_CLAY':return /失去 \d+ 點生命/.test(t)?8:0
    case 'LETTER_OPENER':return c.type==='技能'&&energy<=1?7:0
    default:return 0
  }
}
export function createEngine(db){
  const cards=new Map(db.cards.map(c=>[c.id,c])), relics=new Map(db.relics.map(r=>[r.id,r]))
  const relicName=id=>relics.get(id).name+'（'+relics.get(id).cn+'）'
  const start=hero=>{
    const h=db.heroes.find(i=>i.id===hero)
    return {hero,style:'均衡',act:1,team:false,hp:h.hp,max:h.hp,deck:h.deck.map(id=>({id,plus:false})),relics:[...h.relics],offers:[null,null,null]}
  }
  function evaluate(s,upgrade=false){
    const deck=s.deck.map(e=>features(cards.get(e.id),e.plus))
    const {chosen,focus}=routes(s)
    const boss=activeBoss(s),needs=readiness(s,{cards,relics},boss)
    const ratio=k=>deck.filter(f=>f[k]).length/Math.max(deck.length,1)
    const hurt=s.hp/s.max<=.4
    const threshold=45+Math.max(0,Math.min(15,deck.length-17))
    const results=[]
    const seen=new Set()
    for(const [index,item] of (upgrade?s.deck:s.offers).entries()){
      if(!item)continue
      const c=cards.get(item.id)
      if(!c||upgrade&&(item.plus||!canUpgrade(c)||seen.has(item.id))) continue
      seen.add(item.id)
      const bonus=!upgrade && !item.plus && autoUpgrade(c,s)
      const plus=upgrade||item.plus||bonus
      const f=features(c,plus)
      const {attack,guard,power,t,energy,draw}=f
      let score=40
      const reasons=[]
      function add(n,why){score+=n;reasons.push({n,why})}
      const blocked=(c.team&&!s.team)||!['攻擊','能力','技能'].includes(c.type)
      if(blocked) add(-100,c.team?'僅限多人模式':'不建議主動加入此牌型')
      if(!upgrade){
        if(c.rarity==='基本') add(-15,'基礎牌會稀釋牌組')
        const copies=s.deck.filter(e=>e.id===item.id).length
        if(copies) add(-Math.min(20,copies*6),'已有 '+copies+' 張同名牌')
        if(plus)add(8,bonus?relicName(egg[c.type])+' 讓新牌自動升級':'已升級，可立即發揮')
      }else{
        if(c.up.cost<c.cost && !s.relics.some(r=>r.endsWith('SNECKO_EYE')))add(17,'耗能從 '+c.cost+' 降至 '+c.up.cost)
        if(c.up.add_innate)add(8,'升級後固有，首回合即可使用')
        if(c.up.add_retain)add(6,'升級後可保留到關鍵回合')
        if(c.up.description_changed)add(9,'升級會改變效果，請比較前後差異')
        if(c.up.damage)add(Math.min(14,parseInt(c.up.damage)* (f.multi?3:1)),'提高攻擊傷害')
        if(c.up.block)add(Math.min(12,parseInt(c.up.block)*2),'增加格擋量')
        if(c.id.startsWith('STRIKE_')||c.id.startsWith('DEFEND_'))add(-12,'基本牌通常較早被移除')
      }
      const core=!blocked&&!upgrade&&focus.missing.includes(c.id)
      if(core)add(chosen?30:25,'補上'+focus.name+'缺少的核心牌')
      if(upgrade&&chosen?.core.includes(c.id))add(6,'強化'+chosen.name+'核心牌')
      if(!f.has(s.style)&&chosen?.support.includes(c.id))add(7,'支援'+chosen.name)
      if(f.has(s.style))add(14,'符合'+s.style+'流')
      const synergy=styles[s.hero].map(k=>[k,f.has(k)?deck.filter(d=>d.has(k)).length:0])
        .sort((a,b)=>b[1]-a[1])[0]
      if(synergy[1]>=2)add(Math.min(9,synergy[1]*2),'牌組已有 '+synergy[1]+' 張'+synergy[0]+'相關牌')
      if(guard&&ratio('guard')<.3)add(12,'牌組缺少防禦手段')
      if(attack&&ratio('attack')<.35)add(11,'補足攻擊牌比例')
      if(draw)add(ratio('draw')<.18?10:5,'抽牌能加快牌組循環')
      if(energy===0)add(4,'零費方便搭配其他牌')
      if(energy>=2&&deck.filter(d=>d.energy>=2).length>deck.length*.25)add(-10,'高費牌偏多，容易卡手')
      if(hurt&&guard)add(19,'目前血量偏低，優先減傷')
      if(hurt&&/^(?:失去|你失去) \d+ 點生命|受到的傷害提高|敵人對你造成的傷害提高/.test(t)) add(-21,'低血量承擔額外傷害風險高')
      if(s.act===1&&attack)add(10,'第一章需要即時輸出')
      if(s.act===2&&t.includes('所有敵人'))add(14,'第二章優先處理多敵戰鬥')
      if(s.act===3&&(power||/中毒|惡兆|力量|集中/.test(t)))add(13,'第三章重視長戰成長')
      if(s.team&&(c.team||/盟友|所有玩家|另一名玩家/.test(t)))add(13,'多人戰可搭配隊友')
      for(const id of s.relics){
        const n=relicEffect(id,f,c)
        if(n)add(n,relicName(id)+(n>0?' 可強化這張牌的用途':' 會限制這張牌的發揮'))
      }
      const fit=!blocked&&!upgrade&&matchup(boss,needs,c,plus)
      if(fit)add(fit.n,fit.why)
      if(!reasons.length)add(0,'目前沒有明顯搭配')
      results.push({index,c,plus,blocked,core,score:Math.max(0,Math.min(100,score)),reasons:reasons.sort((a,b)=>Math.abs(b.n)-Math.abs(a.n))})
    }
    results.sort((a,b)=>Number(a.blocked)-Number(b.blocked)||Number(b.core)-Number(a.core)||b.score-a.score)
    return {results,threshold,skip:!upgrade&&results.length>0&&results.every(r=>r.blocked||r.score<threshold)}
  }
  return {start,evaluate,cards,relics,potions:new Map(db.potions.map(p=>[p.id,p]))}
}

// One representative per card ID. Rank the actual unupgraded copy so a
// mixed stack can never lose an upgraded copy when recording the service.
export function rankRemovals(s,{cards}){
  if(s.shopRemoval||s.deck.length<2)return []
  const {focus}=routes(s)
  const protectedIds=new Set([...focus.core,...focus.support])
  const deck=s.deck.map(e=>cards.get(e.id))
  const roles=deck.map((c,i)=>features(c,s.deck[i].plus))
  const attacks=roles.filter(f=>f.attack).length,guards=roles.filter(f=>f.guard).length
  const hurt=s.hp/s.max<=.4
  const keepStrikes=s.relics.some(id=>['STRIKE_DUMMY','FAKE_STRIKE_DUMMY','NUTRITIOUS_SOUP'].includes(id))||
    deck.some(c=>['PERFECTED_STRIKE','HELLRAISER'].includes(c.id))
  const seen=new Set(),choices=[]
  for(const [index,c] of deck.entries()){
    const id=c.id,f=roles[index]
    if(seen.has(id)||s.deck[index].plus||c.keywords.includes('永恆')||protectedIds.has(id))continue
    seen.add(id)
    const copies=s.deck.filter(x=>x.id===id&&!x.plus).length
    const add=(value,why)=>choices.push({index,id,copies,value,why})
    if(c.color==='curse'){
      if(id==='GUILTY')continue // Removes itself after five combats.
      if(id==='NORMALITY')add(63,'每回合最多只能出 3 張牌，會限制連打。')
      else if(hurt&&['REGRET','DECAY'].includes(id))add(60,'目前生命偏低，移除後可避免回合結束時失血。')
      else if(id==='WRITHE')add(55,'這張詛咒固定占用起手位置。')
      else if(id==='POOR_SLEEP')add(53,'保留會讓這張詛咒持續占用手牌空間。')
      else add(id==='CLUMSY'?39:48,c.text||'減少抽到詛咒的機會，讓關鍵牌更快上手。')
      continue
    }
    // Keep scarce damage and mitigation, especially early in the run.
    if(f.attack&&attacks<=2||f.guard&&(guards<=2||hurt&&guards<=5))continue
    const strike=id.startsWith('STRIKE_'),defend=id.startsWith('DEFEND_')
    if(strike||defend){
      if(strike&&keepStrikes||defend&&hurt)continue
      const preferStrike=attacks>deck.length*.4||hurt
      const value=13+4*s.act-(strike===preferStrike?0:6)
      if(strike)add(value,hurt?'生命偏低，保留防禦牌，先精簡基本攻擊。':
        '移除後仍有 '+(attacks-1)+' 張攻擊牌，能更快抽到其他攻擊。')
      else add(value,keepStrikes?'打擊有額外搭配，優先保留。移除後仍有 '+(guards-1)+' 張減傷牌。':
        '移除後仍有 '+(guards-1)+' 張減傷牌，可保留更多輸出。')
      continue
    }
    // Only consider excess copies of ordinary cards without a clear synergy.
    if(copies<3||c.rarity!=='普通'||!['攻擊','技能'].includes(c.type)||f.draw||f.energy===0||
       f.has(s.style)||s.relics.some(r=>relicEffect(r,f,c)>0)||hurt&&f.guard)continue
    add(8+s.act*3,'已有 '+copies+' 張同名牌，移除一張未升級版可減少重複抽牌。')
  }
  return choices.sort((a,b)=>b.value-a.value||a.index-b.index).slice(0,3)
}

// Shop utility is relative to saving the gold. Prices already include in-game discounts.
export function recommendShop(s,engine){
  const {cards,relics,potions,evaluate}=engine
  const budget=s.gold,slots=s.relics.includes('SOZU')?0:(s.potionSlots??2)
  const deck=s.deck.map(e=>cards.get(e.id))
  const hurt=s.hp/s.max<=.4
  const items=s.stock||[]
  const removals=rankRemovals(s,engine)
  const boss=activeBoss(s),needs=readiness(s,engine,boss)
  const advice=evaluate({...s,offers:items.map(x=>x.kind==='card'&&cards.has(x.id)?{id:x.id,plus:false}:null)})
  const seen=new Set()
  const rows=items.map(({id,kind,price},i)=>{
    const row={i,kind,price,value:0,why:'',blocked:false}
    const block=why=>({...row,blocked:true,why})
    const c=({card:cards,relic:relics,potion:potions})[kind]?.get(id)
    if(kind!=='remove'&&!c)return block('請指定商品名稱')
    const key=kind==='remove'?'remove':kind+':'+id
    if(kind!=='potion'&&seen.has(key))return block('清單內已經有這項商品')
    seen.add(key)
    if(kind==='card'){
      const r=advice.results.find(r=>r.index===i)
      if(r.blocked)return block(r.c.team?'僅限多人模式':'不適合加入牌組')
      row.core=r.core
      row.value=r.score-advice.threshold+6
      const fit=matchup(boss,needs,c,r.plus)
      row.why=fit?fit.why:r.reasons.slice(0,2).map(r=>r.why).join('，')
      if(c.id==='ORBIT'){
        row.value+=hurt?6:18
        row.why='每消耗 4 能量回復 1 能量，長戰能多打出卡牌'
      }
      if(c.id==='THE_GAMBIT'){row.value=-30;row.why='漏防一次就會死亡，風險較高'}
    }else if(kind==='relic'){
      if(s.relics.includes(id))return block('已持有')
      const synergy=deck.reduce((n,c,i)=>n+relicEffect(id,features(c,s.deck[i].plus),c),0)
      const heal=hurt&&/恢復|最大生命|格擋/.test(c.text)
      row.value=23+Math.min(25,synergy/2)+(heal?11:0)+(s.act===1?4:0)
      row.why=synergy>0?'與目前牌組搭配':synergy<0?'可能限制現有牌組':heal?'低血量時有助於生存':'持續效益，請核對遺物效果'
      if(id==='BREAD'&&hurt){row.value-=16;row.why='低血量時首回合少 2 能量風險高'}
    }else if(kind==='potion'){
      if(!slots)return block(s.relics.includes('SOZU')?'添水使你無法取得藥水':'沒有空的藥水欄')
      const guard=/格擋|生命|虛弱|無實體|敏捷/.test(c.text)
      const energy=id==='ENERGY_POTION'&&deck.filter(c=>c.cost>=2).length>=2
      row.value=8+(hurt?(guard?18:5):0)+(energy?6:0)+(s.act===3?4:0)
      row.why=hurt&&guard?'低血量時可緊急防護':energy?'補足高費牌的能量需求':'一次性戰鬥補給'
    }else if(kind==='remove'){
      const best=removals[0]
      if(!best)return block('目前建議保留牌組，暫不刪牌')
      row.remove=best.index
      row.value=best.value
      const target=deck[best.index]
      row.why='移除'+target.name+'（'+target.cn+'）。'+best.why
    }else return block('未知商品')
    if(kind==='relic'||kind==='potion'){
      const fit=matchup(boss,needs,c)
      if(fit){row.value+=fit.n;row.why=fit.why+'，'+row.why}
    }
    if(price!=null)row.value-=price*(s.act===3 ? .035 : .075)
    return row
  })
  // Sparse 0/1 knapsack. Each shop slot can be selected at most once.
  // Maximize distinct missing cores before utility, including during pruning.
  const compare=(a,b)=>b.cores-a.cores||b.value-a.value||a.cost-b.cost
  let plans=[{cost:0,used:0,cores:0,value:0,picks:[]}]
  for(const r of rows){
    if(r.blocked||budget==null||(!r.core&&r.value<=0)||!Number.isSafeInteger(r.price)||r.price<0)continue
    const next=[]
    for(const p of plans){
      const cost=p.cost+r.price,used=p.used+Number(r.kind==='potion')
      if(cost<=budget&&used<=slots)next.push({cost,used,cores:p.cores+Number(!!r.core),value:p.value+r.value,picks:[...p.picks,r.i]})
    }
    const best=new Map()
    plans=plans.concat(next).sort((a,b)=>a.cost-b.cost||compare(a,b)).filter(p=>{
      if(best.has(p.used)&&compare(best.get(p.used),p)<=0)return false
      best.set(p.used,p)
      return true
    })
  }
  return {rows,removals,...plans.sort(compare)[0]}
}

// Only record a removal explicitly confirmed by the player, once per visit.
export function recordShopRemoval(s,engine,index){
  const fee=s.stock?.find(item=>item.kind==='remove')?.price
  if(!Number.isSafeInteger(fee)||fee<0||!Number.isSafeInteger(s.gold)||fee>s.gold)return null
  const choice=rankRemovals(s,engine).find(c=>c.index===index)
  if(!choice)return null
  return {...s,gold:s.gold-fee,deck:s.deck.filter((_,i)=>i!==index),
    stock:s.stock.filter(item=>item.kind!=='remove'),shopRemoval:{id:choice.id,fee}}
}

// Only apply cards the player explicitly checked in the current recommendation.
export function recordShopCards(s,engine,selected){
  const indices=new Set(selected)
  const {picks}=recommendShop(s,engine)
  const bought=picks.filter(i=>indices.has(i)&&s.stock[i].kind==='card')
  if(!bought.length||bought.length!==indices.size)return null
  const total=bought.reduce((sum,i)=>sum+s.stock[i].price,0)
  const added=bought.map(i=>{
    const id=s.stock[i].id
    return {id,plus:autoUpgrade(engine.cards.get(id),s)}
  })
  return {...s,gold:s.gold-total,deck:[...s.deck,...added],stock:s.stock.filter((_,i)=>!indices.has(i))}
}

const ancientStarter={
  SONG_BOW:'STORYTELLER',DIVINE_RIGHT:'DIVINE_DESTINY',BURNING_BLOOD:'BLACK_BLOOD',
  BOUND_PHYLACTERY:'PHYLACTERY_UNBOUND',CRACKED_CORE:'INFUSED_CORE',
  RING_OF_THE_SNAKE:'RING_OF_THE_DRAKE'
}
export function recommendRewards(s,engine){
  const {cards,relics,start}=engine
  const deck=s.deck.map(e=>features(cards.get(e.id),e.plus))
  const high=deck.filter(f=>f.energy>=2).length
  const draws=deck.filter(f=>f.draw).length
  const powers=deck.filter(f=>f.power).length
  const basics=s.deck.filter(e=>/^(STRIKE|DEFEND)_/.test(e.id)).length
  const hurt=s.hp/s.max<=.4
  const starter=start(s.hero).relics[0]
  const {focus}=routes(s)
  const early=s.act<3
  const attacks=deck.filter(f=>f.attack).length
  const guards=deck.filter(f=>f.guard).length
  const cheap=deck.filter(f=>f.energy===0).length
  const unupgraded=s.deck.filter(e=>!e.plus&&canUpgrade(cards.get(e.id))).length
  const potions=!s.relics.includes('SOZU')
  const specific={
    TRI_BOOMERANG:[attacks>=3?9:-8,'檢查是否有三張值得附魔的攻擊牌'],
    PAELS_CLAW:[s.deck.filter(e=>e.id.startsWith('DEFEND_')).length*3,'效益取決於剩餘防禦牌數'],
    PAELS_EYE:[hurt?-10:4,'需要能安全空過的回合'],
    PAELS_HORN:[hurt||high>=2?21:13,'放鬆能格擋，並補充下回合手牌與能量'],
    PAELS_GROWTH:[focus.owned.length?16:7,'優先附魔在可重複利用的關鍵牌上'],
    PAELS_LEGION:[guards>=3?8:1,'適合高格擋牌，需考慮沉睡兩回合的代價'],
    CLAWS:[Math.min(18,basics*3),'以基礎牌換取連續使用會增傷的猛襲'],
    CROSSBOW:[s.style==='力量'?18:12,'免費攻擊可節省輸出所需能量'],
    SCROLL_BOXES:[focus.owned.length>=2?-6:9,'整組加入卡牌，先確認是否會稀釋現有核心'],
    TANXS_WHISTLE:[hurt?23:15,'吹哨能擊暈敵人並造成 33 點傷害'],
    DUSTY_TOME:[10,'可補強牌組，但遠古牌內容未知'],
    ARCANE_SCROLL:[deck.length>20?2:8,'隨機稀有牌可能不符合流派'],
    SMALL_CAPSULE:[9,'不增加牌組張數，遺物效果隨機'],
    LARGE_CAPSULE:[focus.owned.length>=2?2:11,'兩件遺物的代價是額外兩張基本牌'],
    DOWSING_ROD:[early?4:-13,'探尋需經過五個問號房才會轉化'],
    ELECTRIC_SHRYMP:[deck.some(f=>!f.attack&&!f.power&&f.energy>=2)?14:4,'優先考慮高費技能'],
    STORYBOOK:[hurt?-5:12,'至明烈焰能抽牌和補能量，但會降低最大生命'],
    TOASTY_MITTENS:[['力量','消耗'].includes(s.style)?19:5,'能累積力量，需保留足夠手牌用來消耗'],
    WINGED_BOOTS:[hurt?14:7,'可調整路線，避開連續危險戰鬥'],
    FUR_COAT:[hurt?19:12,'標記房間可降低戰損，仍須核對路線'],
    SEA_GLASS:[10,'可只拿能補足目前需求的牌'],
    NEOWS_SACRIFICE:[potions&&hurt?18:-6,'龍涎香可救急，但愧疚會影響抽牌'],
    NEOWS_TORMENT:[focus.owned.length?15:10,'可從棄牌堆取回關鍵牌'],
    NUTRITIOUS_SOUP:[s.deck.filter(e=>e.id.startsWith('STRIKE_')).length*3,'效益取決於剩餘打擊牌數'],
    NUTRITIOUS_OYSTER:[7,'增加生命上限，提升容錯'],
    TOY_BOX:[early?8:12,'短期獲得多件遺物，效果會逐步消失'],
    JEWELRY_BOX:[Math.min(26,unupgraded*2),'神化可升級目前 '+unupgraded+' 張未升級牌'],
    BRILLIANT_SCARF:[draws+cheap>=4?15:3,'需要足夠過牌或低費牌才能經常打出第五張'],
    RUNIC_PYRAMID:[s.relics.some(id=>id.endsWith('SNECKO_EYE'))?-24:high>=4?4:19,'能保留關鍵牌，留意高費牌占滿手牌'],
    BEAUTIFUL_BRACELET:[draws<2?13:7,'迅捷附魔可改善過牌'],
    LOOMING_FRUIT:[18,'大幅提高生命上限，提升容錯'],
    DELICATE_FROND:[!potions?-25:s.potionSlots===0?1:15,'需要空藥水欄，且不能持有添水'],
    PHIAL_HOLSTER:[potions?10:-21,'可補充藥水，持有添水時受限'],
    CURSED_PEARL:[early?6:-5,'需靠商店利用金幣，並處理貪婪'],
    CHOICES_PARADOX:[12,'開場可依戰況補一張保留牌'],
    SAI:[guards<deck.length*.35?22:16,'每回合固定格擋，減少防禦的能量需求'],
    LEAD_PAPERWEIGHT:[7,'無色牌有機會補足目前職業缺少的效果'],
    ALCHEMICAL_COFFER:[potions?16:-22,'適合為菁英與頭目戰準備藥水，添水會阻止取得藥水'],
    IRON_CLUB:[attacks>=deck.length*.4||s.style==='小刀'?14:6,'攻擊頻率越高，額外抽牌越多'],
    DIAMOND_DIADEM:[guards<3?18:12,'前兩回合可利用開場格擋準備能力牌'],
    MUSIC_BOX:[attacks>3?15:6,'第一張攻擊可複製，優先安排高價值攻擊'],
    LORDS_PARASOL:[early?18:7,'需安排途經商人的路線'],
    THROWING_AXE:[high?18:12,'第一張牌可打出兩次，適合高費開場'],
    SEAL_OF_GOLD:[s.gold!=null&&s.gold<15?-6:high>=2?13:5,'每回合需有足夠金幣換取能量'],
    GOLDEN_PEARL:[early?11:4,'若後續有商人，可保留金幣購買缺少的核心牌'],
    GOLDEN_COMPASS:[s.act<=2?5:-30,'只有第二章能利用這條路徑'],
    BLACK_STAR:[hurt?2:early?16:8,'需安排菁英戰，低血量時不宜冒險']
  }
  return (s.rewards||[]).flatMap((id,index)=>{
    const c=relics.get(id)
    if(!c)return []
    let score=50,blocked=false,replace,receive=id
    const reasons=[]
    const add=(n,why)=>{score+=n;reasons.push({n,why})}
    if(s.relics.includes(id)){blocked=true;add(-100,'已持有此遺物')}
    if(id==='TOUCH_OF_OROBAS'){
      replace=starter
      receive=ancientStarter[starter]
      if(!s.relics.includes(starter)||s.relics.includes(receive)){
        blocked=true;add(-100,'請先核對起始遺物，目前無法替換')
      }else{
        add(18,relics.get(starter).name+' → '+relics.get(receive).name+'。'+relics.get(receive).text)
        if(s.hero==='fool'&&deck.some(f=>f.has('瞄準')))add(12,'每回合追加瞄準，可提高射擊傷害')
        if(s.hero==='regent'&&(s.style==='星辰'||deck.some(f=>f.has('星辰'))))add(13,'現有卡牌可直接花費額外星辰')
        if(s.hero==='ironclad'&&hurt)add(13,'血量偏低，戰後多回復 6 點生命')
        if(s.hero==='defect'&&['充能球','閃電'].includes(s.style))add(12,'開場即可填入閃電球')
        if(s.hero==='necrobinder'&&(s.style==='召喚'||hurt))add(12,'召喚能提高奧斯提的生存力')
        if(s.hero==='silent'&&draws<2)add(10,'前幾回合能更快找到關鍵牌')
      }
    }else if(id==='GLASS_EYE'){
      if(s.act===1&&deck.length<=12&&!focus.owned.length)add(14,'第一章牌少，能一次補入五張牌，但內容隨機')
      else add(-12,'五張隨機牌可能拖慢抽到核心牌的速度')
      if(focus.owned.length>=2||deck.length>=22)add(-12,'牌組已有方向或張數偏多，優先維持循環')
    }else if(id==='RADIANT_PEARL'){
      add(12,'幽光可保留，零費換 2 能量，用後消耗')
      if(high>=2||draws>=3)add(15,'可支援高費牌或抽牌後的連續出牌')
      if(hurt)add(6,'低血量時能及早打出防禦牌')
      if(s.style==='消耗'||s.relics.includes('CHARONS_ASHES'))add(8,'幽光能觸發消耗效果')
    }else{
      const synergy=deck.reduce((n,f,i)=>n+relicEffect(id,f,cards.get(s.deck[i].id)),0)
      if(synergy)add(Math.max(-20,Math.min(20,synergy/2)),synergy>0?'能配合現有牌組':'可能限制現有牌組')
      const t=c.text
      if(specific[id])add(...specific[id])
      if(/每回合開始時.*獲得.*能量|每場戰鬥開始時.*能量|額外獲得.*能量/.test(t))
        add(high>=2?22:12,high>=2?'額外能量能支援 '+high+' 張高費牌':'額外能量增加出牌彈性')
      if(/額外抽/.test(t))add(draws<2?17:8,'增加過牌速度')
      if(/從你的牌組中移除|轉化.*(?:起始|打擊|張牌)/.test(t)&&basics>=3)add(Math.min(18,basics*2),'可優先處理牌組裡的基礎牌')
      if(/升級/.test(t)&&s.deck.some(e=>!e.plus&&canUpgrade(cards.get(e.id))))add(10,'牌組仍有可升級的卡牌')
      if(hurt&&/恢復|最大生命.*提高|格擋/.test(t))add(16,'目前低血量，優先改善生存能力')
      if(/失去.*生命|詛咒|加入.*暈眩|受傷加入/.test(t))add(hurt?-16:-8,'留意生命或負面卡牌的代價')
      if(/卡牌獎勵|休息處|每當你擊殺/.test(t))add(s.act===3?-5:8,s.act===3?'第三章觸發機會較少':'後續章節仍有機會反覆利用')
      if(id==='FIDDLE'&&draws)add(-Math.min(30,draws*9),'回合內無法抽牌，會影響 '+draws+' 張抽牌卡')
      if(id==='VELVET_CHOKER'&&['小刀','零費','棄牌','造牌'].includes(s.style))add(-30,'六張上限會限制連續出牌')
      if(id==='JEWELED_MASK')add(powers?16:-25,powers?'開場可免費打出能力牌':'目前沒有能力牌')
      if(id==='SPIKED_GAUNTLETS'&&powers)add(-Math.min(24,6*powers),'能力牌費用上升')
      if(id==='SNECKO_EYE'&&s.relics.includes('RUNIC_PYRAMID'))add(-30,'高費牌可能留在手上造成卡手')
      if(id==='MASSIVE_SCROLL')add(s.team?12:-25,s.team?'能挑選支援隊友的牌':'單人難以發揮多人效果')
      if(id==='SOZU')add(-10,'後續無法補充藥水')
      if(id==='PHILOSOPHERS_STONE')add(hurt?-19:-7,'敵人額外力量會提高多段攻擊的威脅')
      if(id==='ECTOPLASM')add(s.act===1?-15:-5,'後續無法再賺取金幣')
      if(id==='WHISPERING_EARRING'&&hurt)add(-16,'無法控制第一回合，低血量時有風險')
      if(id==='SIGNET_RING')add(s.act<3?25:9,'若路線還能經過商店，可換取多項商品')
      if(id==='LAVA_ROCK')add(s.act===1?20:-45,s.act===1?'第一章頭目可多取得一件遺物':'已過第一章，無法再取得這份獎勵')
      if(!reasons.length)add(0,'目前沒有明顯搭配，請比較效果與代價')
    }
    return [{c,index,score:blocked?0:Math.round(Math.min(100,Math.max(0,score))),reasons,blocked,receive,replace}]
  }).sort((a,b)=>b.score-a.score)
}
