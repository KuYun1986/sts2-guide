import assert from 'node:assert/strict'

const sample=[
  ['ESCAPE_PLAN','逃脫計畫','逃脱计划'],
  ['SKEWER','串刺','串刺'],
  ['FLICK_FLACK','翻身撐擊','翻越撑击'],
  ['DEFLECT','偏轉','偏折'],
  ['DASH','衝刺','冲刺']
]

// A wide crop with five titles in Simplified Chinese, no banner or HUD.
async function pasteRewards(p){
  await p.evaluate(async rows=>{
    const canvas=Object.assign(document.createElement('canvas'),{width:1485,height:471})
    const g=canvas.getContext('2d')
    g.fillStyle='#07070b'
    g.fillRect(0,0,canvas.width,canvas.height)
    for(const [i,[id,,cn]] of rows.entries()){
      const img=new Image()
      img.src='art/cards/'+id.toLowerCase()+'.webp'
      await img.decode()
      const x=208+i*280
      g.fillStyle='#4e7c2c'
      g.fillRect(x-118,46,236,336)
      g.fillStyle='#41463a'
      g.fillRect(x-106,86,212,273)
      g.drawImage(img,x-107,74,214,162)
      g.fillStyle=i===2||i===3?'#a9a298':'#81ddec'
      g.fillRect(x-110,55,220,32)
      g.fillRect(x-107,219,214,14)
      g.font='bold 21px "Noto Sans CJK TC"'
      g.textAlign='center'
      g.lineWidth=3
      g.strokeStyle='#21242b'
      g.strokeText(cn,x,79)
      g.fillStyle='white'
      g.fillText(cn,x,79)
    }
    const image=await new Promise(ok=>canvas.toBlob(ok,'image/png'))
    const clipboardData=new DataTransfer()
    clipboardData.items.add(new File([image],'five.png',{type:'image/png'}))
    document.dispatchEvent(new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true}))
  },sample)
  await p.waitForSelector('#progress:text("已完成")',{timeout:65000})
}
export async function testOffers(p){
  const act=action=>p.click('[data-do="'+action+'"]')
  const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('spire-runs-v1')).silent)
  const names=sample.map(([,tw,cn])=>tw+'（'+cn+'）')
  const titles=()=>p.locator('.offerSlots .cardName').allTextContents()
  await act('hero silent')
  const initial=await read()
  await pasteRewards(p)
  const review=await p.innerText('#review')
  assert.match(review,/選牌獎勵/)
  assert.match(review,/辨識到 5 張牌/)
  assert.match(review,/已比對卡圖/)
  assert.deepEqual(await p.locator('.checkCard b').allTextContents(),names)
  assert.equal(await p.locator('.checkCard input:checked').count(),5)
  await act('flipScan 4')
  await act('apply')
  assert.deepEqual((await read()).deck,initial.deck)
  assert.equal((await read()).offers.length,5)
  assert.equal(await p.innerText('.candidate.best .cardName'),'衝刺＋（冲刺＋）')
  assert.match(await p.innerText('.verdict'),/建議選擇 衝刺＋/)
  await act('undo')
  assert.deepEqual(await read(),initial)
  await act('offer 0')
  await p.fill('#search',sample[0][2])
  await act('select ESCAPE_PLAN')
  await act('addOffer')
  for(const [id,,cn] of sample.slice(1)){
    await p.fill('#search',cn)
    await act('increase '+id)
  }
  await p.check('#selectedOnly')
  assert.equal(await p.locator('.entry.selected').count(),4)
  assert.match(await p.innerText('#batch .primary'),/4 張/)
  await act('addBatch')
  assert.deepEqual(await titles(),names)
  await p.reload()
  await p.waitForSelector('.offerSlots .candidate')
  assert.deepEqual(await titles(),names)
  assert.deepEqual((await read()).deck,initial.deck)
  for(const width of [320,390,505,768,850,1051,1360]){
    await p.setViewportSize({width,height:900})
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'多張候選牌 '+width)
    assert.equal(await p.locator('.candidate .portrait img').count(),5)
    assert.equal(await p.locator('.candidate.best').count(),1)
  }
  await act('addOffer')
  await p.fill('#search','串刺')
  await act('increase SKEWER')
  await act('increase SKEWER')
  await act('addBatch')
  assert.deepEqual(await titles(),[...names,names[1],names[1]])
  await act('removeOffer 5')
  await act('removeOffer 5')
  await act('offer 3')
  await p.fill('#search','冲刺')
  await act('select DASH')
  await act('toggleOffer 3')
  assert.equal(await p.innerText('.candidate.best .cardName'),'衝刺＋（冲刺＋）')
  await act('take 4')
  assert.deepEqual((await read()).deck,[...initial.deck,{id:'DASH',plus:false}])
  assert.equal(await p.locator('.offerSlots .empty').count(),3)
  p.once('dialog',d=>d.accept())
  await act('reset')
  console.log('五張簡體獎勵截圖、自動模式、跨搜尋多選、第四與第五張推薦、復原和取牌通過')
}
