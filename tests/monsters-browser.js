import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']})
const p=await b.newPage({viewport:{width:1280,height:900}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
p.setDefaultTimeout(6000)
const gotoGroup=async(group,count)=>{
  await p.click('.mTabs a.'+group)
  await p.waitForSelector('.mTabs a.'+group+'[aria-current]')
  assert.equal(await p.locator('.mEntry').count(),count)
}
async function shot(name){
  if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+name+'.png'})
}
try{
  await p.goto((process.env.BASE_URL||'http://127.0.0.1:4173/')+'#monsters')
  await p.waitForSelector('.mEntry')
  assert.equal(await p.locator('.mEntry').count(),117)
  await p.locator('.mEntry img').evaluateAll(imgs=>Promise.all(imgs.map(i=>{i.loading='eager';return i.decode()})))
  assert.equal(await p.locator('.mEntry img').evaluateAll(imgs=>imgs.filter(i=>i.naturalWidth>20&&i.naturalHeight>20).length),117)
  await shot('all')
  await gotoGroup('normal',84)
  await gotoGroup('elite',18)
  await shot('elite')
  await gotoGroup('boss',15)
  await shot('boss')
  const search=p.locator('#monsterSearch')
  for(const q of ['实验体','實驗體','Test Subject','多重爪擊']){
    await search.fill(q)
    assert.equal(await p.locator('.mEntry').count(),1)
  }
  await p.click('[data-monster="TEST_SUBJECT"]')
  const dialog=p.locator('#modal')
  assert.equal(await dialog.locator('.mMove').count(),7)
  for(const text of ['100 → 200 → 300','111 → 212 → 313','10 × 3 = 30','11 × 3 = 33','激怒','復仇者'])assert((await dialog.innerText()).includes(text),text)
  await shot('detail')
  await p.keyboard.press('Escape')
  await p.click('.mMatches button')
  await p.selectOption('#bestiary select','榮耀')
  assert.equal(await p.locator('.mEntry').count(),4)
  await p.click('.mMatches button')
  await gotoGroup('all',117)
  await search.fill('被包圍')
  assert.equal(await p.locator('.mEntry').count(),1)
  await search.fill('not-a-monster')
  await p.waitForSelector('.mEmpty')
  await p.click('.mMatches button')
  await p.check('#allMoves')
  assert.equal(await p.locator('.mGrid .mMove').count(),349)
  for(const width of [320,375,390,412,500,531,624,768,801,921,1024,1181,1360]){
    await p.setViewportSize({width,height:900})
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'expanded '+width)
  }
  await p.uncheck('#allMoves')
  await gotoGroup('boss',15)
  for(const width of [320,375,390,412,500,531,624,768,801,921,1024,1181,1360]){
    await p.setViewportSize({width,height:900})
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'list '+width)
    await p.evaluate(()=>scrollTo(0,0))
    if(width===375)await shot('phone')
  }
  await p.setViewportSize({width:375,height:812})
  await p.click('[data-monster="WATERFALL_GIANT"]')
  await shot('phoneDetail')
  assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth))
  await p.keyboard.press('Escape')
  await p.click('nav a[href="#pick"]')
  await p.waitForSelector('#drop')
  await p.click('nav a[href="#monsters"]')
  await p.waitForSelector('.mEntry')
  assert.equal(await p.locator('.mEntry').count(),117)
  assert.deepEqual(errors,[])
  console.log('怪物圖鑑 117 張縮圖、349 招、三語搜尋與效果、精英、首領、區域、導覽與手機版通過')
}finally{await b.close()}
