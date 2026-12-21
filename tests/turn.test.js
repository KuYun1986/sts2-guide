import {test} from 'node:test'
import assert from 'node:assert/strict'
import db from '../site/data.json' with {type:'json'}
import {createEngine} from '../site/engine.js'
import {recommendTurn,simulateTurn} from '../site/turn.js'

const {start,cards}=createEngine(db)
const run=(hero,ids,turn={})=>({...start(hero),turn,hand:ids.map(id=>({id,plus:false}))})
const play=(s,order=s.hand.map((_,i)=>i))=>simulateTurn(s,cards,order)

test('愚者先搭箭再射擊，正反順序差 15 點，模擬不改動進度',()=>{
  const s=run('fool',['HEAVY_SHOT','NOCK','DEFEND_FOOL'],{target:55,incoming:8})
  const copy=structuredClone(s)
  const plan=recommendTurn(s,cards)
  assert.deepEqual(plan.order,[1,0,2])
  assert.equal(plan.damage,49)
  assert.equal(plan.outcome.hp,74)
  assert.equal(plan.outcome.enemy,6)
  assert.equal(plan.outcome.blocked,5)
  assert.equal(plan.steps[0].after.aim,11)
  assert.deepEqual(plan.steps.map(e=>e.remaining),[3,1,0])
  assert.equal(play(s).damage,34)
  assert.equal(play(s).outcome.enemy,21)
  assert.deepEqual(s,copy)
})
test('敵方格擋與生命各自扣除，提前擊倒時不會再出牌或受傷',()=>{
  const s=run('fool',['NOCK','HEAVY_SHOT','DEFEND_FOOL'],{target:45,incoming:100})
  assert.equal(play(s).steps.length,2)
  assert.equal(play(s).outcome.incoming,0)
  assert.equal(play(s).energy,1)
  s.turn.enemyBlock=8
  assert.equal(play(s).outcome.enemy,4)
  assert.equal(play(s).outcome.hp,0)
  s.turn.target=0
  assert.equal(play(s).outcome.enemy,null)
  assert.equal(play(s).outcome.preKill,false)
})
test('手牌按位置消耗，無效步驟會停在最後合法狀態',()=>{
  const s=run('fool',['NOCK','HEAVY_SHOT','NOCK'],{energy:1})
  assert.match(play(s).problem.reason,/能量不足/)
  assert.equal(play(s).steps.length,1)
  assert.equal(play(s,[0,2]).steps[1].after.aim,16)
  assert.match(play(s,[0,0]).problem.reason,/已用過/)
  s.hand[1].energy=1
  assert.equal(play(s,[0,1]).damage,49)
  s.turn.arrows=0
  assert.match(play(s,[1]).problem.reason,/箭矢/)
  assert.equal(play(run('fool',['ARCHERY','HEAVY_SHOT'])).damage,34)
})
test('靜默獵手的中毒先於敵人行動且穿透格擋，虛弱逐擊取整',()=>{
  const s=run('silent',['NEUTRALIZE','DEFEND_SILENT','DEADLY_POISON'],{target:5,enemyBlock:10,incoming:7,hits:3})
  const o=play(s).outcome
  assert.equal(o.enemyBlock,7)
  assert.equal(o.preKill,true)
  assert.equal(o.received,0)
  s.turn.target=6
  const r=play(s).outcome
  assert.equal(r.incoming,15)
  assert.equal(r.received,10)
  assert.equal(r.enemy,1)
  s.relics.push('PAPER_KRANE','TUNGSTEN_ROD')
  assert.equal(play(s).outcome.received,5)
})
test('惡兆通常在敵方行動後結算，末日立即結算，奧斯提承受格擋後的攻擊',()=>{
  const s=run('necrobinder',['NO_ESCAPE'],{target:10,incoming:8})
  const o=play(s).outcome
  assert.equal(o.doomKill,true)
  assert.equal(o.preKill,false)
  assert.equal(o.received,7)
  s.hp=7
  assert.equal(play(s).outcome.doomKill,false)
  s.hand[0].id='END_OF_DAYS'
  assert.equal(play(s).outcome.preKill,true)
  assert.equal(play(s).outcome.received,0)
  const r=run('necrobinder',['BODYGUARD','UNLEASH','DEFEND_NECROBINDER'],{incoming:13})
  assert.equal(play(r).outcome.absorbed,6)
  assert.equal(play(r).damage,12)
  assert.equal(play(r,[1,0,2]).damage,7)
})
test('故障機器人的充能球在回合結束觸發，激發後移除',()=>{
  const s=run('defect',['COLD_SNAP','DUALCAST'],{target:25,incoming:6,focus:1})
  assert.equal(play(s,[0]).damage,10)
  assert.equal(play(s,[0]).block,3)
  assert.equal(play(s).damage,24)
  assert.equal(play(s).outcome.received,3)
  s.turn.lightning=0
  assert.match(play(s,[1]).problem.reason,/充能球|冰霜球/)
})
test('儲君先取得星辰，彗星先結算傷害再疊易傷及虛弱',()=>{
  const s=run('regent',['COMET','VENERATE','STRIKE_REGENT','DEFEND_REGENT'],{incoming:8})
  assert.match(play(s).problem.reason,/星辰/)
  const plan=recommendTurn(s,cards)
  assert.equal(plan.damage,42)
  assert.equal(plan.outcome.received,1)
  assert.equal(plan.steps[0].after.stars,5)
})
test('鐵甲戰士的多段攻擊只算一張，第三張攻擊觸發遺物，自傷不能致死',()=>{
  const s=run('ironclad',['TWIN_STRIKE','STRIKE_IRONCLAD','STRIKE_IRONCLAD','STRIKE_IRONCLAD'],{energy:4})
  s.relics.push('SHURIKEN','ORNAMENTAL_FAN')
  const plan=play(s)
  assert.equal(plan.damage,29)
  assert.equal(plan.block,4)
  assert.equal(plan.steps[1].after.strength,0)
  assert.equal(plan.steps[2].after.strength,1)
  const f=run('ironclad',['BLOODLETTING','WHIRLWIND'],{energy:1})
  assert.equal(play(f).damage,15)
  f.hp=3
  assert.match(play(f).problem.reason,/生命/)
})
test('圖鑑中原版與升級牌均可安全試算，未知效果不產生非數字結果',()=>{
  for(const c of cards.values()){
    for(const plus of [false,true]){
      const s={...start('ironclad'),team:true,hand:[{id:c.id,plus}],turn:{energy:12,stars:10,osty:2,poison:2,aim:5,lightning:1}}
      const r=play(s)
      for(const x of [r.damage,r.block,r.energy,r.outcome.hp])assert(Number.isFinite(x)&&x>=0,c.id)
    }
  }
})
test('拔箭後再射擊，貫穿條件先判斷，箭矢與易傷在正確的步驟生效',()=>{
  const s=run('fool',['UPROOT','HEAVY_SHOT'],{arrows:0,pierced:2})
  assert.equal(play(s).damage,51)
  assert.equal(play(s).steps[0].after.arrows,1)
  assert.equal(play(s).steps[1].after.arrows,0)
  s.hand=[{id:'NAIL'}]
  assert.equal(play(s).damage,25)
  assert.equal(play(s).steps[0].after.weak,2)
  s.turn.pierced=0
  assert.match(play(s).problem.reason,/貫穿/)
})
test('先出牌會改變終結技的段數及手牌中的技能數量',()=>{
  const s=run('silent',['STRIKE_SILENT','NEUTRALIZE','FINISHER'])
  assert.equal(play(s).damage,21)
  assert.equal(play(s,[2,0,1]).damage,9)
  const d=run('silent',['FLECHETTES','DEFEND_SILENT','DEFEND_SILENT'])
  assert.equal(play(d).damage,10)
  assert.equal(play(d,[1,0,2]).damage,5)
  assert.equal(play(run('defect',['BARRAGE'],{frost:2})).damage,18)
  assert.equal(play(run('regent',['HEAVENLY_DRILL'],{energy:4})).damage,64)
})
test('整手消耗後停止，未確認抽牌堆時不能預設可打出華麗收場',()=>{
  const s=run('ironclad',['FIEND_FIRE','DEFEND_IRONCLAD','STRIKE_IRONCLAD'])
  assert.equal(play(s).damage,14)
  assert.match(play(s).problem.reason,/離手/)
  assert.deepEqual(recommendTurn(s,cards).order,[0])
  const g=run('silent',['GRAND_FINALE'])
  assert.match(play(g).problem.reason,/抽牌堆/)
  g.turn.emptyDraw=true
  assert.equal(play(g).damage,60)
})

