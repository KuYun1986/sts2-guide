import {readEnemies} from './enemyVision.js?v=19'
import {rewardImage,scanHUD,playArea,marketImage,loadReferences} from './vision.js?v=19'
import {findHand} from './handVision.js?v=19'
import {findPortraits} from './cardVision.js?v=10'
import {canUpgrade} from './engine.js?v=19'
export const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9\p{Script=Han}]/gu,'')
function near(a,b){
  if(Math.abs(a.length-b.length)>1 || Math.min(a.length,b.length)<3)return false
  let i=0,j=0,miss=0
  while(i<a.length && j<b.length){
    if(a[i]===b[j]){i++;j++;continue}
    if(++miss>1)return false
    if(a.length>=b.length)i++
    if(b.length>=a.length)j++
  }
  return miss+(a.length-i)+(b.length-j)<=1
}
// Prefer complete names. A short substring inside a card description is not a title.
export function matchText(raw,items,hero,lang){
  const names=new Map()
  for(const c of [...items].sort((a,b)=>Number(a.color===hero)-Number(b.color===hero))){
    for(const alias of [c.name,c.cn,c.en]) {
      const key=normalize(alias)
      if(!c.id.startsWith('FAKE_')||!names.has(key))names.set(key,c)
      if(c.id.startsWith('FAKE_'))names.set(key+'???',c)
    }
  }
  // Do not override game names with machine-transliterated aliases.
  for(const c of items)for(const alias of c.aliases||[]){
    const key=normalize(alias)
    if(!names.has(key))names.set(key,c)
  }
  // A few translations share a spelling across scripts but have different IDs.
  const collisions=new Set()
  for(const c of items){
    if(!c.type)continue
    const traditional=normalize(c.name),simplified=normalize(c.cn)
    if(names.get(traditional)?.name!==c.name)collisions.add(traditional)
    if(names.get(simplified)?.cn!==c.cn)collisions.add(simplified)
    if(lang==='chi_sim'&&names.get(simplified)?.cn!==c.cn)names.set(simplified,c)
    if(lang==='chi_tra'&&names.get(traditional)?.name!==c.name)names.set(traditional,c)
  }
  const hits=[]
  const lines=raw.normalize('NFKC').split(/[\n|｜;；\t]+|\s{3,}/)
    .flatMap(line=>names.has(normalize(line))?[line]:line.split(/[、,，]/))
  for(const line of lines){
    const quantity=line.match(/^\s*(\d{1,2})\s*[×x*]\s*|\s*[×x*]\s*(\d{1,2})\s*$/i)
    const count=quantity?Number(quantity[1]||quantity[2]):1
    if(count<1||count>50)continue
    const title=line.replace(quantity?.[0]||'','').replace(/^\s*\d+\s*/,'')
    const s=normalize(title)+(title.includes('???')?'???':'')
    if(!s||s.length>45||hits.length>=200)continue
    const put=(c,uncertain=false)=>{
      for(let n=0;n<count&&hits.length<200;n++)hits.push({id:c.id,plus:line.includes('+')&&canUpgrade(c),uncertain})
    }
    if(names.has(s)){put(names.get(s),collisions.has(s)&&!['chi_sim','chi_tra'].includes(lang));continue}
    // OCR sometimes joins several reward labels into one line.
    let rest=s
    const chain=[]
    while(rest.length){
      let best=''
      for(const name of names.keys())if(rest.startsWith(name)&&name.length>best.length)best=name
      if(!best)break
      chain.push(names.get(best))
      rest=rest.slice(best.length)
    }
    if(!rest&&chain.length>1){chain.forEach(c=>put(c,true));continue}
    const close=new Set()
    for(const [name,c] of names) if(near(name,s))close.add(c)
    if(close.size===1)put([...close][0],true)
  }
  const compact=raw.normalize('NFKC').replace(/[ \t]/g,'')
  const explicit=compact.match(/(?:第([一二三123])[章幕]|act([123])\b)/i)
  const locations=['密林|暗港|overgrowth|underdocks','蟲巢|巢穴|hive','榮耀|荣耀|glory']
  const area=locations.findIndex(pattern=>new RegExp('^(?:'+pattern+')$','im').test(compact))
  const act=explicit?Number(explicit[1]||explicit[2])||' 一二三'.indexOf(explicit[1]):area<0?null:area+1
  const multi=/多人(?:遊戲|游戏|協作|合作|模式)?$|聯機模式|联机模式|隊友|队友|multiplayer|co-?op\b|[234]人隊伍/im.test(compact)
  const solo=/單人(?:遊戲|模式)?$|单人(?:游戏|模式)?$|singleplayer|^solo$/im.test(compact)
  return {hits,hp:parseHP(raw),act,team:multi===solo?null:multi}
}
function prepare(bitmap,contrast){
  const canvas=document.createElement('canvas')
  const scale=Math.min(3,2350/bitmap.width,2000/bitmap.height)
  canvas.width=Math.round(bitmap.width*scale)
  canvas.height=Math.round(bitmap.height*scale)
  const ctx=canvas.getContext('2d')
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
  if(contrast){
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height), d=pixels.data
    for(let i=0;i<d.length;i+=4){
      const [r,g,b]=[d[i],d[i+1],d[i+2]]
      const bright=(r>172&&g>157&&b>100)||(g>176&&g>r*1.2&&g>b*1.1)
      d[i]=d[i+1]=d[i+2]=bright?0:255
    }
    ctx.putImageData(pixels,0,0)
  }
  return canvas
}
async function readMarket(worker,market,signal,lang){
  const slots=market.slots||[]
  for(const slot of slots){
    signal.throwIfAborted()
    if(slot.title)slot.label=(await worker.recognize(slot.title)).data.text.trim()
  }
  if(slots.length&&lang==='chi_tra+chi_sim'){
    await worker.reinitialize('chi_sim+chi_tra',1)
    await worker.setParameters({tessedit_pageseg_mode:'7'})
    for(const slot of slots){
      signal.throwIfAborted()
      if(slot.title)slot.alternate=(await worker.recognize(slot.title)).data.text.trim()
    }
  }
  for(const slot of slots)delete slot.title
  if(slots.length)await worker.reinitialize('eng',1)
  await worker.setParameters({tessedit_char_whitelist:'0123456789',tessedit_pageseg_mode:'7'})
  async function number(canvas){
    if(!canvas)return null
    signal.throwIfAborted()
    const {data}=await worker.recognize(canvas)
    const text=data.text.trim()
    return /^\d{1,5}$/.test(text)&&data.confidence>=65?Number(text):null
  }
  const gold=await number(market.gold)
  for(const slot of slots){
    slot.price=await number(slot.digits)
    delete slot.digits
    if(!slot.price)slot.price=null
  }
  return {gold,slots}
}
export function marketStock(market,raw,db,hero,lang){
  if(market?.slots?.length){
    return market.slots.map(({kind,id,label,alternate,price})=>{
      if(kind==='card'){
        const matches=new Set()
        for(const title of [label,alternate].filter(Boolean)){
          const hits=matchText(title,db.cards,hero,lang).hits
          if(hits.length===1&&!hits[0].uncertain)matches.add(hits[0].id)
        }
        if(matches.size===1)id=id&&!matches.has(id)?undefined:[...matches][0]
      }
      return {kind,id,price}
    })
  }
  const stock=[]
  for(const line of raw.split('\n')){
    const m=line.match(/^(.+?)\s*(?:[：:]|\s)\s*(\d{1,5})\s*(?:金幣|金币|G)?$/i)
    if(!m)continue
    if(/移除卡牌|移除卡片|刪牌|删牌|card removal/i.test(m[1])){
      stock.push({kind:'remove',price:+m[2]})
      continue
    }
    for(const kind of ['card','relic','potion']){
      const [hit]=matchText(m[1],db[kind+'s'],hero,lang).hits
      if(hit&&!hit.uncertain){
        stock.push({kind,id:hit.id,price:+m[2]})
        break
      }
    }
  }
  return stock
}
export async function recognize(file,lang,progress,signal,contrast=true,handMode=false,autoBattle=false){
  if(!file || !/^image\/(jpeg|png|webp|bmp)$/.test(file.type)||file.size>20000000)throw Error('請使用 20 MB 以內的 PNG、JPEG、WebP 或 BMP 圖片。')
  const bitmap=await createImageBitmap(file)
  let canvas,hud,market,prizes,visualTask,aspect,image
  try{
    image=playArea(bitmap)
    aspect=image.width/image.height
    canvas=prepare(image,contrast)
    hud=await scanHUD(image).catch(()=>null)
    if(!handMode)market=await marketImage(image).catch(()=>null)
    signal.throwIfAborted()
    if(!market?.slots){
      progress(handMode?'正在比對扇形手牌與卡圖…':'正在比對獎勵與卡牌插畫…')
      if(!handMode)prizes=await rewardImage(image).catch(()=>null)
      visualTask=loadReferences().then(({cards})=>Promise.all([
        findPortraits(image,cards,signal).catch(()=>[]),
        handMode?findHand(image,cards,signal).catch(()=>[]):[]
      ])).catch(()=>[[],[]])
    }
  }catch(err){bitmap.close();throw err}
  const dir=new URL('ocr/',document.baseURI).href
  let worker, timer
  function stop(){worker?.terminate()}
  const task=async()=>{
    worker=await window.Tesseract.createWorker(lang,1,{
      workerPath:dir+'worker.min.js',corePath:dir,langPath:dir.slice(0,-1),
      logger:m=>{if(!signal.aborted)progress(m.status==='recognizing text'?'辨識文字 '+Math.round(m.progress*100)+'%':'載入本機辨識模型…')}
    })
    if(signal.aborted||!timer){stop();throw Error()}
    await worker.setParameters({tessedit_pageseg_mode:'11',preserve_interword_spaces:'1'})
    const {data}=await worker.recognize(canvas,{}, {text:true,blocks:true})
    const lines=data.blocks?.flatMap(b=>b.paragraphs.flatMap(p=>p.lines))||[]
    // Hand cards at the bottom of combat do not represent the whole deck.
    const hand=lines.filter(l=>l.bbox.y0>canvas.height*.76).map(l=>l.text).join('\n')
    if(prizes){
      await worker.setParameters({tessedit_pageseg_mode:'7'})
      for(const row of prizes){
        if(row.title)row.text=(await worker.recognize(row.title)).data.text
        delete row.title
      }
    }
    if(market){
      await worker.setParameters({tessedit_pageseg_mode:'7'})
      market=await readMarket(worker,market,signal,lang)
    }
    if(hud){
      await worker.setParameters({tessedit_char_whitelist:'0123456789/',tessedit_pageseg_mode:'7'})
      const header=await worker.recognize(hud.health)
      const hp=parseHP(header.data.text)
      delete hud.health
      hud={...hud,hp,hand}
    }
    let enemies=[]
    const [portraits,handArt]=await visualTask||[[],[]]
    const endTurn=/end\s*turn|結束.{0,4}回合|结束.{0,4}回合/i.test(data.text)
    // Some tilted hands expose no flat portraits or legible End Turn text.
    // Require a readable enemy bar, then verify the fan before switching modes.
    const lookForHand=autoBattle&&!market?.slots?.length&&!prizes?.length&&
      (hud?.hero||hud?.boss||portraits.some(p=>p.y>.79)||endTurn)
    if(handMode||lookForHand){
      progress('正在核對敵方血條與攻擊意圖…')
      enemies=await readEnemies(image,worker,signal,lines.map(({text,bbox:b})=>({
        text,x:(b.x0+b.x1)/2/canvas.width,y:(b.y0+b.y1)/2/canvas.height
      }))).catch(()=>[])
      signal.throwIfAborted()
    }
    if(lookForHand&&enemies.length)handArt.push(...await loadReferences().then(({cards})=>findHand(image,cards,signal)).catch(()=>[]))
    const combatDetected=!!(lookForHand&&enemies.length&&(endTurn||handArt.length||portraits.some(p=>p.y>.79)))
    const visual=portraits.length||handArt.length?{portraits,handArt,aspect,lines:lines.map(({text,bbox:b})=>({
      text,x:(b.x0+b.x1)/2/canvas.width,y:(b.y0+b.y1)/2/canvas.height,w:(b.x1-b.x0)/canvas.width
    }))}:null
    return {text:data.text,market,hud,visual,prizes,enemies,combatDetected}
  }
  try{
    return await Promise.race([task(),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('辨識逾時，請裁切到牌名後再試。')),60000)
      signal.addEventListener('abort',()=>reject(Error()),{once:true})
    })])
  }catch(error){
    if(signal.aborted)throw error
    const [portraits,handArt]=await visualTask||[[],[]]
    if(prizes?.filter(r=>r.id).length>=2)return {text:'',prizes,ocrFailed:true,hud}
    if(!portraits.length&&!handArt.length)throw error
    return {text:'',visual:{portraits,handArt,aspect,lines:[]},ocrFailed:true,hud}
  }finally{clearTimeout(timer);timer=null;stop();bitmap.close()}
}
export function parseHP(text){
  const lines=text.normalize('NFKC').split('\n').filter(line=>!/(?:wins?|勝場|胜场|能量|energy)/i.test(line))
  const values=[...lines.join('\n').matchAll(/(?:^|[^0-9])(\d{1,3})\s*\/\s*(\d{1,3})(?!\d)/g)]
    .filter(m=>+m[1]<=+m[2]&&+m[2]>0)
  return values.length===1?[+values[0][1],+values[0][2]]:null
}

