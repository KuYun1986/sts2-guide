import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const b=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',args:['--no-sandbox']})
const p=await b.newPage({viewport:{width:1360,height:920}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.setDefaultTimeout(5000)
try{

await p.goto(process.env.BASE_URL||'http://127.0.0.1:4173')
await p.waitForSelector('#drop',{timeout:3000})
const act=action=>p.click('[data-do="'+action+'"]')
const count=async()=>JSON.parse(await p.evaluate(()=>localStorage.getItem('spire-runs-v1'))).ironclad.deck.length
for(const width of [320,390,768,1024,1360]){
  await p.setViewportSize({width,height:900})
  for(const page of ['deck','cards','relics','pick']){
    await p.click('nav a[href="#'+page+'"]')
    await p.waitForFunction(page=>location.hash==='#'+page&&document.querySelector('.current').hash===location.hash,page)
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),page+' '+width)
    if(page==='cards'||page==='relics'){
      const [query,expected]=page==='cards'?['痛击','猛擊（痛击）']:['燃烧之血','燃燒之血（燃烧之血）']
      await p.fill('#search',query)
      assert((await p.locator('.entry h3').allTextContents()).includes(expected))
    }
    if(page==='deck'){
      const upload=p.getByRole('button',{name:'上傳牌組截圖'})
      const box=await upload.boundingBox()
      assert(box&&box.y>=0&&box.y+box.height<=568,'上傳按鈕應在首屏 '+width)
      const [chooser]=await Promise.all([p.waitForEvent('filechooser'),upload.click()])
      assert.equal(await chooser.element().getAttribute('id'),'file')
    }
  }
}
await p.click('nav a[href="#deck"]')
await p.setViewportSize({width:360,height:740})
await act('addCard')
await p.fill('#search','痛击')
await act('increase BASH')
await act('increase BASH')
await p.fill('#search','聳肩帶過')
await act('increase SHRUG_IT_OFF')
assert(await p.locator('#modal').isVisible())
assert.equal(await count(),10)
await p.check('#selectedOnly')
assert.equal(await p.locator('.entry.selected').count(),2)
await act('decrease BASH')
await act('increase SHRUG_IT_OFF')
assert.equal(await p.innerText('#batch .primary'),'加入牌組（3 張）')
assert(await p.evaluate(()=>document.querySelector('#modal').scrollWidth<=document.querySelector('#modal').clientWidth))
await act('addBatch')
assert.equal(await count(),13)
await p.reload()
await p.waitForSelector('#drop.deckUpload')
assert.match(await p.innerText('.content'),/聳肩帶過（耸肩无视） × 2/)
await act('addCard')
await p.fill('#search','猛擊')
await act('increase BASH')
await p.check('#selectedOnly')
await act('clearBatch')
assert(await p.isEnabled('#search'))
assert(await p.isDisabled('#batch .primary'))
await act('increase BASH')
await p.keyboard.press('Escape')
assert.equal(await count(),13)
p.once('dialog',d=>d.accept())
await act('reset')
await p.click('nav a[href="#pick"]')
await p.waitForSelector('.pick')
await p.setViewportSize({width:1360,height:900})
console.log('牌組截圖入口、兩本圖鑑繁簡名稱、多選張數、篩選、清空及取消通過')
await act('hero regent')
await p.selectOption('#style','星辰')
const example=[
  ['GUIDING_STAR','引路星','引导之星'],
  ['SUPERMASSIVE','超大質量','超质量体'],
  ['SOLAR_STRIKE','太陽打擊','太阳打击']
]
for(const [i,[id,,cn]] of example.entries()){
  await act('offer '+i)
  await p.fill('#search',cn)
  await act('select '+id)
}
for(const width of [320,390,1051,1360]){
  await p.setViewportSize({width,height:900})
  assert.deepEqual(await p.locator('.cardName').allTextContents(),example.map(([,tw,cn])=>tw+'（'+cn+'）'))
  assert.equal(await p.textContent('.verdict b'),'建議選擇 引路星（引导之星）')
  assert.equal(await p.locator('.cardName span:visible,.verdict b span:visible').count(),4)
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
}
await act('toggleOffer 0')
assert.equal(await p.textContent('.cardName'),'引路星＋（引导之星＋）')
await act('clear')
console.log('儲君三張候選牌、推薦與升級後繁簡名稱通過')
for(const id of ['silent','defect','regent','necrobinder','ironclad']){
  await act('hero '+id)
  await act('demo')
  assert.equal(await p.locator('.candidate').count(),3)
  await act('clear')
}
await act('offer 0')
await p.fill('#search','雙重打擊')
await act('select TWIN_STRIKE')
await act('toggleOffer 0')
await act('take 0')
assert.equal(await count(),11)
await p.reload()
await p.waitForSelector('#drop')
assert.equal(await count(),11)
await act('addRelic')
await p.fill('#search','手裏劍')
await act('select SHURIKEN')
await p.waitForSelector('[data-do="info SHURIKEN"]')
await p.click('nav a[href="#deck"]')
await act('delete 10')
assert.equal(await count(),10)
await act('upgrade 9')
assert.match(await p.innerText('.content'),/猛擊＋（痛击＋）/)
await p.click('nav a[href="#pick"]')
await p.selectOption('#style','力量')
await act('team 1')
await act('act 2')
await p.fill('#hp','15')
await p.keyboard.press('Tab')
await p.waitForSelector('.warn')
console.log('五種畫面寬度、四個頁面、五職業、牌組、遺物、升級與本機進度通過')
const rewardImage=(simplified=false)=>p.evaluate(simplified=>{
 const canvas=document.createElement('canvas')
 canvas.width=1600;canvas.height=900
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#192133'
 ctx.fillRect(0,0,1600,900)
 ctx.font='bold 32px "Noto Sans CJK TC"'
 ctx.fillStyle='#fff'
 ctx.fillText('32/80',185,62)
 ctx.fillText('第二章',710,62)
 if(simplified)ctx.font='bold 32px "Noto Sans CJK SC"'
 const names=simplified?['双重打击','耸肩无视','燃烧']:['雙重打擊','聳肩帶過','燃燒']
 names.forEach((name,i)=>{
  ctx.fillStyle='#5a303a'
  ctx.fillRect(230+400*i,230,310,450)
  ctx.fillStyle='#ffefdd'
  ctx.textAlign='center'
  ctx.fillText(name,385+400*i,284)
 })
 return canvas.toDataURL().split(',')[1]
},simplified)
const buf=await rewardImage()
await p.setInputFiles('#file',{name:'test.png',mimeType:'image/png',buffer:Buffer.from(buf,'base64')})
await p.waitForFunction(()=>/完成|失敗/.test(document.querySelector('#progress').textContent),null,{timeout:25000}).catch(()=>{})
const result=await p.innerText('#review')
console.log('截圖校對',result)
for(const expected of ['雙重打擊','聳肩帶過','燃燒','32/80','第 2 章'])assert(result.includes(expected),expected)
assert.equal(await p.inputValue('#hp'),'15')
for(const input of await p.locator('#review input').all())await input.check()
await act('apply')
assert.equal(await p.inputValue('#hp'),'32')
assert.equal(await p.locator('.candidate').count(),3)
assert.equal(await p.locator('.best').count(),1)
await p.setViewportSize({width:360,height:800})
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
await p.setInputFiles('#file',{name:'bad.png',mimeType:'image/png',buffer:Buffer.from('invalid')})
await p.waitForSelector('#progress:text("辨識失敗")')
await act('close')
assert.equal(await p.locator('.candidate').count(),3)
assert.deepEqual(errors,[])
console.log('本機 OCR、校對套用與檔案錯誤處理通過')
await p.setViewportSize({width:1280,height:800})
const makeDeckImage=(simplified=false)=>p.evaluate(simplified=>{
  const c=Object.assign(document.createElement('canvas'),{width:1600,height:900})
  const g=c.getContext('2d')
  g.fillStyle='#293447'
  g.fillRect(0,0,1600,900)
  g.font='bold 34px "Noto Sans CJK TC"'
  g.fillStyle='white'
  g.fillText(simplified?'我的牌组':'我的牌組',660,110)
  g.fillText('多人模式',1240,110)
  g.fillText('第三章',220,110)
  const names=simplified?['打击','防御','痛击','燃烧','燃烧','双重打击']:['打擊','防禦','猛擊','燃燒','燃燒','雙重打擊']
  for(const [i,title] of names.entries()){
    const x=200+420*(i%3), y=i<3?200:520
    g.fillStyle='#633331'
    g.fillRect(x,y,330,260)
    g.fillStyle='white'
    g.fillText(title,x+95,y+60)
  }
  return c.toDataURL().split(',')[1]
},simplified)
const deckImage=await makeDeckImage()
const input={name:'deck.png',mimeType:'image/png',buffer:Buffer.from(deckImage,'base64')}
async function scan(screenshot){
  if(await p.locator('#drop.deckUpload').count()){
    const [chooser]=await Promise.all([p.waitForEvent('filechooser'),act('upload')])
    await chooser.setFiles(screenshot)
    assert.equal(await p.inputValue('#purpose'),'merge')
  }else await p.setInputFiles('#file',screenshot)
  await p.waitForFunction(()=>{
    const progress=document.querySelector('#progress')
    return !document.querySelector('#modal').open||/已完成|失敗|逾時/.test(progress?.textContent)
  },null,{timeout:65000})
  assert(await p.locator('#modal').isVisible(),'掃描對話框不應關閉')
  assert.match(await p.innerText('#progress'),/已完成/)
  return p.innerText('#review')
}
const simplifiedOffers=await scan({...input,buffer:Buffer.from(await rewardImage(true),'base64')})
console.log('簡體選牌',simplifiedOffers)
for(const label of ['雙重打擊（双重打击）','聳肩帶過（耸肩无视）','燃燒（燃烧）'])assert(simplifiedOffers.includes(label),label)
await act('close')
await p.click('nav a[href="#deck"]')
await p.waitForSelector('#drop.deckUpload')
const review=await scan(input)
console.log(review)
assert.match(review,/合併牌組/)
assert.match(review,/燃燒（燃烧） × 2/)
await act('apply')
await p.waitForSelector('#app .row')
const after=await count()
assert(after>=12)
await scan(input)
await act('apply')
assert.equal(await count(),after)
await scan(input)
await p.selectOption('#purpose','replace')
p.once('dialog',d=>d.accept())
await act('apply')
assert(await count()<after)
await act('undo')
assert.equal(await count(),after)
console.log('牌組頁重複匯入、整副取代、復原通過')
const cn=await scan({...input,buffer:Buffer.from(await makeDeckImage(true),'base64')})
console.log('簡體測試',cn)
assert.match(cn,/雙重打擊（双重打击）/)
assert.match(cn,/猛擊（痛击）/)
await act('close')
const pasteImage=base64=>p.evaluate(base64=>{
  const clipboardData=new DataTransfer()
  clipboardData.items.add(new File([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))],'clipboard.png',{type:'image/png'}))
  document.dispatchEvent(new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true}))
},base64)
await p.setViewportSize({width:360,height:740})
await pasteImage(deckImage)
await pasteImage(await makeDeckImage(true))
assert.equal(await p.locator('#pages button').count(),2)
assert(await p.isDisabled('[data-do="apply"]'))
await p.waitForSelector('#progress:text("已完成 2 張")',{timeout:65000})
assert.match(await p.innerText('#review'),/燃燒（燃烧） × 2/)
assert(await p.evaluate(()=>document.querySelector('#modal').scrollWidth<=document.querySelector('#modal').clientWidth))
await p.check('#sumPages')
assert.match(await p.innerText('#review'),/燃燒（燃烧） × 4/)
await p.uncheck('#sumPages')
await p.click('#edit summary')
await p.fill('#raw','燃燒\n憤怒\n憤怒')
await act('frame 0')
assert.match(await p.inputValue('#raw'),/燃/)
await act('frame 1')
assert.equal(await p.inputValue('#raw'),'燃燒\n憤怒\n憤怒')
await act('apply')
assert.equal(await count(),after+2)
await act('undo')
assert.equal(await count(),after)
await p.setViewportSize({width:1280,height:800})
const [chooser]=await Promise.all([p.waitForEvent('filechooser'),act('upload')])
assert(chooser.isMultiple())
await chooser.setFiles([input,{...input,name:'bad.png',buffer:Buffer.from('broken')}])
await p.waitForSelector('#progress:text("辨識失敗")',{timeout:65000})
assert.equal(await p.locator('#pages button').count(),2)
await act('removeFrame')
assert.equal(await p.locator('#pages button').count(),1)
assert.match(await p.innerText('#review'),/燃燒（燃烧） × 2/)
await pasteImage(deckImage)
assert.equal(await p.locator('#pages button').count(),2)
await act('close')
assert.equal(await count(),after)
console.log('連續貼圖、跨頁去重與累加、逐張修正、多檔上傳、移除及取消通過')
if(process.env.HUD_SCREENSHOT){
  await p.click('nav a[href="#pick"]')
  await p.waitForSelector('#drop')
  const status=await scan(process.env.HUD_SCREENSHOT)
  console.log(status)
  for(const word of ['縛亡者','只更新狀態','52/66','禁縛命匣','詛咒珍珠','第 1 章','單人'])assert(status.includes(word),word)
  await act('apply')
  assert.equal(await p.inputValue('#hp'),'52')
  assert.equal(await p.locator('.inventory .pill').count(),2)
  await act('undo')
  assert.equal(await count(),after)
  console.log('實機截圖與跨職業復原通過')
}
assert.deepEqual(errors,[])
}finally{await b.close()}
