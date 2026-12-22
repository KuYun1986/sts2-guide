import {test} from 'node:test'
import assert from 'node:assert/strict'
import {start,action,play,end,bestMove,difficulty,cards,starter,foes} from '../site/duel/game.js'
import {keys,snapshot,restore,validate,verifyDuel} from '../site/backup.js'
import {drive} from '../site/cloud.js'
import {createEngine} from '../site/engine.js'
import db from '../site/data.json' with {type:'json'}

test('選擇難度和攻防比例，護盾與共鳴分別結算',()=>{
  for(let n=3;n<=9;n++){
    assert.equal(starter(n).length,12)
    assert.equal(starter(n).filter(i=>cards[i].hot).length,n)
  }
  assert.throws(()=>start(11))
  assert.throws(()=>start(0))
  const s=start()
  s.shield=7;s.hand=[2,1,3]
  for(let i=0;i<3;i++)play(s,0)
  assert.equal(s.total-s.enemy,17)
  assert.equal(s.armor,7)
  assert.equal(s.energy,0)
  assert.equal(s.flips,0)
  s.enemy=2;s.burn=3;s.hp=1
  end(s)
  assert.equal(s.phase,'reward')
  assert.equal(s.hp,1)
})
test('10 階模擬，跨章、勝敗、重洗與還原',()=>{
  const victories=new Set()
  for(let rank=1;rank<=10;rank++){
    if(rank>1)assert(difficulty(rank).bonus>difficulty(rank-1).bonus)
    for(let seed=1;seed<=25;seed++){
      let s=start(rank,6,seed)
      for(let n=0;n<800&&!['won','lost'].includes(s.phase);n++){
        if(n%9===0){
          s=JSON.parse(JSON.stringify(s))
          verifyDuel({record:0,run:s})
        }
        const go=(op,i)=>action(s,op,i)
        switch(s.phase){
          case 'fight':{
            assert.deepEqual([...s.pile,...s.hand,...s.discard].sort(),[...s.deck].sort())
            const [i]=bestMove(s)
            go(i==null?'end':'play',i)
            assert(s.energy>=0&&s.hp>=0)
            break
          }
          case 'fork':go(s.step===1?'spring':'fight');break
          case 'reward':{
            const i=s.offers.findIndex(id=>[3,7,9,10,11,13,14].includes(id))
            go(i<0?'skip':'take',i);break
          }
          case 'shop':
            go('buy',3)
            if(s.hp<46)go('buy',4)
            for(const i of [9,13,14,7,3,10,11])go('buy',s.offers.indexOf(i))
            go('leave');break
          case 'treasure':go('take',[7,5,3,1,2,4,0,6,8].map(id=>s.offers.indexOf(id)).find(i=>i>=0));break
          case 'camp':if(s.hp<=38)go('rest');else go('upgrade',s.deck.findIndex(id=>id===2||id===0||id===1));break
          default:assert.fail(s.phase)
        }
      }
      if(s.phase==='won'){
        assert.equal(s.foe,foes.length-1)
        assert.equal(s.wins,9)
        victories.add(rank)
        break
      }
      assert.equal(s.phase,'lost')
    }
  }
  assert.equal(victories.size,10)
  const loss=start(10)
  while(loss.phase==='fight')end(loss)
  assert.equal(loss.phase,'lost')
  assert.equal(loss.hp,0)
})
test('市集扣款一次、移除上限、精英獎勵、營火鍛造',()=>{
  const s=start()
  function finish(){
    s.enemy=1;s.hand=[0];s.energy=1;play(s,0)
    action(s,'skip')
  }
  finish()
  action(s,'trade')
  const before=s.gold
  action(s,'buy',0);action(s,'buy',0)
  assert.equal(s.gold,before-35)
  action(s,'remove',0);action(s,'remove',1)
  assert.equal(s.deck.length,12)
  s.gold=1
  action(s,'buy',1)
  assert.equal(s.gold,1)
  action(s,'leave');action(s,'elite')
  finish()
  assert.equal(s.items.length,1)
  action(s,'upgrade',0)
  assert(s.deck[0]>=16)
  assert.equal(s.step,5)
})
test('備份只含助手與模擬進度，逐格還原，拒絕過期比較與不安全匯入',()=>{
  const map=new Map([['other','unrelated']])
  const store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
  map.set(keys[0],JSON.stringify({hero:'silent',slotName:'<b>標記</b>',silent:createEngine(db).start('silent')}))
  map.set(keys[4],JSON.stringify({record:4,run:start()}))
  const file=validate(snapshot(store),db)
  assert(!JSON.stringify(file).includes('unrelated'))
  map.delete(keys[0]);map.delete(keys[4])
  const before=snapshot(store).values
  restore(store,file,before,[4],db)
  assert.equal(map.get(keys[4]),file.values[4])
  assert(!map.has(keys[0]))
  assert.throws(()=>restore(store,file,before,[0],db))
  file.values[4]=file.values[4].replace('遭遇','<img>')
  assert.throws(()=>validate(file,db))
})
test('Google Drive 僅在 appDataFolder 建立新版本，不覆寫舊檔',async()=>{
  const req=[]
  const cloud=drive('mock',async(url,init)=>{
    req.push({url,init})
    return Response.json({files:[{id:'sample'}]})
  })
  await cloud.save({data:'備份'})
  assert.equal(req[0].init.method,'POST')
  assert.match(req[0].init.body,/"parents":\["appDataFolder"\]/)
  assert.equal((await cloud.list())[0].id,'sample')
  assert.match(req[1].url,/spaces=appDataFolder/)
  await cloud.read('sample')
  assert.match(req[2].url,/sample\?alt=media$/)
  await assert.rejects(drive('mock',async()=>new Response('',{status:401})).list(),/過期/)
})