// Keep one hit per visible card, in reading order. OCR can recover another
// title in a row where the artwork was obscured. Never count both sources.
function matchVisible(visual,db,hero,lang){
  const byId=new Map(db.cards.map(c=>[c.id,c]))
  const hits=visual.portraits.filter(h=>byId.has(h.id)).map(h=>({
    ...h,plus:h.plus&&canUpgrade(byId.get(h.id)),source:'art'
  }))
  if(!hits.length)return []
  const rows=[]
  for(const hit of hits){
    let row=rows.at(-1)
    if(!row||Math.abs(hit.y-row.y)>hit.width*visual.aspect*.48){
      row={y:hit.y,w:hit.width,items:[]}
      rows.push(row)
    }
    row.items.push(hit)
  }
  for(const line of visual.lines){
    const row=rows.find(r=>Math.abs(r.y-line.y-.42*r.w*visual.aspect)<.13*r.w*visual.aspect)
    if(!row||line.w>row.w*1.18)continue
    const labels=matchText(line.text,db.cards,hero,lang).hits
    if(labels.length!==1)continue
    const label=labels[0]
    const item=row.items.find(h=>Math.abs(h.x-line.x)<.53*(h.width||row.w))
    if(!item){
      if(!label.uncertain)row.items.push({...label,x:line.x,source:'text'})
      continue
    }
    if(item.id===label.id){
      item.plus||=label.plus
      if(!label.uncertain)item.uncertain=false
    }else if(!label.uncertain&&byId.get(item.id).name!==byId.get(label.id).name){
      item.uncertain=true
    }
  }
  return rows.flatMap(row=>row.items.sort((a,b)=>a.x-b.x))
}
export function analyze(raw,hud,db,hero,mode='auto',lang,visual,correction){
  const player=hud?.hero||hero
  const {hits:ocr,hp,act,team}=matchText(raw,db.cards,player,lang)
  const art=visual?matchVisible(visual,db,player,lang):[]
  let hits=correction!=null?matchText(correction,db.cards,player,lang).hits:art.length?art:ocr
  const found=new Map()
  const relicText=matchText(raw,db.relics,player).hits.filter(r=>!art.length||!r.uncertain)
  for(const r of [...(hud?.relics||[]),...relicText]){
    if(!found.has(r.id)||!r.uncertain)found.set(r.id,r)
  }
  const isDeck=/^(?:(?:我的|主)?[牌卡][組组]|(?:master|your)?deck)(?:[（(]?\d+[)）]?)?$/im.test(raw.replace(/[ \t]/g,''))
  const bottomHand=visual?.portraits.length&&visual.portraits.every(h=>h.y>.84)
  const isBattle=bottomHand||/end\s*turn|結束回合|结束回合/i.test(raw)||hud?.hand&&matchText(hud.hand,db.cards,player).hits.length>=2
  if(mode==='hand'&&correction==null){
    // Match by physical position, never by card ID. Identical cards
    // occupying different positions must remain separate playable copies.
    const fan=visual?.handArt||[]
    const bottom=visual?.portraits.filter(h=>h.y>.70||visual.aspect>2.6)||[]
    if(fan.length||bottom.length){
      const portraits=[...fan]
      for(const hit of bottom){
        const same=portraits.find(p=>Math.abs(p.x-hit.x)<.46*Math.max(p.width,hit.width))
        if(!same)portraits.push(hit)
        else if(same.id!==hit.id&&same.uncertain&&!hit.uncertain)portraits[portraits.indexOf(same)]=hit
      }
      hits=matchVisible({...visual,portraits:portraits.sort((a,b)=>a.x-b.x)},db,player,lang).sort((a,b)=>a.x-b.x)
    }else if(hud?.hand&&isBattle)hits=matchText(hud.hand,db.cards,player,lang).hits
  }
  if(mode==='auto'){
    if(isDeck)mode='merge'
    else if(isBattle||!hits.length)mode='status'
    else {
      // A cropped reward row often has no banner. Only infer a deck from
      // a grid, never from the number of names in a row or an OCR correction.
      const banner=/選擇一張牌|选择一张牌|chooseacard/i.test(raw.replace(/\s/g,''))
      const first=visual?.portraits[0]
      const grid=first&&visual.portraits.some(h=>Math.abs(h.y-first.y)>first.width*visual.aspect*.8)
      mode=!banner&&grid&&hits.length>3?'merge':'offer'
    }
  }
  return {mode,hero:player,hits,found:mode==='hand'?hud?.relics||[]:[...found.values()],hp:hud?hud.hp:mode==='hand'?null:hp,
    act:hud?.act??act,team:hud?.team??team}
}

