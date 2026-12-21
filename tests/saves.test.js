import {test} from 'node:test'
import assert from 'node:assert/strict'
import {saveStore} from '../site/saves.js'

function mockStorage(){
  const data=new Map()
  return {
    getItem:key=>data.get(key)??null,
    setItem:(key,value)=>data.set(key,value),
    removeItem:key=>data.delete(key)
  }
}
const store=storage=>saveStore(storage,['silent','ironclad'])
const record=hp=>({hero:'silent',silent:{hero:'silent',hp,deck:[],relics:[]}})

test('第一格沿用舊進度，四格可以各自儲存相同職業，重開後回到所選格',()=>{
  const storage=mockStorage()
  storage.setItem('spire-runs-v1',JSON.stringify(record(17)))
  const slots=store(storage)
  assert.equal(slots.active,1)
  assert.equal(slots.read(1).silent.hp,17)
  for(const n of [2,3,4]){
    assert.equal(slots.read(n),null)
    slots.write(n,record(n*10))
  }
  slots.activate(4)
  const next=store(storage)
  assert.equal(next.active,4)
  assert.deepEqual([1,2,3,4].map(n=>next.read(n).silent.hp),[17,20,30,40])
  assert.throws(()=>next.activate(0))
  assert.throws(()=>next.write(5,record(9)))
})
test('其他分頁更新同一格後，過期的資料不能覆蓋或清空新進度',()=>{
  const storage=mockStorage()
  const a=store(storage),b=store(storage)
  a.read(1)
  b.read(1)
  a.write(1,record(23))
  assert.throws(()=>b.write(1,record(14)),/其他分頁/)
  assert.throws(()=>b.write(1,null),/其他分頁/)
  assert.equal(b.read(1).silent.hp,23)
  b.read(2)
  b.write(2,record(1))
  a.write(1,record(12))
  assert.equal(a.read(2).silent.hp,1)
})
test('無法解析的舊存檔不會被起始進度取代，儲存失敗後可重試',()=>{
  const storage=mockStorage()
  storage.setItem('spire-runs-v1','broken')
  const saves=store(storage)
  assert.throws(()=>saves.read(1))
  assert.throws(()=>saves.write(1,record(70)))
  assert.equal(storage.getItem('spire-runs-v1'),'broken')
  saves.read(2)
  const original=storage.setItem
  storage.setItem=()=>{throw Error('quota')}
  const data=record(11)
  assert.throws(()=>saves.write(2,data),/quota/)
  assert.equal(data.updatedAt,undefined)
  storage.setItem=original
  saves.write(2,data)
  assert.deepEqual(saves.read(2),data)
})
