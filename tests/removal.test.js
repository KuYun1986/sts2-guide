import {test} from 'node:test'
import assert from 'node:assert/strict'
import db from '../site/data.json' with {type:'json'}
import {createEngine,rankRemovals,recordShopRemoval,recommendShop} from '../site/engine.js'

const engine=createEngine(db)
const item=id=>({id,plus:false})
const run=hero=>({...engine.start(hero),stock:[{kind:'remove',price:100}],gold:150})
const choices=s=>rankRemovals(s,engine)
test('六職業的刪牌建議會合併同名牌，不移除升級版與最後一張牌',()=>{
  for(const {id} of db.heroes){
    const s=run(id)
    s.deck[0].plus=true
    const results=choices(s)
    assert.equal(results.length,2)
    assert.equal(new Set(results.map(r=>r.id)).size,results.length)
    for(const r of results){
      assert(!s.deck[r.index].plus)
      assert.equal(r.copies,s.deck.filter(e=>!e.plus&&e.id===r.id).length)
    }
    assert.equal(recordShopRemoval(s,engine,0),null)
    const strike=results.find(r=>r.id.startsWith('STRIKE_'))
    const next=recordShopRemoval(s,engine,strike.index)
    assert.equal(next.deck.length,s.deck.length-1)
    assert(next.deck[0].plus)
    assert.equal(next.gold,50)
    assert.equal(next.stock.length,0)
    assert.equal(next.shopRemoval.id,strike.id)
    assert.equal(recordShopRemoval({...next,gold:300,stock:s.stock},engine,strike.index),null)
    assert.equal(s.gold,150)
  }
  assert.equal(choices({...run('silent'),deck:[item('CLUMSY')]}).length,0)
})

test('優先考慮可移除詛咒，排除永恆牌與會自行消失的愧疚',()=>{
  const s=run('silent')
  s.deck.push(...['ASCENDERS_BANE','BAD_LUCK','GUILTY','CLUMSY','REGRET','NORMALITY'].map(item))
  s.hp=10
  assert.deepEqual(choices(s).map(r=>r.id),['NORMALITY','REGRET','CLUMSY'])
  s.deck=s.deck.filter(e=>['ASCENDERS_BANE','GUILTY','BAD_LUCK'].includes(e.id))
  assert.deepEqual(choices(s),[])
  assert.deepEqual(recommendShop(s,engine).picks,[])
})

test('依攻防、血量、打擊搭配與流派保留高價值牌',()=>{
  const s=run('ironclad')
  assert.equal(choices(s)[0].id,'STRIKE_IRONCLAD')
  s.relics.push('STRIKE_DUMMY')
  assert.deepEqual(choices(s).map(r=>r.id),['DEFEND_IRONCLAD'])
  s.hp=20
  assert.deepEqual(choices(s),[])
  s.hp=80
  s.relics=[]
  s.deck.push(item('PERFECTED_STRIKE'))
  assert(!choices(s).some(r=>r.id==='STRIKE_IRONCLAD'))
  s.style='力量'
  s.deck=['SETUP_STRIKE','TWIN_STRIKE','HEADBUTT'].flatMap(id=>Array.from({length:3},()=>item(id)))
  assert.deepEqual(choices(s).map(r=>r.id),['HEADBUTT'])
})

test('刪牌與購物共用預算，優先補缺少的核心牌，重複服務至多算一次',()=>{
  const s=run('ironclad')
  s.style='力量'
  s.deck.push(item('NORMALITY'))
  s.stock.push({kind:'card',id:'INFLAME',price:75},{kind:'remove',price:100})
  assert.deepEqual(recommendShop(s,engine).picks,[1])
  s.gold=275
  const plan=recommendShop(s,engine)
  assert.deepEqual(plan.picks,[0,1])
  assert.equal(plan.cost,175)
  assert.equal(plan.rows[0].remove,plan.removals[0].index)
  const next=recordShopRemoval(s,engine,plan.rows[0].remove)
  assert.deepEqual(next.stock,[s.stock[1]])
  assert.equal(next.gold,175)
  assert.deepEqual(recommendShop(next,engine).picks,[0])
})
test('沒有刪牌服務、費用不明、金幣不足或選到非候選牌時不會更動資料',()=>{
  const s=run('ironclad'),index=choices(s)[0].index
  const before=structuredClone(s)
  for(const gold of [null,undefined,99])assert.equal(recordShopRemoval({...s,gold},engine,index),null)
  for(const price of [null,undefined,-1,0.5,200])assert.equal(recordShopRemoval({...s,stock:[{kind:'remove',price}]},engine,index),null)
  assert.equal(recordShopRemoval({...s,stock:[]},engine,index),null)
  assert.equal(recordShopRemoval(s,engine,s.deck.length-1),null)
  assert.deepEqual(s,before)
})
