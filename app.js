import {styles,createEngine,canUpgrade,autoUpgrade,describe,cost} from './engine.js'
import {normalize,matchText,recognize} from './recognition.js'
import {icon} from './icons.js'
const $=q=>document.querySelector(q)
const db=await fetch('./data.json').then(r=>r.json()).catch(()=>{$('#app').textContent='無法讀取圖鑑，請確認網路後重新整理。'})
const {cards,relics,start,evaluate}=createEngine(db)
const heroes=['ironclad','silent','defect','regent','necrobinder']
const labels={...Object.fromEntries(db.heroes.map(h=>[h.id,h.name])),shared:'共用',colorless:'無色',event:'事件',curse:'詛咒',token:'衍生',status:'狀態',quest:'任務'}
const pages={pick:'選牌助手',deck:'我的牌組',cards:'卡牌圖鑑',relics:'遺物圖鑑'}
const modal=$('#modal'),file=$('#file'),key='spire-runs-v1'
let saved={},page,searchMode,slot,controller,scanFile,preview,toastTimer
try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
let state=saved[saved.hero]||start('ironclad')
function toast(text){
  $('#toast').textContent=text
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('#toast').textContent='',3200)
}
function update(){
  saved.hero=state.hero
  saved[state.hero]=state
  try{localStorage.setItem(key,JSON.stringify(saved))}catch{toast('瀏覽器未允許儲存，重整後進度將消失。')}
  render()
}
function show(title,body){
  modal.innerHTML=`<div class="head"><h2 id="title">${title}</h2><button data-do="close" aria-label="關閉">×</button></div>${body}`
  if(!modal.open)modal.showModal()
}
function cleanUp(){
  controller?.abort()
  if(preview)URL.revokeObjectURL(preview)
  preview=scanFile=null
}
modal.addEventListener('close',cleanUp)
const button=(action,text,cls='',extra='')=>`<button class="${cls}" data-do="${action}" ${extra}>${text}</button>`
const options=(list,val)=>list.map(k=>`<option value="${k}" ${k===val?'selected':''}>${labels[k]||k}</option>`).join('')
const switcher=(prop,choices,values)=>`<div class="switch">${choices.map((name,i)=>button(prop+' '+i,name,state[prop]===values[i]?'on':'',`aria-pressed="${state[prop]===values[i]}"`)).join('')}</div>`
function sidebar(){
  const s=state
  return `<aside>
    <section class="panel"><div class="head"><h2>${icon('settings')}冒險設定</h2>${button('reset',icon('reset')+' 重設','link')}</div>
    <div class="field">角色職業 <strong class="${s.hero}">${labels[s.hero]}</strong></div>
    <div class="heroes">${heroes.map(h=>button('hero '+h,icon(h),h+(s.hero===h?' chosen':''),`title="${labels[h]}" aria-label="${labels[h]}" aria-pressed="${s.hero===h}"`)).join('')}</div>
    <label class="field" for="style">流派選擇</label>
    <select id="style">${options(['均衡',...styles[s.hero]],s.style)}</select>
    <div class="field">目前章節</div>${switcher('act',['第一章','第二章','第三章'],[1,2,3])}
    <div class="field">隊伍模式</div>${switcher('team',['單人','多人協作'],[false,true])}
    <div class="field hp"><label for="hp">${icon('heart')} 生命值</label><div><input id="hp" type="number" min="0" max="${s.max}" value="${s.hp}"> / <input aria-label="最大生命值" id="max" type="number" min="1" max="999" value="${s.max}"></div></div>
    <div class="meter"><i style="width:${s.hp/s.max*100}%"></i></div></section>
    <section class="panel inventory"><div class="head"><h2>${icon('deck')}目前牌組 <small>${s.deck.length}</small></h2><a href="#deck">管理 ›</a></div>
    <div class="counts">${['攻擊','技能','能力'].map(t=>t+' '+s.deck.filter(e=>cards.get(e.id).type===t).length).join('　')}</div>
    <div class="head"><h2>${icon('relics')}持有遺物 <small>${s.relics.length}</small></h2>${button('addRelic','＋ 新增','link')}</div>
    ${s.relics.map(id=>button('info '+id,relics.get(id).name,'pill')).join('')}</section></aside>`
}
function meta(c,plus=false){
  const energy=cost(c,plus)
  return `<small>${[labels[c.color],c.rarity,c.type,c.type&&energy!=null&&energy!==-1?energy+' 費':'',c.stars?'★ '+c.stars:'',c.team?'多人限定':''].filter(Boolean).join(' · ')}</small>`
}
function name(c,plus){return c.name+(plus?'＋':'')}
function reasons(r){return `<div class="reasons">${r.reasons.map(({n,why})=>`<div class="${n<0?'warn':''}">${why}</div>`).join('')}</div>`}
function slotView(item,i,advice){
  if(!item)return button('offer '+i,`<i>${icon('plus')}</i>選擇卡牌 ${i+1}`,'empty')
  const r=advice.results.find(r=>r.index===i)
  const {c,plus,score,blocked}=r
  const best=!advice.skip&&advice.results[0]===r
  return `<article class="candidate ${best?'best':''}">
    <div class="head"><b>${best?'首選 · ':''}${score} 分</b>${button('removeOffer '+i,'×','link','aria-label="移除候選牌"')}</div>
    ${button('offer '+i,name(c,plus),'cardName','title="更換卡牌"')}${meta(c,plus)}
    <p>${describe(c,plus)}</p>${reasons(r)}
    ${canUpgrade(c)&&!autoUpgrade(c,state)?button('toggleOffer '+i,plus?'改為未升級':'標為已升級','link'):''}
    ${blocked?'':button('take '+i,'加入牌組',best?'primary':'')}</article>`
}
function camp(){
  const viable=evaluate(state,true).results.filter(r=>!r.blocked)
  return `<section class="panel"><div class="head"><h2>${icon('camp')}營火升級建議</h2><a href="#deck">檢視牌組 ›</a></div>
  ${state.hp/state.max<=.4?'<p class="warn">生命值偏低，若下一戰有風險，優先考慮休息。</p>':''}
  ${viable.slice(0,3).map(({c,index,reasons},i)=>`<div class="upgrade"><span class="rank">0${i+1}</span>
  <div><b>${c.name}</b><small>${reasons.slice(0,2).map(r=>r.why).join('，')}</small>
  <details><summary>比較效果</summary>${compare(c)}</details></div>
  ${button('upgrade '+index,'升級 ＋')}</div>`).join('')||'<p>目前沒有可升級的卡牌。</p>'}</section>`
}
function pick(){
  const advice=evaluate(state)
  const top=advice.results[0]
  return `<section class="panel pick"><div class="head"><h2>${icon('pick')}本次選牌</h2>
    ${top?button('clear','清空選項','link'):button('demo','載入範例','link')}</div>
    <div id="drop"><div class="art">${icon('scan')}</div>
    <div><h3>辨識遊戲截圖</h3><p>拖曳圖片到這裡，或按 <kbd>Ctrl</kbd> + <kbd>V</kbd> 貼上</p></div>
    ${button('upload',icon('upload')+'上傳截圖','primary')}</div>
    <div class="divider">${top?'候選卡牌':'或手動選擇卡牌'}</div>
    <div class="slots ${top?'filled':''}">${state.offers.map((item,i)=>slotView(item,i,advice)).join('')}</div>
    <div class="verdict">${icon('star')}${top?`<b>${advice.skip?'建議跳過本次獎勵':'建議選擇 '+name(top.c,top.plus)}</b>${button('clear','跳過本次','link')}`:'加入候選牌後，將自動分析搭配與優先順序。'}</div>
  </section>${camp()}`
}
function compare(c){
  return `<p>原版　${meta(c)}<br>${describe(c)}</p>${canUpgrade(c)?`<p class="good">升級　${meta(c,true)}<br>${describe(c,true)}</p>`:''}`
}
function deck(){
  const groups=new Map()
  state.deck.forEach(({id,plus},i)=>{
    const key=id+'-'+plus
    if(!groups.has(key))groups.set(key,{c:cards.get(id),plus,i,count:0})
    groups.get(key).count++
  })
  return `<section class="panel"><div class="head"><h2>${icon('deck')}卡牌 · ${state.deck.length}</h2>${button('addCard','＋ 新增卡牌','primary')}</div>
  ${Array.from(groups.values(),({c,plus,count,i})=>`<div class="row"><div><b>${name(c,plus)} × ${count}</b>${meta(c,plus)}<p>${describe(c,plus)}</p></div>
  <div class="actions">${canUpgrade(c)?button('upgrade '+i,plus?'還原':'升級'):''}${button('copy '+i,'＋','','aria-label="增加一張"')}${button('delete '+i,'−','','aria-label="移除一張"')}</div></div>`).join('')||'<p>尚無卡牌</p>'}</section>
  <section class="panel"><div class="head"><h2>${icon('relics')}持有遺物</h2>${button('addRelic','＋ 新增遺物')}</div>
  ${state.relics.map(id=>`<div class="row"><div><b>${relics.get(id).name}</b><p>${relics.get(id).text}</p></div>${button('deleteRelic '+id,'移除')}</div>`).join('')||'<p>尚無遺物</p>'}</section>${camp()}`
}
function render(){
  page=Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'pick'
  $('nav').innerHTML=Object.entries(pages).map(([id,label])=>`<a class="${id===page?'current':''}" href="#${id}">${icon(id)}${label}</a>`).join('')
  $('h1').textContent=pages[page]
  $('#sub').textContent=({pick:'依照你的牌組與冒險狀態，找出適合下一戰的卡牌。',deck:'管理持有卡牌、升級與遺物。每個職業的進度會分開儲存。',cards:'收錄 '+db.cards.length+' 張卡牌，可搜尋效果並比較升級前後的差異。',relics:'收錄 '+db.relics.length+' 件遺物，可搜尋名稱與效果。'})[page]
  if(db[page]){
    searchMode=page
    $('#app').innerHTML=`<section class="panel">${filters()}</section>`
    list()
  }else $('#app').innerHTML=`<div class="layout">${sidebar()}<div class="content">${page==='pick'?pick():deck()}</div></div>`
}
function filters(){
  const isCard=['cards','offer','addCard'].includes(searchMode)
  return `<div class="filters">
  <input id="search" placeholder="搜尋名稱、英文或效果" aria-label="搜尋">
  <select aria-label="職業篩選" id="pool"><option value="">所有職業</option>${options([...heroes,...(isCard?['colorless','event','token','curse','status','quest']:['shared'])],searchMode==='offer'?state.hero:'')}</select>
  <select aria-label="類型篩選" id="type"><option value="">所有類型</option>${options([...new Set((isCard?db.cards:db.relics).map(c=>c.type||c.rarity))])}</select></div>
  <p id="matches"></p><div id="list"></div>`
}
function list(limit=36){
  const pool=$('#pool').value,type=$('#type').value,q=normalize($('#search').value)
  const isCard=['cards','offer','addCard'].includes(searchMode)
  const all=(isCard?db.cards:db.relics).filter(c=>(!pool||pool===c.color)&&(!type||type===(c.type||c.rarity))&&
    (!q||normalize([c.name,c.cn,c.en,describe(c),c.improved].join(' ')).includes(q))&&
    (searchMode!=='offer'||state.team||!c.team))
  $('#matches').textContent=all.length?'找到 '+all.length+' 筆':'沒有相符項目，請調整篩選條件。'
  $('#list').innerHTML=all.slice(0,limit).map(c=>{
    const owned=!isCard&&state.relics.includes(c.id)
    const action=button('select '+c.id,owned?'已持有':searchMode==='offer'?'選擇':isCard?'＋ 牌組':'＋ 遺物','',owned?'disabled':'')
    return `<article class="entry"><div class="head"><h3 class="${c.color}">${c.name}</h3>${action}</div>
      ${meta(c)}<p>${describe(c)}</p>
      ${isCard&&canUpgrade(c)?`<details><summary>升級效果</summary>${meta(c,true)}<p>${describe(c,true)}</p></details>`:''}</article>`
  }).join('')+(all.length>limit?button('more '+(limit+36),'顯示更多','more'):'')
}
function openList(mode,n){
  searchMode=mode;slot=n
  show(({offer:'選擇候選牌',addCard:'新增持有卡牌',addRelic:'新增持有遺物'})[mode],filters())
  list()
  $('#search').focus()
}
function showScan(file){
  if(modal.open)return
  scanFile=file
  preview=URL.createObjectURL(file)
  show('核對截圖',`<img id="preview" src="${preview}" alt="選牌截圖預覽">
  <div class="filters"><select aria-label="截圖語言" id="lang"><option value="chi_tra">繁體中文</option><option value="chi_sim">簡體中文</option><option value="eng">英文</option></select>
  <label><input type="checkbox" id="contrast" checked>強化亮字</label>${button('retry','重新辨識')}</div>
  <p role="status" id="progress"></p><textarea id="raw" aria-label="辨識文字" placeholder="可修正文字，每行一個牌名，附加 + 表示已升級"></textarea>
  <div id="review"></div>${button('apply','套用勾選項目','primary')}`)
  runOCR()
}
async function runOCR(){
  controller?.abort()
  controller=new AbortController()
  const {signal}=controller
  const message=text=>{if(!signal.aborted)$('#progress').textContent=text}
  message('正在讀取截圖…')
  $('#raw').value=''
  review()
  try{
    const value=await recognize(scanFile,$('#lang').value,message,signal,$('#contrast').checked)
    if(signal.aborted)return
    $('#raw').value=value
    review()
    message('已完成辨識。請核對文字與升級標記，勾選要匯入的項目。')
  }catch(e){message(e.message?.startsWith('請')?e.message:'辨識失敗，請裁切牌名再試，或直接輸入下方文字框。')}
}
function review(){
  const {hits,hp,act}=matchText($('#raw').value,db.cards,state.hero)
  const found=matchText($('#raw').value,db.relics,state.hero).hits
  const check=(k,text,on=false)=>`<label><input type="checkbox" name="${k}" ${on?'checked':''}> ${text}</label>`
  $('#review').innerHTML=`<p>${hits.length?'候選牌最多選三張，套用後會取代本次選項。':'尚未找到牌名，可在上方每行輸入一張，或裁切到牌名再試。'}</p>
  ${hits.slice(0,50).map((h,i)=>check('card'+i,name(cards.get(h.id),h.plus)+' · '+labels[cards.get(h.id).color]+(h.uncertain?'（待確認）':''),!h.uncertain&&hits.length<=3)).join('')}
  ${hp?check('life','生命值 '+hp.join('/')):''}${act?check('chapter','第 '+act+' 章'):''}
  ${found.map((h,i)=>check('relic'+i,'新增遺物 '+relics.get(h.id).name)).join('')}`
  return {hits,hp,act,found}
}
function applyScan(){
  const checked=new Set([...document.querySelectorAll('#review input:checked')].map(el=>el.name))
  const {hits,hp,act,found}=review()
  const selected=hits.filter((h,i)=>checked.has('card'+i))
  if(!checked.size||selected.length>3){
    $('#progress').textContent='請勾選想套用的項目，候選牌最多三張。'
    return
  }
  if(selected.length)state.offers=Array.from({length:3},(_,i)=>selected[i]||null)
  if(checked.has('life'))[state.hp,state.max]=hp
  if(checked.has('chapter'))state.act=act
  found.forEach(({id},i)=>{if(checked.has('relic'+i)&&!state.relics.includes(id))state.relics.push(id)})
  modal.close()
  if(page!=='pick')location.hash='pick'
  update()
}
document.addEventListener('click',e=>{
  const target=e.target.closest('[data-do]')
  if(!target)return
  const [action,arg]=target.dataset.do.split(' '),n=Number(arg)
  const s=state
  switch(action){
    case 'close':return modal.close()
    case 'help':return show('使用說明',`<h3>選牌與升級</h3><p>先選職業與流派，在「我的牌組」調整卡牌和遺物。拖入選牌截圖，或手動選牌。點候選牌名稱可更換。營火升級與加入牌組都只會更新本站紀錄。</p><h3>截圖辨識</h3><p>支援繁中、簡中和英文。請保留清晰的牌名，避開提示框。圖片只在本機處理。若結果不完整，可裁切牌名、切換語言或取消強化亮字。遺物需有文字名稱，圖示請手動加入。</p><h3>評分方式</h3><p>以 40 分為起點，加減流派、牌組攻防與重複度、特定遺物、血量、章節和多人效果。分數用來比較候選牌，並非勝率。低於 ${evaluate(s).threshold} 分時建議跳過，牌組越厚門檻越高。未建模的遺物只會記錄與顯示。</p><p>進度只儲存在本瀏覽器。重設只影響當前職業。</p>`)
    case 'reset':if(!confirm('要重設'+labels[s.hero]+'的牌組、遺物與本次選牌嗎？'))return;state=start(s.hero);break
    case 'hero':state=saved[arg]||start(arg);break
    case 'act':s.act=n+1;break
    case 'team':s.team=!!n;break
    case 'offer':case 'addCard':case 'addRelic':return openList(action,n)
    case 'info':return show(relics.get(arg).name,`<p>${relics.get(arg).text}</p>${button('deleteRelic '+arg,'移除此遺物')}`)
    case 'more':return list(n)
    case 'select':
      if(searchMode==='offer')s.offers[slot]={id:arg,plus:false}
      else if(['addRelic','relics'].includes(searchMode)){
        if(!s.relics.includes(arg))s.relics.push(arg)
        toast('已加入 '+relics.get(arg).name)
      }else{
        s.deck.push({id:arg,plus:false})
        toast('已加入 '+cards.get(arg).name)
      }
      if(modal.open)modal.close()
      if(db[page]){
        const filters=['search','pool','type'].map(id=>$('#'+id).value)
        update()
        ;['search','pool','type'].forEach((id,i)=>$('#'+id).value=filters[i])
        return list()
      }
      break
    case 'demo':s.offers=(s.hero==='ironclad'?['TWIN_STRIKE','SHRUG_IT_OFF','INFLAME']:db.cards.filter(c=>c.color===s.hero&&c.rarity==='普通'&&!c.team).slice(0,3).map(c=>c.id)).map(id=>({id,plus:false}));break
    case 'removeOffer':s.offers[n]=null;break
    case 'toggleOffer':s.offers[n].plus=!s.offers[n].plus;break
    case 'take':{
      const item=s.offers[n]
      s.deck.push({id:item.id,plus:item.plus||autoUpgrade(cards.get(item.id),s)})
      toast('已加入 '+cards.get(item.id).name)
      s.offers.fill(null)
      break
    }
    case 'clear':s.offers.fill(null);break
    case 'upgrade':s.deck[n].plus=!s.deck[n].plus;toast('已更新 '+cards.get(s.deck[n].id).name);break
    case 'copy':s.deck.push({...s.deck[n]});break
    case 'delete':s.deck.splice(n,1);break
    case 'deleteRelic':s.relics=s.relics.filter(id=>id!==arg);modal.close();break
    case 'upload':return file.click()
    case 'retry':return runOCR()
    case 'apply':return applyScan()
    default:return
  }
  update()
})
document.addEventListener('input',e=>{
  if(e.target.id==='search')list()
  if(e.target.id==='raw')review()
})
document.addEventListener('change',e=>{
  const {id,value}=e.target
  if(id==='file'&&file.files[0]){showScan(file.files[0]);file.value=''}
  if(['pool','type'].includes(id))list()
  if(id==='style'){state.style=value;update()}
  if(['hp','max'].includes(id)){
    if(value!=='')state[id]=Math.min(999,Math.max(id==='max'?1:0,Math.round(+value)))
    state.hp=Math.min(state.max,state.hp)
    update()
  }
})
document.addEventListener('paste',e=>{
  const image=[...e.clipboardData.files].find(f=>f.type.startsWith('image/'))
  if(image&&!modal.open){e.preventDefault();showScan(image)}
})
document.addEventListener('dragover',e=>{e.preventDefault();$('#drop')?.classList.add('hover')})
document.addEventListener('dragleave',()=>$('#drop')?.classList.remove('hover'))
document.addEventListener('drop',e=>{
  e.preventDefault()
  $('#drop')?.classList.remove('hover')
  if(e.dataTransfer.files[0])showScan(e.dataTransfer.files[0])
})
window.addEventListener('hashchange',()=>{modal.close();render();window.scrollTo(0,0)})
update()
