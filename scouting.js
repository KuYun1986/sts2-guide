import {bosses,activeBoss,readiness,fits} from './bossGuide.js?v=19'
import {moveAttack,nextMoves,identify,tier,size,mechanics,matchingMoves} from './foes.js?v=19'
import {healthRows} from './monsterStats.js?v=18'
import {combatTip} from './monsterTips.js?v=18'

const pic=a=>a?`<img src="art/monsters/${a.id.toLowerCase()}.webp" alt="${a.name}" loading="lazy">`:''
const book=a=>`<button class="link" data-do="seeEnemy ${a.id}">查看圖鑑 ›</button>`
const opt=(v,label,selected)=>`<option value="${v}" ${selected===v?'selected':''}>${label}</option>`
const desc=a=>a.name+'（'+a.cn+'）'
export function adventure(s){
  return `<div class="scoutSettings">
    <label>晉階<select id="ascension">${Array.from({length:11},(_,i)=>opt(i,'晉階 '+i,s.ascension||0)).join('')}</select></label>
    ${s.team?`<label>隊伍人數<select id="partySize">${[2,3,4].map(n=>opt(n,n+' 人',size(s))).join('')}</select></label>`:''}
    <label class="bossSelect">章節首領<select id="bossTarget"><option value="">尚未確認</option>
      ${bosses.filter(b=>b.act===s.act).map(b=>opt(b.id,b.name,s.boss)).join('')}</select></label></div>`
}
function gaps(s,b,engine,full){
  return readiness(s,engine,b).map(row=>{
    const sample=full&&row.missing?[...engine.cards.values()].filter(c=>c.color===s.hero&&['普通','罕見','稀有'].includes(c.rarity)&&(!c.team||s.team)&&fits(c,row.key))
      .sort((x,y)=>Number(s.deck.some(e=>e.id===x.id))-Number(s.deck.some(e=>e.id===y.id))).slice(0,2):[]
    const recommendation=sample.length?'可找 '+sample.map(c=>c.name+'（'+c.cn+'）').join('、'):''
    return `<div class="need ${row.missing?'lack':''}"><b>${row.key}　${row.count} / ${row.want}</b>
      ${full?`<small>${row.examples.length?'已有 '+row.examples.join('、'):'尚缺這類手段'}${recommendation?'　'+recommendation:''}</small>`:''}</div>`
  }).join('')
}
export function bossPanel(s,engine,foes){
  const b=activeBoss(s)
  return `<section class="panel bossReport"><div class="head"><h2>首領備戰</h2><button class="link" data-do="allBosses">全首領分析 ›</button></div>
    ${b?`<div class="foeTitle">${pic(foes.get(b.units[0]))}<div><b>${b.name}</b><p>${b.tip}</p></div></div>
      <div class="needs">${gaps(s,b,engine,true)}</div>
      <small>現有／建議份數 · 依牌組厚度估算。選牌與商店會優先補足標金色的項目。</small>`:
      '<p>在冒險設定指定章節首領，或貼上含首領圖示的截圖，即可調整選牌與商店推薦。</p>'}</section>`
}
export function allBosses(s,engine,foes){
  return `<p>目前牌組 ${s.deck.length} 張。數字為符合條件的牌數／建議份數，有對應遺物另計一份。金色表示可補強，展開可看牌例。</p>
    <div class="bossList">${bosses.map(b=>{
      const needs=readiness(s,engine,b).filter(r=>r.missing).map(r=>r.key)
      return `<details ${b.id===s.boss?'open':''}><summary>${pic(foes.get(b.units[0]))}<span>第 ${b.act} 章 · ${b.name}<small>${needs.length?'可補強 '+needs.join('、'):'三項需求已達參考值'}</small></span></summary>
        <p>${b.tip}</p><div class="needs">${gaps(s,b,engine,true)}</div>
        <button data-do="prepareBoss ${b.id}">設為第 ${b.act} 章目標</button></details>`
    }).join('')}</div>`
}
const choiceList=(list,id)=>'<option value="">尚未確認敵人</option>'+list.map(a=>opt(a.id,desc(a),id)).join('')
export function guess(enemy,s,foes){
  const result=identify([...foes.values()],{...enemy,...Object.fromEntries(Object.entries(enemy.edits||{}).map(([k,v])=>[k,+v]))},s)
  const id=enemy.chosen??result.id
  const a=foes.get(id)
  const matches=a?matchingMoves(a,{incoming:Number(enemy.edits?.incoming??enemy.incoming),hits:Number(enemy.edits?.hits??enemy.hits??1)},s):[]
  return {...result,id,move:matches.length===1?matches[0]:-1}
}
export function reviewEnemy(enemy,s,foes){
  const {rows,id,move}=guess(enemy,s,foes)
  const a=foes.get(id)
  return `<div class="scanFoe"><label>比對怪物圖鑑<select id="scanFoe">${choiceList([...foes.values()],id)}</select></label>
    <small>${a?'請確認 '+a.name+(move>=0?' · 可能使用「'+a.moves[move].name+'」':''):'證據不足，請選擇敵人或只套用數字。'}</small>
    <div class="foeChoices">${rows.map(r=>{
      const m=foes.get(r.id)
      return `<button data-do="chooseEnemy ${r.id}" aria-pressed="${r.id===id}">${pic(m)}<span>${m.name}<small>${r.evidence.join('、')}</small></span></button>`
    }).join('')}</div></div>`
}
const moveLabel=(m,s)=>{
  const d=moveAttack(m,s)
  return m.name+' · '+(d.incoming?d.incoming+(d.hits>1?' × '+d.hits+' = '+d.hits*d.incoming:'')+' 傷害':m.intent.join('、'))
}
export function forecast(a,s){
  const i=s.foe.move,move=a.moves[i]
  if(!move)return '<small>選擇目前招式才能推估下一步。'+(a.first?'圖鑑起手為「'+a.first+'」。':'')+'</small>'
  const next=nextMoves(a,i)
  if(!next.length)return '<small>行動結束或已離場，沒有可推估的後續招式。</small>'
  return `<div class="forecast"><b>${next.length===1?'未中斷時的下一招':'未中斷時可能接續'}</b>
    ${next.map(m=>`<span>${moveLabel(m,s)}</span>`).join('')}</div>
    <small>顯示基礎值。力量、重複施放、變身或擊暈都可能改變結果。</small>`
}
export function foePanel(s,foes){
  const a=foes.get(s.foe?.id)
  const picker=`<label>戰鬥目標<select id="foeTarget">${choiceList([...foes.values()],a?.id)}</select></label>`
  if(!a)return `<div class="foeBox">${picker}<small>可貼上完整戰鬥截圖比對，或手動選擇敵人。</small></div>`
  const rules=mechanics(a,s)
  const hp=healthRows(a,size(s)).map(r=>(r.label?r.label+' · ':'')+(tier(s)>=8?r.high:r.hp)).join(' ／ ')
  const names={artifact:'人工製品',slippery:'滑溜',limit:'硬殼剩餘上限',flutter:'振翅剩餘次數'}
  const counters=Object.keys(names).filter(k=>rules.defaults[k]||k==='flutter'&&a.id==='THIEVING_HOPPER')
  const m=a.moves[s.foe.move]
  return `<div class="foeBox"><div class="foeTitle">${pic(a)}<div>${picker}<small>圖鑑生命 ${hp} · 晉階 ${tier(s)}</small></div>${book(a)}</div>
    <div class="moveChoice"><label>目前招式<select id="foeMove">${opt(-1,'未知，保留畫面數值',s.foe.move)}${a.moves.map((r,i)=>opt(i,moveLabel(r,s),s.foe.move)).join('')}</select></label>
    ${m?'<button data-do="useIntent">帶入基礎意圖</button>':''}</div>
    ${forecast(a,s)}
    ${rules.goal||a.id==='TUNNELER'?`<label><input type="checkbox" id="stunActive" ${rules.enabled?'checked':''}> ${rules.goal?'擊暈效果仍有效 · 生命 ≤ '+rules.goal.target+(a.id==='CEREMONIAL_BEAST'?'（先確認已獲得犁擊）':''):'埋土中，破盾可擊暈'}</label>`:''}
    ${rules.imbalance?'<small>失衡 · 完全格擋攻擊可使下回合暈眩。</small>':''}
    ${counters.length?`<div class="turnFields">${counters.map(k=>`<label>${names[k]}<input type="number" min="0" max="9999" data-counter="${k}" value="${rules[k]}"></label>`).join('')}</div><small>請核對剩餘層數，預設依圖鑑估算。</small>`:''}
    ${combatTip(a)?'<details><summary>應對建議</summary><p>'+combatTip(a)+'</p></details>':''}</div>`
}
export function goalText(s,a,o){
  if(!a||!s.turn?.target)return ''
  const rules=s.mechanics
  const revives=['TEST_SUBJECT','AXEBOT','DECIMILLIPEDE_SEGMENT','EYE_WITH_TEETH'].some(id=>a.id.startsWith(id))
  const outcome=o.enemy===0?(revives?'這個型態可擊倒，請留意重生':'可擊倒選定目標'):o.stunned?'可擊暈，取消本次意圖':o.interruptedNext?'預計下回合暈眩':'此順序未擊倒 · 尚餘 '+o.enemy+' 生命'
  const left=rules.stunAt?Math.max(0,o.enemy-rules.stunAt):null
  const dizzy=a.moves.findIndex(m=>['暈眩','暈頭轉向'].includes(m.name))
  const after=o.stunned?nextMoves(a,dizzy):[]
  const wake=after.length?' · 甦醒後預計使用 '+after.map(m=>moveLabel(m,s)).join(' 或 '):''
  return `<div class="goalText">${a.name} · ${outcome}${wake}${left?' · 距擊暈尚差 '+left+' 點生命傷害':''}</div>`
}
