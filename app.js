import {adventure,bossPanel,allBosses,foePanel,reviewEnemy,guess,goalText} from './scouting.js?v=19'
import {bosses} from './bossGuide.js?v=19'
import {size,tier,mechanics,enemyList,moveAttack} from './foes.js?v=19'
import {saveStore,slots} from './saves.js?v=13'
import {turnDefaults,recommendTurn,simulateTurn} from './turn.js?v=19'
import {routes,builds} from './builds.js?v=8'
import {styles,recordShopCards,recordShopRemoval,recommendRewards,recommendShop,createEngine,canUpgrade,autoUpgrade,describe,cost} from './engine.js?v=19'
import {rewardChoices,normalize,analyze,analyzePages,mergeDeck,marketStock,recognize} from './recognition.js?v=19'
import {icon} from './icons.js?v=16'
const $=q=>document.querySelector(q)
const db=await fetch('./data.json?v=8').then(r=>r.json()).catch(()=>{$('#app').textContent='無法讀取圖鑑，請確認網路後重新整理。'})
const bestiary=await fetch('./monsters.json?v=19').then(r=>r.json()).catch(()=>({monsters:[]}))
const foes=new Map(enemyList(bestiary).sort((a,b)=>a.name.localeCompare(b.name,'zh-Hant')).map(a=>[a.id,a]))
const engine=createEngine(db)
const {cards,relics,potions,start,evaluate}=engine
const heroes=['ironclad','silent','defect','regent','necrobinder','fool']
const labels={...Object.fromEntries(db.heroes.map(h=>[h.id,h.name])),shared:'共用',colorless:'無色',event:'事件',curse:'詛咒',token:'衍生',status:'狀態',quest:'任務'}
const pages={pick:'選牌助手',deck:'我的牌組',duel:'模擬對戰',cards:'卡牌圖鑑',relics:'遺物圖鑑',potions:'藥水圖鑑',monsters:'怪物圖鑑'}
const modal=$('#modal'),file=$('#file')
let saved={},page,searchMode,slot,controller,toastTimer
let saves,activeSlot=1
try{
  saves=saveStore(localStorage,heroes)
  activeSlot=saves.active
  saved=saves.read(activeSlot)||{}
}catch{setTimeout(()=>toast('無法讀取本機存檔，原資料將保留。'),0)}
let state=saved[saved.hero]||start('ironclad')
function toast(text){
  $('#toast').textContent=text
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('#toast').textContent='',3200)
}
function updateSaveButton(){
  const title='存檔 '+activeSlot+(saved.slotName?' · '+saved.slotName:'')
  $('#saveLabel').textContent=title
  $('#saveButton').title=title+' · 管理冒險存檔'
}
function saveError(error){
  const text=error.message?.includes('其他分頁')?error.message:'無法儲存，請確認瀏覽器允許儲存且空間足夠。'
  if(modal.open&&$('#saveStatus'))$('#saveStatus').textContent=text
  else toast(text)
}
function persist(){
  saved.hero=state.hero
  saved[state.hero]=state
  try{
    saves.write(activeSlot,saved)
    return true
  }catch(error){saveError(error);return false}
}
let previews=[]
function manageSaves(message=''){
  const rows=slots.map(id=>{
    const active=id===activeSlot
    let data
    try{data=active?saved:saves.read(id)}catch{
      return `<section class="saveRow"><h3>存檔 ${id}</h3><p class="warn">無法讀取，已保留原資料。</p></section>`
    }
    previews[id]=data
    const run=data?.[data.hero]
    const stamp=data?.updatedAt?new Date(data.updatedAt).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}):''
    return `<section class="saveRow ${active?'activeSave':''}" data-save="${id}">
      <div class="head"><h3>存檔 ${id}</h3>${active?'<strong>使用中</strong>':run?'<small>'+stamp+'</small>':'<small>空白</small>'}</div>
      ${run?`<div class="saveName"><b></b>${button('renameSave '+id,'改名','link','aria-label="重新命名存檔 '+id+'"')}</div>
        <div class="saveRun"><span class="${run.hero}">${icon(run.hero)}</span><div><b>${labels[run.hero]} · 第 ${Number(run.act)} 章</b>
        <small>生命 ${Number(run.hp)}/${Number(run.max)} · ${run.deck.length} 張牌 · ${run.relics.length} 件遺物</small></div></div>`
        :'<p>開始新冒險，或複製目前進度到這裡。</p>'}
      <div class="saveActions">${active?'<small>自動儲存 · '+stamp+'</small>'+button('close','繼續冒險','primary'):
        button('copySave '+id,'複製至此','link','aria-label="複製目前進度至存檔 '+id+'"')+
        (run?button('clearSave '+id,'清空','link','aria-label="清空存檔 '+id+'"'):'')+
        button('loadSave '+id,run?'讀取':'開始新冒險','', 'aria-label="'+(run?'讀取存檔 ':'在存檔開始新冒險 ')+id+'"')}</div>
    </section>`
  })
  show('冒險存檔',`<p>每格獨立保存六個職業的進度。切換後會自動儲存在這個瀏覽器。</p>
    <div class="row"><button data-do="cloud">雲端存檔與備份</button></div><div class="saveGrid">${rows.join('')}</div><p id="saveStatus" role="status"></p>`)
  for(const id of slots){
    const el=$('[data-save="'+id+'"] .saveName b')
    if(el)el.textContent=previews[id].slotName||'未命名的冒險'
  }
  $('#saveStatus').textContent=message
}
function editSaveName(id){
  const row=$('[data-save="'+id+'"] .saveName')
  row.innerHTML='<form class="saveEdit"><input aria-label="存檔名稱" maxlength="20" placeholder="輸入存檔名稱"><button type="submit">確定</button></form>'
  const input=row.querySelector('input')
  input.value=previews[id].slotName||''
  input.focus()
  input.select()
  row.querySelector('form').onsubmit=e=>{
    e.preventDefault()
    const data={...previews[id],slotName:input.value.trim()}
    try{saves.write(id,data)}catch(error){return saveError(error)}
    if(id===activeSlot){saved=data;updateSaveButton()}
    manageSaves('已更新存檔 '+id+' 的名稱。')
  }
}
function changeSave(action,id){
  if(!slots.includes(id)||activeSlot===id)return
  const target=previews[id]
  try{
    if(action==='clearSave'){
      if(!confirm('確定清空存檔 '+id+'？這一格的所有職業進度都會刪除，無法復原。'))return
      saves.write(id,null)
      return manageSaves('已清空存檔 '+id+'。')
    }
    if(action==='copySave'){
      if(target&&!confirm('要將存檔 '+activeSlot+' 的全部職業進度複製到存檔 '+id+' 嗎？將覆蓋存檔 '+id+' 的所有進度。'))return
      saves.write(id,{...saved,slotName:target?.slotName||'存檔 '+activeSlot+' 的副本'})
      return manageSaves('已複製到存檔 '+id+'，仍在使用存檔 '+activeSlot+'。')
    }
    if(!persist())return
    const next=saves.read(id)
    if(Boolean(target)!==Boolean(next))return manageSaves('存檔已變更，請重新選擇。')
    const data=next||{hero:state.hero,[state.hero]:start(state.hero)}
    if(!next)saves.write(id,data)
    saves.activate(id)
    activeSlot=id
    saved=data
    state=data[data.hero]
    undo=null
    pending.clear()
    modal.close()
    if(demoRun)location.hash='pick'
    render()
    toast('已切換至存檔 '+id)
  }catch(error){saveError(error)}
}
function update(keepUndo=false){
  if(!keepUndo)undo=null
  persist()
  render()
}
function show(title,body){
  modal.innerHTML=`<div class="head"><h2 id="title">${title}</h2><button data-do="close" aria-label="關閉">×</button></div>${body}`
  if(!modal.open)modal.showModal()
}
function cleanUp(){
  controller?.abort()
  controller=null
  for(const frame of frames)URL.revokeObjectURL(frame.url)
  frames=[]
  current=scan=checkedScan=null
}
modal.addEventListener('close',()=>{if(!modal.open)cleanUp()})
const button=(action,text,cls='',extra='')=>`<button class="${cls}" data-do="${action}" ${extra}>${text}</button>`
const options=(list,val)=>list.map(k=>`<option value="${k}" ${k===val?'selected':''}>${labels[k]||k}</option>`).join('')
const switcher=(prop,choices,values)=>`<div class="switch">${choices.map((name,i)=>button(prop+' '+i,name,state[prop]===values[i]?'on':'',`aria-pressed="${state[prop]===values[i]}"`)).join('')}</div>`
function sidebar(){
  const s=state
  const choices=builds.filter(b=>b.hero===s.hero)
  const generic=styles[s.hero].filter(k=>!choices.some(b=>b.style===k))
  return `<aside>
    <section class="panel"><div class="head"><h2>${icon('settings')}冒險設定</h2>${button('reset',icon('reset')+' 重設','link')}</div>
    <div class="field">角色職業 <strong class="${s.hero}">${labels[s.hero]}</strong></div>
    <div class="heroes">${heroes.map(h=>button('hero '+h,icon(h),h+(s.hero===h?' chosen':''),`title="${labels[h]}" aria-label="${labels[h]}" aria-pressed="${s.hero===h}"`)).join('')}</div>
    <div class="field routeLabel"><label for="style">流派選擇</label>${button('seeRoute','缺少核心牌 ›','link')}</div>
    <select id="style">${options(['均衡',...generic],s.style)}${choices.map(b=>`<option value="${b.style}" ${s.style===b.style?'selected':''}>${b.tier?b.tier+' · ':''}${b.name}</option>`).join('')}</select>
    <div class="field">目前章節</div>${switcher('act',['第一章','第二章','第三章'],[1,2,3])}
    <div class="field">隊伍模式</div>${switcher('team',['單人','多人協作'],[false,true])}
    ${adventure(s)}
    <div class="field hp"><label for="hp">${icon('heart')} 生命值</label><div><input id="hp" type="number" min="0" max="${s.max}" value="${s.hp}"> / <input aria-label="最大生命值" id="max" type="number" min="1" max="999" value="${s.max}"></div></div>
    <div class="meter"><i style="width:${s.hp/s.max*100}%"></i></div></section>
    <section class="panel inventory"><div class="head"><h2>${icon('deck')}目前牌組 <small>${s.deck.length}</small></h2><a href="#deck">管理 ›</a></div>
    <div class="counts">${['攻擊','技能','能力'].map(t=>t+' '+s.deck.filter(e=>cards.get(e.id).type===t).length).join('　')}</div>
    <div class="head"><h2>${icon('relics')}持有遺物 <small>${s.relics.length}</small></h2>${button('addRelic','＋ 新增','link')}</div>
    ${s.relics.map(id=>button('info '+id,art(relics.get(id))+name(relics.get(id)),'pill')).join('')}</section></aside>`
}
function art(c,large=false){
  if(!c)return ''
  const group=c.type?'cards':potions.get(c.id)===c?'potions':'relics'
  return `<img loading="lazy" decoding="async" class="thumb ${large?'illustration':''}" src="art/${group}/${c.id.toLowerCase()}.webp" alt="${c.name}">`
}
function portrait(c,plus=false){
  return button('zoom '+c.id+' '+Number(plus),art(c),'portrait','aria-label="放大'+name(c,plus)+'卡圖"')
}
function meta(c,plus=false){
  const energy=cost(c,plus)
  return `<small>${[labels[c.color],c.rarity,c.type,c.type&&energy!=null&&energy!==-1?energy+' 費':'',c.stars?'★ '+c.stars:'',c.team?'多人限定':''].filter(Boolean).join(' · ')}</small>`
}
function name(c,plus=false,markup=false){
  const mark=plus?'＋':''
  const cn='（'+c.cn+mark+'）'
  return c.name+mark+(markup?`<span lang="zh-Hans">${cn}</span>`:cn)
}
function reasons(r){return `<div class="reasons">${r.reasons.map(({n,why})=>`<div class="${n<0?'warn':''}">${why}</div>`).join('')}</div>`}
// Three empty slots are shortcuts, not a limit on the number of offers.
function offerSlots(items=[]){
  return Array.from({length:Math.max(3,items.length)},(_,i)=>items[i]??null)
}
function slotView(item,i,advice){
  if(!item)return button('offer '+i,`<i>${icon('plus')}</i>選擇卡牌 ${i+1}`,'empty')
  const r=advice.results.find(r=>r.index===i)
  const {c,plus,score,blocked}=r
  const best=!advice.skip&&advice.results[0]===r
  return `<article class="candidate ${best?'best':''}">
    <div class="head">${state.offers.length>3?`<small>第 ${i+1} 張</small>`:''}<b>${best?'首選 · ':''}${score} 分</b>${button('removeOffer '+i,'×','link',`aria-label="移除第 ${i+1} 張候選牌"`)}</div>
    ${portrait(c,plus)}
    ${button('offer '+i,name(c,plus,true),'cardName','title="更換卡牌"')}${meta(c,plus)}
    ${coreHint(c)}<p>${describe(c,plus)}</p>${reasons(r)}
    ${r.reasons.some(x=>x.why==='目前沒有明顯搭配')?'<strong class="skip">建議本次略過</strong>':''}
    ${canUpgrade(c)&&!autoUpgrade(c,state)?button('toggleOffer '+i,plus?'改為未升級':'標為已升級','link'):''}
    ${blocked?'':button('take '+i,'加入牌組',best?'primary':'')}</article>`
}
function camp(){
  const viable=evaluate(state,true).results.filter(r=>!r.blocked)
  return `<section class="panel"><div class="head"><h2>${icon('camp')}營火升級建議</h2><a href="#deck">檢視牌組 ›</a></div>
  ${state.hp/state.max<=.4?'<p class="warn">生命值偏低，若下一戰有風險，優先考慮休息。</p>':''}
  ${viable.slice(0,3).map(({c,index,reasons},i)=>`<div class="upgrade"><span class="rank">0${i+1}</span>${portrait(c)}
  <div><b>${name(c)}</b><small>${reasons.slice(0,2).map(r=>r.why).join('，')}</small>
  <details><summary>比較效果</summary>${compare(c)}</details></div>
  ${button('upgrade '+index,'升級 ＋')}</div>`).join('')||'<p>目前沒有可升級的卡牌。</p>'}</section>`
}
const captureTips=`<p class="captureTips"><span><kbd>Win</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> 框選截圖</span> <span><kbd>Alt</kbd> + <kbd>PrtSc</kbd> 擷取目前視窗</span></p>`
function uploadPanel(forDeck=false){
  return `<div id="drop" class="${forDeck?'deckUpload':''}">
    <div class="art">${icon('scan')}</div>
    <div><h3>${forDeck?'從遊戲截圖匯入牌組':state.combat?'辨識戰鬥手牌 · 最多 10 張':state.chapter?'辨識章節獎勵 · 保留三列圖示與名稱':state.shopping?'辨識商店商品、售價與金幣':'辨識選牌、商店與冒險狀態'}</h3>
      ${captureTips}
      <p>按 <kbd>Ctrl</kbd> + <kbd>V</kbd> ${forDeck?'可連續貼上多張，也可拖曳或一次選取多張。請保留頂部狀態列。':'直接貼上，或拖曳圖片到這裡。'}</p></div>
    ${button('upload',icon('upload')+(forDeck?'上傳牌組截圖':'上傳截圖'),'primary')}
  </div>`
}
const kindLabel={card:'卡牌',relic:'遺物',potion:'藥水',remove:'移除卡牌'}
const shopModes={shopCard:'card',shopRelic:'relic',shopPotion:'potion'}
const shopData={card:cards,relic:relics,potion:potions}
function stockName(item){
  const obj=shopData[item.kind]?.get(item.id)
  return obj?name(obj):item.kind==='remove'?'移除卡牌':'待確認'+kindLabel[item.kind]
}
function shop(){
  const items=state.stock||[]
  const service=items.find(x=>x.kind==='remove')
  return `<div class="budget"><label>持有金幣 <input type="number" min="0" max="99999" id="gold" placeholder="金額" value="${state.gold??''}"></label>
    <label>藥水空欄 <input type="number" min="0" max="10" id="potionSlots" value="${state.potionSlots??2}"></label></div>
    <div id="shoppingAdvice" aria-live="polite"></div>
    <section class="removalPanel">
      <div class="head"><h3>${icon('scissors')} 刪牌建議</h3>
        ${state.shopRemoval?'':service?`<label>刪牌費 <input type="number" min="0" max="99999" id="removalFee" placeholder="金幣" value="${service.price??''}"></label>`:button('addRemoval','＋ 填寫刪牌費','link')}
      </div>
      <div id="removalAdvice" aria-live="polite"></div>
    </section>
    <div class="divider">商店商品</div>
    <div class="stockActions">${Object.entries(shopModes).map(([mode,kind])=>button(mode,'＋ '+kindLabel[kind])).join('')}
      ${button('addRemoval','＋ 移除卡牌','',service||state.shopRemoval?'disabled':'')}</div>
    ${items.map((item,i)=>{
      const c=shopData[item.kind]?.get(item.id)
      return `<article class="stockRow"><div class="stockTitle">
        ${art(c)}<div>${item.kind==='remove'?'<b>移除卡牌</b>':button('editItem '+i,stockName(item),'itemName','title="更換商品"')}
        ${coreHint(c)}<small>${kindLabel[item.kind]} <span class="priceNote"></span></small></div>
        <input aria-label="${stockName(item)}售價" data-price="${i}" type="number" min="0" max="99999" value="${item.price??''}" placeholder="售價">
        ${button('dropItem '+i,'×','link','aria-label="移除商品"')}</div>
        <div class="reason"></div>${c?`<details><summary>查看效果</summary><p>${describe(c)}</p></details>`:''}</article>`
    }).join('')}
    <p class="shopHint">請填寫折扣後的實際售價。點商品名稱可更換，× 可移除。購買卡牌和刪牌需分別記錄，遺物及藥水請自行更新。</p>`
}
function selectedValues(selector){
  return [...document.querySelectorAll(selector+':checked')].map(el=>el.value)
}
function syncShopping(){
  const submit=$('[data-do="buyCards"]')
  if(!submit)return
  const selected=selectedValues('.shopCheck')
  const toggle=$('[data-do="selectShop"]')
  if(toggle)toggle.textContent=selected.length===document.querySelectorAll('.shopCheck').length?'取消全選':'全選卡牌'
  const total=selected.reduce((n,i)=>n+state.stock[i].price,0)
  submit.disabled=!selected.length
  submit.textContent='加入牌組（'+selected.length+'）'
  $('#chosenTotal').textContent=selected.length?'勾選 '+total+' 金幣 · 加入後剩餘 '+(state.gold-total)+' 金幣':'勾選已購買的卡牌，確認後才扣除本站金幣。'
}
function removalAdvice({cost,picks,rows,removals}){
  const {gold,shopRemoval}=state
  if(shopRemoval)return `<p class="good">已記錄移除 ${name(cards.get(shopRemoval.id))}，花費 ${shopRemoval.fee} 金幣。</p>
    <small>到下一間商店時，貼上新截圖或清空商品即可重新估算。</small>`
  if(!removals.length)return '<p>建議本次略過刪牌。</p><small>沒有合適的移除對象。優先保留核心、已升級與必要的攻防牌，排除永恆牌。</small>'
  const service=rows.find(r=>r.kind==='remove')
  const fee=service?.price
  const included=service&&picks.includes(service.i)
  const affordable=fee!=null&&gold!=null&&fee<=gold
  let status
  if(fee==null)status='請填寫遊戲中的刪牌費，再比較購買與刪牌。'
  else if(gold==null)status='請填寫持有金幣，再比較購買與刪牌。'
  else if(!affordable)status='金幣不足，還差 '+(fee-gold)+' 金幣。'
  else if(included)status='建議刪牌，費用已計入上方推薦。整組買完剩 '+(gold-cost)+' 金幣。'
  else if(gold-cost<fee)status='建議先買'+(picks.some(i=>rows[i].core)?'缺少的核心牌':'推薦商品')+'。買完剩 '+(gold-cost)+' 金幣，刪牌還差 '+(fee-gold+cost)+' 金幣。'
  else status='建議本次略過刪牌，保留金幣。'
  const row=({id,index,copies,why},i)=>{
    const c=cards.get(id)
    return `<div class="removalChoice">${portrait(c)}
      <div><small>${i?'備選 '+i:'優先移除'} · 未升級共 ${copies} 張</small>
      <b>${name(c,false,true)}</b><p>${why}</p></div>
      ${button('recordRemoval '+index,'記錄刪牌',!i&&included?'primary':'',`aria-label="記錄刪除一張${c.name}" ${affordable?'':'disabled'}`)}
    </div>`
  }
  return `<p class="removalVerdict ${included?'good':fee!=null&&gold!=null&&!affordable?'warn':''}">${status}</p>
    ${row(removals[0],0)}
    ${removals.length>1?`<details><summary>查看其他可刪卡牌（${removals.length-1}）</summary>${removals.slice(1).map((r,i)=>row(r,i+1)).join('')}</details>`:''}
    ${affordable?`<small>只刪一張後剩 ${gold-fee} 金幣。請在遊戲中刪牌後再記錄。</small>`:''}`
}
function priceAdvice(){
  const recommendation=recommendShop(state,engine)
  const {cost,picks,rows}=recommendation
  $('#removalAdvice').innerHTML=removalAdvice(recommendation)
  const missing=rows.filter(r=>r.price==null||r.kind!=='remove'&&!state.stock[r.i].id).length
  const gold=state.gold
  const checked=selectedValues('.shopCheck')
  const cardsOnly=picks.filter(i=>state.stock[i].kind==='card').sort((i,j)=>Number(rows[j].core)-Number(rows[i].core))
  const extras=picks.filter(i=>state.stock[i].kind!=='card')
  const plan=cardsOnly.map(i=>{
    const item=state.stock[i],c=cards.get(item.id)
    return `<label class="suggested"><input class="shopCheck" type="checkbox" value="${i}" ${checked.includes(String(i))?'checked':''}>
      ${art(c)}<span>${name(c,autoUpgrade(c,state),true)}${coreHint(c)}</span><b>${item.price} 金幣</b></label>`
  }).join('')
  $('#shoppingAdvice').innerHTML=`<div class="head"><h3>${icon('star')} 商人購買推薦</h3>${cardsOnly.length>1?button('selectShop','全選卡牌','link'):''}</div>
    ${gold==null?'請輸入持有金幣，或貼上含頂部金幣數字的商店截圖。':!rows.length?'請貼上商店截圖，或在下方新增商品並填寫售價。':
    `${plan}
    ${extras.length?'<div class="extras">其他推薦　'+extras.map(i=>(rows[i].kind==='remove'?'移除 '+name(cards.get(state.deck[rows[i].remove].id)):stockName(state.stock[i]))+' · '+state.stock[i].price+' 金幣').join('、')+'</div>':''}
    ${picks.length?'':missing?'暫無可推薦的已知商品':'建議保留金幣'}
    <div class="estimate">整組花費 ${cost} 金幣　剩餘 ${gold-cost} 金幣</div>
    ${cardsOnly.length?`<div class="shopSubmit"><span id="chosenTotal"></span>${button('buyCards','加入牌組','primary','disabled')}</div>`:''}`}
    ${missing?`<small>還有 ${missing} 件商品缺少名稱或售價，未列入計算。</small>`:''}`
  syncShopping()
  document.querySelectorAll('.stockRow').forEach((el,i)=>{
    const r=rows[i],chosen=picks.includes(i)
    el.classList.toggle('best',chosen)
    el.querySelector('.reason').textContent=r.why
    const note=el.querySelector('.priceNote')
    note.textContent=chosen?'· 建議購買':r.blocked?'· 不列入':r.price==null?'· 待補價':gold==null?'':r.price>gold?'· 還差 '+(r.price-gold)+' 金幣':'· 可負擔'
    note.className='priceNote '+(chosen?'good':r.price==null||gold!=null&&r.price>gold?'warn':'')
  })
}
function shopExample(){
  delete state.shopRemoval
  state.gold=109
  state.potionSlots=2
  state.stock=[
    ...['GUIDING_STAR','CRUSH_UNDER','BEGONE','COSMIC_INDIFFERENCE','ORBIT','RESTLESSNESS','THE_GAMBIT'].map((id,i)=>({id,kind:'card',price:[26,52,51,51,72,87,173][i]})),
    ...['GORGET','FENCING_MANUAL','BREAD'].map((id,i)=>({id,kind:'relic',price:[179,178,203][i]})),
    {kind:'relic',price:250},
    ...['ATTACK_POTION','ENERGY_POTION','BOTTLED_POTENTIAL'].map((id,i)=>({id,kind:'potion',price:[50,51,105][i]})),
    {kind:'remove',price:100}
  ]
}
function coreHint(c){
  const {focus}=routes(state)
  return c?.type&&focus.missing.includes(c.id)?'<small class="coreHint">'+focus.name+' · 缺少的核心牌</small>':''
}
function buildPanel(){
  const {focus,chosen,ranked}=routes(state)
  const showCards=(ids,missing)=>ids.map(id=>{
    const c=cards.get(id)
    const offer=page==='pick'&&!state.shopping&&!state.chapter&&!state.combat&&state.offers.some(item=>item?.id===id)
    const sale=page==='pick'&&state.shopping&&state.stock?.some(item=>item.kind==='card'&&item.id===id)
    const mark=missing?`<label><input class="coreCheck" type="checkbox" value="${id}"> ${name(c,false,true)}</label>`:name(c,false,true)
    return `<div>${portrait(c)}<span>${mark}${missing&&offer?'<b>本次可選</b>':missing&&sale?'<b>商人販售</b>':''}</span></div>`
  }).join('')
  return `<section class="panel" id="builds">
    <div class="head"><h2>${icon('star')}流派推薦</h2>${button('track 均衡','自動推薦',state.style==='均衡'?'link good':'link')}</div>
    <p>${ranked[0].owned.length||ranked[0].supportCount?'目前最符合 '+ranked[0].name:'方向尚未確定，先參考'+(focus.tier?' Beta 分級':'本站建議')}。點選流派可追蹤缺牌。</p>
    <div class="routes">${builds.filter(b=>b.hero===state.hero).map(b=>{
      const route=ranked.find(r=>r.style===b.style)
      return button('track '+b.style,`<b class="tier tier${b.tier}">${b.tier||'◇'}</b><span>${b.name}<small>${b.note}</small></span><span class="faces">${b.core.slice(0,3).map(id=>art(cards.get(id))).join('')}</span><small>核心 ${route.owned.length} / ${b.core.length}</small>`,focus===route?'active':'',`aria-pressed="${focus===route}"`)
    }).join('')}</div>
    <h3>${chosen?'追蹤':'推薦'} · ${focus.name} <small>輔助牌 ${focus.supportCount} 種 · 關鍵遺物 ${focus.relicCount} 件</small></h3>
    <h4>缺少的核心牌 · ${focus.missing.length}</h4>
    <div class="coreCards">${showCards(focus.missing,true)||'<span class="good">核心牌已收齊</span>'}</div>
    ${focus.missing.length?`<div class="coreAdd"><small>勾選已取得的牌，補登牌組，不扣金幣。</small>${button('addCores','加入勾選牌','', 'disabled')}</div>`:''}
    ${focus.owned.length?`<h4 class="good">已持有 · ${focus.owned.length}</h4><div class="coreCards">${showCards(focus.owned,false)}</div>`:''}
    <small>依核心牌比例、非起始輔助牌、關鍵遺物與分級自動推薦。重複牌與升級版只計一次。<br>
    ${focus.slug?`Beta 攻略快照　<a href="https://slaythespire2.net/zh-TW/build/${state.hero}?v=beta#build-${focus.slug}" target="_blank" rel="noopener noreferrer">查看流派 ↗</a>`:'本站建議 · 依愚者卡牌效果整理，未分級'}</small>
  </section>`
}
function chapterPanel(){
  const results=recommendRewards(state,engine)
  const best=results.filter(r=>!r.blocked&&r.score===results.find(x=>!x.blocked)?.score)
  return `<div class="divider">第 ${state.act} 章 · 三選一獎勵</div>
    <div class="slots ${results.length?'filled':''}">${[0,1,2].map(i=>{
      const r=results.find(r=>r.index===i)
      if(!r)return button('reward '+i,icon('plus')+'選擇獎勵 '+(i+1),'empty')
      return `<article class="candidate prize ${best.includes(r)?'best':''}">
        <div class="head"><b>${best.includes(r)?'首選 · ':''}${r.score} 分</b>${button('dropReward '+i,'×','link','aria-label="移除候選獎勵"')}</div>
        ${button('reward '+i,art(r.c)+name(r.c,false,true),'cardName','title="更換獎勵"')}
        <p>${r.replace?relics.get(r.replace).name+'。'+relics.get(r.replace).text:r.c.text}</p>${reasons(r)}
        ${r.blocked?'':button('takeReward '+i,r.replace?'替換起始遺物':'選擇此獎勵',best.includes(r)?'primary':'')}</article>`
    }).join('')}</div>
    <div class="verdict">${icon('star')}<b>${results.length<3?'請補齊三個獎勵以完整比較':best.length? (best.length===1?'建議選擇 ':'同分可選 ')+best.map(r=>name(r.c,false,true)).join('、'):'請核對目前持有的遺物'}</b></div>
    <small>選定後只更新遺物。獲得、移除或轉化的卡牌，請用新牌組截圖核對。</small>`
}
function combatPanel(){
  const hand=state.hand||[]
  const existing=new Map(state.deck.map((e,i)=>[e.id+e.plus,i]))
  return `<div class="head"><h3>目前手牌 · ${hand.length} / 10</h3>${button('handCard','＋ 手動加牌','',hand.length>=10?'disabled':'')}</div>
    <details class="quickHand" ${!hand.length?'open':''}><summary>從我的牌組選取手牌</summary>
    <div class="handList">${[...existing.values()].map(i=>{
      const {id,plus}=state.deck[i],c=cards.get(id)
      return button('fromDeck '+i,art(c)+name(c,plus,true),'',hand.length>=10?'disabled':'')
    }).join('')}</div></details>
    <div class="handList">${hand.map(({id,plus,energy},i)=>{
      const c=cards.get(id)
      return `<div class="handSlot">${portrait(c,plus)}<span>${name(c,plus,true)}</span>
       <label>費用 <input data-hand-cost="${i}" type="number" min="0" max="99" placeholder="${cost(c,plus)??'—'}" value="${energy??''}"></label>
       <div class="head">${canUpgrade(c)?button('handPlus '+i,plus?'還原':'升級','link'):''}${button('dropHand '+i,'移除','link')}</div></div>`
    }).join('')}</div>
    <div class="head"><h3>本回合戰況</h3><a href="#simulate/${state.hero}">查看模擬範例 ›</a></div>
    ${foePanel(state,foes)}
    ${turnFields(state)}
    <div id="turnPlan" aria-live="polite"></div><small>${disclaimer}</small>`
}
let demoRun=null,manualOrder=null,frame=null
const samples={
  fool:['HEAVY_SHOT','NOCK','DEFEND_FOOL'],
  ironclad:['STRIKE_IRONCLAD','BASH','DEFEND_IRONCLAD'],
  silent:['STRIKE_SILENT','NEUTRALIZE','DEADLY_POISON','DEFEND_SILENT'],
  defect:['DUALCAST','ZAP','COLD_SNAP','DEFEND_DEFECT'],
  regent:['COMET','VENERATE','STRIKE_REGENT','DEFEND_REGENT'],
  necrobinder:['UNLEASH','BODYGUARD','DEFEND_NECROBINDER']
}
const disclaimer='單一目標、本回合估算。傷害含打在格擋上的部分，敵方生命另計。抽棄牌、特殊條件、敵方能力、隊友及部分遺物效果需自行核對。'
function turnFields(s){
  const values={...turnDefaults(s),...s.turn}
  const fields={energy:'剩餘能量',block:'目前格擋',target:'敵方生命',enemyBlock:'敵方格擋',incoming:'敵方每擊傷害',hits:'攻擊次數',
    ...({regent:{stars:'星辰'},fool:{aim:'瞄準',arrows:'可用箭矢',pierced:'距拔箭還需擊中',stretch:'伸展'},
      defect:{lightning:'閃電球',frost:'冰霜球',focus:'集中',slots:'充能球欄位'},necrobinder:{osty:'奧斯提生命',doom:'敵方惡兆'},
      silent:{poison:'敵方中毒'},ironclad:{strength:'力量',vulnerable:'敵方易傷'}}[s.hero])}
  const more={strength:'力量',dex:'敏捷',vigor:'活力',vulnerable:'敵方易傷',weak:'敵方虛弱',poison:'敵方中毒',doom:'敵方惡兆',
    attacks:'已出攻擊牌數',skills:'已出技能牌數'}
  for(const k in fields)delete more[k]
  const grid=obj=>`<div class="turnFields">${Object.entries(obj).map(([key,label])=>{
    const max=({energy:99,hits:20,lightning:20,frost:20,slots:20,skills:999,attacks:999})[key]||9999
    const min=key==='hits'?1:['dex','strength','focus'].includes(key)?-99:0
    return `<label>${label}<input type="number" min="${min}" max="${max}" data-turn="${key}" value="${Math.max(min,Math.min(max,values[key]))}"></label>`
  }).join('')}</div>`
  return `${grid(fields)}<details class="turnMore"><summary>其他狀態與遺物計數</summary>${grid(more)}
      ${s.hand?.some(c=>c.id==='GRAND_FINALE')?`<label><input type="checkbox" data-turn="emptyDraw" ${values.emptyDraw?'checked':''}> 已確認抽牌堆為空</label>`:''}
    </details>
    <label><input type="checkbox" data-turn="displayedAttack" ${values.displayedAttack?'checked':''}> 每擊傷害採用畫面數值（已計入現有虛弱）</label>
    <small>敵方生命填 0 代表未知。新施加的虛弱會自動減傷。${s.hero==='defect'?'預設先激發閃電，再激發冰霜。':''}</small>`
}
function demo(hero){
  demoRun={...start(hero),hand:samples[hero].map(id=>({id,plus:false})),turn:{target:55,incoming:8}}
  const s=demoRun
  $('h1').textContent='出牌模擬'
  $('#sub').textContent='試排一回合，比較傷害與剩餘生命。範例不會改動你的冒險紀錄。'
  $('#app').innerHTML=`<div class="demoLayout">
    <section class="panel"><div class="head"><h2>${icon('settings')}範例戰況</h2>${button('resetDemo','重設','link')}</div>
      <select id="sampleHero" aria-label="範例職業">${options(heroes,s.hero)}</select>
      <div class="sampleStats">${icon('heart')} 生命 ${s.hp}　${art(relics.get(s.relics[0]))} ${relics.get(s.relics[0]).name}</div>
      ${turnFields(s)}</section>
    <section class="panel"><div class="head"><h2>${icon('deck')}範例手牌</h2>${button('useHand','用我的手牌 ›','link')}</div>
    <div class="sampleCards">${s.hand.map(({id})=>{
      const c=cards.get(id)
      return `<div>${portrait(c)}<b>${name(c,false,true)}</b><small>${cost(c,false)} 費${c.stars?' · '+c.stars+' 星辰':''}</small></div>`
    }).join('')}</div>
    <div id="turnPlan" aria-live="polite"></div><small>${disclaimer}</small></section></div>`
  showTurn()
}
function manualPanel(s,plan,rec){
  const delta=v=>v>0?'+'+v:v<0?'−'+(-v):'相同'
  const order=manualOrder
  const title=i=>name(cards.get(s.hand[i].id),s.hand[i].plus,true)
  return `<div class="manual">
    <div class="head"><small>點牌加入順序，按 ↑ 提前或 × 移除。</small>${button('emptyOrder','清空重排','link')}</div>
    <div class="orderEdit">${order.map((i,j)=>`<div class="${j===plan.steps.length&&plan.problem?'invalid':''}"><b>${j+1}</b><span>${title(i)}</span>
    ${j?button('earlier '+j,'↑','',`aria-label="提前第 ${j+1} 張"`):''}
    ${button('unplay '+j,'×','',`aria-label="移除第 ${j+1} 張"`)}</div>`).join('')}
    ${s.hand.map((e,i)=>order.includes(i)?'':button('play '+i,'＋ <span>'+title(i)+'</span>','addPlay')).join('')}</div>
    ${plan.problem?`<div class="warn">第 ${plan.steps.length+1} 張「${title(plan.problem.index)}」無法打出，${plan.problem.reason}。僅結算前面的牌。</div>`:
      order.length>plan.steps.length?'<small>已擊倒目標，後續手牌不再打出。</small>':''}
    <div class="comparison">與推薦順序相比　傷害 ${delta(plan.damage-rec.damage)}　我方生命 ${delta(plan.outcome.hp-rec.outcome.hp)}</div>
    </div>`
}
function showTurn(){
  const run=demoRun||state,a=foes.get(run.foe?.id)
  const s=a?{...run,mechanics:mechanics(a,run)}:run
  const root=$('#turnPlan')
  if(!s.hand?.length){
    root.innerHTML='<h3>單回合模擬</h3>貼上戰鬥截圖，或從牌組點選這回合抽到的牌。'
    return
  }
  const rec=recommendTurn(s,cards)
  const plan=manualOrder?simulateTurn(s,cards,manualOrder):rec
  const {initial,steps,outcome:o}=plan
  const end=steps.length+1
  const view=frame==null?end:Math.min(frame,end)
  const finished=view===end
  const p=view===0?initial:steps[Math.min(view,steps.length)-1]?.after||initial
  const now=finished?o:p
  const result=o.hp===0?'本回合可能倒下':o.preKill?'敵方行動前擊倒':o.stunned?'擊暈，敵方無法行動':o.doomKill?'敵方行動後惡兆生效':o.enemy===0?'反擊擊倒目標':o.received?'承受 '+o.received+' 點傷害':initial.incoming?'完全擋下攻擊':'未設定敵方攻擊'
  const stage=finished?'回合結算':view===0?'出牌前':'第 '+view+' 張後'
  root.innerHTML=`<div class="planTitle"><h3>${icon('sword')}單回合模擬</h3>
    <div class="switch">${button('autoOrder','推薦順序',!manualOrder?'on':'',`aria-pressed="${!manualOrder}"`)}
    ${button('customOrder','自排順序',manualOrder?'on':'',`aria-pressed="${!!manualOrder}"`)}</div></div>
    ${manualOrder?manualPanel(s,plan,rec):''}
    <div class="stage">
      <div class="head"><b>${stage}</b><div class="playback">
      ${button('stage 0','開頭','',!view?'disabled':'')}
      ${button('stage '+(view-1),'上一步','',!view?'disabled':'')}
      ${button('stage '+(view+1),'下一步','',finished?'disabled':'')}
      ${button('stage '+end,'結算','',finished?'disabled':'')}</div></div>
      <div class="metrics"><b>估計傷害 ${now.damage}</b><b>總格擋 ${now.block}</b><b>剩餘能量 ${p.energy}</b></div>
      <div class="life"><span>我方生命 <b>${initial.hp} → ${now.hp}</b></span>
        <span>敵方生命 <b>${initial.enemy==null?'未知':initial.enemy+' → '+now.enemy}</b></span>
        <span>敵方格擋 <b>${now.enemyBlock}</b></span></div>
      ${finished?goalText(s,a,o):''}
      ${finished?`<div class="resolve"><strong class="${!o.hp?'warn':'good'}">${result}</strong>
      ${o.extraDamage?' · 結算追加傷害 '+o.extraDamage:''}${!o.preKill&&!o.stunned&&initial.incoming?' · 來襲 '+o.incoming+' · 格擋抵消 '+o.blocked+(o.absorbed?' · 奧斯提承受 '+o.absorbed:''):''}
      ${o.selfLoss?' · 出牌失去生命 '+o.selfLoss:''}</div>`:
      `<small>${({fool:'瞄準 '+p.aim+'　可用箭矢 '+p.arrows+'　貫穿 '+p.pierced,regent:'星辰 '+p.stars,necrobinder:'奧斯提 '+p.osty+'　惡兆 '+p.doom,defect:'充能球 '+(p.orbs.replaceAll('L','雷').replaceAll('F','冰')||'無'),silent:'中毒 '+p.poison,ironclad:'力量 '+p.strength})[s.hero]}　敵方易傷 ${p.vulnerable}　虛弱 ${p.weak}</small>`}
    </div>
    ${steps.map(({index,spend,remaining,effects,after},i)=>{
      const e=s.hand[index],c=cards.get(e.id)
      return `<div class="turnStep ${view===i+1?'playing':view<=i?'pending':''}"><b class="rank">${i+1}</b>${portrait(c,e.plus)}<div>
      ${button('stage '+(i+1),name(c,e.plus,true),'stepName')}
      <small>${effects}</small><small>累計傷害 ${after.damage} · 格擋 ${after.block}${after.enemy!=null?' · 敵方剩 '+after.enemy+' 生命':''}</small></div><span>${spend} 費<br>剩 ${remaining}</span></div>`
    }).join('')||`<small>${manualOrder?'選取手牌後開始試算。':'目前建議保留能量，請核對手牌條件和敵人意圖。'}</small>`}
    ${plan.warnings.map(w=>`<small class="warn">${w}</small>`).join('')}`
}
function offerPanel(advice){
  const top=advice.results[0],count=advice.results.length
  const verdict=`<div class="verdict">${icon('star')}${top?`<b>${advice.skip?'建議本次略過':'建議選擇 '+name(top.c,top.plus,true)}</b>${button('clear','略過本次','link')}`:'加入候選牌後，將自動分析搭配與優先順序。'}</div>`
  return `<div class="head offerTools"><h3>${count?'候選卡牌 · '+count+' 張':'手動選牌'}</h3>
    ${button('addOffer',icon('plus')+'新增候選牌')}</div>
    ${count>3?verdict:''}
    <div class="slots offerSlots ${top?'filled':''}">${state.offers.map((item,i)=>slotView(item,i,advice)).join('')}</div>
    ${count>3?'':verdict}`
}
function pick(){
  const advice=evaluate(state)
  const top=advice.results[0]
  return `<section class="panel pick"><div class="head"><h2>${icon('pick')}本次選牌</h2>
    ${state.combat?button('clearHand','清空手牌','link'):state.chapter?(state.rewards?.some(Boolean)?button('clearRewards','清空獎勵','link'):button('demoRewards','載入範例','link')):state.shopping?(state.stock?.length||state.shopRemoval?button('clearShop','清空商品','link'):button('demoShop','載入範例','link')):top?button('clear','清空選項','link'):button('demo','載入範例','link')}</div>
    <div class="switch shopTabs">${['獎勵選牌','商人選購','章節獎勵','出牌順序'].map((t,i)=>{
      const on=(state.shopping?1:state.chapter?2:state.combat?3:0)===i
      return button('shopping '+i,t,on?'on':'',`aria-pressed="${on}"`)
    }).join('')}</div>
    ${uploadPanel()}
    ${state.combat?combatPanel():state.chapter?chapterPanel():state.shopping?shop():offerPanel(advice)}
  </section>${bossPanel(state,engine,foes)}${buildPanel()}${camp()}`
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
  return `${bossPanel(state,engine,foes)}<section class="panel"><div class="head"><h2>${icon('deck')}卡牌 · ${state.deck.length}</h2>${button('addCard','＋ 新增卡牌','primary')}</div>
  ${Array.from(groups.values(),({c,plus,count,i})=>`<div class="row deckCard">${portrait(c,plus)}<div><b>${name(c,plus)} × ${count}</b>${meta(c,plus)}<p>${describe(c,plus)}</p></div>
  <div class="actions">${canUpgrade(c)?button('upgrade '+i,plus?'還原':'升級'):''}${button('copy '+i,'＋','','aria-label="增加一張"')}${button('delete '+i,'−','','aria-label="移除一張"')}</div></div>`).join('')||'<p>尚無卡牌</p>'}</section>
  <section class="panel"><div class="head"><h2>${icon('relics')}持有遺物</h2>${button('addRelic','＋ 新增遺物')}</div>
  ${state.relics.map(id=>`<div class="row">${art(relics.get(id))}<div><b>${name(relics.get(id))}</b><p>${relics.get(id).text}</p></div>${button('deleteRelic '+id,'移除')}</div>`).join('')||'<p>尚無遺物</p>'}</section>${buildPanel()}${camp()}`
}
function render(){
  updateSaveButton()
  page=Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'pick'
  manualOrder=frame=demoRun=null
  const monsterRoute=location.hash.match(/^#monsters(?:\/(elite|boss|normal))?$/)
  if(monsterRoute)page='monsters'
  const sample=location.hash.match(/^#simulate(?:\/([a-z]+))?$/)
  if(sample)page='simulate'
  file.multiple=page==='deck'
  $('nav').innerHTML=Object.entries(pages).map(([id,label])=>`<a class="${id===page?'current':''}" href="#${id}">${icon(id==='duel'?'sword':id)}${label}</a>`).join('')
  document.body.classList.toggle('duelling',page==='duel')
  if(monsterRoute){
    $('h1').textContent=pages.monsters
    $('#sub').textContent='查看怪物的生命值、招式傷害與能力效果。'
    const host=document.createElement('section')
    host.id='bestiary'
    host.textContent='正在讀取怪物圖鑑…'
    $('#app').replaceChildren(host)
    import('./monsters.js?v=19').then(module=>module.mount(host,monsterRoute[1]||'all',show))
      .catch(()=>{host.textContent='怪物圖鑑載入失敗，請重新整理。'})
    return
  }
  if(page==='duel'){
    const host=document.createElement('star-duel')
    $('#app').replaceChildren(host)
    const attacks=state.deck.filter(e=>cards.get(e.id)?.type==='攻擊').length
    import('./duel/view.js?v=15').then(({mount})=>{
      if(host.isConnected)mount(host,attacks,state.deck.length)
    }).catch(()=>{host.textContent='模擬對戰載入失敗，請重新整理。'})
    return
  }
  if(sample)return demo(heroes.includes(sample[1])?sample[1]:'fool')
  $('h1').textContent=pages[page]
  $('#sub').textContent=({pick:'依照你的牌組與冒險狀態，找出適合下一戰的卡牌。',deck:'管理持有卡牌、升級與遺物。每個職業的進度會分開儲存。',cards:'收錄 '+db.cards.length+' 張卡牌，可搜尋效果並比較升級前後的差異。',potions:'收錄 '+db.potions.length+' 種藥水，可搜尋名稱與效果。',relics:'收錄 '+db.relics.length+' 件遺物，可搜尋名稱與效果。'})[page]
  if(db[page]){
    searchMode=page
    $('#app').innerHTML=`<section class="panel">${filters()}</section>`
    list()
  }else $('#app').innerHTML=`${page==='deck'?uploadPanel(true):''}<div class="layout">${sidebar()}<div class="content">${undo?'<div class="notice">已更新冒險紀錄'+button('undo',undo.label||'復原這次匯入','link')+'</div>':''}${page==='pick'?pick():deck()}</div></div>`
  if(page==='pick'&&state.shopping)priceAdvice()
  if(page==='pick'&&state.combat)showTurn()
}
function quantityMode(){return ['addCard','handCard'].includes(searchMode)||searchMode==='offer'&&slot==null}
function batchMode(){return quantityMode()||searchMode==='addRelic'||Object.hasOwn(shopModes,searchMode)}
function batchLabel(n){
  if(searchMode==='offer')return '加入候選（'+n+' 張）'
  return searchMode==='handCard'?'加入手牌（'+n+'）':searchMode==='addCard'?'加入牌組（'+n+' 張）':(searchMode==='addRelic'?'加入遺物':'加入商店')+'（'+n+' 件）'
}
function catalog(){
  if(['shopPotion','potions'].includes(searchMode))return db.potions
  return ['cards','offer','addCard','handCard','shopCard'].includes(searchMode)?db.cards:db.relics
}
function filters(){
  const isCard=catalog()===db.cards
  return `<div class="filters">
  <input id="search" placeholder="搜尋繁簡名稱、英文或效果" aria-label="搜尋">
  <select aria-label="職業篩選" id="pool"><option value="">所有職業</option>${options([...heroes,...(isCard?['colorless','event','token','curse','status','quest']:['shared'])],searchMode==='offer'?state.hero:'')}</select>
  <select aria-label="類型篩選" id="type"><option value="">所有類型</option>${options([...new Set(catalog().map(c=>c.type||c.rarity))])}</select></div>
  <p id="matches"></p><div id="list"></div>${batchMode()&&slot==null?`<div id="batch">
  <label><input id="selectedOnly" type="checkbox"> 只看已選</label>
  ${button('clearBatch','清空','link')}
  ${button('addBatch',batchLabel(0),'primary','disabled aria-live="polite"')}</div>`:''}`
}
const pending=new Map()
function quantityControl(c){
  const qty=pending.get(c.id)||0
  return `<div class="quantity">
    ${button('decrease '+c.id,'−','',`aria-label="減少${c.name}" ${qty?'':'disabled'}`)}
    <b>${qty}</b>
    ${button('increase '+c.id,'＋','',`aria-label="增加${c.name}"`)}
  </div>`
}
function changeQuantity(id,delta,target){
  const qty=quantityMode()?(pending.get(id)||0)+delta:Number(!pending.has(id))
  if(qty>0)pending.set(id,qty)
  else pending.delete(id)
  const total=[...pending.values()].reduce((a,b)=>a+b,0)
  const submit=$('[data-do="addBatch"]')
  submit.textContent=batchLabel(total)
  submit.disabled=!total
  if(qty===0&&$('#selectedOnly').checked)return list()
  const entry=target.closest('.entry')
  entry.classList.toggle('selected',qty>0)
  if(!quantityMode()){
    target.setAttribute('aria-pressed',String(!!qty))
    target.textContent=qty?'✓ 已選':'＋ 選取'
    return
  }
  entry.querySelector('.quantity b').textContent=qty
  entry.querySelector('.quantity button').disabled=!qty
}
function list(limit=36){
  const pool=$('#pool').value,type=$('#type').value,q=normalize($('#search').value)
  const isCard=catalog()===db.cards
  const selectedOnly=$('#selectedOnly')?.checked
  const all=catalog().filter(c=>selectedOnly?pending.has(c.id):(!pool||pool===c.color)&&(!type||type===(c.type||c.rarity))&&
    (!q||normalize([c.name,c.cn,c.en,...(c.aliases||[]),describe(c),c.improved].join(' ')).includes(q))&&
    (searchMode!=='offer'||state.team||!c.team))
  if(limit===36)$('#list').scrollTop=0
  $('#matches').textContent=selectedOnly&&!all.length?'尚未選取，請取消「只看已選」繼續挑選。':all.length?'找到 '+all.length+' 筆':'沒有相符項目，請調整篩選條件。'
  $('#list').innerHTML=all.slice(0,limit).map(c=>{
    const owned=catalog()===db.relics&&state.relics.includes(c.id)
    const chosen=batchMode()&&pending.has(c.id)
    const stocked=shopModes[searchMode]&&state.stock?.some((x,i)=>x.kind===shopModes[searchMode]&&x.id===c.id&&i!==slot)
    const disabled=owned||stocked
    const label=owned?'已持有':stocked?'已列入':slot!=null?'替換':chosen?'✓ 已選':'＋ 選取'
    const action=searchMode==='potions'?'':quantityMode()?quantityControl(c):batchMode()?button((slot!=null?'replaceItem ':'increase ')+c.id,label,'',disabled?'disabled':`aria-pressed="${chosen}"`):button('select '+c.id,owned?'已持有':['reward','offer'].includes(searchMode)?'選擇':isCard?'＋ 牌組':'＋ 遺物','',owned?'disabled':'')
    return `<article class="entry${chosen?' selected':''}">${art(c,isCard&&searchMode==='cards')}<div class="head"><h3 class="${c.color}">${name(c,false,true)}</h3>${action}</div>
      ${meta(c)}<p>${describe(c)}</p>
      ${isCard&&canUpgrade(c)?`<details><summary>升級效果</summary>${meta(c,true)}<p>${describe(c,true)}</p></details>`:''}</article>`
  }).join('')+(all.length>limit?button('more '+(limit+36),'顯示更多','more'):'')
}
function openList(mode,n){
  searchMode=mode;slot=n
  pending.clear()
  show(({handCard:'加入手牌 · 可多選',reward:'選擇章節獎勵',offer:n==null?'新增候選牌 · 可多選':'選擇候選牌',addCard:'新增卡牌 · 可多選',addRelic:'新增遺物 · 可多選',shopCard:'商店卡牌',shopRelic:'商店遺物',shopPotion:'商店藥水'})[mode],filters())
  if(mode==='reward')$('#type').value='遠古遺物'
  list()
  $('#search').focus()
}
let frames=[],current,scan,undo,checkedScan
function showScan(files){
  if(demoRun)return toast('請先按「用我的手牌」，再貼上戰鬥截圖。')
  if(!files.length)return
  if(modal.open){
    if(page==='deck'&&$('#pages'))appendFrames(files)
    return
  }
  cleanUp()
  show('核對截圖',`${page==='deck'?`<div class="scanTools">
    <span>可繼續按 <kbd>Ctrl</kbd> + <kbd>V</kbd> 貼上，或拖入多張</span>
    ${button('upload','＋ 加入截圖')}</div>
    <div class="scanTools"><div id="pages"></div>${button('removeFrame','移除這張','link')}</div>
    <div id="overlap" hidden><label><input type="checkbox" id="sumPages"> 畫面沒有重疊，累加每張圖的牌數</label>
    <p>預設同名、同升級狀態取單張圖的最高張數。冒險狀態以最後辨識到的各欄位為準。</p></div>`:''}
  <img id="preview" alt="本次截圖預覽">
  <div class="filters"><select aria-label="截圖語言" id="lang"><option value="chi_tra+chi_sim">繁簡中文自動辨識</option><option value="chi_tra">繁體中文</option><option value="chi_sim">簡體中文</option><option value="eng">英文</option></select>
  <label><input type="checkbox" id="contrast" checked>強化亮字</label>${button('retry','重新辨識')}</div>
  <select aria-label="截圖用途" id="purpose">
  <option value="auto">自動判斷畫面</option><option value="offer">選牌獎勵</option>
  ${page==='pick'?`<option value="hand" ${state.combat?'selected':''}>戰鬥手牌</option><option value="chapter"  ${state.chapter?'selected':''}>章節獎勵</option><option value="shop" ${state.shopping?'selected':''}>商人選購</option>`:''}
  <option value="merge" ${page==='deck'?'selected':''}>牌組頁面 · 合併可見牌</option>
  <option value="replace">完整牌組 · 取代原有牌組</option>
  <option value="status">只更新冒險狀態</option></select>
  <label id="keepHero" hidden><input type="checkbox" id="keep"> 忽略畫面職業，套用到目前的${labels[state.hero]}</label>
  <p role="status" id="progress"></p>
  <div id="review"></div>
  <details id="edit"><summary>修正辨識文字</summary><p id="artTip" hidden>每行一個牌名，可用 ＋ 表示升級。修改只影響這張截圖的卡牌。${button('restoreArt','還原卡圖辨識','link')}</p><textarea id="raw" aria-label="辨識文字" placeholder="每行一個牌名，+ 表示已升級，例如「打擊 × 5」"></textarea></details>
  <div class="actions">${button('apply','套用辨識結果','primary')}${button('close','取消')}</div>`)
  appendFrames(page==='deck'?files:files.slice(0,1))
}
function appendFrames(files){
  for(const file of files)frames.push({file,url:URL.createObjectURL(file),text:'',done:false})
  selectFrame(frames.at(-1))
  runOCR()
}
function selectFrame(frame){
  current=frame
  $('#preview').src=frame.url
  $('#artTip').hidden=!frame.visual
  $('#edit summary').textContent=frame.visual?'修正這張圖的牌名與升級':'修正辨識文字'
  if(frame.visual){
    const {hits}=analyze(frame.text,frame.hud,db,state.hero,$('#purpose').value==='hand'?'hand':'merge',$('#lang').value,frame.visual)
    $('#raw').value=frame.correction??hits.map(h=>cards.get(h.id).name+(h.plus?'＋':'')).join('\n')
  }else $('#raw').value=frame.text
  $('#raw').disabled=!frame.done
  if(!$('#pages'))return
  const multi=frames.length>1
  $('#overlap').hidden=!multi
  if(!multi)$('#sumPages').checked=false
  for(const option of $('#purpose').options){
    if(!['auto','offer'].includes(option.value))continue
    if(multi&&option.selected)$('#purpose').value='merge'
    option.disabled=multi
  }
  $('#pages').innerHTML=frames.map((f,i)=>button('frame '+i,'第 '+(i+1)+' 張'+(f.error?' ⚠':f.done?' ✓':' …'),f===frame?'on':'',`aria-pressed="${f===frame}"`)).join('')
}
function removeFrame(){
  if(frames.length===1)return modal.close()
  const index=frames.indexOf(current)
  if(!current.done){controller?.abort();controller=null}
  URL.revokeObjectURL(current.url)
  frames.splice(index,1)
  selectFrame(frames[Math.min(index,frames.length-1)])
  runOCR()
}
function retry(all=false){
  controller?.abort()
  controller=null
  for(const frame of all?frames:[current])Object.assign(frame,{done:false,edited:false,text:'',enemies:null,enemyIndex:null,hud:null,market:null,prizes:null,visual:null,correction:null,ocrFailed:false,error:null})
  selectFrame(current)
  runOCR()
}
async function runOCR(){
  if(controller)return
  controller=new AbortController()
  const {signal}=controller
  $('#review').innerHTML=''
  $('[data-do="apply"]').disabled=true
  while(frames.some(f=>!f.done)){
    const frame=frames.find(f=>!f.done)
    const message=text=>{
      if(!signal.aborted)$('#progress').textContent='第 '+(frames.indexOf(frame)+1)+' / '+frames.length+' 張 · '+text
    }
    message('正在讀取截圖…')
    try{
      frame.handMode=$('#purpose').value==='hand'
      const value=await recognize(frame.file,$('#lang').value,message,signal,$('#contrast').checked,frame.handMode,page==='pick'&&$('#purpose').value==='auto')
      if(signal.aborted)return
      if(value.combatDetected&&$('#purpose').value==='auto'){
        frame.handMode=true
        $('#purpose').value='hand'
      }
      Object.assign(frame,value)
    }catch(e){
      if(signal.aborted)return
      frame.error=e.message?.startsWith('請')?e.message:'辨識失敗，請換張清晰截圖再試，或展開修正辨識文字。'
    }
    frame.done=true
    selectFrame(current)
  }
  controller=null
  const failures=frames.filter(f=>f.error)
  $('#progress').textContent=failures.length?'有 '+failures.length+' 張未完成。'+failures[0].error:'已完成 '+frames.length+' 張辨識。請核對已勾選的項目。'
  review()
}
function scanName(h){
  return name(cards.get(h.id),h.plus)+(h.count>1?' × '+h.count:'')+(h.uncertain?'（待確認）':'')
}
function scannedCard(h,i,on,hand){
  const c=cards.get(h.id)
  return `<div class="checkCard">
    <label><input type="checkbox" name="card${i}" ${on?'checked':''}>${art(c)}
      ${hand?`<small>第 ${i+1} 張</small>`:''}<b id="scanName${i}">${scanName(h)}</b></label>
    ${canUpgrade(c)?button('flipScan '+i,h.plus?'還原':'標為已升級','link'):''}</div>`
}
function scanRun(){
  const s=saved[scan.hero]||start(scan.hero)
  return {...s,act:scan.act??s.act,team:scan.team??s.team,boss:current.hud?.boss||s.boss}
}
function enemyReview(){
  const enemies=current.enemies||[]
  if(!enemies.length)return '<p>未讀到敵方血條，保留原戰況。完整截圖請包含敵人上方的攻擊圖示及下方血條。</p>'
  const index=current.enemyIndex??(enemies.length===1?0:-1)
  const enemy=enemies[index]
  const choose=enemies.length>1?`<label>模擬目標（由左至右）<select id="enemySelect">
    <option value="-1">請選擇一名敵人</option>
    ${enemies.map((e,i)=>`<option value="${i}" ${index===i?'selected':''}>第 ${i+1} 名 · 生命 ${e.target}/${e.max} · ${e.incoming!=null?'攻擊 '+e.incoming+' × '+e.hits:'攻擊待確認'}</option>`).join('')}</select></label>`:''
  if(!enemy)return choose
  return choose+reviewEnemy(enemy,scanRun(),foes)+`<div class="enemyLine"><label><input type="checkbox" name="enemy" ${enemy.enabled===false?'':'checked'}> 套用敵方戰況 · 生命 ${enemy.target}/${enemy.max}</label>
    <img src="${enemy.preview}" alt="敵方血條與意圖數字"></div>
    <div class="turnFields">
      ${[['target','敵方生命',9999],['incoming','每擊傷害',9999],['hits','攻擊次數',20]].map(([key,label,max])=>
        `<label>${label}<input type="number" data-enemy="${key}" min="${key==='hits'?1:0}" max="${max}" placeholder="待確認" value="${enemy.edits?.[key]??enemy[key]??(key==='hits'?1:'')}"></label>`).join('')}
    </div>
    <small>${enemy.incoming==null?'未讀到攻擊數字，留空會清除上回合的攻擊。':'請核對每擊傷害及次數。'}若敵人已有虛弱，請在「其他狀態與遺物計數」確認剩餘層數。</small>`
}
function review(){
  if(controller)return
  $('#keepHero').hidden=!frames.some(f=>f.hud?.hero&&f.hud.hero!==state.hero)
  const market=current.market
  const raw=current.text
  const purpose=$('#purpose').value
  const merchant=purpose==='shop'||purpose==='auto'&&page==='pick'&&(market?.slots?.length||/^(商人|商店|merchant|shop)$/im.test(raw))
  const prizes=page==='pick'?rewardChoices(raw,current.edited?null:current.prizes,db,state.hero):[]
  const chapter=purpose==='chapter'||purpose==='auto'&&!merchant&&prizes.filter(Boolean).length>=2
  scan=analyzePages(frames,db,state.hero,merchant||chapter?'status':purpose,$('#lang').value,$('#keep').checked,$('#sumPages')?.checked)
  $('[data-do="apply"]').disabled=!!scan.conflict
  if(scan.conflict){
    $('#review').innerHTML='<p class="warn">截圖中出現不同職業。請移除不相符的圖片，或確認後勾選「忽略畫面職業」。</p>'
    return
  }
  if(chapter){
    scan.mode='chapter'
    scan.found=current.hud?.relics||[]
    scan.prizes=prizes
  }
  if(merchant){
    scan.mode='shop'
    scan.found=current.hud?.relics||[]
    scan.gold=market?.gold??raw.match(/(?:金幣|金币|gold)\s*[：:]?\s*(\d{1,5})/i)?.[1]
    scan.stock=marketStock(market,raw,db,scan.hero,$('#lang').value)
  }
  const {hero,hits,hp,act,team,found,mode}=scan
  $('#preview').classList.toggle('handPreview',mode==='hand'&&current.visual?.aspect<2.6&&current.visual.handArt?.some(h=>h.y>.75))
  const visual=frames.some(f=>f.visual&&f.correction==null)
  const partial=frames.some(f=>f.ocrFailed)
  const target=saved[hero]||start(hero)
  const check=(k,text,on=true)=>`<label><input type="checkbox" name="${k}" ${on?'checked':''}> ${text}</label>`
  const groups=[]
  for(const hit of merchant||chapter?[]:hits){
    const group=mode==='offer'||mode==='hand'?null:groups.find(g=>g.id===hit.id&&g.plus===hit.plus&&g.uncertain===hit.uncertain)
    if(group)group.count++
    else groups.push({...hit,count:1})
  }
  checkedScan=groups
  const summary={hand:'戰鬥手牌 · '+hits.length+' / 10 張 · 只更新本回合',chapter:'章節獎勵 · 只匯入候選項目',shop:'商人選購 · 核對後取代商品清單',merge:'合併牌組 · 按可見張數補入，保留其他牌',replace:'取代牌組 · 未勾選的牌會移除',offer:'選牌獎勵 · 勾選要一起比較的候選牌',status:'只更新狀態 · 保留牌組與候選牌'}
  const mapBoss=bosses.find(b=>b.id===current.hud?.boss&&b.act===act)
  const fields=[
    mapBoss?check('boss','首領 · '+mapBoss.name):'',
    hp?check('life','生命值 '+hp.join('/')):'',
    act?check('chapter','第 '+act+' 章'):'',
    team!=null?check('team',team?'多人協作':'單人'):''
  ]
  $('#review').innerHTML=`<h3>${labels[hero]} · ${summary[mode]}</h3>
    ${hero!==state.hero?'<p class="warn">將切換到辨識出的職業，保留目前職業的紀錄。</p>':''}
    <div class="scanGrid">${fields.join('')}</div>
    ${mode==='hand'?'<div id="enemyReview">'+enemyReview()+'</div>':''}
    ${found.length?'<b>遺物</b><div class="scanGrid">'+found.map((h,i)=>target.relics.includes(h.id)?`<small>${name(relics.get(h.id))}（已持有）</small>`:check('relic'+i,name(relics.get(h.id))+(h.uncertain?'（待確認）':''),!h.uncertain)).join('')+'</div>':''}
    ${chapter?`<p>核對三個候選獎勵。未辨識的項目可在套用後手動補上，選定前不會加入持有遺物。</p>
      ${[0,1,2].map(i=>{
        const h=prizes[i],r=h&&relics.get(h.id)
        return '<div class="scanPrice">'+(r?art(r)+check('prize'+i,name(r)+(h.uncertain?'（待確認）':''),!h.uncertain):'第 '+(i+1)+' 項待補')+'</div>'
      }).join('')}`:''}
    ${merchant?`<label>持有金幣 <input id="scanGold" type="number" min="0" max="99999" placeholder="待補" value="${scan.gold??''}"></label>
      <p>請核對售價。套用後可點商品名稱修正，缺少名稱或售價的商品不計入推薦。</p>
      ${scan.stock.map((item,i)=>`<label class="scanPrice">${art(shopData[item.kind]?.get(item.id))}<span>${stockName(item)}</span><input type="number" min="0" max="99999" data-scan-price="${i}" value="${item.price??''}" placeholder="待補價"></label>`).join('')}
      ${!scan.stock.length?'<p>未辨識到商品。可在下方修正文字，每行輸入「商品名稱 售價」，或套用後手動新增。</p>':''}`:''}
    ${mode==='hand'?'<small>依畫面從左到右核對，同名牌分開計算。若有遺漏，可在下方修正牌名，每行一張。</small>':''}
    ${partial?'<p class="warn">文字辨識未完成，已保留圖片比對結果。請核對名稱和冒險狀態。</p>':''}
    ${mode==='status'||merchant||chapter?'':`<b>辨識到 ${hits.length} 張牌</b>${visual?' · 已比對卡圖':''}<div class="scanGrid scanCards${mode==='hand'?' handScan':''}">${groups.map((h,i)=>scannedCard(h,i,!h.uncertain,mode==='hand')).join('')}</div>`}
    ${!merchant&&!chapter&&!hits.length&&!found.length&&!hp&&!act&&team==null?'<p>尚未找到可套用的資訊。請保留頂部狀態列，或展開修正辨識文字。</p>':''}`
}
function applyScan(){
  const {mode,hp,act,team,found,hero}=scan
  const checked=new Set([...document.querySelectorAll('#review input:checked')].map(el=>el.name))
  const selected=checkedScan.flatMap(({id,plus,count},i)=>checked.has('card'+i)?Array.from({length:count},()=>({id,plus})):[])
  if(mode==='hand'&&selected.length>10){$('#progress').textContent='戰鬥手牌最多 10 張，請核對勾選項目。';return}
  if(mode!=='shop'&&!checked.size&&hero===state.hero){
    $('#progress').textContent='請勾選要套用的項目。'
    return
  }
  const target=saved[hero]||start(hero)
  if(selected.length&&mode==='replace'&&!confirm('要將 '+target.deck.length+' 張原有牌組換成已勾選的 '+selected.length+' 張牌嗎？未顯示的牌將移除。'))return
  undo={previous:state.hero,hero,before:structuredClone(target)}
  state=target
  if(['offer','shop','chapter','hand'].includes(mode))state.combat=mode==='hand'
  if(mode==='hand'){
    state.chapter=state.shopping=false
    if(selected.length)state.hand=selected
    if(checked.has('enemy')){
      const enemy=current.enemies[current.enemyIndex??0]
      const {id,move}=guess({...enemy,chosen:$('#scanFoe').value},scanRun(),foes)
      const same=id&&id===state.foe?.id
      state.turn??={}
      if(!same)state.turn.enemyBlock=0
      state.foe=id?{...(same?state.foe:{}),id,move}:null
      if(id==='CEREMONIAL_BEAST')state.foe.active=move===1
      for(const el of document.querySelectorAll('#review [data-enemy]')){
        state.turn[el.dataset.enemy]=Math.min(+el.max,Math.max(+el.min,Math.floor(+el.value)))
      }
      state.turn.displayedAttack=true
    }
  }
  if(mode==='chapter'){
    state.shopping=false
    state.chapter=true
    state.rewards=scan.prizes.map((row,i)=>checked.has('prize'+i)?row.id:null)
  }
  if(['shop','offer'].includes(mode))state.chapter=false
  if(mode==='shop'){
    const amount=el=>el.value===''?null:Math.min(99999,Math.max(0,Math.floor(+el.value)))
    state.shopping=true
    delete state.shopRemoval
    state.gold=amount($('#scanGold'))
    state.stock=scan.stock.map((item,i)=>({...item,price:amount($('[data-scan-price="'+i+'"]'))}))
  }
  if(mode==='offer')state.shopping=false
  if(selected.length){
    if(mode==='offer')state.offers=offerSlots(selected)
    if(mode==='merge')state.deck=mergeDeck(state.deck,selected)
    if(mode==='replace')state.deck=selected
  }
  if(checked.has('life'))[state.hp,state.max]=hp
  if(checked.has('chapter')&&state.act!==act){state.act=act;delete state.boss}
  if(checked.has('boss')&&bosses.some(b=>b.act===state.act&&b.id===current.hud?.boss))state.boss=current.hud.boss
  if(checked.has('team'))state.team=team
  found.forEach(({id},i)=>{if(checked.has('relic'+i)&&!state.relics.includes(id))state.relics.push(id)})
  modal.close()
  const destination=['merge','replace'].includes(mode)?'deck':'pick'
  if(page!==destination)location.hash=destination
  update(true)
}
document.addEventListener('click',e=>{
  const target=e.target.closest('[data-do]')
  if(!target)return
  const [action,arg]=target.dataset.do.split(' '),n=Number(arg)
  const s=state
  switch(action){
    case 'close':return modal.close()
    case 'cloud':
      import('./cloud.js?v=15').then(({openCloud})=>{
        if(modal.open&&$('#saveStatus'))openCloud(modal,show,db)
      }).catch(()=>saveError(Error('載入備份功能失敗')))
      return
    case 'saves':
      if(!persist())return
      return manageSaves()
    case 'renameSave':return editSaveName(n)
    case 'copySave':case 'clearSave':case 'loadSave':return changeSave(action,n)
    case 'zoom':{
      const c=cards.get(arg),plus=target.dataset.do.endsWith(' 1')
      return show(name(c,plus),`<div class="expandedCard">${art(c)}${meta(c,plus)}<p>${describe(c,plus)}</p>
        ${canUpgrade(c)?`<details><summary>比較升級效果</summary>${compare(c)}</details>`:''}</div>`)
    }
    case 'help':return show('使用說明',`<h3>首領與戰鬥目標</h3><p>先選章節、首領、晉階和人數。首領目標會調整選牌與購物評分，可在「首領備戰」比較所有首領。貼上完整戰鬥截圖後請核對怪物、意圖和剩餘能力。選擇目前招式可看下一招，「帶入基礎意圖」會取代目前的攻擊數字。</p><h3>選牌與升級</h3><p>先選職業與流派，在「我的牌組」調整卡牌和遺物。拖入選牌截圖，或手動選牌。有四張以上時，按「新增候選牌」可一次多選，新增的牌會一起評分。點候選牌名稱可更換。營火升級與加入牌組都只會更新本站紀錄。</p><h3>商人刪牌</h3><p>先核對刪牌費和持有金幣，在「刪牌建議」查看首選與備選。在遊戲移除一張牌後，按「記錄刪牌」更新本站的牌組和金幣。</p><h3>截圖辨識</h3>${captureTips}<p>回到助手按 Ctrl + V 貼上截圖。預設同時辨識繁簡中文，也可以指定簡體、繁體或英文。卡名格式為繁體（簡體）。請保留清晰的牌名，避開提示框。圖片只在本機處理。若結果不完整，可裁切牌名、切換語言或取消強化亮字。保留左上角愛心與遺物列可辨識血量和遺物，章節首領與晉階火焰可用來判斷章節和隊伍。沒有線索的欄位會保留原值。在「我的牌組」按 Ctrl + V 連續貼上多張牌組截圖。預設同名牌取可見的最高張數，畫面沒有重疊時可勾選累加。</p><h3>模擬對戰</h3><p>《星火渡口》有三章和十階難度。可依助手的攻擊牌比例產生原創牌組。模擬進度獨立儲存，切換分頁後可繼續。</p><h3>出牌模擬</h3><p>在「本次選牌」切換到「出牌順序」，貼入完整戰鬥截圖可辨識敵方生命與攻擊意圖。只裁切下方整排手牌時保留原戰況，最多 10 張。同分時優先打出零費虛弱牌。核對時每張同名牌可以分別勾選。核對能量、敵方生命、格擋、每擊傷害與次數。點擊牌名查看該步結果，或切換到「自排順序」比較。範例不會改動你的冒險紀錄。</p><h3>評分方式</h3><p>以 40 分為起點，加減流派、牌組攻防與重複度、特定遺物、血量、章節和多人效果。分數用來比較候選牌，並非勝率。低於 ${evaluate(s).threshold} 分時建議略過，牌組越厚門檻越高。未建模的遺物只會記錄與顯示。</p><p>點頁首「存檔」可切換四個冒險存檔、改名或複製進度。各格的六個職業分開記錄，重設只影響目前存檔的當前職業。進度會自動儲存在本瀏覽器。選「雲端存檔與備份」可以下載存檔或挑選要還原的進度。</p>`)
    case 'reset':if(!confirm('要重設存檔 '+activeSlot+' 中'+labels[s.hero]+'的牌組、遺物與本次選牌嗎？'))return;state=start(s.hero);break
    case 'hero':state=saved[arg]||start(arg);break
    case 'act':if(s.act!==n+1)delete s.boss;s.act=n+1;break
    case 'allBosses':return show('全首領牌組分析',allBosses(s,engine,foes))
    case 'prepareBoss':{
      const b=bosses.find(x=>x.id===arg)
      if(!b)return
      s.act=b.act;s.boss=b.id;modal.close();break
    }
    case 'seeEnemy':{
      const a=foes.get(arg)
      if(a)import('./monsters.js?v=19').then(module=>module.quickSheet(a,bestiary,size(s),tier(s),show))
      return
    }
    case 'chooseEnemy':
      current.enemies[current.enemyIndex??0].chosen=arg
      $('#enemyReview').innerHTML=enemyReview()
      return
    case 'useIntent':{
      const m=foes.get(s.foe.id)?.moves[s.foe.move]
      if(!m)return
      Object.assign(s.turn??={},moveAttack(m,s),{displayedAttack:false})
      break
    }
    case 'team':s.team=!!n;break
    case 'seeRoute':return $('#builds').scrollIntoView({behavior:'smooth'})
    case 'track':s.style=arg;update();return $('#builds').scrollIntoView({block:'nearest'})
    case 'shopping':s.shopping=n===1;s.chapter=n===2;s.combat=n===3;break
    case 'handCard':return openList('handCard')
    case 'fromDeck':
      if((s.hand?.length||0)<10)(s.hand??=[]).push({...s.deck[n]})
      break
    case 'resetDemo':return render()
    case 'useHand':
      s.shopping=s.chapter=false
      s.combat=true
      persist()
      location.hash='pick'
      return
    case 'stage':
      frame=n
      return showTurn()
    case 'autoOrder':case 'customOrder':case 'emptyOrder':case 'earlier':case 'unplay':case 'play':
      if(action==='autoOrder')manualOrder=null
      if(action==='customOrder')manualOrder??=(demoRun||s).hand.map((_,i)=>i)
      if(action==='emptyOrder')manualOrder=[]
      if(action==='earlier')manualOrder.splice(n-1,0,manualOrder.splice(n,1)[0])
      if(action==='unplay')manualOrder.splice(n,1)
      if(action==='play')manualOrder.push(n)
      frame=null
      return showTurn()
    case 'clearHand':s.hand=[];s.turn={};delete s.foe;break
    case 'dropHand':s.hand.splice(n,1);break
    case 'handPlus':s.hand[n].plus=!s.hand[n].plus;delete s.hand[n].energy;break
    case 'demoRewards':s.rewards=['GLASS_EYE','RADIANT_PEARL','TOUCH_OF_OROBAS'];break
    case 'clearRewards':s.rewards=[];break
    case 'reward':return openList(action,n)
    case 'dropReward':s.rewards[n]=null;break
    case 'takeReward':{
      const r=recommendRewards(s,engine).find(r=>r.index===n)
      if(!r||r.blocked)return
      if(r.replace)s.relics=s.relics.map(id=>id===r.replace?r.receive:id)
      else s.relics.push(r.receive)
      s.rewards=[]
      toast('已記錄 '+name(relics.get(r.receive)))
      break
    }
    case 'selectShop':{
      const all=[...document.querySelectorAll('.shopCheck')]
      const on=all.some(el=>!el.checked)
      for(const el of all)el.checked=on
      return syncShopping()
    }
    case 'buyCards':{
      const next=recordShopCards(s,engine,selectedValues('.shopCheck').map(Number))
      if(!next)return
      undo={hero:s.hero,previous:s.hero,before:s,label:'復原購買'}
      state=next
      toast('已加入 '+(next.deck.length-s.deck.length)+' 張牌，扣除 '+(s.gold-next.gold)+' 金幣')
      return update(true)
    }
    case 'addCores':{
      const {focus}=routes(s)
      const ids=selectedValues('.coreCheck').filter(id=>focus.missing.includes(id))
      if(!ids.length)return
      undo={hero:s.hero,previous:s.hero,before:structuredClone(s),label:'復原補登'}
      for(const id of ids)s.deck.push({id,plus:false})
      toast('已補登 '+ids.length+' 張核心牌')
      return update(true)
    }
    case 'demoShop':shopExample();break
    case 'clearShop':s.stock=[];delete s.shopRemoval;break
    case 'addRemoval':
      if(s.shopRemoval||s.stock?.some(x=>x.kind==='remove'))return
      s.stock??=[]
      s.stock.push({kind:'remove',price:null})
      update()
      return $('#removalFee').focus()
    case 'recordRemoval':{
      const next=recordShopRemoval(s,engine,n)
      if(!next)return toast('請重新核對刪牌費、金幣與牌組。')
      const {id,fee}=next.shopRemoval
      if(!confirm('已在遊戲中刪除一張未升級的「'+name(cards.get(id))+'」嗎？確認後會從目前存檔移除這張牌，扣除 '+fee+' 金幣，剩餘 '+next.gold+' 金幣。'))return
      undo={hero:s.hero,previous:s.hero,before:s,label:'復原刪牌'}
      state=next
      return update(true)
    }
    case 'dropItem':s.stock.splice(n,1);break
    case 'editItem':return openList(Object.keys(shopModes).find(k=>shopModes[k]===s.stock[n].kind),n)
    case 'replaceItem':s.stock[slot].id=arg;modal.close();break
    case 'shopCard':case 'shopRelic':case 'shopPotion':case 'addCard':case 'addRelic':return openList(action)
    case 'addOffer':return openList('offer')
    case 'offer':return openList(action,n)
    case 'info':return show(name(relics.get(arg)),`${art(relics.get(arg))}<p>${relics.get(arg).text}</p>${button('deleteRelic '+arg,'移除此遺物')}`)
    case 'more':return list(n)
    case 'increase':case 'decrease':return changeQuantity(arg,action==='increase'?1:-1,target)
    case 'clearBatch':
      pending.clear()
      $('#batch .primary').textContent=batchLabel(0)
      $('#batch .primary').disabled=true
      if($('#selectedOnly').checked)return $('#selectedOnly').click()
      return list()
    case 'addBatch':{
      if(searchMode==='offer'){
        let next=0
        for(const [id,qty] of pending){
          for(let i=0;i<qty;i++){
            while(s.offers[next])next++
            s.offers[next++]={id,plus:false}
          }
        }
      }else if(searchMode==='handCard'){
        const added=[...pending].flatMap(([id,qty])=>Array.from({length:qty},()=>({id,plus:false})))
        if((s.hand?.length||0)+added.length>10)return $('#matches').textContent='手牌最多 10 張，請減少所選張數。'
        ;(s.hand??=[]).push(...added)
      }else if(searchMode==='addRelic'){
        for(const id of pending.keys())if(!s.relics.includes(id))s.relics.push(id)
        toast('已加入 '+pending.size+' 件遺物')
      }else if(shopModes[searchMode]){
        for(const id of pending.keys())(s.stock??=[]).push({kind:shopModes[searchMode],id,price:null})
      }else{
      const before=s.deck.length
      for(const [id,qty] of pending){
        for(let i=0;i<qty;i++)s.deck.push({id,plus:false})
      }
      toast('已加入 '+pending.size+' 種卡牌，共 '+(s.deck.length-before)+' 張')
      }
      pending.clear()
      modal.close()
      break
    }
    case 'select':
      if(searchMode==='reward'){
        if(s.rewards?.includes(arg))return toast('已列入候選獎勵')
        ;(s.rewards??=[])[slot]=arg
      }else if(searchMode==='offer')s.offers[slot]={id:arg,plus:false}
      else if(['addRelic','relics'].includes(searchMode)){
        if(!s.relics.includes(arg))s.relics.push(arg)
        toast('已加入 '+name(relics.get(arg)))
      }else{
        s.deck.push({id:arg,plus:false})
        toast('已加入 '+name(cards.get(arg)))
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
    case 'removeOffer':
      if(s.offers.length>3)s.offers.splice(n,1)
      else s.offers[n]=null
      break
    case 'toggleOffer':s.offers[n].plus=!s.offers[n].plus;break
    case 'take':{
      const item=s.offers[n]
      s.deck.push({id:item.id,plus:item.plus||autoUpgrade(cards.get(item.id),s)})
      toast('已加入 '+name(cards.get(item.id),s.deck.at(-1).plus))
      s.offers=offerSlots()
      break
    }
    case 'clear':s.offers=offerSlots();break
    case 'upgrade':s.deck[n].plus=!s.deck[n].plus;toast('已更新 '+name(cards.get(s.deck[n].id),s.deck[n].plus));break
    case 'copy':s.deck.push({...s.deck[n]});break
    case 'delete':s.deck.splice(n,1);break
    case 'deleteRelic':s.relics=s.relics.filter(id=>id!==arg);modal.close();break
    case 'upload':return file.click()
    case 'undo':
      saved[undo.hero]=undo.before
      state=saved[undo.previous]
      break
    case 'retry':return retry()
    case 'frame':return selectFrame(frames[n])
    case 'restoreArt':current.correction=null;selectFrame(current);return review()
    case 'flipScan':{
      const hit=checkedScan[n]
      hit.plus=!hit.plus
      $('#scanName'+n).textContent=scanName(hit)
      target.textContent=hit.plus?'還原':'標為已升級'
      return
    }
    case 'removeFrame':return removeFrame()
    case 'apply':return applyScan()
    default:return
  }
  update()
})
document.addEventListener('input',e=>{
  const el=e.target
  if(el.matches('[data-enemy],[name="enemy"]')){
    const enemy=current.enemies[current.enemyIndex??0]
    if(el.name==='enemy')enemy.enabled=el.checked
    else (enemy.edits??={})[el.dataset.enemy]=el.value
    return
  }
  if(el.matches('[data-counter]')&&state.foe){
    state.foe[el.dataset.counter]=Math.min(9999,Math.max(0,Math.floor(+el.value)))
    frame=null;persist();return showTurn()
  }
  if(el.matches('[data-turn],[data-hand-cost]')){
    const run=demoRun||state
    const value=el.type==='checkbox'?el.checked:Math.min(+el.max,Math.max(+el.min,Math.floor(+el.value)))
    if(el.type!=='checkbox'&&el.value!==''&&value!==+el.value)el.value=value
    if(el.hasAttribute('data-turn'))(run.turn??={})[el.dataset.turn]=value
    else if(el.value==='')delete state.hand[+el.dataset.handCost].energy
    else state.hand[+el.dataset.handCost].energy=value
    if(!demoRun)persist()
    frame=null
    return showTurn()
  }
  if(['gold','potionSlots','removalFee'].includes(el.id)||el.hasAttribute('data-price')){
    if(undo){undo=null;$('.notice')?.remove()}
    const value=el.value===''?null:Math.min(+el.max,Math.max(0,Math.floor(+el.value)))
    if(value!=null&&value!==+el.value)el.value=value
    if(el.id==='gold'||el.id==='potionSlots')state[el.id]=value
    else{
      const i=el.id==='removalFee'?state.stock.findIndex(x=>x.kind==='remove'):+el.dataset.price
      state.stock[i].price=value
      if(state.stock[i].kind==='remove'){
        const other=el.id==='removalFee'?$('[data-price="'+i+'"]'):$('#removalFee')
        if(other)other.value=value??''
      }
    }
    persist()
    priceAdvice()
  }
  if(e.target.id==='search')list()
  if(e.target.id==='raw'){
    if(current.visual)current.correction=e.target.value
    else {current.text=e.target.value;current.edited=true}
    review()
  }
})
document.addEventListener('change',e=>{
  const {id,value}=e.target
  if(e.target.type==='number'&&e.target.hasAttribute('data-turn')&&value==='')e.target.value=(demoRun||state).turn[e.target.dataset.turn]
  if(id==='scanFoe'){
    current.enemies[current.enemyIndex??0].chosen=value
    $('#enemyReview').innerHTML=enemyReview()
    return
  }
  if(id==='bossTarget'){state.boss=value;return update()}
  if(id==='partySize'||id==='ascension'){
    state[id==='partySize'?'players':'ascension']=Number(value)
    return update()
  }
  if(id==='foeTarget'){
    state.foe=value?{id:value,move:-1}:null
    return update()
  }
  if(id==='foeMove'){
    state.foe.move=Number(value)
    if(state.foe.id==='CEREMONIAL_BEAST')state.foe.active=state.foe.move===1
    return update()
  }
  if(id==='stunActive'){state.foe.active=e.target.checked;return update()}
  if(id==='enemySelect'){
    current.enemyIndex=Number(value)
    $('#enemyReview').innerHTML=enemyReview()
    return
  }
  if(id==='sampleHero'){location.hash='simulate/'+value;return}
  if(e.target.matches('.shopCheck'))return syncShopping()
  if(e.target.matches('.coreCheck')){
    const n=selectedValues('.coreCheck').length
    const submit=$('[data-do="addCores"]')
    submit.disabled=!n
    submit.textContent='加入勾選牌（'+n+'）'
    return
  }
  if(id==='purpose'&&value==='hand'&&!current.handMode&&!current.edited&&current.correction==null)return retry()
  if(['purpose','keep','sumPages'].includes(id))review()
  if(id==='lang')retry(true)
  if(id==='file'&&file.files[0]){showScan([...file.files]);file.value=''}
  if(id==='selectedOnly'){
    for(const field of document.querySelectorAll('#modal .filters input,#modal .filters select'))field.disabled=e.target.checked
    list()
  }
  if(['pool','type'].includes(id))list()
  if(id==='style'){state.style=value;update()}
  if(['hp','max'].includes(id)){
    if(value!=='')state[id]=Math.min(999,Math.max(id==='max'?1:0,Math.round(+value)))
    state.hp=Math.min(state.max,state.hp)
    update()
  }
})
document.addEventListener('paste',e=>{
  if(page==='duel'||page==='monsters')return
  const images=[...e.clipboardData.files].filter(f=>f.type.startsWith('image/'))
  if(images.length){e.preventDefault();showScan(images)}
})
document.addEventListener('dragover',e=>{e.preventDefault();$('#drop')?.classList.add('hover')})
document.addEventListener('dragleave',()=>$('#drop')?.classList.remove('hover'))
document.addEventListener('drop',e=>{
  e.preventDefault()
  $('#drop')?.classList.remove('hover')
  if(page==='duel'||page==='monsters')return
  showScan([...e.dataTransfer.files])
})
window.addEventListener('hashchange',()=>{
  if(demoRun||page==='monsters'||page!==location.hash.slice(1)){modal.close();render()}
  window.scrollTo(0,0)
})
if(location.hash.startsWith('#simulate')||location.hash==='#duel'||location.hash.startsWith('#monsters'))render()
else update()
