import {canUpgrade} from './engine.js'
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
export function matchText(raw,items,hero){
  const names=new Map()
  for(const c of [...items].sort((a,b)=>Number(a.color===hero)-Number(b.color===hero))){
    for(const alias of [c.name,c.cn,c.en]) names.set(normalize(alias),c)
  }
  const hits=[]
  const lines=raw.normalize('NFKC').split(/[\n|｜、,，;；\t]+|\s{3,}/)
  for(const line of lines){
    const s=normalize(line.replace(/^\s*\d+\s*/,''))
    if(!s||s.length>45)continue
    const put=(c,uncertain=false)=>hits.push({id:c.id,plus:line.includes('+')&&canUpgrade(c),uncertain})
    if(names.has(s)){put(names.get(s));continue}
    // OCR sometimes joins the three reward labels into one line.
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
  const hp=raw.match(/(?:^|[^0-9])(\d{1,3})\s*[／/]\s*(\d{1,3})(?!\d)/)
  const act=raw.match(/(?:第\s*([一二三123])\s*章|act\s*([123])\b)/i)
  return {hits,hp:hp&&+hp[1]<=+hp[2]&&+hp[2]>0?[+hp[1],+hp[2]]:null,
    act:act?Number(act[1]||act[2])||' 一二三'.indexOf(act[1]):null}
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
export async function recognize(file,lang,progress,signal,contrast=true){
  if(!file || !/^image\/(jpeg|png|webp|bmp)$/.test(file.type)||file.size>20000000)throw Error('請使用 20 MB 以內的 PNG、JPEG、WebP 或 BMP 圖片。')
  const bitmap=await createImageBitmap(file)
  let canvas
  try{canvas=prepare(bitmap,contrast)}finally{bitmap.close()}
  signal.throwIfAborted()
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
    const {data}=await worker.recognize(canvas)
    const health=data.text.match(/\d{1,3}\s*[/／]\s*\d{1,3}/)
    if(!health && canvas.width/canvas.height>1.45){
      await worker.setParameters({tessedit_char_whitelist:'0123456789/'})
      const header=await worker.recognize(canvas,{rectangle:{left:0,top:0,width:Math.floor(canvas.width*.6),height:Math.floor(canvas.height*.12)}})
      return data.text+'\n'+header.data.text
    }
    return data.text
  }
  try{
    return await Promise.race([task(),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('辨識逾時，請裁切到牌名後再試。')),60000)
      signal.addEventListener('abort',()=>reject(Error()),{once:true})
    })])
  }finally{clearTimeout(timer);timer=null;stop()}
}
