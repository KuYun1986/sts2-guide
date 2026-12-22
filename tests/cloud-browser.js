import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']})
const page=await browser.newPage()
page.setDefaultTimeout(5000)
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
try{
  const site=process.env.BASE_URL||'http://127.0.0.1:4173/'
  await page.goto(site)
  await page.waitForSelector('#drop')
  const calls=[]
  let saved
  await page.route('https://www.googleapis.com/**',async route=>{
    const r=route.request()
    const url=new URL(r.url())
    if(r.method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST','access-control-allow-headers':'authorization,content-type'}})
    calls.push(r.method())
    const headers={'access-control-allow-origin':'*'}
    if(r.headers().authorization!=='Bearer simulated-access')return route.fulfill({status:401,headers})
    if(r.method()==='POST'){
      const parts=r.postData().split('\r\n')
      saved=JSON.parse(parts.find(line=>line.startsWith('{"format":')))
      return route.fulfill({json:{id:'fake-file'},headers})
    }
    if(url.searchParams.get('alt')==='media')return route.fulfill({json:saved,headers})
    return route.fulfill({headers,json:{files:saved?[{id:'fake-file',createdTime:'2026-01-01T11:00:00Z'}]:[]}})
  })
  await page.evaluate(async()=>{
    const {openCloud}=await import('./cloud.js?v=15')
    window.google={accounts:{oauth2:{initTokenClient(options){
      if(options.scope!=='https://www.googleapis.com/auth/drive.appdata'||options.include_granted_scopes)throw Error('unexpected scope')
      return {requestAccessToken:()=>options.callback({access_token:'simulated-access',expires_in:3600})}
    }}}}
    const d=document.querySelector('#modal')
    openCloud(d,(_,html)=>{d.innerHTML=html;d.showModal()},await fetch('./data.json?v=8').then(r=>r.json()),'mock')
  })
  await page.click('#connect')
  await page.click('#pushCloud')
  await page.click('#versions button')
  await page.waitForSelector('#compare input[value="0"]')
  assert.equal(saved.format,'spire-backup-v1')
  assert.deepEqual(calls,['GET','POST','GET','GET'])
  assert(!JSON.stringify(saved).includes('simulated-access'))
  assert(!await page.evaluate(()=>JSON.stringify(localStorage).includes('simulated-access')))
  await page.click('#disconnect')
  await page.waitForSelector('#connect')
  assert.equal(await page.locator('#versions button').count(),0)
  assert.deepEqual(errors,[])
  console.log('Google 登入、備份、版本比較、登出模擬測試通過，未連線至 Google')
}finally{await browser.close()}
