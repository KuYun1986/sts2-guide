import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import db from '../site/monsters.json' with {type:'json'}
import {hit} from '../site/monsters.js'

const {monsters,effects}=db
const monster=id=>monsters.find(a=>a.id===id)
test('Beta 怪物圖鑑類別、三語、區域、血量、圖片與招式完整',()=>{
  assert.equal(db.version,'v0.115.0')
  assert.equal(new Set(monsters.map(a=>a.id)).size,117)
  assert.deepEqual(['Normal','Elite','Boss'].map(t=>monsters.filter(a=>a.type===t).length),[84,18,15])
  assert.equal(monsters.flatMap(a=>a.moves).length,349)
  for(const a of monsters){
    assert(a.en&&a.cn&&a.name&&a.region.length&&a.region.every(Boolean)&&a.moves.length,a.id)
    const art=readFileSync(new URL('../site/art/monsters/'+a.id.toLowerCase()+'.webp',import.meta.url))
    assert.equal(art.toString('ascii',8,12),'WEBP')
    assert.equal(art.length,art.readUInt32LE(4)+8)
    for(const hp of [a.hp,a.high])assert.match(hp,/^\d+(?:(?:–| → )\d+)*$/)
    for(const r of a.moves){
      assert(r.name&&r.intent.length&&r.intent.every(Boolean))
      assert(r.damage||r.block||r.heal||r.ps.length||r.note,a.id+' '+r.name)
      if(r.intent.includes('攻擊'))assert(r.damage?.normal>0)
      if(r.damage)for(const high of [true,false])assert(!/NaN|undefined/.test(hit(r.damage,high)))
    }
    for(const q of [...a.innate,...a.moves.flatMap(r=>r.ps)]){
      const def=effects[q.id]
      assert(def?.name&&def.text&&Number.isFinite(q.n))
      assert(!/\[|\]|\{|\}|this creature/i.test(def.text))
    }
  }
})
test('分段與重生血量、連擊次數、動態傷害與特殊弱化',()=>{
  const test=monster('TEST_SUBJECT')
  assert.equal(test.hp,'100 → 200 → 300')
  assert.equal(test.high,'111 → 212 → 313')
  const bees=monster('ENTOMANCER').moves.find(r=>r.damage?.hit_count===7)
  assert.equal(hit(bees.damage,false),'3 × 7 = 21')
  assert.equal(hit(bees.damage,true),'3 × 8 = 24')
  const cannon=monster('WATERFALL_GIANT').moves.find(r=>r.name==='壓力砲')
  assert.equal(cannon.damage.ascension,23)
  assert.match(cannon.note,/\+5/)
  const shrink=monster('SHRINKER_BEETLE').moves.find(r=>r.name==='縮小')
  assert.match(shrink.note,/30%/)
  assert.equal(monster('FLYCONID').moves.find(r=>r.name==='易傷孢子').damage,undefined)
  for(const part of ['FRONT','MIDDLE','BACK']){
    const a=monster('DECIMILLIPEDE_SEGMENT_'+part)
    assert.equal(a.hp,'40–46')
    assert.equal(a.innate[0].id,'REATTACH')
  }
})
