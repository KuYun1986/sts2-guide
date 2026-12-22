const chapter={密林:1,暗港:1,蟲巢:2,榮耀:3}
const eventChapter={PUNCH_CONSTRUCT:1,WRIGGLER:1,MYSTERIOUS_KNIGHT:2,BATTLE_FRIEND_V1:3,BATTLE_FRIEND_V2:3,BATTLE_FRIEND_V3:3}
// Keep tenths exact until the game truncates the final HP, including each range endpoint and form.
export const multiplier=(size,act,boss=false)=>size===1?10:size*(act===1?11:act===3&&boss?13:12)
const scale=(n,tenths)=>Math.floor(n*tenths/10)
export const scaledText=(text,tenths)=>text.replace(/\d+/g,n=>scale(n,tenths))
const chapters=(a,zone)=>[...new Set((zone?[zone]:a.region).map(z=>z==='事件'?eventChapter[a.id]:chapter[z]).filter(Boolean))].sort()
export function healthRows(a,size,zone=''){
  const base=label=>[{label,hp:a.hp,high:a.high}]
  if(size===1)return base('')
  if(a.region.includes('夥伴'))return base('夥伴 · 基礎值')
  if(a.id==='FAKE_MERCHANT_MONSTER')return base('限單人事件')
  const acts=chapters(a,zone)
  if(!acts.length)return base('特殊單位 · 基礎值')
  return acts.map(act=>{
    const factor=multiplier(size,act,a.type==='Boss')
    const prefix=acts.length>1?'第'+'一二三'[act-1]+'章':size+' 人'
    return {label:prefix+' ×'+factor/10,hp:scaledText(a.hp,factor),high:scaledText(a.high,factor)}
  })
}
export function hit(d,high){
  const n=high?d.ascension??d.normal:d.normal
  const count=(high?d.hit_count_ascension:null)??d.hit_count??1
  return count>1?n+' × '+count+' = '+n*count:String(n)
}

const toughPowers=new Set(['PLATING','CURL_UP','SKITTISH','SHRIEK','SLIPPERY'])
const toughBlocks=new Set(['LAGAVULIN_MATRIARCH','LOUSE_PROGENITOR','MAGI_KNIGHT','NIBBIT','SEAPUNK','TUNNELER'])
const scaledPowers=new Set(['PLOW','SHRIEK','HARDENED_SHELL','REATTACH','CURL_UP','FLUTTER','RAMPART'])
export const powerTier=id=>toughPowers.has(id)?8:9
export const blockTier=a=>toughBlocks.has(a.id)?8:9
export function powerAmount(a,id,n,size){
  if(size===1||!n)return n
  const [act]=chapters(a)
  if(!act)return n
  switch(id){
    case 'ARTIFACT':return n+size-1
    case 'SLIPPERY':return n*size
    case 'PLATING':return n*(2*size-1)
    case 'SKITTISH':return Math.floor(n*(size+1)/2)
    default:return scaledPowers.has(id)?scale(n,multiplier(size,act,a.type==='Boss')):n
  }
}
// Guardbot gives Fabricator unpowered block. Other listed moves use the room factor only from 3 players.
export function blockRows(a,r,size,zone=''){
  if(!r.block)return []
  const acts=chapters(a,zone)
  const factors=acts.map(act=>size<=2?size*10:multiplier(size,act,a.type==='Boss'))
  const split=new Set(factors).size>1
  const target=a.id==='GUARDBOT'?'組裝師獲得格擋':'格擋'
  if(!acts.length||a.id==='GUARDBOT')return [{label:target,base:r.block,high:r.highBlock}]
  return (split?factors:factors.slice(0,1)).map((factor,i)=>({
    label:(split?'第'+'一二三'[acts[i]-1]+'章 · ':'')+target,
    base:scale(r.block,factor),high:r.highBlock==null?undefined:scale(r.highBlock,factor)
  }))
}
export function tierValue(base,high,threshold,level){
  if(high==null||high===base)return base
  if(level==='compare')return base+' → '+high
  return level>=threshold?high:base
}

// The beast's HP changes at 8, but its stun threshold only changes at 9.
export function stunGoal(a,size,level){
  if(level==='compare')return null
  const p=a.id==='TERROR_EEL'?a.innate.find(q=>q.id==='SHRIEK'):
    a.id==='CEREMONIAL_BEAST'?a.moves.flatMap(r=>r.ps).find(q=>q.id==='PLOW'):null
  if(!p)return null
  const row=healthRows(a,size)[0]
  const hp=Number(tierValue(row.hp,row.high,8,level))
  const target=powerAmount(a,p.id,tierValue(p.n,p.high,powerTier(p.id),level),size)
  return {target,loss:hp-target}
}
