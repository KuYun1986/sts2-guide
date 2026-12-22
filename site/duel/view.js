import {verifyDuel} from '../backup.js?v=15'
import {action,acts,basic,bestMove,cards,charms,describe,difficulty,foes,intent,prices,resonance,start,stops} from './game.js?v=15'
import {landscape,art,decorate} from './scene.js?v=15'

const key='spire-star-duel-v1'
const btn=(op,text,cls='',disabled=false)=>`<button data-act="${op}" class="${cls}" ${disabled?'disabled':''}>${text}</button>`
const group=(title,content)=>`<section class="box"><h2>${title}</h2>${content}</section>`
const finished=s=>['won','lost'].includes(s.phase)
const heart=s=>`♥ ${s.hp} / ${s.max}`
function card(id,i,op,cost='',disabled=false){
  const c=cards[id]
  return btn(op,`${art(c,i)}<span class="cost">${c.cost}</span><span class="title"><strong>${c.name}</strong><small>${c.hot?'火':'潮'}</small></span>
    <span class="desc">${describe(c)}</span>${cost?'<b>'+cost+'</b>':''}`,'card '+(c.hot?'hot':'cold'),disabled)
}
function setup(rank,n,ratio,count,attacks,record){
  const d=difficulty(rank)
  return `<div class="arena cover">${landscape()}<div class="crest"><small>✦　模擬對戰　✦</small><h1>星火渡口</h1></div>
    <div class="acts">${acts.map((a,i)=>'<span><b>0'+(i+1)+'</b> '+a+'</span>').join('')}</div></div>
    <div class="settings">${group('選擇難度 <em>第 '+rank+' 階</em>',
    `<div class="ranks">${Array.from({length:10},(_,i)=>btn('rank '+(i+1),i+1,i+1===rank?'on':'')).join('')}</div>
     <p>敵方生命 ${d.percent}%　攻擊 +${d.bonus}</p><p>營火回復 ${d.rest}　過章回復 ${d.heal}</p>`)}
     ${group('起始牌組 <em>12 張</em>',`<div class="modes">${btn('mode 0','標準均衡',ratio?'':'on')}${btn('mode 1','依我的牌組',ratio?'on':'',!count)}</div>
     <p><span class="fire">火牌 ${n} 張</span>　<span class="aqua">潮牌 ${12-n} 張</span></p><p>${ratio?'按 '+attacks+' / '+count+' 張攻擊牌換算，每色至少 3 張。':'火牌攻擊，潮牌防禦，交替打出觸發共鳴。'}</p>`)}
    </div>
    <div class="launch"><div><b>${record?'最高通關 · 第 '+record+' 階':'三章冒險 · 每章六站'}</b><p>原創練習牌組，進度獨立保存在此瀏覽器。</p></div>${btn('start','開始冒險　→','go')}</div>`
}
function fight(s,undo){
  const f=foes[s.foe],{hit,guard}=intent(s)
  const life=(label,hp,max,meta,side)=>`<div class="unit ${side}"><div class="bar">${label}<span>${hp} / ${max}</span></div><div class="life"><i style="width:${100*hp/max}%"></i></div>${meta}</div>`
  return `<div class="arena">${landscape(s.act,f.shape,s.step===5)}
    ${life('焰尾',s.hp,s.max,'<div class="meta">格擋 '+s.armor+' · 預計失血 '+(s.burn>=s.enemy?0:Math.max(0,hit-s.armor))+'</div>','a')}
    <div class="turn">第 ${s.round} <span>回合</span></div>
    ${life(f.name,s.enemy,s.total,`<div class="intent">攻擊 ${hit}${guard?' · 蓄盾 '+guard:''}</div>
    ${s.shield||s.burn?'<div class="meta">盾 '+s.shield+' · 灼燒 '+s.burn+'</div>':''}`,'b')}
    <div id="message" role="status">${s.message}</div></div>
    <div class="controls"><div class="meters"><div><span class="meterText">能量　</span><span id="energy">◆ ${s.energy}</span></div>
    <div><span class="meterText">共鳴　</span><span id="combo">${s.flips?'◆ ◇':'◇ ◇'}　${s.last===null?'任意起手':s.last?'接潮牌':'接火牌'}</span></div></div>
    <div class="flex">${btn('undo','上一步','quiet',!undo)}${btn('hint','提示','quiet')}${btn('end','結束回合 →','go')}</div></div>
    <p id="hintText" aria-live="polite"></p>
    <div id="hand">${s.hand.map((id,i)=>card(id,i,'play '+i,'',cards[id].cost>s.energy)).join('')||'<div id="finish">手牌已用完，請結束回合。</div>'}</div>
    <div class="tools">${btn('pile','抽牌堆 '+s.pile.length)}<p>交替打出<em>火牌</em>與<span class="aqua">潮牌</span>，每換色 2 次，追加 ${resonance(s)} 點穿透傷害。</p>${btn('discard','棄牌堆 '+s.discard.length)}</div>`
}
const option=(op,label,info,disabled=false)=>btn(op,`<strong>${label}</strong><span>${info}</span>`,'option',disabled)
const choices=(title,details,body,extra='')=>group(title,`<p>${details}</p><div class="choices">${body}</div>${extra}`)
function visit(s,record){
  const d=difficulty(s.rank)
  const goods=s.offers
  switch(s.phase){
    case 'fork':{
      const enemy=foes[s.act*4+1-s.first].name
      return choices(s.step===1?'溪流岔路':'山間險道',s.message+' 選一條路前進。',option('fight','迎戰'+enemy,'勝利可得 30 金幣與選牌機會')+
        (s.step===1?option('spring','飲用泉水','回復 10 生命',s.hp===s.max)+option('trade','打撈寶箱','失去 6 生命，獲得 55 金幣',s.hp<=6):
        option('elite','精英 · '+foes[s.act*4+2].name,'勝利可得 55 金幣、隨機護符與選牌機會')))
    }
    case 'reward':
      return choices('戰鬥勝利 · 選擇一張牌',s.message+(s.prize!=null?' 另獲護符「'+charms[s.prize].join('」 · '):''),
        goods.map((id,i)=>card(id,i,'take '+i,'加入牌組')).join(''),btn('skip','略過，獲得 10 金幣'))
    case 'treasure':
      return choices('第 '+(s.act+1)+' 章通關 · 選擇護符',s.message+' 選擇後回復 '+d.heal+' 生命，前往'+acts[s.act+1]+'。',
        goods.map((id,i)=>option('take '+i,...charms[id])).join(''))
    case 'shop':
      return choices('渡口市集　<em>'+s.gold+' 金幣</em>',s.message+' 每間市集能移除一張牌，牌組至少保留 8 張。',
        goods.map((id,i)=>id===null?'<div class="sold">已售出</div>':card(id,i,'buy '+i,prices[i]+' 金幣',s.gold<prices[i])).join(''),
        `<div class="choices">${s.trinket==null?'<div class="sold">護符已售出</div>':option('buy 3',charms[s.trinket][0]+' · 65 金幣',charms[s.trinket][1],s.gold<65)}
        ${option('buy 4',s.tonic?'回復藥 · 25 金幣':'回復藥已售出','立即回復 15 生命',!s.tonic||s.hp===s.max||s.gold<25)}
        ${option('cut',s.removed?'已移除一張牌':'移除卡牌 · 35 金幣','自行選擇一張牌',s.removed||s.gold<35||s.deck.length<=8)}</div>
        ${btn('leave','離開市集 →','go')}`)
    case 'camp':
      return choices('營火 · 整備','下一戰是首領「'+foes[s.act*4+3].name+'」。只能選擇一次。',option('rest','休息','回復 '+d.rest+' 生命')+option('forge','鍛造','選擇一張牌永久升級',s.deck.every(id=>id>=basic)))
    default:
      return group(s.phase==='won'?'三章通關 · 星火重燃':'渡口失守',`<p>${s.phase==='won'?'已擊敗燼之主。最高通關紀錄為第 '+record+' 階。':'在'+acts[s.act]+'遭遇'+foes[s.foe].name+'，生命耗盡。'}</p>
        <p>戰勝 ${s.wins} 次　經歷 ${s.turns} 回合　牌組 ${s.deck.length} 張　護符 ${s.items.length} 件</p><div class="choices">${btn('again','重玩第 '+s.rank+' 階','go')}${btn('setup','重新選擇難度')}</div>`)
  }
}
function run(s,past,record){
  const f=foes[s.foe]
  return `<div class="stats"><span>第 ${s.rank} 階　·　第 ${s.act+1} 章　<b>${acts[s.act]}</b></span>
    <span class="fire">${heart(s)}　<strong>${s.gold} 金幣</strong></span></div>
    <div class="track">${stops.map((name,i)=>`<span class="${i===s.step?'current':i<s.step?'done':''}">${i<s.step?'✓ ':''}${name}</span>`).join('')}</div>
    ${s.phase==='fight'?fight(s,past.length):'<div class="arena banner">'+landscape(s.act,f.shape,s.step===5)+'</div>'+visit(s,record)}
    <div class="tools">${btn('deck','牌組 '+s.deck.length)}${btn('charms','護符 '+s.items.length)}${btn('log','戰報')}<small>模擬進度獨立保存</small></div>`
}
const rules=`<p>帶焰尾渡過三章，擊敗第三章的燼之主。每章有六站，岔路可以補給或戰鬥，精英會掉落護符。金幣、生命、牌組和護符會保留到下一章。</p>
<p>每回合抽 5 張，獲得 3 能量。按牌面出牌，左上角是費用。火牌造成傷害，潮牌提供當回合格擋。連續換色兩次會觸發共鳴，造成 6 點穿透傷害。共鳴進度可跨回合。</p>
<p>敵方預告顯示這回合的攻擊及下回合的新增護盾。按結束回合時先結算灼燒，敵人存活才會攻擊。每輪攻擊模式循環後，攻擊增加 2。剩餘手牌移入棄牌堆，抽牌堆用完就重洗。</p>
<p>提示只根據目前手牌估算，抽到新牌可再按提示。上一步可回溯本次戰鬥最近 15 步，離開分頁、重整或戰鬥結算後清空。難度只在開局時設定。</p>`

