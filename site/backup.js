// Only game data is portable. Never include access tokens, screenshots or other origin storage.
import {saveStore,slots} from './saves.js?v=13'
import {acts,cards,foes,charms,stops} from './duel/game.js?v=15'

export const keys=['spire-runs-v1','spire-runs-v1-2','spire-runs-v1-3','spire-runs-v1-4','spire-star-duel-v1','spire-active-slot']
export const snapshot=storage=>({format:'spire-backup-v1',created:Date.now(),values:keys.map(k=>storage.getItem(k))})
const check=ok=>{if(!ok)throw Error('備份檔格式或資料有誤，未變更本機進度。')}
const integer=(n,max=1e7)=>Number.isInteger(n)&&n>=0&&n<=max
function safe(obj,depth=0){
  check(depth<16)
  if(obj&&typeof obj==='object'){
    for(const [key,value] of Object.entries(obj)){
      check(/^[a-zA-Z0-9_-]+$/.test(key)&&!['__proto__','constructor','prototype'].includes(key))
      if(depth===0&&key==='slotName')check(typeof value==='string'&&value.length<=100)
      else safe(value,depth+1)
    }
  }else if(typeof obj==='string')check(!/[<>"'`&\\]/.test(obj))
}
export function verifyDuel(data){
  check(integer(data?.record,10))
  const s=data.run
  if(s===null)return
  safe(s)
  check(integer(s.seed,4294967295)&&integer(s.first,1))
  check(integer(s.rank,10)&&s.rank>0&&integer(s.hot,9)&&s.hot>=3)
  check(acts[s.act]&&stops[s.step]&&foes[s.foe]&&integer(s.act)&&integer(s.step)&&integer(s.foe))
  check(['fight','fork','reward','treasure','shop','camp','won','lost'].includes(s.phase))
  for(const k of ['max','hp','gold','round','total','enemy','turns','wins','energy','armor','shield','weak','burn','flips'])check(integer(s[k]))
  check(s.hp<=s.max&&s.enemy<=s.total&&s.max>0&&s.total>0&&s.round>0)
  for(const k of ['deck','pile','discard','hand'])check(Array.isArray(s[k])&&s[k].every(i=>integer(i)&&cards[i]))
  check(s.deck.length>=8&&s.hand.length<=10&&Array.isArray(s.log)&&s.log.every(t=>typeof t==='string')&&typeof s.message==='string')
  const charm=i=>integer(i)&&charms[i]
  check(Array.isArray(s.items)&&s.items.every(charm)&&[s.prize,s.trinket].every(i=>i==null||charm(i)))
  check(Array.isArray(s.offers)&&s.offers.every(i=>s.phase==='treasure'||s.phase==='won'?charm(i):i===null||integer(i)&&cards[i]))
}
export function validate(file,db){
  check(file?.format==='spire-backup-v1'&&Number.isSafeInteger(file.created)&&Array.isArray(file.values)&&file.values.length===keys.length)
  check(file.values.every(x=>x===null||typeof x==='string'&&x.length<2e6))
  check(file.values[5]===null||/^[1234]$/.test(file.values[5]))
  const heroes=db.heroes.map(h=>h.id)
  const store=saveStore({getItem:k=>file.values[keys.indexOf(k)]},heroes)
  for(const id of slots){
    const slot=store.read(id)
    if(!slot)continue
    safe(slot)
    for(const h of heroes){
      const s=slot[h]
      if(!s)continue
      check(integer(s.act,3)&&s.act>0&&integer(s.hp)&&integer(s.max)&&typeof s.style==='string')
      for(const list of [s.deck,s.offers,s.hand||[]])check(Array.isArray(list)&&list.every(c=>c==null?list===s.offers:db.cards.some(item=>item.id===c.id)))
      check(s.relics.every(i=>db.relics.some(r=>r.id===i)))
    }
  }
  if(file.values[4]!==null)verifyDuel(JSON.parse(file.values[4]))
  check(file.values.slice(0,5).some(Boolean))
  return file
}
export function restore(storage,file,expected,selection,db){
  validate(file,db)
  const before=snapshot(storage).values
  if(before.some((v,i)=>v!==expected[i]))throw Error('本機存檔已變更，請重新比較。')
  const wanted=selection.filter(i=>integer(i,4)&&file.values[i]!==null)
  check(wanted.length)
  if(wanted.includes(Number(file.values[5]||1)-1))wanted.push(5)
  const write=(i,val)=>val===null?storage.removeItem(keys[i]):storage.setItem(keys[i],val)
  try{
    for(const i of wanted)write(i,file.values[i])
  }catch(error){
    for(const i of wanted)write(i,before[i])
    throw error
  }
}