test('同分時先出零費中和，虛弱不重複減傷，能直接擊倒時不繞路',()=>{
  const s=run('silent',['SURVIVOR','STRIKE_SILENT','PREPARED','BACKFLIP','SUCKER_PUNCH','NEUTRALIZE','STRIKE_SILENT'],{target:42,incoming:9})
  s.hp=41
  for(const incoming of [0,9]){
    s.turn.incoming=incoming
    const plan=recommendTurn(s,cards)
    assert.equal(plan.order[0],5)
    assert.equal(plan.steps[0].after.weak,1)
    assert.equal(plan.outcome.incoming,incoming?6:0)
  }
  s.turn.target=8
  assert.deepEqual(recommendTurn(s,cards).order,[4])
  s.hand=[{id:'BASH'},{id:'NEUTRALIZE'}]
  s.turn.target=42
  assert.deepEqual(recommendTurn(s,cards).order,[0,1])
})

test('畫面意圖含現有虛弱時不再減傷，只有新施加的虛弱才折算',()=>{
  const s=run('silent',['NEUTRALIZE'],{incoming:9,hits:2,weak:1,displayedAttack:true})
  assert.equal(play(s).outcome.incoming,18)
  s.turn.weak=0
  assert.equal(play(s).outcome.incoming,12)
  s.turn.weak=1
  s.turn.displayedAttack=false
  assert.equal(play(s).outcome.incoming,12)
})
