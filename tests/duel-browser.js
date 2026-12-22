import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {bestMove} from '../site/duel/game.js'
const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']})
const p=await b.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'})
p.setDefaultTimeout(5000)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
const act=a=>p.click('[data-act="'+a+'"]')
const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('spire-star-duel-v1')).run)
const guide=()=>p.evaluate(()=>localStorage.getItem('spire-runs-v1'))
const cloud=async()=>{await p.click('#saveButton');await p.click('[data-do="cloud"]');await p.waitForSelector('#exportData')}
try{
  await p.goto(process.env.BASE_URL||'http://127.0.0.1:4173/')
  await p.waitForSelector('#drop')
  const old=await guide()
  await p.click('a[href="#duel"]')
  await act('mode 1');await act('rank 10');await act('preview')
  await act('close');await act('rank 1');await act('mode 0');await act('start')
  const first=await read()
  for(const width of [320,375,390,625,768,801,1024,1121,1280]){
    await p.setViewportSize({width,height:900})
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width))
  }
  await act('rules');await act('close');await act('hint')
  await p.click('.card.hinted')
  await act('undo')
  assert.deepEqual(await read(),first)
  await act('end')
  const next=await read()
  await p.reload()
  await p.waitForSelector('[data-act="end"]')
  assert.deepEqual(await read(),next)
  assert.equal(await guide(),old)
  await cloud()
  const wait=p.waitForEvent('download')
  await p.click('#exportData')
  const file=await (await wait).path()
  await p.press('#exportData','Escape')
  await act('end')
  await cloud()
  await p.setInputFiles('#backupFile',file)
  await p.check('#compare input[value="4"]')
  p.once('dialog',d=>d.accept())
  await Promise.all([p.waitForEvent('load'),p.click('#compare button')])
  await p.waitForSelector('[data-act="end"]')
  assert.deepEqual(await read(),next)
  const seen=new Set()
  for(let n=0;n<500;n++){
    const s=await read()
    seen.add(s.phase)
    if(s.phase==='won')break
    const op=(()=>{
      switch(s.phase){
        case 'fight':{
          const [i]=bestMove(s)
          return i==null?'end':'play '+i
        }
        case 'reward':return 'skip'
        case 'fork':return s.step===1?'trade':'elite'
        case 'shop':return s.trinket!=null?'buy 3':'leave'
        case 'camp':return 'rest'
        case 'treasure':return 'take 0'
        default:assert.fail(s.phase)
      }
    })()
    await p.locator('[data-act="'+op+'"]').evaluate(el=>el.click())
  }
  assert.deepEqual([...seen].sort(),['camp','fight','fork','reward','shop','treasure','won'])
  await act('setup')
  await act('rank 10');await act('start')
  while((await read()).phase==='fight')await act('end')
  assert.equal((await read()).phase,'lost')
  await act('again')
  await act('reset');await act('close')
  await p.click('a[href="#pick"]')
  await p.waitForSelector('#drop')
  assert.equal(await guide(),old)
  assert.deepEqual(errors,[])
  console.log('模擬對戰三章、重整、備份檔還原、冒險存檔隔離、失敗再戰通過')
}finally{await b.close()}