export function mount(host,attacks,count){
  const root=host.attachShadow({mode:'open'})
  root.innerHTML='<link rel="stylesheet" href="./duel/game.css?v=15"><main></main><dialog aria-labelledby="prompt"></dialog>'
  const main=root.querySelector('main'),d=root.querySelector('dialog')
  let raw=null,s=null,past=[],rank=1,ratio=false,record=0,warning=''
  const limit=()=>ratio?Math.max(3,Math.min(9,Math.round(attacks*12/count))):6
  try{
    raw=localStorage.getItem(key)
    const data=JSON.parse(raw)
    if(data){
      verifyDuel(data)
      s=data.run
      record=data.record
      rank=s?.rank||record||1
      difficulty(rank)
    }
  }catch{warning='讀取進度失敗，請檢查瀏覽器的儲存設定。';s=null;rank=1}
  function save(){
    if(s?.phase==='won')record=Math.max(record,s.rank)
    try{
      if(localStorage.getItem(key)!==raw){
        warning='其他分頁已變更模擬存檔。請重新整理後繼續。'
        return
      }
      const value=JSON.stringify({run:s,record,updatedAt:Date.now()})
      localStorage.setItem(key,value)
      raw=value
      warning=''
    }catch{warning='無法儲存進度。請檢查瀏覽器的儲存空間。'}
  }
  const $=id=>root.getElementById(id)
  function render(){
    main.innerHTML=`<header><h1>${s?'星火渡口':'模擬對戰'}<span>${s?'模擬對戰':'原創卡牌冒險'}</span></h1>
      <nav>${btn('rules','玩法')}${s?btn('reset','新冒險'):btn('preview','查看牌組')}</nav></header>
      ${warning?'<p class="alert">'+warning+'</p>':''}`+
      (s?run(s,past,record):setup(rank,limit(),ratio,count,attacks,record))
    decorate($)
  }
  function dialog(title,body){
    d.innerHTML='<h2 id="prompt">'+title+'</h2>'+body+'<div class="flex">'+btn('close','返回')+'</div>'
    d.showModal();d.scrollTop=0
  }
  function list(title,ids,op){
    dialog(title,ids.map((id,i)=>{
      const c=cards[id],plus=op==='upgrade'
      if(plus&&id>=basic)return ''
      const label=c.name+' · '+c.cost+' 費'
      const text=describe(c)+(plus?' → '+describe(cards[id+basic]):'')
      return op?option(op+' '+i,label,text):'<p><b>'+label+'</b><br>'+text+'</p>'
    }).join('')||'<p>目前沒有卡牌。</p>')
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('button[data-act]')
    if(!b||b.disabled)return
    const [op,param]=b.dataset.act.split(' '),i=Number(param)
    if(d.open)d.close()
    switch(op){
      case 'close':return
      case 'rules':return dialog('玩法',rules)
      case 'log':return dialog('最近戰報',s.log.slice().reverse().map(t=>'<p>'+t+'</p>').join(''))
      case 'charms':return dialog('持有護符',s.items.map(id=>'<p>'+charms[id].join(' · ')+'</p>').join('')||'<p>擊敗精英、首領或到市集購買護符。</p>')
      case 'pile':return list('抽牌堆 · 依種類排列',[...s.pile].sort((a,b)=>a-b))
      case 'discard':return list('棄牌堆',s.discard)
      case 'preview':return list('起始牌組',start(rank,limit()).deck)
      case 'deck':return list('目前牌組',s.deck)
      case 'cut':return list('選一張移除 · 35 金幣',s.deck,'remove')
      case 'forge':return list('選一張升級 · 效果比較',s.deck,'upgrade')
      case 'reset':return dialog('開始新冒險',`<p>將清除目前模擬進度。最高通關紀錄和四格助手存檔會保留。</p>${btn('setup','確認重新開始','go')}`)
      case 'rank':rank=i;return render()
      case 'mode':ratio=Boolean(i);return render()
      case 'hint':{
        const order=bestMove(s)
        root.querySelectorAll('#hand button').forEach((el,k)=>el.classList.toggle('hinted',k===order[0]))
        $('hintText').textContent=order.length?'建議順序　'+order.map(j=>cards[s.hand[j]].name).join(' → '):'建議結束回合。'
        return
      }
    }
    const phase=s?.phase
    if(op==='start')s=start(rank,limit())
    else if(op==='again')s=start(s.rank,s.hot)
    else if(op==='setup')s=null
    else if(op==='undo')s=past.pop()
    else{
      if(s.phase==='fight'){
        past.push(structuredClone(s))
        if(past.length>15)past.shift()
      }
      action(s,op,i)
    }
    if(s?.phase!=='fight')past=[]
    save()
    render()
    if(s?.phase!==phase)window.scrollTo(0,0)
    if(op==='play'&&s.phase==='fight'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const target=cards[past.at(-1).hand[i]].hot?$('foe'):$('player')
      target.animate([{filter:'brightness(2)'},{filter:'brightness(1)'}],240)
    }
  })
  render()
}
