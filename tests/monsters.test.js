import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import db from '../site/monsters.json' with {type:'json'}
import {combatTip} from '../site/monsterTips.js'
import {hit,healthRows,blockRows,blockTier,powerAmount,powerTier,tierValue,stunGoal} from '../site/monsterStats.js'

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
test('敵方招式格擋分開處理兩人、三四人、跨區、首領和不受倍率影響的守護',()=>{
  const rows=(id,n,zone)=>blockRows(monster(id),monster(id).moves.find(r=>r.block),n,zone)
  assert.deepEqual([1,2,3,4].map(n=>rows('AEONGLASS',n)[0].base),[33,66,128,171])
  assert.deepEqual(rows('PUNCH_CONSTRUCT',2).map(x=>x.base),[20])
  assert.deepEqual(rows('PUNCH_CONSTRUCT',3).map(x=>x.base),[33,36])
  assert.deepEqual(rows('PUNCH_CONSTRUCT',4,'榮耀').map(x=>x.base),[48])
  assert.equal(rows('GUARDBOT',4)[0].base,15)
  assert.deepEqual(rows('LOUSE_PROGENITOR',3),[{label:'格擋',base:50,high:64}])
  assert.equal(blockTier(monster('LOUSE_PROGENITOR')),8)
  assert.equal(blockTier(monster('AXEBOT')),9)
})
test('多人能力倍率、晉階門檻與未受影響的力量分開計算',()=>{
  const scaled=(id,power,n)=>[1,2,3,4].map(size=>powerAmount(monster(id),power,n,size))
  assert.deepEqual(scaled('AEONGLASS','ARTIFACT',3),[3,4,5,6])
  assert.deepEqual(scaled('VANTOM','SLIPPERY',9),[9,18,27,36])
  assert.deepEqual(scaled('FROG_KNIGHT','PLATING',15),[15,45,75,105])
  assert.deepEqual(scaled('PHANTASMAL_GARDENER','SKITTISH',7),[7,10,14,17])
  assert.deepEqual(scaled('TERROR_EEL','SHRIEK',75),[75,165,247,330])
  assert.deepEqual(scaled('CEREMONIAL_BEAST','PLOW',150),[150,330,495,660])
  assert.deepEqual(scaled('SKULKING_COLONY','HARDENED_SHELL',20),[20,44,66,88])
  assert.deepEqual(scaled('LIVING_SHIELD','RAMPART',25),[25,60,90,120])
  assert.deepEqual(scaled('THIEVING_HOPPER','FLUTTER',5),[5,12,18,24])
  assert.deepEqual(scaled('LOUSE_PROGENITOR','CURL_UP',14),[14,33,50,67])
  assert.deepEqual(scaled('DECIMILLIPEDE_SEGMENT','REATTACH',25),[25,60,90,120])
  assert.deepEqual(scaled('CEREMONIAL_BEAST','STRENGTH',2),[2,2,2,2])
  const moves=monster('CEREMONIAL_BEAST').moves
  assert.equal(moves.find(r=>r.name==='犁擊').ps[0].high,undefined)
  assert.equal(moves.find(r=>r.name==='碾壓').ps[0].high,4)
  assert.equal(powerTier('PLOW'),9)
  assert.equal(powerTier('SHRIEK'),8)
})
test('四種晉階顯示、全圖鑑能力值和精英首領應對建議',()=>{
  const tiers=['compare',0,8,9]
  assert.deepEqual(tiers.map(t=>tierValue(2,3,9,t)),['2 → 3',2,2,3])
  assert.deepEqual(tiers.map(t=>tierValue(2,3,8,t)),['2 → 3',2,3,3])
  assert.equal(tierValue(10,10,8,'compare'),10)
  for(const a of monsters){
    if(a.type!=='Normal')assert(combatTip(a).length>15,a.id)
    for(const size of [1,2,3,4])for(const p of [...a.innate,...a.moves.flatMap(x=>x.ps)]){
      const base=powerAmount(a,p.id,p.n,size),high=powerAmount(a,p.id,p.high,size)
      for(const level of tiers)assert(!/NaN|undefined/.test(String(tierValue(base,high,powerTier(p.id),level))),a.id)
    }
  }
})
test('擊暈目標分別套用晉階 8 的生命和晉階 9 的犁擊門檻，先捨去小數再相減',()=>{
  const beast=monster('CEREMONIAL_BEAST')
  assert.deepEqual(stunGoal(beast,2,0),{target:330,loss:224})
  assert.deepEqual(stunGoal(beast,2,8),{target:330,loss:246})
  assert.deepEqual(stunGoal(beast,2,9),{target:352,loss:224})
  assert.deepEqual(stunGoal(monster('TERROR_EEL'),3,8),{target:247,loss:248})
  assert.equal(stunGoal(beast,4,'compare'),null)
  assert.equal(stunGoal(monster('QUEEN'),2,9),null)
})
