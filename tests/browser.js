import {handFixture,seven,ten} from './hand-fixture.js'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {testOffers} from './offer-browser.js'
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
  for(const page of ['deck','cards','relics','potions','pick']){
    await p.click('nav a[href="#'+page+'"]')
    await p.waitForFunction(page=>location.hash==='#'+page&&document.querySelector('.current').hash===location.hash,page)
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),page+' '+width)
    if(page==='cards'||page==='relics'){
      const [query,expected]=page==='cards'?['痛击','猛擊（痛击）']:['燃烧之血','燃燒之血（燃烧之血）']
      await p.fill('#search',query)
      assert((await p.locator('.entry h3').allTextContents()).includes(expected))
    }
    if(['cards','relics','potions'].includes(page)){
      const img=p.locator('.entry img').first()
      await img.scrollIntoViewIfNeeded()
      await img.evaluate(el=>el.decode())
      assert(await img.evaluate(el=>el.naturalWidth>0))
    }
    if(page==='deck'||page==='pick'){
      const hints=await p.innerText('#drop')
      assert.match(hints,/Win \+ Shift \+ S 框選截圖\s+Alt \+ PrtSc 擷取目前視窗\s+按 Ctrl \+ V/)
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
// These captions are deliberately hidden. Only the artwork can identify the cards.
async function artFixture(ids,cols,width){
  const buffer=await p.evaluate(async({ids,cols,width})=>{
    const canvas=Object.assign(document.createElement('canvas'),{width,height:Math.round(width*9/16)})
    const ctx=canvas.getContext('2d')
    ctx.scale(width/1600,width/1600)
    ctx.fillStyle='#141521'
    ctx.fillRect(0,0,1600,900)
    const w=cols===3?190:125
    for(const [i,id] of ids.entries()){
      const img=new Image()
      img.src='art/cards/'+id.toLowerCase()+'.webp'
      await img.decode()
      const x=800+(i%cols-(cols-1)/2)*w*1.52-w/2
      const y=cols===3?290:135+Math.floor(i/cols)*300
      ctx.fillStyle='#794118'
      ctx.fillRect(x-12,y-w*.26,w+24,w*1.8)
      ctx.drawImage(img,x,y,w,w*.76)
      ctx.fillStyle='#7d8889'
      ctx.fillRect(x-2,y-w*.16,w+4,w*.16)
      ctx.fillRect(x-2,y+w*.72,w+4,w*.12)
      if(i===1){
        ctx.fillStyle='#67ff28'
        ctx.fillRect(x+w*.3,y-w*.1,w*.4,w*.05)
      }
    }
    return canvas.toDataURL('image/jpeg',.79).split(',')[1]
  },{ids,cols,width})
  return {name:'art.jpg',mimeType:'image/jpeg',buffer:Buffer.from(buffer,'base64')}
}
await act('clear')
const visible=example.map(([id])=>id)
await p.setInputFiles('#file',await artFixture(visible,3,1280))
await p.waitForSelector('#progress:text("已完成")',{timeout:65000})
assert.match(await p.innerText('#review'),/已比對卡圖/)
assert.deepEqual(await p.locator('.checkCard img').evaluateAll(imgs=>imgs.map(img=>img.alt)),example.map(x=>x[1]))
assert.match(await p.innerText('#scanName1'),/超大質量＋/)
await act('flipScan 1')
assert.equal(await p.innerText('#scanName1'),'超大質量（超质量体）')
await p.click('#edit summary')
await p.fill('#raw','太陽打擊')
assert.equal(await p.locator('.checkCard').count(),1)
await act('restoreArt')
assert.equal(await p.locator('.checkCard').count(),3)
await act('apply')
assert.equal(await p.locator('.candidate .portrait img').count(),3)
await p.locator('.candidate .portrait').first().click()
assert(await p.locator('.expandedCard img').isVisible())
await p.keyboard.press('Escape')
await act('clear')
await p.click('nav a[href="#deck"]')
await p.waitForSelector('.deckCard')
const grid=['STRIKE_REGENT','DEFEND_REGENT','DEFEND_REGENT','FALLING_STAR','VENERATE','GUIDING_STAR','GUIDING_STAR','SUPERMASSIVE','SOLAR_STRIKE','BEGONE']
await p.setInputFiles('#file',await artFixture(grid,5,960))
await p.waitForSelector('#progress:text("已完成")',{timeout:65000})
const artReview=await p.innerText('#review')
assert.match(artReview,/辨識到 10 張牌/)
assert.match(artReview,/引路星（引导之星） × 2/)
await act('apply')
await p.locator('.deckCard .portrait').first().click()
assert(await p.locator('.expandedCard img').isVisible())
await p.keyboard.press('Escape')
await act('undo')
await p.click('nav a[href="#pick"]')
await p.waitForSelector('.pick')
console.log('遮住牌名的壓縮截圖、卡圖排序、重複張數、升級、核對與放大通過')
console.log('儲君三張候選牌、推薦與升級後繁簡名稱通過')
await testOffers(p)
for(const id of ['silent','defect','regent','necrobinder','fool','ironclad']){
  await act('hero '+id)
  await act('demo')
  assert.equal(await p.locator('.candidate').count(),3)
  await act('clear')
}
await act('offer 0')
await p.fill('#search','進攻態勢')
await act('select AGGRESSION')
assert.match(await p.innerText('.candidate'),/目前沒有明顯搭配\s*建議本次略過/)
assert.match(await p.innerText('.verdict'),/建議本次略過/)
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
await act('increase SHURIKEN')
await p.fill('#search','苦無')
await act('increase KUNAI')
await p.check('#selectedOnly')
assert.equal(await p.locator('.entry.selected').count(),2)
assert.equal(await p.innerText('#batch .primary'),'加入遺物（2 件）')
await act('addBatch')
await p.waitForSelector('[data-do="info KUNAI"]')
await act('addRelic')
await p.fill('#search','苦無')
assert(await p.isDisabled('[data-do="increase KUNAI"]'))
await p.keyboard.press('Escape')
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
console.log('五種畫面寬度、五個頁面、六職業、牌組、遺物、升級與本機進度通過')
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
await p.click('nav a[href="#pick"]')
await p.waitForSelector('#drop:not(.deckUpload)')
if(process.env.HUD_SCREENSHOT){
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
const shopImage=await p.evaluate(async()=>{
  const c=Object.assign(document.createElement('canvas'),{width:1920,height:1230})
  const g=c.getContext('2d')
  g.fillStyle='#eee';g.fillRect(0,0,1920,36)
  g.translate(0,91)
  g.fillStyle='#486f66';g.fillRect(0,0,1920,1080)
  g.fillStyle='#253d48';g.fillRect(0,0,1920,80)
  const dot=(x,y,r,color)=>{g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
  dot(147,39,20,'#ed4747')
  dot(344,39,19,'#f3c256')
  g.font='bold 30px Arial'
  g.fillText('109',374,50)
  g.fillStyle='#fa4949';g.fillText('51/75',180,50)
  for(const [i,x] of [438,700,961,1221,1481,454,728].entries()){
    const y=i>=5?641:267
    const art=new Image()
    art.src='art/cards/'+['guiding_star','crush_under','begone','cosmic_indifference','orbit','restlessness','the_gambit'][i]+'.webp'
    await art.decode()
    g.drawImage(art,x-80,y+12,160,122)
    g.fillStyle='#263337';g.fillRect(x-91,y-19,182,40)
    g.fillStyle='#fbfaf1';g.font='bold 22px "Noto Sans CJK TC"';g.textAlign='center'
    g.fillText(['引导之星','下砸','下去！','宇宙冷漠','环绕轨道','心神不宁','孤注一掷'][i],x,y+8)
    g.fillStyle='#6ed7ad';g.fillText('拿 95',x,y-61)
  }
  g.textAlign='left'
  for(const [x,y,n] of [[438,544,26],[700,544,52],[1481,541,72],[1410,735,250],[961,544,51],[1221,544,51],[454,917,87],[728,917,173],[961,735,179],[1110,735,178],[1261,735,203],[961,876,50],[1110,876,51],[1261,876,105],[1474,963,100]]){
    const left=x-(n<100?30:37)
    dot(left+13,y,12,'#f5c453')
    g.fillStyle=n===26?'#a4e718':n>109?'#f85050':'#fff5d9'
    g.font='bold 24px Arial'
    g.fillText(n,left+32,y+8)
  }
  for(const [index,id] of ['gorget','fencing_manual','bread','attack_potion','energy_potion','bottled_potential'].entries()){
    const image=new Image()
    image.src='art/'+(index<3?'relics':'potions')+'/'+id+'.webp'
    await image.decode()
    const size=index<3?80:64
    g.drawImage(image,960+150*(index%3)-size/2,(index<3?674:823)-size/2,size,size)
  }
  return c.toDataURL().split(',')[1]
})

await act('hero regent')
await act('demo')
const offers=await p.locator('.cardName').allTextContents()
await act('shopping 1')
await act('demoShop')
assert.match(await p.innerText('#shoppingAdvice'),/剩餘 11 金幣/)
await p.fill('#gold','20')
assert.equal(await p.locator('.stockRow.best').count(),0)
await act('clearShop')
await act('shopRelic')
await p.fill('#search','手裏劍')
await act('increase SHURIKEN')
await act('addBatch')
assert.equal(await p.locator('.stockRow').count(),1)
await p.fill('[data-price="0"]','19')
assert.match(await p.innerText('#shoppingAdvice'),/剩餘 1 金幣/)
await act('shopping 0')
assert.deepEqual(await p.locator('.cardName').allTextContents(),offers)
await p.setInputFiles('#file',{name:'merchant.png',mimeType:'image/png',buffer:Buffer.from(shopImage,'base64')})
await p.waitForSelector('#progress:text("已完成")',{timeout:65000})
const labels=await p.innerText('#review')
for(const name of ['商人選購','引路星','下砸','心神不寧','護頸甲','擊劍手冊','麵包','攻擊藥水','能量藥水','瓶裝潛能'])assert(labels.includes(name),name+' '+labels)
assert.equal(await p.inputValue('#scanGold'),'109')
assert.deepEqual(await p.locator('[data-scan-price]').evaluateAll(els=>els.map(el=>+el.value)),[26,52,51,51,72,87,173,179,178,203,250,50,51,105,100])
await act('apply')
assert.equal(await p.inputValue('#gold'),'109')
assert.equal(await p.locator('.stockRow').count(),15)
assert.match(await p.innerText('#shoppingAdvice'),/剩餘 11 金幣/)
for(const width of [320,390,768,1024,1360]){
  await p.setViewportSize({width,height:900})
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
}
await act('editItem 10')
await p.fill('#search','苦無')
await act('replaceItem KUNAI')
assert.equal(await p.inputValue('[data-price="10"]'),'250')
await p.reload()
await p.waitForSelector('#gold')
assert.equal(await p.inputValue('#gold'),'109')
assert.match(await p.innerText('.pick'),/苦無/)
console.log('商人金幣、綠色特價、15 個售價、卡圖與遺物藥水圖示、預算和切換通過')
await act('hero regent')
await act('shopping 0')
await act('track 星辰')
assert.equal(await p.locator('.routes button').count(),5)
assert.match(await p.innerText('#builds'),/缺少的核心牌/)
const prizeImage=await p.evaluate(async()=>{
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  canvas.width=1022;canvas.height=348
  ctx.fillStyle='#18292b';ctx.fillRect(0,0,1022,348)
  const data=await fetch('data.json').then(r=>r.json())
  for(const [i,id] of ['GLASS_EYE','RADIANT_PEARL','TOUCH_OF_OROBAS'].entries()){
    const item=data.relics.find(r=>r.id===id)
    const image=new Image()
    image.src='art/relics/'+id.toLowerCase()+'.webp'
    await image.decode()
    const y=i*96
    ctx.fillStyle='#141a24';ctx.fillRect(12,31+y,980,82)
    ctx.drawImage(image,23,42+y,60,60)
    ctx.font='bold 24px "Noto Serif CJK TC"'
    ctx.fillStyle='#edc341';ctx.fillText(item.name,95,y+62)
    ctx.fillStyle='#fcf4de';ctx.font='22px "Noto Sans CJK TC"'
    ctx.fillText(item.text,95,y+96)
  }
  const {rewardImage}=await import('./vision.js?v=7')
  const matches=await rewardImage(canvas)
  return {ids:matches?.map(m=>m.id),jpeg:canvas.toDataURL('image/jpeg',.9).split(',')[1]}
})
assert.deepEqual(prizeImage.ids,['GLASS_EYE','RADIANT_PEARL','TOUCH_OF_OROBAS'])
await p.setInputFiles('#file',{name:'chapter.jpg',mimeType:'image/jpeg',buffer:Buffer.from(prizeImage.jpeg,'base64')})
await p.waitForSelector('#progress:text("已完成")',{timeout:65000})
const checkPrizes=await p.innerText('#review')
for(const text of ['章節獎勵','玻璃眼','光輝珍珠','歐洛巴斯之觸'])assert(checkPrizes.includes(text),checkPrizes)
assert.equal(await p.locator('#review [name^=relic]').count(),0)
for(const el of await p.locator('#review [name^=prize]').all())await el.check()
await act('apply')
assert.equal(await p.locator('.prize').count(),3)
assert.match(await p.innerText('.prize.best'),/神授天命/)
for(const width of [320,390,768,1024,1360]){
  await p.setViewportSize({width,height:900})
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'章節獎勵 '+width)
}
await act('takeReward 2')
assert(await p.locator('[data-do="info DIVINE_DESTINY"]').count())
assert.equal(await p.locator('[data-do="info DIVINE_RIGHT"]').count(),0)
await act('reward 1')
await p.fill('#search','发光珍珠')
await act('select RADIANT_PEARL')
assert.equal(await p.locator('.prize').count(),1)
console.log('流派推薦、裁切章節獎勵圖示比對、手動選擇與起始遺物替換通過')
await act('hero fool')
assert.equal(await p.inputValue('#hp'),'77')
assert.match(await p.innerText('#builds'),/瞄準重擊流/)
assert.match(await p.innerText('#builds'),/本站建議/)
const currentRun=()=>p.evaluate(()=>{const db=JSON.parse(localStorage.getItem('spire-runs-v1'));return db[db.hero]})
await p.check('.coreCheck[value="NOCK"]')
await p.check('.coreCheck[value="ARCHERY"]')
await act('addCores')
assert.equal((await currentRun()).deck.length,12)
assert.equal(await p.locator('.coreCheck[value="NOCK"]').count(),0)
await act('undo')
assert.equal((await currentRun()).deck.length,10)
await act('shopping 3')
await p.setInputFiles('#file',await artFixture(['HEAVY_SHOT','NOCK','DEFEND_FOOL'],3,1280))
await p.waitForSelector('#progress:text("已完成")',{timeout:65000})
const turnReview=await p.innerText('#review')
for(const label of ['戰鬥手牌','沉重射擊','搭箭','防禦'])assert(turnReview.includes(label),turnReview)
for(const el of await p.locator('#review [name^="card"]').all())await el.check()
await act('apply')
assert.equal((await currentRun()).hand.length,3)
assert.equal((await currentRun()).deck.length,10)
assert.match(await p.locator('.turnStep').first().innerText(),/搭箭/)
await p.fill('[data-turn="energy"]','1')
await p.fill('[data-turn="incoming"]','8')
assert.match(await p.innerText('#turnPlan'),/防禦/)
assert.doesNotMatch(await p.innerText('#turnPlan'),/沉重射擊/)
await act('clearHand')
await act('handCard')
await p.fill('#search','搭箭')
await act('increase NOCK')
await p.fill('#search','沉重射擊')
await act('increase HEAVY_SHOT')
await act('addBatch')
assert.match(await p.innerText('#turnPlan'),/估計傷害 49/)
await act('shopping 1')
await act('demoShop')
await act('clearShop')
await act('shopCard')
for(const [query,id] of [['搭箭','NOCK'],['沉重射擊','HEAVY_SHOT'],['瞄準','ARCHERY']]){
  await p.fill('#search',query)
  await act('increase '+id)
}
await act('addBatch')
for(const [i,price] of [41,52,74].entries())await p.fill('[data-price="'+i+'"]',String(price))
assert.equal(await p.locator('.shopCheck').count(),2)
assert.equal(await p.locator('.suggested .coreHint').count(),2)
await act('selectShop')
assert.equal(await p.locator('.shopCheck:checked').count(),2)
await p.uncheck('.shopCheck[value="1"]')
assert.match(await p.innerText('#chosenTotal'),/剩餘 68/)
await act('buyCards')
assert.equal((await currentRun()).deck.length,11)
assert.equal(await p.inputValue('#gold'),'68')
assert.equal(await p.locator('.stockRow').count(),2)
await act('undo')
assert.equal(await p.inputValue('#gold'),'109')
await act('selectShop')
await act('buyCards')
await p.reload()
await p.waitForSelector('#gold')
assert.equal((await currentRun()).deck.length,12)
assert.equal(await p.inputValue('#gold'),'16')
assert.equal(await p.locator('.stockRow').count(),1)
for(const width of [320,390,768,1024,1360]){
  await p.setViewportSize({width,height:900})
  for(const i of [3,1]){
    await act('shopping '+i)
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'愚者 '+width+' / '+i)
  }
}
console.log('愚者職業、補登、商店勾選與復原、戰鬥手牌辨識及出牌順序通過')
// Demo and manual orders must leave actual hands and adventure progress untouched.
const beforeDemo=await currentRun()
await act('shopping 3')
await p.click('a[href="#simulate/fool"]')
await p.waitForSelector('#sampleHero')
assert.match(await p.innerText('.stage'),/估計傷害 49/)
assert.match(await p.innerText('.stage'),/77 → 74/)
assert.match(await p.innerText('.stage'),/55 → 6/)
await act('customOrder')
assert.match(await p.innerText('.comparison'),/傷害 −15/)
await act('earlier 1')
assert.match(await p.innerText('.comparison'),/傷害 相同/)
await act('stage 0')
await act('stage 1')
assert.match(await p.innerText('.stage'),/瞄準 11/)
await act('stage 2')
assert.match(await p.innerText('.stage'),/剩餘能量 1/)
await act('unplay 0')
assert.match(await p.innerText('.stage'),/估計傷害 34/)
await act('emptyOrder')
await act('play 0')
await p.fill('[data-turn=energy]','1')
assert.match(await p.innerText('.manual'),/能量不足/)
await act('resetDemo')
await p.fill('[data-turn=target]','45')
assert.match(await p.innerText('.stage'),/敵方行動前擊倒/)
assert.equal(await p.locator('.turnStep').count(),2)
for(const width of [320,390,768,1024,1360]){
  await p.setViewportSize({width,height:900})
  for(const hero of ['ironclad','necrobinder','regent','defect','silent','fool']){
    await p.selectOption('#sampleHero',hero)
    await p.waitForFunction(h=>location.hash==='#simulate/'+h&&document.querySelector('#sampleHero').value===h&&document.querySelector('.turnStep'),hero)
    await act('customOrder')
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),hero+' 模擬 '+width)
  }
}
await act('useHand')
await p.waitForSelector('#drop')
for(const k of ['hand','hp','deck','turn','relics','gold'])assert.deepEqual((await currentRun())[k],beforeDemo[k])
await act('customOrder')
await act('emptyOrder')
await act('play 1')
assert.match(await p.innerText('.stage'),/估計傷害 34/)
assert.deepEqual((await currentRun()).hand,beforeDemo.hand)
console.log('六職業單回合模擬、手牌自排與範例隔離通過')
// Check the entire paste-to-plan path. Same-name cards occupy separate slots.
await act('hero silent')
await act('shopping 3')
const oldDeck=(await currentRun()).deck
for(const [ids,width,crop] of [[seven,1280,false],[ten,1920,false],[ten,960,true]]){
  const fixture=await handFixture(p,ids,width,crop,2)
  const text=await scan(fixture)
  assert(text.includes(ids.length+' / 10 張'),text)
  assert.equal(await p.locator('.handScan .checkCard').count(),ids.length)
  assert.equal(await p.locator('.handScan input:checked').count(),ids.length)
  assert.equal(await p.innerText('#scanName1'),'打擊（打击）')
  assert.equal(await p.innerText('#scanName6'),'打擊（打击）')
  assert.equal(await p.innerText('#scanName2'),'早有準備＋（早有准备＋）')
  if(ids.length===7){
    await act('flipScan 6')
    assert.equal(await p.innerText('#scanName1'),'打擊（打击）')
    assert.equal(await p.innerText('#scanName6'),'打擊＋（打击＋）')
  }
  await p.setViewportSize({width:320,height:760})
  assert(await p.evaluate(()=>document.querySelector('#modal').scrollWidth<=document.querySelector('#modal').clientWidth))
  await p.setViewportSize({width:1360,height:920})
  await act('apply')
  assert.deepEqual((await currentRun()).hand,ids.map((id,i)=>({id,plus:i===2||i===6&&ids.length===7})))
  assert.deepEqual((await currentRun()).deck,oldDeck)
  assert.equal(await p.locator('.handSlot').count(),ids.length)
  assert.equal(await p.isDisabled('[data-do="handCard"]'),ids.length===10)
  assert.match(await p.innerText('#turnPlan'),/估計傷害/)
}
if(process.env.HUD_SCREENSHOT){
  await scan(process.env.HUD_SCREENSHOT)
  assert.equal(await p.locator('.handScan input:checked').count(),5)
  await act('apply')
  assert.deepEqual((await currentRun()).hand.map(h=>h.id),['DEFEND_NECROBINDER','STRIKE_NECROBINDER','STRIKE_NECROBINDER','DEFEND_NECROBINDER','GREED'])
}
console.log('戰鬥手牌扇形重疊、順序、同名獨立升級、裁切與十張滿手通過')
assert.deepEqual(errors,[])
}finally{await b.close()}
