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
  }
}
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
assert.match(await p.innerText('.content'),/猛擊＋/)
await p.click('nav a[href="#pick"]')
await p.selectOption('#style','力量')
await act('team 1')
await act('act 2')
await p.fill('#hp','15')
await p.keyboard.press('Tab')
await p.waitForSelector('.warn')
console.log('五種畫面寬度、四個頁面、五職業、牌組、遺物、升級與本機進度通過')
const buf=await p.evaluate(()=>{
 const canvas=document.createElement('canvas')
 canvas.width=1600;canvas.height=900
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#192133'
 ctx.fillRect(0,0,1600,900)
 ctx.font='bold 32px "Noto Sans CJK TC"'
 ctx.fillStyle='#fff'
 ctx.fillText('32/80',185,62)
 ctx.fillText('第二章',710,62)
 ;['雙重打擊','聳肩帶過','燃燒'].forEach((name,i)=>{
  ctx.fillStyle='#5a303a'
  ctx.fillRect(230+400*i,230,310,450)
  ctx.fillStyle='#ffefdd'
  ctx.textAlign='center'
  ctx.fillText(name,385+400*i,284)
 })
 return canvas.toDataURL().split(',')[1]
})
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
}finally{await b.close()}
