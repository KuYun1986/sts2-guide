import {test} from 'node:test'
import assert from 'node:assert/strict'
import db from '../site/data.json' with {type:'json'}
import catalog from '../site/monsters.json' with {type:'json'}
import portraits from '../site/monsterPrints.json' with {type:'json'}
import hud from '../site/vision.json' with {type:'json'}
import {bosses,readiness,activeBoss} from '../site/bossGuide.js'
import {enemyList,mechanics,matchingMoves,moveAttack,nextMoves,identify} from '../site/foes.js'
import {createEngine,recommendShop} from '../site/engine.js'
import {simulateTurn,recommendTurn} from '../site/turn.js'
import {guess} from '../site/scouting.js'

const engine=createEngine(db),{cards,start}=engine
const list=enemyList(catalog),foes=new Map(list.map(a=>[a.id,a]))
const beast='CEREMONIAL_BEAST',get=id=>foes.get(id)
const warrior=start('ironclad')
function battle(id,turn={},foe={},hand=['STRIKE_IRONCLAD']){
  const s={...warrior,hand:hand.map(id=>({id})),turn:{incoming:18,target:155,...turn},foe:{id,move:1,...foe}}
  return {...s,mechanics:mechanics(get(id),s)}
}
const play=s=>simulateTurn(s,cards,s.hand.map((_,i)=>i)).outcome

