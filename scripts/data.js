import { readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

import {Converter} from 'opencc-js'
const traditional=Converter({from:'cn',to:'t'})
const simplified=Converter({from:'t',to:'cn'})

const revision = '4fb7cdf19abd7faf8ab0615ef2bc7c1fd84f30d0'
const channel='data-beta/v0.115.0'
async function get(lang, type) {
  const source = process.env.DATA_DIR
    ? await readFile(process.env.DATA_DIR+'/'+lang+'-'+type+'.json','utf8')
    : execFileSync('curl',['-fsSL', 'https://raw.githubusercontent.com/ptrlrd/spire-codex/'+revision+'/'+channel+'/'+lang+'/'+type+'.json'],{maxBuffer:5000000})
  return JSON.parse(source)
}
function clean(s) {
  return s?.replaceAll('choose:', '').replace(/(\d+)\s*\[energy:1\]/g,'$1 能量').replace(/(\d+)\s*\[star:1\]/g,'$1 星辰').replace(/\[energy:(\d+)\]/g,'$1 能量').replace(/\[star:(\d+)\]/g,'$1 星辰')
    .replace(/\[\/?[a-z]+\]/g,'').replace(/\s*\n\s*/g,' ').trim() || ''
}
const key = s => s.replace(/([a-z])([A-Z])/g,'$1_$2').toUpperCase()
const heroes = (await get('zht','characters')).map(h=>({
  id:h.id.toLowerCase(), name:h.name, hp:h.starting_hp,
  deck:h.starting_deck.map(key), relics:h.starting_relics.map(key)
}))
async function items(type){
  const lookup = async lang => new Map((await get(lang,type)).map(x=>[x.id,x.name]))
  const en = await lookup('eng'), cn = await lookup('zhs')
  const rows = (await get('zht',type)).sort((a,b)=>a.compendium_order-b.compendium_order)
  assert.equal(new Set(rows.map(x=>x.id)).size,rows.length)
  return rows.map(x=>{
    const {id,name,rarity} = x
    const item = {id,name,rarity,en:en.get(id),cn:cn.get(id),color:x.color||x.pool,text:clean(x.description)}
    assert(name && item.en && item.cn,id)
    // The OCR model can transliterate one locale instead of using the game's translation.
    const aliases=[...new Set([traditional(item.cn),simplified(name)])].filter(a=>a!==name&&a!==item.cn)
    if(aliases.length)item.aliases=aliases
    if(type!=='cards') return item
    let improved=clean(x.upgrade_description)
    if(id==='COMPOST'){
      item.text='每當任何角色死亡時，所有玩家獲得 1 能量。'
      improved=item.text.replace('1','2')
    }
    // Some localized entries supply only the numeric upgrade delta.
    if(x.upgrade?.calculationbase && !improved)
      improved=item.text.replace(/\d+/, n=>String(Number(n)+Number(x.upgrade.calculationbase)))
    if(id==='BUFFER') improved=item.text.replace('一次','兩次')
    return {...item,type:x.type, cost:x.is_x_cost?'X':x.cost,stars:x.is_x_star_cost?'X':x.star_cost,
      team:!!x.multiplayer_only, keywords:x.keywords||[], up:x.upgrade, improved}
  })
}
const cards=await items('cards'), relics=await items('relics'), potions=await items('potions')
for(const h of heroes){
  for(const id of h.deck) assert(cards.some(c=>c.id===id),id)
  for(const id of h.relics) assert(relics.some(c=>c.id===id),id)
}
assert.equal(heroes.length,6)
assert(cards.length>=717 && relics.length>=315)
await writeFile('site/data.json',JSON.stringify({revision,channel,heroes,cards,relics,potions},null,1)+'\n')
console.log(cards.length,relics.length)
