import {test} from 'node:test'
import assert from 'node:assert/strict'
import db from '../site/data.json' with {type:'json'}
import {createEngine,styles,autoUpgrade,canUpgrade,describe,cost} from '../site/engine.js'
import {matchText} from '../site/recognition.js'
const {start,cards,relics,evaluate}=createEngine(db)
const item=(id,plus=false)=>({id,plus})
const score=(s,id,up=false)=>evaluate({...s,offers:[item(id)]},up).results.find(r=>r.c.id===id)?.score
test('資料完整、初始職業及流派',()=>{
  assert.equal(cards.size,595)
  assert.equal(relics.size,298)
  assert.equal(db.heroes.length,5)
  for(const h of db.heroes){
    const s=start(h.id)
    assert(styles[h.id].length>=3)
    assert.equal(s.deck.length,h.id==='silent'?12:10)
    assert(s.deck.every(x=>cards.get(x.id).color===h.id))
    assert(s.relics.every(id=>relics.has(id)))
    assert(evaluate(s,true).results.length)
  }
  for(const c of [...db.cards,...db.relics]){
    assert(c.name&&c.en&&c.cn)
    assert(!/choose:|\[gold\]/.test(describe(c)))
    if(canUpgrade(c))assert(cost(c,true)!==c.cost||describe(c)!==describe(c,true),c.id)
  }
})
test('全資料庫各章節分數有效',()=>{
  for(const act of [1,2,3]){
    const s={...start('ironclad'),act,hp:21,team:true,relics:[...relics.keys()]}
    for (const id of cards.keys()){
      const n=score(s,id)
      assert(n>=0&&n<=100,id)
    }
  }
})
test('血量、當前牌組及章節影響選擇',()=>{
  const s=start('ironclad')
  assert(score({...s,hp:15},'SHRUG_IT_OFF')>score(s,'SHRUG_IT_OFF'))
  assert(score({...s,act:3},'INFLAME')>score(s,'INFLAME'))
  assert(score({...s,act:2},'WHIRLWIND')>score(s,'WHIRLWIND'))
  assert(score({...s,deck:[...s.deck,item('TWIN_STRIKE')]},'TWIN_STRIKE')<score(s,'TWIN_STRIKE'))
  assert(evaluate({...s,offers:[item('STRIKE_IRONCLAD')]}).skip)
})
test('遺物、流派和多人規則套用於選牌與營火',()=>{
  const s=start('silent')
  s.deck.push(item('BLADE_DANCE'),item('BLAZE'))
  for(const up of [true,false]){
    const n=score(s,'BLADE_DANCE',up)
    assert(score({...s,style:'小刀'},'BLADE_DANCE',up)>n)
    assert(score({...s,relics:['SHURIKEN']},'BLADE_DANCE',up)>n)
    assert.equal(score(s,'BLAZE',up),0)
    assert(score({...s,team:true},'BLAZE',up)>0)
  }
})
test('升級與同名牌分開處理，降費、關鍵字及蛋類遺物',()=>{
  const s=start('ironclad')
  s.deck=[item('BASH',true),item('BASH'),item('BASH'),item('WOUND')]
  assert.deepEqual(evaluate(s,true).results.map(r=>r.index),[1])
  assert.equal(cost(cards.get('ZAP'),true),0)
  assert(!describe(cards.get('DEMONIC_SHIELD'),true).includes('消耗'))
  assert(autoUpgrade(cards.get('BASH'),{relics:['MOLTEN_EGG']}))
})
test('辨識繁中、簡中、英文與升級標記，處理空白和同名職業',()=>{
  const read=t=>matchText(t,db.cards,'silent')
  const result=read('32 ／ 80\n第 二 章\n打 擊 ＋\n刀刃之舞\nBackflip')
  assert.deepEqual(result.hp,[32,80])
  assert.equal(result.act,2)
  assert.deepEqual(result.hits.map(x=>x.id),['STRIKE_SILENT','BLADE_DANCE','BACKFLIP'])
  assert(result.hits[0].plus)
  assert.equal(read('防御').hits[0].id,'DEFEND_SILENT')
  assert.equal(read('次肩帶過').hits[0].uncertain,true)
  assert.equal(read('聳肩帶過燃燒').hits.length,2)
  assert.equal(read('100/80').hp,null)
  assert.deepEqual(read('造成 8 點傷害。').hits,[])
  assert.equal(matchText('異蛇頭骨',db.relics,'silent').hits[0].id,'SNECKO_SKULL')
})
