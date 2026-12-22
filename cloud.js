import {snapshot,validate,restore} from './backup.js?v=15'

// Web OAuth client ID only. Keep client secrets and refresh tokens off GitHub Pages.
export const clientId=''
const scope='https://www.googleapis.com/auth/drive.appdata'
const filename='spire-backup-v1.json'
let session,loading
function loadGoogle(){
  if(window.google?.accounts?.oauth2)return Promise.resolve()
  return loading??=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src='https://accounts.google.com/gsi/client'
    script.onload=resolve
    script.onerror=()=>{loading=null;reject(Error('無法連線至 Google，請稍後再試。'))}
    document.head.append(script)
  })
}
function login(id){
  return new Promise((resolve,reject)=>{
    const failed=()=>reject(Error('Google 登入未完成。請允許彈出視窗並授權存取應用程式資料。'))
    google.accounts.oauth2.initTokenClient({
      client_id:id,scope,include_granted_scopes:false,error_callback:failed,
      callback:r=>{
        if(!r.access_token||r.error)return failed()
        session={token:r.access_token,until:Date.now()+r.expires_in*1000-30000}
        resolve()
      }
    }).requestAccessToken({prompt:'select_account'})
  })
}
export function drive(token,request=fetch){
  async function api(path,init={}){
    const r=await request('https://www.googleapis.com/'+path,{...init,headers:{...init.headers,Authorization:'Bearer '+token},redirect:'error'})
    if(r.status===401){session=null;throw Error('登入已過期，請重新登入。')}
    if(!r.ok)throw Error('Google Drive 無法存取（'+r.status+'），請確認授權及 Drive API 設定。')
    return r.json()
  }
  return {
    async list(){
      const q=new URLSearchParams({spaces:'appDataFolder',q:"name='"+filename+"' and trashed=false",orderBy:'createdTime desc',pageSize:10,fields:'files(id,createdTime)'})
      return (await api('drive/v3/files?'+q)).files
    },
    read(id){return api('drive/v3/files/'+encodeURIComponent(id)+'?alt=media')},
    async save(file){
      // Immutable snapshots prevent two devices from overwriting one another.
      const boundary='spire_'+crypto.randomUUID()
      const parts=[{name:filename,parents:['appDataFolder'],mimeType:'application/json'},file]
      const body=parts.map(data=>'--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(data)+'\r\n').join('')+'--'+boundary+'--'
      return api('upload/drive/v3/files?uploadType=multipart&fields=id,createdTime',{method:'POST',body,headers:{'Content-Type':'multipart/related; boundary='+boundary}})
    }
  }
}
const stamp=t=>new Date(t).toLocaleString('zh-TW',{hour12:false})
function summary(raw,i){
  if(!raw)return '空白'
  const v=JSON.parse(raw)
  if(i===4)return v.run?'第 '+v.run.rank+' 階 · 第 '+(v.run.act+1)+' 章 · '+v.run.hp+' 生命':'最高第 '+v.record+' 階'
  return v[v.hero].deck.length+' 張牌 · '+v[v.hero].hp+' 生命'
}
export function openCloud(modal,show,db,id=clientId){
  show('雲端存檔',`<div id="cloud">
    <p>備份四格冒險存檔與模擬對戰進度，不含截圖。只會在按下備份時上傳，換裝置後可逐格還原。</p>
    <div id="googleBox"></div><div id="versions"></div>
    <h3>本機備份</h3><div class="row"><button id="exportData">下載備份檔</button><button id="importData">讀取備份檔</button><input type="file" accept=".json" hidden id="backupFile"></div>
    <p id="cloudStatus" role="status"></p><div id="compare"></div></div>`)
  const root=modal.querySelector('#cloud')
  const $=name=>root.querySelector('#'+name)
  const status=t=>$('cloudStatus').textContent=t
  const guarded=fn=>async()=>{
    root.querySelectorAll('button').forEach(b=>b.disabled=true)
    status('處理中…')
    try{await fn()}catch(e){status(e instanceof SyntaxError?'無法解析備份檔。':e.message)}
    finally{root.querySelectorAll('button').forEach(b=>b.disabled=false)}
  }
  function compare(file){
    validate(file,db)
    const here=snapshot(localStorage)
    const names=['存檔 1','存檔 2','存檔 3','存檔 4','模擬對戰']
    const box=$('compare')
    box.innerHTML='<h3>選擇要還原的進度</h3><p>備份時間 '+stamp(file.created)+'</p>'
    for(let i=0;i<5;i++){
      if(!file.values[i])continue
      const row=document.createElement('label')
      const input=document.createElement('input')
      input.type='checkbox'
      input.value=i
      const local=here.values[i],remote=file.values[i]
      const times=raw=>raw&&JSON.parse(raw).updatedAt?'（'+stamp(JSON.parse(raw).updatedAt)+'）':''
      row.append(input,names[i]+'　'+summary(remote,i)+times(remote),document.createElement('br'),'本機　'+summary(local,i)+times(local))
      box.append(row)
    }
    const apply=document.createElement('button')
    apply.className='primary'
    apply.textContent='還原勾選項目'
    apply.onclick=guarded(()=>{
      const indexes=[...box.querySelectorAll(':checked')].map(el=>+el.value)
      if(!indexes.length)return status('請先勾選要還原的存檔。')
      if(!confirm('確認覆蓋本機的「'+indexes.map(i=>names[i]).join('、')+'」並重新載入網站？'))return status('已取消還原。')
      restore(localStorage,file,here.values,indexes,db)
      location.reload()
    })
    box.append(apply)
    status('請先比較本機與備份。未勾選的進度會保留。')
    box.scrollIntoView({block:'nearest'})
  }
  $('exportData').onclick=guarded(()=>{
    const file=validate(snapshot(localStorage),db)
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(file)],{type:'application/json'}))
    a.download='尖塔助手-'+file.created+'.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),5000)
    status('已產生備份檔，請妥善保管。')
  })
  $('importData').onclick=()=>$('backupFile').click()
  $('backupFile').onchange=guarded(async()=>{
    const f=$('backupFile').files[0]
    $('backupFile').value=''
    if(!f||f.size>10e6)return status('請選擇小於 10 MB 的備份檔。')
    compare(JSON.parse(await f.text()))
  })
  async function display(){
    const box=$('googleBox')
    $('versions').replaceChildren()
    $('compare').replaceChildren()
    if(!id){
      box.innerHTML='<h3>Google 雲端硬碟</h3><p>本站尚未啟用 Google 登入。可先下載備份檔，儲存到自己的雲端硬碟。</p>'
      return
    }
    if(!session||session.until<Date.now()){
      box.innerHTML='<p>僅要求 Google Drive 的應用程式資料夾權限。授權只在目前頁面暫存。</p><button id="connect" class="primary">使用 Google 登入</button>'
      await loadGoogle()
      $('connect').onclick=guarded(async()=>{
        await login(id)
        await display()
      })
      return status('')
    }
    box.innerHTML='<div class="row"><button id="pushCloud" class="primary">新增雲端備份</button><button id="refreshCloud">重新整理</button><button id="disconnect">登出</button></div>'
    const client=drive(session.token)
    $('disconnect').onclick=guarded(()=>{session=null;return display()})
    $('refreshCloud').onclick=guarded(display)
    $('pushCloud').onclick=guarded(async()=>{
      await client.save(validate(snapshot(localStorage),db))
      await display()
      status('已建立新的雲端備份，保留原有版本。')
    })
    const list=await client.list()
    $('versions').innerHTML=list.length?'<p>最近 10 份備份 · 選擇版本比較</p>':'<p>這個帳號還沒有備份。</p>'
    for(const item of list){
      const button=document.createElement('button')
      button.textContent=stamp(item.createdTime)
      button.onclick=guarded(async()=>compare(await client.read(item.id)))
      $('versions').append(button)
    }
    status('')
  }
  guarded(display)()
}
