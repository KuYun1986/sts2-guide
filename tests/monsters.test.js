import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import db from '../site/monsters.json' with {type:'json'}
import {hit,healthRows} from '../site/monsters.js'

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
test('隊伍生命按章節和首領房換算，最後才捨去小數',()=>{
  for(const a of monsters){
    assert.deepEqual(healthRows(a,1),[{label:'',hp:a.hp,high:a.high}])
    for(const n of [2,3,4])for(const row of healthRows(a,n)){
      assert(row.label)
      for(const hp of [row.hp,row.high])assert.match(hp,/^\d+(?:(?:–| → )\d+)*$/)
    }
  }
  const values=id=>[2,3,4].map(n=>healthRows(monster(id),n)[0].hp)
  assert.deepEqual(values('WATERFALL_GIANT'),['528','792','1056'])
  assert.deepEqual(values('DECIMILLIPEDE_SEGMENT'),['96–110','144–165','192–220'])
  assert.deepEqual(values('BATTLE_FRIEND_V1'),['180','270','360'])
  assert.deepEqual(values('QUEEN'),['1040','1560','2080'])
  assert.deepEqual(healthRows(monster('TEST_SUBJECT'),4),[
    {label:'4 人 ×5.2',hp:'520 → 1040 → 1560',high:'577 → 1102 → 1627'}])
  assert.equal(healthRows(monster('TORCH_HEAD_AMALGAM'),3)[0].high,'822')
})
test('跨章節敵人分列，篩選區域時只列該章，夥伴與單人事件不放大',()=>{
  const cubex=monster('CUBEX_CONSTRUCT')
  assert.deepEqual(healthRows(cubex,3),[
    {label:'第一章 ×3.3',hp:'214',high:'231'},{label:'第三章 ×3.6',hp:'234',high:'252'}])
  assert.equal(healthRows(cubex,3,'榮耀')[0].hp,'234')
  assert.equal(healthRows(monster('PUNCH_CONSTRUCT'),2,'事件')[0].hp,'121')
  assert.equal(healthRows(monster('WRIGGLER'),2).length,1)
  for(const id of ['BYRDPIP','OSTY','ARCHITECT','THE_ADVERSARY_MK_ONE','FAKE_MERCHANT_MONSTER']){
    const a=monster(id),[row]=healthRows(a,4)
    assert.equal(row.hp,a.hp)
    assert.match(row.label,/基礎值|限單人/)
  }
})
