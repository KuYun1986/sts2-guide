export const styles = {
  ironclad:['力量','消耗','格擋','失血'],
  silent:['中毒','小刀','棄牌','敏捷'],
  regent:['星辰','鑄劍','無色'],
  necrobinder:['召喚','惡兆','靈魂','虛無'],
  defect:['閃電','冰霜','充能球','零費']
}
const traits = {
  '力量':/力量|造成 [2-9] 次|造成 X 次/,'消耗':/消耗/,'格擋':/格擋|壁壘/,
  '失血':/失去.{0,5}生命|失去生命時/,'中毒':/中毒/,'小刀':/小刀/,'棄牌':/丟棄|奇巧/,
  '敏捷':/敏捷|格擋/,'星辰':/星辰/,'鑄劍':/鑄造|君王之劍/,'無色':/無色/,
  '召喚':/召喚|奧斯提/,'惡兆':/惡兆/,'靈魂':/靈魂/,'虛無':/虛無/,
  '閃電':/閃電|集中/,'冰霜':/冰霜|集中/,'充能球':/充能球|凝聚|集中|激發/,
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
  const has=k=>traits[k]?.test(t)|| (k==='零費'&&energy===0) || (k==='星辰'&&!!c.stars)
  return {t,energy,attack,has,power:c.type==='能力',guard:/獲得.{0,6}格擋|虛弱|冰霜|召喚|鍍甲|無實體/.test(t)&&!t.startsWith('使另一名玩家'),
    draw:/抽.{0,4}張牌/.test(t), multi:/造成 (?:[2-9]|X) 次|小刀/.test(t)}
}
function relicEffect(id,f,c) {
  const {attack,power,energy,multi,t}=f
  switch(id){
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
    case 'BOUND_PHYLACTERY':return /奧斯提/.test(t)?6:0
    case 'GALACTIC_DUST': case 'DIVINE_RIGHT':return c.stars?9:0
    case 'DATA_DISK':case 'RUNIC_CAPACITOR':return /凝聚/.test(t)?11:0
    case 'CRACKED_CORE':return /激發|集中/.test(t)?7:0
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
      if(!reasons.length)add(0,'目前沒有明顯搭配')
      results.push({index,c,plus,blocked,score:Math.max(0,Math.min(100,score)),reasons:reasons.sort((a,b)=>Math.abs(b.n)-Math.abs(a.n))})
    }
    results.sort((a,b)=>b.score-a.score)
    return {results,threshold,skip:!upgrade&&results.length>0&&results[0].score<threshold}
  }
  return {start,evaluate,cards,relics,potions:new Map(db.potions.map(p=>[p.id,p]))}
}

// Shop utility is relative to saving the gold. Prices already include in-game discounts.
export function recommendShop(s,engine){
  const {cards,relics,potions,evaluate}=engine
  const budget=s.gold,slots=s.relics.includes('SOZU')?0:(s.potionSlots??2)
  const deck=s.deck.map(e=>cards.get(e.id))
  const hurt=s.hp/s.max<=.4
  const items=s.stock||[]
  const advice=evaluate({...s,offers:items.map(x=>x.kind==='card'&&cards.has(x.id)?{id:x.id,plus:false}:null)})
  const seen=new Set()
  const rows=items.map(({id,kind,price},i)=>{
    const row={i,kind,price,value:0,why:'',blocked:false}
    const block=why=>({...row,blocked:true,why})
    const c=({card:cards,relic:relics,potion:potions})[kind]?.get(id)
    if(kind!=='remove'&&!c)return block('請指定商品名稱')
    const key=kind+':'+id
    if(kind!=='potion'&&seen.has(key))return block('清單內已經有這項商品')
    seen.add(key)
    if(kind==='card'){
      const r=advice.results.find(r=>r.index===i)
      if(r.blocked)return block(r.c.team?'僅限多人模式':'不適合加入牌組')
      row.value=r.score-advice.threshold+6
      row.why=r.reasons.slice(0,2).map(r=>r.why).join('，')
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
    }else{
      const curse=deck.findIndex(c=>c.color==='curse'&&!c.keywords.includes('永恆'))
      const starter=type=>deck.findIndex((c,j)=>c.id.startsWith(type+'_')&&!s.deck[j].plus)
      const order=deck.filter(c=>c.type==='攻擊').length>deck.length*.4||hurt?['STRIKE','DEFEND']:['DEFEND','STRIKE']
      row.remove=curse>=0?curse:order.map(starter).find(n=>n>=0)
      if(row.remove==null)return block('未找到可移除的詛咒或未升級基本打擊、防禦')
      row.value=curse>=0?48:13+s.act*4
      const target=deck[row.remove]
      row.why='移除'+target.name+'（'+target.cn+'），'+(curse>=0?'減少詛咒干擾':'精簡牌組')
    }
    if(price!=null)row.value-=price*(s.act===3 ? .035 : .075)
    return row
  })
  // Sparse 0/1 knapsack. Each shop slot can be selected at most once.
  let plans=[{cost:0,used:0,value:0,picks:[]}]
  for(const r of rows){
    if(r.blocked||budget==null||r.value<=0||!Number.isSafeInteger(r.price)||r.price<0)continue
    const next=[]
    for(const p of plans){
      const cost=p.cost+r.price,used=p.used+Number(r.kind==='potion')
      if(cost<=budget&&used<=slots)next.push({cost,used,value:p.value+r.value,picks:[...p.picks,r.i]})
    }
    const best=new Map()
    plans=plans.concat(next).sort((a,b)=>a.cost-b.cost||b.value-a.value).filter(p=>{
      if((best.get(p.used)??-1)>=p.value)return false
      best.set(p.used,p.value)
      return true
    })
  }
  return {rows,...plans.sort((a,b)=>b.value-a.value||a.cost-b.cost)[0]}
}