test('圖鑑所有招式的後續對應有效，含固定、分歧與離場',()=>{
  for(const a of catalog.monsters){
    assert.equal(a.moves.length,a.next.length)
    for(const [i,ids] of a.next.entries()){
      assert.ok(Array.isArray(ids),a.id)
      assert.equal(new Set(ids).size,ids.length)
      assert.equal(nextMoves(a,i).length,ids.length,a.id)
      if(a.moves[i].intent.includes('逃跑'))assert.deepEqual(ids,[])
    }
  }
  assert.deepEqual(nextMoves(get(beast),1).map(m=>m.name),['犁擊'])
  assert.equal(nextMoves(get('SOUL_NEXUS'),0).length,2)
  assert.deepEqual(nextMoves(get('GAS_BOMB'),0),[])
  assert.deepEqual(nextMoves(get('TEST_SUBJECT'),-1),[])
})
test('外觀樣本只使用有獨立圖片的戰鬥目標，每筆至少 16 點',()=>{
  assert.equal(list.length,111)
  assert.equal(Object.keys(portraits).length,108)
  for(const a of list){
    if(a.artNote){assert.equal(portraits[a.id],undefined);continue}
    const [ratio,data]=portraits[a.id]
    assert.ok(ratio>0)
    const points=Buffer.from(data,'base64')
    assert.ok(points.length>=64&&points.length%4===0)
  }
})
test('只看生命上限或章節首領不會自動選怪，外觀、繁簡英文、意圖可協助比對',()=>{
  const s={...warrior,boss:beast+'_BOSS'}
  assert.equal(identify(list,{max:252},s).id,'')
  assert.equal(identify(list,{max:42,incoming:9},s).id,'')
  assert.equal(identify(list,{max:252,art:[{id:beast,error:15,correlation:.82}]},s).id,beast)
  for(const name of ['儀式獸','仪式兽','Ceremonial Beast'])assert.equal(identify(list,{words:[name]},s).id,beast)
  const enemy={max:252,incoming:18}
  assert.equal(guess(enemy,s,foes).move,1)
  assert.equal(guess({...enemy,chosen:''},s,foes).id,'')
  assert.equal(guess({...enemy,chosen:beast,edits:{incoming:'15'}},s,foes).move,4)
  assert.deepEqual(matchingMoves(get(beast),enemy,{ascension:9}),[])
  assert.deepEqual(moveAttack(get('TEST_SUBJECT').moves[3],{ascension:10}),{incoming:11,hits:3})
})
test('犁擊和尖嘯在門檻當下中斷意圖，考量敵方格擋、階級與隊伍倍率',()=>{
  const s=battle(beast,{target:156})
  const rec=recommendTurn(s,cards)
  assert.equal(rec.outcome.stunned,true)
  assert.equal(rec.outcome.incoming,0)
  assert.equal(rec.outcome.enemy,150)
  assert.equal(play(battle(beast,{target:156,enemyBlock:1})).incoming,18)
  assert.equal(play(battle(beast,{}, {active:false})).stunned,false)
  assert.equal(play(battle(beast,{target:150})).stunned,false)
  assert.equal(play(battle(beast,{target:6})).enemy,0)
  assert.equal(play(battle('TERROR_EEL',{target:76})).stunned,true)
  for(const [ascension,target] of [[8,660],[9,704]])assert.equal(mechanics(get(beast),{...s,team:true,players:4,ascension}).goal.target,target)
})
test('破盾、振翅與失衡分別處理本回合及下回合的暈眩',()=>{
  assert.equal(play(battle('TUNNELER',{enemyBlock:6})).stunned,true)
  assert.equal(play(battle('TUNNELER',{enemyBlock:7})).stunned,false)
  assert.equal(play(battle('TUNNELER',{enemyBlock:6},{active:false})).stunned,false)
  const flutter=play(battle('THIEVING_HOPPER',{},{flutter:1}))
  assert.equal(flutter.damage,3)
  assert.equal(flutter.stunned,true)
  assert.equal(play(battle('THIEVING_HOPPER',{enemyBlock:3},{flutter:1})).stunned,false)
  const guard=play(battle('BOWLBUG_ROCK',{block:18}))
  assert.equal(guard.interruptedNext,true)
  assert.equal(guard.stunned,false)
  assert.equal(play(battle('BOWLBUG_ROCK',{block:17})).interruptedNext,false)
})
test('滑溜、硬殼、單擊上限與人工製品實際改變結算',()=>{
  assert.equal(play(battle('VANTOM')).damage,1)
  assert.equal(play(battle('VANTOM',{},{slippery:0})).damage,6)
  assert.equal(play(battle('SKULKING_COLONY',{},{limit:2})).damage,2)
  assert.equal(play(battle('EXOSKELETON',{strength:20})).damage,9)
  assert.equal(play(battle('AEONGLASS',{},{},['NEUTRALIZE'])).incoming,18)
  assert.equal(play(battle('AEONGLASS',{},{artifact:0},['NEUTRALIZE'])).incoming,13)
})
test('12 個首領圖示連結正確章節和單位，六職業可分析且不改動牌組',()=>{
  assert.deepEqual(Object.fromEntries(bosses.map(b=>[b.id,b.act])),hud.acts)
  for(const b of bosses){
    assert.ok(b.units.every(id=>foes.has(id)))
    for(const h of db.heroes){
      const s={...start(h.id),act:b.act,boss:b.id}
      const copy=structuredClone(s)
      assert.equal(readiness(s,engine).length,3)
      assert.deepEqual(s,copy)
      assert.equal(activeBoss({...s,act:s.act%3+1}),undefined)
    }
  }
})
test('同樣牌組對不同首領改選連擊或群攻，金幣不足及補滿後不再推薦補缺',()=>{
  const offers=['TWIN_STRIKE','BREAKTHROUGH','HEMOKINESIS'].map(id=>({id}))
  const run={...warrior,offers,gold:55,stock:offers.map(({id})=>({kind:'card',price:50,id}))}
  assert.deepEqual(engine.evaluate(run).results.map(r=>r.score),[50,50,50])
  for(const [boss,i] of [['VANTOM_BOSS',0],['THE_KIN_BOSS',1]]){
    const s={...run,boss}
    assert.equal(engine.evaluate(s).results[0].index,i)
    assert.deepEqual(recommendShop(s,engine).picks,[i])
    assert.deepEqual(recommendShop({...s,gold:49},engine).picks,[])
    assert.equal(readiness({...s,deck:[...s.deck,offers[i],offers[i]]},engine)[0].missing,0)
  }
})