// Merge visible counts rather than appending the same page repeatedly.
// A newly visible upgrade promotes an existing copy when possible.
export function mergeDeck(deck,visible){
  const result=deck.map(e=>({...e}))
  for(const id of new Set(visible.map(e=>e.id))){
    const group=visible.filter(e=>e.id===id)
    const owned=result.filter(e=>e.id===id)
    const plus=Math.max(group.filter(e=>e.plus).length,owned.filter(e=>e.plus).length)
    const total=Math.max(owned.length,plus+group.filter(e=>!e.plus).length)
    let needed=plus-owned.filter(e=>e.plus).length
    for(const e of owned)if(!e.plus&&needed>0){e.plus=true;needed--}
    for(let i=owned.length;i<total;i++){
      result.push({id,plus:needed>0})
      if(needed>0)needed--
    }
  }
  return result
}

// Overlapping deck screenshots show the same cards more than once.
// Keep the largest visible count for each upgrade state unless pages are disjoint.
export function analyzePages(pages,db,currentHero,mode,lang,keep=false,addCounts=false){
  const heroes=new Set(pages.map(p=>p.hud?.hero).filter(Boolean))
  const hero=keep?currentHero:[...heroes].at(-1)||currentHero
  const combined={hero,mode,conflict:!keep&&heroes.size>1,hp:null,act:null,team:null}
  const relics=new Map(),groups=new Map()
  for(const {text,hud,visual,correction} of pages){
    const part=analyze(text,hud?{...hud,hero}:null,db,hero,mode,lang,visual,correction)
    combined.mode=part.mode
    for(const key of ['hp','act','team'])combined[key]=part[key]??combined[key]
    for(const r of part.found)if(!relics.has(r.id)||!r.uncertain)relics.set(r.id,r)
    if(pages.length===1)return part
    const counts=new Map()
    for(const hit of part.hits){
      const key=hit.id+':'+hit.plus
      if(!counts.has(key))counts.set(key,[])
      counts.get(key).push(hit)
    }
    for(const [key,seen] of counts){
      const prior=groups.get(key)||[]
      const all=[...prior,...seen]
      if(addCounts)groups.set(key,all)
      else{
        const total=Math.max(prior.length,seen.length)
        const certain=Math.max(...[prior,seen].map(list=>list.filter(h=>!h.uncertain).length))
        groups.set(key,Array.from({length:total},(_,i)=>({...seen[0],uncertain:i>=certain})))
      }
    }
  }
  return {...combined,found:[...relics.values()],hits:[...groups.values()].flat()}
}

// Keep offered relics separate from the HUD inventory and card rewards.
export function rewardChoices(raw,prizes,db,hero){
  const ancients=db.relics.filter(c=>c.rarity==='遠古遺物')
  const ids=new Set(ancients.map(c=>c.id))
  const labels=text=>matchText(text||'',ancients,hero).hits
  const hits=labels(raw)
  const rows=prizes?.map(p=>{
    const text=labels(p.text)[0]
    if(!ids.has(p.id))return text
    if(text?.id===p.id)return {id:p.id,uncertain:false}
    if(text&&!text.uncertain)return {...text,uncertain:true}
    return {id:p.id,uncertain:p.uncertain}
  })
  const found=rows?.filter(Boolean).length>=2?rows:hits.slice(0,3)
  const seen=new Set()
  return found.map(row=>{
    if(!row||seen.has(row.id))return null
    seen.add(row.id)
    return row
  })
}
