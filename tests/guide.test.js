import {test} from 'node:test'
import assert from 'node:assert/strict'
import db from '../site/data.json' with {type:'json'}
import {createEngine,recommendShop,styles,autoUpgrade,canUpgrade,describe,cost} from '../site/engine.js'
import {parseIntent} from '../site/enemyVision.js'
import {matchText,analyzePages} from '../site/recognition.js'
const {start,cards,relics,evaluate}=createEngine(db)
const item=(id,plus=false)=>({id,plus})
const score=(s,id,up=false)=>evaluate({...s,offers:[item(id)]},up).results.find(r=>r.c.id===id)?.score
test('資料完整、初始職業及流派',()=>{
  assert.equal(cards.size,717)
  assert.equal(relics.size,315)
  assert.equal(db.heroes.length,6)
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

import {analyze,mergeDeck,parseHP} from '../site/recognition.js'
import vision from '../site/vision.json' with {type:'json'}
test('圖示參照完整，章節依照首領分類',()=>{
  assert.equal(Object.keys(vision.relics).length,315)
  assert.equal(Object.keys(vision.bosses).length,12)
  for(const [id,signature] of Object.entries(vision.relics)){
    assert(relics.has(id))
    assert.equal(Buffer.from(signature,'base64').length,9*9*4)
  }
  assert.equal(vision.acts.KAISER_CRAB_BOSS,2)
  assert.equal(vision.acts.QUEEN_BOSS,3)
})
test('牌組頁支援數量與升級，合併同張截圖不重複灌入',()=>{
  const result=analyze('我的牌組\n防禦 × 4\n打擊＋\n3x打擊\n燃燒\n燃燒','',db,'ironclad')
  assert.equal(result.mode,'merge')
  assert.equal(result.hits.length,10)
  assert.equal(result.hits[4].plus,true)
  const before=start('ironclad').deck
  const deck=mergeDeck(before,result.hits)
  assert.equal(deck.length,12)
  assert.equal(deck.filter(e=>e.plus).length,1)
  assert.equal(before.filter(e=>e.plus).length,0)
  assert.deepEqual(mergeDeck(deck,result.hits),deck)
  assert.equal(mergeDeck([],result.hits).length,10)
})
test('辨識單人、多人與地區；戰鬥只同步狀態，保留未知值',()=>{
  const read=(t,hud=null)=>analyze(t,hud,db,'ironclad')
  assert.equal(read('多人協作\n蟲巢').team,true)
  assert.equal(read('多人協作\n蟲巢').act,2)
  assert.equal(read('Single Player\nGlory').team,false)
  assert.equal(read('Single Player\nGlory').act,3)
  assert.equal(read('Act 1').team,null)
  assert.equal(read('多人模式\n單人模式').team,null)
  assert.equal(read('1/1\n2/2\n3/3').hp,null)
  assert.equal(parseHP('2/2 wins 100%'),null)
  const combat=read('2/2 wins\n3/3\nStrike\nDefend\nEnd Turn\n禁縛命匣',{hero:'necrobinder',hp:[52,66],act:1,team:false,relics:[{id:'BOUND_PHYLACTERY'}]})
  assert.deepEqual(combat.hp,[52,66])
  assert.equal(combat.mode,'status')
  assert.equal(combat.team,false)
  assert.equal(combat.hits[0].id,'STRIKE_NECROBINDER')
  assert.equal(combat.found.length,1)
  assert.equal(read('錨').found[0].id,'ANCHOR')
  assert.equal(read('錨？？？').found[0].id,'FAKE_ANCHOR')
})
test('繁簡卡名都連到同一張牌，跨語言重名時尊重指定語言',()=>{
  for(const c of db.cards){
    for(const [alias,lang] of [[c.name,'chi_tra'],[c.cn,'chi_sim']]){
      const matches=matchText(alias,db.cards,c.color,lang).hits
      assert.equal(matches[0]?.id,c.id,alias)
    }
  }
  assert.equal(matchText('撕碎',db.cards,'ironclad','chi_sim').hits[0].id,'REND')
  assert.equal(matchText('撕碎',db.cards,'ironclad','chi_tra').hits[0].id,'TEAR_ASUNDER')
  assert(matchText('撕碎',db.cards,'ironclad','chi_tra+chi_sim').hits[0].uncertain)
})
test('多張截圖合併時辨別升級狀態、最新數值、重疊頁及職業衝突',()=>{
  const pages=[
    {text:'燃燒 × 2\n憤怒',hud:{hero:'ironclad',hp:[43,80],team:true,relics:[{id:'SHURIKEN'}]}},
    {text:'燃烧\n燃烧+\n痛击',hud:{hero:'ironclad',hp:[25,80],act:2,relics:[{id:'SHURIKEN'}]}}
  ]
  const read=(keep=false,sum=false)=>analyzePages(pages,db,'ironclad','merge','chi_sim',keep,sum)
  const result=read()
  assert.equal(result.hits.length,5)
  assert.equal(result.hits.filter(h=>h.plus).length,1)
  assert.equal(result.found.length,1)
  assert.deepEqual(result.hp,[25,80])
  assert.equal(result.team,true)
  assert.equal(result.act,2)
  assert.equal(read(false,true).hits.length,6)
  pages[1].hud.hero='silent'
  assert.equal(read().conflict,true)
  assert.equal(read(true).hero,'ironclad')
  assert.equal(read(true).conflict,false)
})

import {readFileSync} from 'node:fs'
import {marketStock} from '../site/recognition.js'
test('三本圖鑑都有本機圖片、繁簡名稱與比對特徵',()=>{
  assert.equal(db.potions.length,67)
  for(const group of ['cards','relics','potions']){
    for(const c of db[group]){
      assert(c.name&&c.cn&&c.en)
      const img=readFileSync(new URL('../site/art/'+group+'/'+c.id.toLowerCase()+'.webp',import.meta.url))
      assert.equal(img.toString('ascii',8,12),'WEBP',c.id)
      assert.equal(Buffer.from(vision[group][c.id],'base64').length,324,c.id)
    }
  }
})
test('商人組合遵守預算、空欄與已持有遺物，不猜測漏掉的價格',()=>{
  const engine=createEngine(db)
  const s={...engine.start('regent'),gold:109,potionSlots:2}
  s.stock=marketStock(null,'引导之星 26\n環繞軌道 72\n攻擊藥水 50\n能量药水 51\n移除卡牌 100',db,s.hero)
  assert.equal(s.stock.length,5)
  assert.deepEqual(recommendShop(s,engine).picks,[0,1])
  assert.equal(recommendShop(s,engine).cost,98)
  for(const gold of [0,25,26,51,72,97,98,109,500]){
    for(const potionSlots of [0,1,2]){
      const plan=recommendShop({...s,gold,potionSlots},engine)
      assert(plan.cost<=gold&&plan.used<=potionSlots)
      assert.equal(plan.cost,plan.picks.reduce((n,i)=>n+s.stock[i].price,0))
    }
  }
  s.stock=[{kind:'relic',id:s.relics[0],price:1},{kind:'card',id:'GUIDING_STAR',price:null},{kind:'relic',price:30}]
  assert.deepEqual(recommendShop(s,engine).picks,[])
  s.stock=[{kind:'potion',id:'ENERGY_POTION',price:51},{kind:'potion',id:'ATTACK_POTION',price:50}]
  assert.equal(recommendShop(s,engine).used,2)
  s.relics.push('SOZU')
  assert.equal(recommendShop(s,engine).used,0)
  s.stock=[{kind:'remove',price:100}]
  s.deck.push(item('ASCENDERS_BANE'),item('CLUMSY'))
  assert.equal(recommendShop(s,engine).rows[0].remove,s.deck.length-1)
})

test('卡圖與同列文字依位置合併，保留重複及升級，衝突待確認',()=>{
  const visual={aspect:1.8,portraits:[
    {id:'BASH',x:.2,y:.4,width:.12,plus:false},
    {id:'BASH',x:.8,y:.4,width:.12,plus:false}
  ],lines:[
    {text:'痛击+',x:.2,y:.31,w:.08},
    {text:'双重打击',x:.5,y:.31,w:.07},
    {text:'燃烧',x:.8,y:.31,w:.08},
    {text:'打击',x:.2,y:.67,w:.08}
  ]}
  const result=analyze('痛击+\n双重打击\n燃烧\n打击',null,db,'ironclad','auto','chi_sim',visual)
  assert.equal(result.mode,'offer')
  assert.deepEqual(result.hits.map(h=>h.id),['BASH','TWIN_STRIKE','BASH'])
  assert.equal(result.hits[0].plus,true)
  assert.equal(result.hits[2].uncertain,true)
  const fixed=analyzePages([{visual,text:'第三章',correction:'燃燒 × 2'}],db,'ironclad','merge')
  assert.deepEqual(fixed.hits.map(h=>h.id),['INFLAME','INFLAME'])
  assert.equal(fixed.act,3)
})
test('五張以上的獎勵保留原順序，簡中、裁切、手動校正與多排牌組分開判斷',()=>{
  const ids=['ESCAPE_PLAN','SKEWER','FLICK_FLACK','DEFLECT','DASH']
  const text=ids.map(id=>cards.get(id).cn).join('\n')
  const row={aspect:3.15,portraits:ids.map((id,i)=>({id,x:.14+i*.19,y:.33,width:.14})),lines:[]}
  const read=(raw,visual,mode='auto',correction)=>analyze(raw,null,db,'silent',mode,'chi_sim',visual,correction)
  for(const input of [read(text),read('',row),read('选择一张牌\n'+text)]){
    assert.equal(input.mode,'offer')
    assert.deepEqual(input.hits.map(h=>h.id),ids)
  }
  const edited=read('',row,'auto',text+'\n串刺+')
  assert.equal(edited.mode,'offer')
  assert.equal(edited.hits.length,6)
  assert(edited.hits[5].plus)
  assert.equal(read('我的牌组\n'+text,row).mode,'merge')
  assert.equal(read('',row,'merge').mode,'merge')
  row.portraits[4].y=.8
  assert.equal(read('',row).mode,'merge')
  assert.equal(read('選擇一張牌',row).mode,'offer')
  assert.equal(read('',row,'offer').mode,'offer')
})
test('所有候選都會被評分，第四張、第五張與同名升級牌都能成為首選',()=>{
  const s=start('silent')
  const before=structuredClone(s.deck)
  s.offers=['ESCAPE_PLAN','SKEWER','FLICK_FLACK','DEFLECT','DASH'].map(id=>item(id))
  s.offers[4].plus=true
  assert.equal(evaluate(s).results.length,5)
  assert.equal(evaluate(s).results[0].index,4)
  s.offers.splice(3,1)
  assert.equal(evaluate(s).results[0].index,3)
  s.offers=[...s.offers.map(e=>item(e.id)),item('DASH'),item('DASH',true)]
  assert.equal(evaluate(s).results[0].index,5)
  assert.deepEqual(s.deck,before)
})
test('僅在底部看到戰鬥手牌時，避免自動匯入手牌',()=>{
  const visual={aspect:1.8,portraits:[{id:'BASH',x:.55,y:.92,width:.12}],lines:[]}
  assert.equal(analyze('',null,db,'ironclad','auto','chi_tra',visual).mode,'status')
})

import {routes,builds} from '../site/builds.js'
import {recommendRewards} from '../site/engine.js'
import {rewardChoices} from '../site/recognition.js'
test('25 套 Beta 流派與 5 套愚者流派對應圖鑑，核心牌按種類計算，追蹤影響選牌',()=>{
  assert.equal(builds.filter(b=>b.slug).length,25)
  assert.equal(builds.length,30)
  for(const b of builds){
    assert([...b.core,...b.support].every(id=>cards.has(id)))
    assert.equal(builds.filter(r=>r.hero===b.hero).length,5)
    const s=start(b.hero)
    s.style=b.style
    s.deck=b.core.flatMap(id=>[item(id,true),item(id)])
    assert.deepEqual(routes(s).focus.missing,[])
    assert.equal(routes(s).focus.owned.length,b.core.length)
    s.deck.splice(0,2)
    assert.deepEqual(routes(s).focus.missing,[b.core[0]])
  }
  const s=start('ironclad')
  s.deck.push(item('INFLAME',true),item('TWIN_STRIKE'))
  assert.equal(routes(s).focus.style,'力量')
  assert(score({...s,style:'力量'},'DEMON_FORM')>score(s,'DEMON_FORM'))
  assert.equal(evaluate({...s,offers:[item('AGGRESSION')]}).skip,true)
})
test('章節三選一支援繁簡辨識，與持有遺物分離',()=>{
  const ids=['GLASS_EYE','RADIANT_PEARL','TOUCH_OF_OROBAS']
  for(const key of ['name','cn','en']){
    const raw=ids.map(id=>relics.get(id)[key]).join('\n')
    assert.deepEqual(rewardChoices(raw,null,db,'regent').map(x=>x.id),ids)
  }
  const engine=createEngine(db)
  const s={...start('regent'),style:'星辰',rewards:ids}
  const [best]=recommendRewards(s,engine)
  assert.equal(best.c.id,'TOUCH_OF_OROBAS')
  assert.equal(best.receive,'DIVINE_DESTINY')
  assert.equal(best.replace,'DIVINE_RIGHT')
  assert.deepEqual(s.relics,['DIVINE_RIGHT'])
  s.relics=[]
  assert(recommendRewards(s,engine).find(r=>r.replace).blocked)
  s.hp=2
  s.deck.push(item('DEMON_FORM'),item('BARRICADE'))
  assert.equal(recommendRewards(s,engine)[0].c.id,'RADIANT_PEARL')
})
test('三章六職業的遠古遺物評分與替換結果有效',()=>{
  const engine=createEngine(db)
  const rewards=db.relics.filter(r=>r.rarity==='遠古遺物').map(r=>r.id)
  assert.equal(rewards.length,102)
  for(const hero of db.heroes)for(const act of [1,2,3]){
    const s={...start(hero.id),act,rewards}
    const rows=recommendRewards(s,engine)
    assert.equal(rows.length,rewards.length)
    assert(rows.every(r=>r.reasons.length&&r.score>=0&&r.score<=100))
    const swap=rows.find(r=>r.replace)
    assert.equal(swap.replace,s.relics[0])
    assert(relics.has(swap.receive))
    assert(!swap.blocked)
    assert.equal(rows[0].score,Math.max(...rows.map(r=>r.score)))
  }
})

import {recordShopCards} from '../site/engine.js'
import {recommendTurn} from '../site/turn.js'
test('Beta 排序、代表牌及第六職業',()=>{
  const official=builds.filter(b=>b.slug)
  assert.equal(official.reduce((n,b)=>n+b.core.length,0),122)
  for(const b of builds){
    assert(b.relics.every(id=>relics.has(id)))
    assert.equal(new Set(b.core).size,b.core.length)
  }
  assert.deepEqual(official.filter(b=>b.hero==='regent').map(b=>b.name),['輝星引擎','星位連珠循環','君王之劍鑄造流','虛空形態流','造牌流'])
  assert.deepEqual(official.find(b=>b.style==='星位序列').core.slice(0,3),['ALIGNMENT','GLOW','GUARDS'])
  assert(official.find(b=>b.style==='消耗').support.includes('MIDNIGHT'))
  const f=start('fool')
  assert.equal(f.max,77)
  assert.deepEqual(f.relics,['SONG_BOW'])
  assert.equal(f.deck.at(-1).id,'FOOLISH_SHOT')
  assert.equal(db.cards.filter(c=>c.color==='fool').length,91)
  assert(vision.heroes.fool)
  assert.deepEqual(matchText('打击\n防禦\n愚昧射击',db.cards,'fool').hits.map(h=>h.id),['STRIKE_FOOL','DEFEND_FOOL','FOOLISH_SHOT'])
  assert.equal(recommendRewards({...f,rewards:['TOUCH_OF_OROBAS']},createEngine(db))[0].receive,'STORYTELLER')
})
test('自動與手動流派都優先取得缺少的核心牌，已持有升級版不重複加權',()=>{
  const engine=createEngine(db)
  const s={...start('regent'),hp:8,gold:100,offers:[item('GLOW'),item('ORBIT')]}
  s.stock=[{kind:'card',id:'GLOW',price:100},{kind:'card',id:'ORBIT',price:10},{kind:'relic',id:'BAG_OF_PREPARATION',price:15}]
  for(const style of ['均衡','星辰']){
    s.style=style
    assert.equal(evaluate(s).results[0].core,true)
    assert.deepEqual(recommendShop(s,engine).picks,[0])
    assert(!recommendShop({...s,gold:99},engine).picks.includes(0))
  }
  s.deck.push(item('GLOW',true))
  assert.equal(evaluate(s).results.find(r=>r.index===0).core,false)
  assert.equal(recommendShop(s,engine).cores,0)
})
test('商人只登記勾選的推薦牌，跳過空白、超支、非卡牌和過期項目',()=>{
  const engine=createEngine(db)
  const s={...start('fool'),gold:109,stock:[
    {kind:'card',id:'HEAVY_SHOT',price:52},{kind:'card',id:'NOCK',price:41},
    {kind:'card',id:'ARCHERY',price:74},{kind:'relic',id:'SHURIKEN',price:12},
    {kind:'card',id:'HONING',price:null}
  ]}
  s.relics.push('MOLTEN_EGG')
  const next=recordShopCards(s,engine,[0,0,1])
  assert.equal(next.gold,16)
  assert.equal(next.deck.length,12)
  assert.equal(next.stock.length,3)
  assert(next.deck.at(-2).plus)
  assert.equal(s.deck.length,10)
  for(const indices of [[],[2],[3],[4],[0,1,3],[999]])assert.equal(recordShopCards(s,engine,indices),null)
})
test('單回合先易傷再攻擊，依來襲傷害或可擊倒的目標選擇攻守',()=>{
  const s={...start('ironclad'),hand:['STRIKE_IRONCLAD','BASH','DEFEND_IRONCLAD'].map(id=>item(id))}
  const run=turn=>recommendTurn({...s,turn},cards)
  assert.deepEqual(run({}).steps.map(e=>e.index),[1,0])
  assert.equal(run({}).damage,17)
  assert.equal(run({incoming:12,energy:1}).block,5)
  assert.equal(run({incoming:12,energy:1,target:6}).damage,6)
  assert.equal(run({energy:0}).steps.length,0)
  assert.deepEqual(analyze('打擊\n猛擊',null,db,'ironclad','hand').hits.map(e=>e.id),['STRIKE_IRONCLAD','BASH'])
})
test('手牌資源限制、起始瞄準、星辰與同名牌次數',()=>{
  const play=(hero,ids,turn)=>recommendTurn({...start(hero),hand:ids.map(id=>item(id)),turn},cards)
  const f=play('fool',['HEAVY_SHOT','NOCK','FOOLISH_SHOT'])
  assert.deepEqual(f.steps.map(e=>e.index),[1,0])
  assert.equal(f.damage,49)
  assert.equal(play('fool',['HEAVY_SHOT'],{arrows:0}).steps.length,0)
  assert.deepEqual(play('regent',['COMET','VENERATE']).steps.map(e=>e.index),[1,0])
  assert.equal(play('regent',['COMET'],{stars:4}).steps.length,0)
  assert.equal(play('ironclad',['STRIKE_IRONCLAD','STRIKE_IRONCLAD']).damage,12)
  assert.equal(play('ironclad',['WHIRLWIND'],{energy:4}).damage,20)
})

test('戰鬥手牌依左右位置合併扇形與直立卡圖，手動修正優先',()=>{
  const left={id:'STRIKE_SILENT',x:.25,y:.93,width:.12,plus:false}
  const right={...left,x:.78,plus:true}
  const middle={id:'NEUTRALIZE',x:.5,y:.89,width:.12,plus:false}
  const visual={aspect:1.78,lines:[],portraits:[{...middle,x:.49},{...left,y:.42}],handArt:[right,middle,left]}
  const read=correction=>analyze('',null,db,'silent','hand','chi_sim',visual,correction).hits
  assert.deepEqual(read().map(h=>[h.id,h.plus]),[['STRIKE_SILENT',false],['NEUTRALIZE',false],['STRIKE_SILENT',true]])
  assert.equal(read('打击\n'.repeat(10)).length,10)
  assert.deepEqual(read('后空翻+').map(h=>[h.id,h.plus]),[['BACKFLIP',true]])
})

test('戰鬥意圖區分數字、連擊及血條，敵方血量不會誤套到我方',()=>{
  assert.deepEqual(parseIntent('９'),{incoming:9,hits:1})
  assert.deepEqual(parseIntent('5 × 3'),{incoming:5,hits:3})
  assert.deepEqual(parseIntent('12x2'),{incoming:12,hits:2})
  for(const text of ['42/42','7×0','7×21','9+3',''])assert.equal(parseIntent(text),null)
  const scan=analyzePages([{text:'42/42'}],db,'silent','hand')
  assert.equal(scan.hp,null)
})
