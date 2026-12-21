import {describe,cost} from './engine.js?v=8'

// Single target, one turn. Unknown draws never enter the search.
export function turnDefaults(s){
  return {energy:3,incoming:0,target:0,block:0,strength:0,vulnerable:0,
    stars:s.relics.includes('DIVINE_DESTINY')?7:s.relics.includes('DIVINE_RIGHT')?3:0,
    aim:s.relics.includes('STORYTELLER')?12:s.relics.includes('SONG_BOW')?6:0,
    arrows:1,pierced:0,osty:0,lightning:s.relics.includes('INFUSED_CORE')?3:s.relics.includes('CRACKED_CORE')?1:0}
}
function action(entry,i,cards){
  const c=cards.get(entry.id)
  const t=describe(c,entry.plus)
  const num=re=>Number(t.match(re)?.[1]||0)
  const damage=num(/造成(?: [0-9X]+ 次|兩次)? ?(\d+) 點傷害/)
  return {i,c,id:c.id,energy:entry.energy??cost(c,entry.plus),stars:c.stars||0,
    shot:/射出一支箭矢/.test(t),pull:['RECALL','UPROOT','WREST','EPIC_RETRIEVAL'].includes(c.id),
    damage,times:num(/造成 (\d+) 次 /)||num(/點傷害 (\d+) 次/)||(/造成兩次|點傷害兩次/.test(t)?2:1),
    block:num(/獲得 (\d+) 點格擋/),draw:/抽 \d+ 張牌/.test(t),
    vuln:/施加[^。]*易傷/.test(t),weak:/施加[^。]*虛弱/.test(t),
    aim:num(/獲得 (\d+) 層瞄準/),multiplier:num(/效果為 (\d+) 倍/)||1,
    summon:num(/召喚 (\d+)/),melody:[...'哇啾嘰'].filter(m=>c.name.includes(m)),
    gain:num(/(?:^|。 )獲得 (\d+) 能量/),starGain:num(/(?:^|。 )獲得 (\d+) 星辰/),
    strength:num(/(?:^|。 )獲得 (\d+) 層力量/),xHits:/造成 X 次|傷害 X 次/.test(t),
    risk:/失去 \d+ 點生命|本回合你只能|立刻死亡|擊敗自己/.test(t)}
}
function play(p,a,s){
  const {id,c}=a
  const spend=a.energy==='X'?p.energy:a.energy
  if(c.team&&!s.team||!['攻擊','技能','能力'].includes(c.type)||!Number.isInteger(spend)||spend<0||spend>p.energy||
     a.stars==='X'||a.stars>p.stars||a.shot&&!p.arrows||a.pull&&!p.pierced||
     id==='DUALCAST'&&!p.lightning||id==='UNLEASH'&&!p.osty||id==='NAIL'&&!p.pierced||
     a.energy==='X'&&!spend||a.risk||id==='THE_GAMBIT')return
  const n={...p,mask:p.mask|1<<a.i,energy:p.energy-spend+a.gain,stars:p.stars-a.stars+a.starGain}
  const effects=[]
  let hits=a.xHits?spend:a.times
  if(['MELODIC_SHOT','RHYTHM_STRIKE'].includes(id))hits+=p.notes.length
  let base=id==='BODY_SLAM'?p.block:a.damage
  if(id==='UNLEASH')base+=p.osty
  if(a.shot){
    base+=p.aim*a.multiplier
    n.aim=0
    n.arrows--
    effects.push('射出箭矢')
  }
  let damage=base?Math.floor((base+p.strength)*(p.vulnerable?1.5:1))*hits:0
  if(p.pierced&&base)n.pierced=Math.max(0,p.pierced-hits)
  if(a.pull)n.pierced=0
  if(p.pierced&&!n.pierced){n.arrows++;effects.push('拔回箭矢')}
  if(a.shot)n.pierced=3
  if(id==='QUIVER')n.arrows++
  if(id==='ZAP'){n.lightning++;effects.push('凝聚閃電')}
  if(id==='DUALCAST'){n.lightning--;damage+=16;effects.push('激發閃電兩次')}
  if(damage){n.damage+=damage;effects.push('約 '+damage+' 傷害')}
  if(a.block){
    const block=a.block*(id==='HARMONIC_SHIELD'?1+p.notes.length:id==='CHO_LIMBS'?2:1)
    n.block+=block;effects.push('格擋 +'+block)
  }
  if(a.vuln){n.vulnerable=1;effects.push('先施加易傷')}
  if(a.weak){n.weak=true;effects.push('降低敵人攻擊')}
  if(a.summon){n.osty+=a.summon;effects.push('召喚 +'+a.summon)}
  if(a.strength){n.strength+=a.strength;effects.push('力量 +'+a.strength)}
  if(a.gain)effects.push('能量 +'+a.gain)
  if(a.starGain)effects.push('星辰 +'+a.starGain)
  if(a.aim){n.aim+=a.aim*(id==='BRACE'?spend:1);effects.push('累積瞄準')}
  if(a.melody.length)n.notes=[...new Set([...p.notes,...a.melody])]
  if(a.draw)effects.push('抽牌後重新評估')
  n.utility+=(a.draw?4:0)+(c.type==='能力'?4:0)+(a.vuln&&!p.vulnerable?2:0)+(a.summon?2:0)+(id==='ZAP'?3:0)+(a.starGain||a.aim||a.gain?1:0)
  n.steps=[...p.steps,{index:a.i,spend,remaining:n.energy,effects:effects.join(' · ')||'依牌面效果判斷'}]
  return n
}
export function recommendTurn(s,cards){
  const start={...turnDefaults(s),...s.turn,mask:0,steps:[],notes:[],damage:0,utility:0,weak:false}
  const actions=(s.hand||[]).slice(0,10).map((e,i)=>action(e,i,cards))
  const score=p=>{
    const lethal=start.target>0&&p.damage>=start.target
    const danger=Math.max(0,Math.floor(start.incoming*(p.weak?.75:1))-p.block)
    if(lethal)return 100000-p.steps.length*100+p.energy
    return p.damage+p.utility-danger*(s.hp/s.max<=.4?4:1.6)-(danger>=s.hp?10000:0)-p.steps.length*.15
  }
  let best=start,frontier=[start]
  for(let depth=0;depth<actions.length&&frontier.length;depth++){
    const next=new Map()
    for(const p of frontier)for(const a of actions){
      if(p.mask&1<<a.i)continue
      const n=play(p,a,s)
      if(!n)continue
      const key=[n.mask,n.energy,n.stars,n.arrows,n.pierced,n.aim,n.lightning,n.block].join('/')
      const prior=next.get(key)
      if(!prior||score(n)>score(prior))next.set(key,n)
      if(score(n)>score(best))best=n
    }
    frontier=[...next.values()].sort((a,b)=>score(b)-score(a)).slice(0,100)
  }
  return best
}
