import {healthRows,powerAmount,tierValue,stunGoal} from './monsterStats.js?v=18'
import {activeBoss} from './bossGuide.js?v=19'
const areas={密林:1,暗港:1,蟲巢:2,榮耀:3}
export const size=s=>s.team?([2,3,4].includes(s.players)?s.players:2):1
export const tier=s=>Number.isInteger(s.ascension)&&s.ascension>=0&&s.ascension<=10?s.ascension:0
export const enemyList=db=>db.monsters.filter(a=>!a.region.includes('夥伴')&&a.hp!=='9999')
export function moveAttack(r,s){
  if(!r?.damage)return {incoming:0,hits:1}
  const d=r.damage,high=tier(s)>=9
  return {incoming:(high?d.ascension:null)??d.normal,hits:(high?d.hit_count_ascension:null)??d.hit_count??1}
}
export function matchingMoves(a,enemy,s){
  if(!(enemy.incoming>0))return []
  return a.moves.flatMap((m,i)=>{
    const v=moveAttack(m,s)
    return v.incoming===enemy.incoming&&v.hits===(enemy.hits||1)?[i]:[]
  })
}
export function nextMoves(a,i){
  if(!Number.isInteger(i)||!a?.moves[i])return []
  return (a.next[i]||[]).map(j=>a.moves[j]).filter(Boolean)
}
const clean=t=>t.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
// HP is supporting evidence, never enough on its own. Compare each bar only with nearby text and artwork.
export function identify(list,enemy,s){
  const words=(enemy.words||[]).map(clean)
  const boss=activeBoss(s)
  const rows=[]
  for(const a of list){
    const visual=enemy.art?.find(x=>x.id===a.id)
    const named=[a.name,a.cn,a.en,...a.aliases].some(n=>clean(n).length>=2&&words.includes(clean(n)))
    const area=a.region.find(z=>areas[z]===s.act)
    const ranges=healthRows(a,size(s),area)
    const within=text=>text.split(' → ').some(pair=>{
      const [lo,hi=lo]=pair.split('–').map(Number)
      return enemy.max>=lo&&enemy.max<=hi
    })
    const hp=ranges.some(r=>within(tier(s)>=8?r.high:r.hp))
    const possibleHigh=!hp&&s.ascension==null&&ranges.some(r=>within(r.high))
    if(!named&&!hp&&!possibleHigh&&!visual)continue
    const moves=matchingMoves(a,enemy,s)
    const strong=visual&&visual.error<29&&visual.correlation>.76
    const consistent=visual&&visual.error<25&&visual.correlation>.66&&hp&&area
    const evidence=[named?'名稱':'',visual?'外觀':'',hp?'生命上限':possibleHigh?'晉階 8 以上生命':'',moves.length?'攻擊意圖':''].filter(Boolean)
    const score=100*Number(named)+(visual?Math.max(0,42-visual.error)+(visual.correlation-.56)*60:0)+
      34*Number(hp)+24*Number(possibleHigh)+(area?10:0)+(moves.length?16:0)+(boss?.units.includes(a.id)?6:0)
    rows.push({id:a.id,score,evidence,allow:!!(named||consistent||strong&&(hp||visual.correlation>.86)||hp&&moves.length&&area),move:moves.length===1?moves[0]:-1})
  }
  rows.sort((a,b)=>b.score-a.score)
  const [first,second]=rows
  const auto=first?.allow&&first.score-(second?.score||0)>=12
  return {id:auto?first.id:'',move:auto?first.move:-1,rows:rows.slice(0,4)}
}
export function mechanics(a,s){
  const active=s.foe?.active!==false
  const goal=stunGoal(a,size(s),tier(s))
  const turns=s.turn||{}
  const n=(id,base)=>powerAmount(a,id,base,size(s))
  const innate=id=>a.innate.find(q=>q.id===id)
  const stacks=id=>{
    const p=innate(id)
    return p?n(id,tierValue(p.n,p.high,8,tier(s))):0
  }
  const plow=a.id==='CEREMONIAL_BEAST'
  const enabled=s.foe?.active??(!plow||s.foe?.move===1)
  const defaults={artifact:stacks('ARTIFACT'),slippery:stacks('SLIPPERY'),limit:stacks('HARDENED_SHELL'),flutter:a.id==='THIEVING_HOPPER'&&s.foe?.move===2?n('FLUTTER',5):0}
  const values=Object.fromEntries(Object.entries(defaults).map(([key,base])=>[key,Math.max(0,Math.min(9999,Number(s.foe?.[key]??base)||0))]))
  return {...values,defaults,goal,enabled,stunAt:enabled&&goal&&turns.target>goal.target?goal.target:0,
    stunShield:active&&a.id==='TUNNELER'&&turns.enemyBlock>0,
    imbalance:a.id==='BOWLBUG_ROCK',hardShell:!!defaults.limit,
    perHit:innate('HARD_TO_KILL')?.n||0}
}
