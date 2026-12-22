import {matchFoes} from './foeVision.js?v=19'
// Combat numbers are ivory on dark outlines. Find small components first,
// then look for a health bar or attack icon next to each group of digits.
function surface(w,h){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  return canvas.getContext('2d',{willReadFrequently:true})
}
function glyphs(mask,w,h){
  const work=mask.slice(),parts=[]
  for(let i=0;i<work.length;i++){
    if(!work[i])continue
    const stack=[i]
    work[i]=0
    let x=w,y=h,right=0,bottom=0,n=0
    while(stack.length){
      const j=stack.pop(),u=j%w,v=Math.floor(j/w)
      x=Math.min(x,u);right=Math.max(right,u)
      y=Math.min(y,v);bottom=Math.max(bottom,v);n++
      for(let k=j-w;k<=j+w;k+=w)for(let t=k-1;t<=k+1;t++){
        if(work[t]){work[t]=0;stack.push(t)}
      }
    }
    if(n>=15&&bottom-y>=7&&bottom-y<=34&&right-x<=110)parts.push({x,y,right,bottom})
  }
  const groups=[]
  for(const part of parts.sort((a,b)=>a.x-b.x)){
    const group=groups.find(g=>part.x-g.right<=7&&Math.abs(part.bottom-g.bottom)<=6&&Math.abs(part.y-g.y)<=9)
    if(group){
      group.parts.push(part)
      group.right=Math.max(group.right,part.right)
      group.y=Math.min(group.y,part.y)
      group.bottom=Math.max(group.bottom,part.bottom)
    }else groups.push({...part,parts:[part]})
  }
  return groups.filter(g=>g.right-g.x<=130&&g.bottom-g.y>=11)
}
function digits(mask,w,g){
  const width=g.right-g.x+1,height=g.bottom-g.y+1
  const ctx=surface(width,height),pixels=ctx.createImageData(width,height)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4
    pixels.data.fill(mask[(g.y+y)*w+g.x+x]?0:255,i,i+3)
    pixels.data[i+3]=255
  }
  ctx.putImageData(pixels,0,0)
  const scale=56/height
  const out=surface(Math.round(width*scale)+36,92)
  out.fillStyle='white'
  out.fillRect(0,0,out.canvas.width,92)
  out.drawImage(ctx.canvas,18,18,width*scale,56)
  return out.canvas
}
// A narrow slash is often mistaken for a 1. Locate its sloping stroke
// so each side of the HP fraction can be read independently if necessary.
function splitHealth(mask,w,bar){
  for(const part of bar.parts.slice(1,-1)){
    const width=part.right-part.x+1,height=part.bottom-part.y+1
    if(width>height*.7||width<height*.2)continue
    let valid=true
    for(let y=part.y;y<=part.bottom;y++){
      let ink=0
      for(let x=part.x;x<=part.right;x++)ink+=mask[y*w+x]
      if(ink>height*.32||!ink)valid=false
    }
    if(!valid)continue
    const top=mask.slice(part.y*w+part.x,part.y*w+part.right+1)
    const bottom=mask.slice(part.bottom*w+part.x,part.bottom*w+part.right+1)
    if(top.indexOf(1)-bottom.indexOf(1)<width*.32)continue
    return [digits(mask,w,{...bar,right:part.x-1}),digits(mask,w,{...bar,x:part.right+1})]
  }
}
export function battleLabels(image){
  const ratio=image.width/image.height
  if(ratio<1.15||ratio>2.6)return []
  const w=Math.round(1080*ratio),h=1080
  const ctx=surface(w,h)
  ctx.drawImage(image,0,0,w,h)
  const pixels=ctx.getImageData(0,0,w,h).data,mask=new Uint8Array(w*h)
  for(let y=140;y<864;y++)for(let i=y*w+Math.floor(w*.44);i<(y+1)*w-5;i++){
    const r=pixels[i*4],g=pixels[i*4+1],b=pixels[i*4+2]
    if(r>176&&g>142&&b>116&&r>b-10&&g>r*.59&&g<r*1.16)mask[i]=1
  }
  function red(x,y,width,height){
    let n=0
    for(let j=y;j<y+height;j++)for(let i=j*w+x;i<j*w+x+width;i++){
      const r=pixels[i*4],g=pixels[i*4+1],b=pixels[i*4+2]
      if(r>130&&g<r*.67&&b<r*.72)n++
    }
    return n
  }
  const groups=glyphs(mask,w,h)
  const bars=groups.filter(g=>{
    if(g.y<435||g.right-g.x<23||g.right-g.x>124||g.bottom-g.y<14)return false
    const mid=(g.y+g.bottom)>>1
    return red(g.x-55,mid-5,50,11)>96||red(g.x-3,mid-5,g.right-g.x+6,11)>115
  })
  return bars.slice(0,6).map(bar=>{
    const cx=(bar.x+bar.right)/2
    // Damage is just below the red sword, slightly left of the enemy's centre.
    // Ignore the card costs, status stacks under the bar and adjacent enemies.
    const intents=groups.filter(g=>g.bottom<bar.y-85&&g.y>bar.y-620&&
      Math.abs((g.x+g.right)/2-cx)<87&&g.right-g.x<82&&g.bottom-g.y<=27&&
      red(g.right-5,g.y-35,50,37)>52)
    intents.sort((a,b)=>Math.abs(a.right+16-cx)-Math.abs(b.right+16-cx))
    // Keep just the two original number regions for visual confirmation.
    const intent=intents[0],preview=surface(intent?318:160,64)
    preview.drawImage(ctx.canvas,cx-80,(bar.y+bar.bottom)/2-32,160,64,0,0,160,64)
    if(intent)preview.drawImage(ctx.canvas,intent.right-90,intent.y-37,156,64,162,0,156,64)
    return {x:cx/w,y:bar.y/h,top:intent?intent.bottom/h:.13,preview:preview.canvas.toDataURL(),split:splitHealth(mask,w,bar),
      hp:digits(mask,w,bar),attack:intent?digits(mask,w,intent):null}
  })
}

export function parseIntent(text){
  const match=text.normalize('NFKC').replace(/\s/g,'').match(/^(\d{1,3})(?:[xX×](\d{1,2}))?$/)
  if(!match)return null
  const incoming=Number(match[1]),hits=Number(match[2]??1)
  return hits>=1&&hits<=20?{incoming,hits}:null
}
export async function readEnemies(image,worker,signal,words=[]){
  const labels=battleLabels(image),enemies=[]
  if(!labels.length)return enemies
  await worker.reinitialize('eng',1)
  async function read(canvas,whitelist,parse){
    for(const mode of ['7','13']){
      signal.throwIfAborted()
      await worker.setParameters({tessedit_char_whitelist:whitelist,tessedit_pageseg_mode:mode})
      const {data}=await worker.recognize(canvas)
      const value=parse(data.text)
      if(value&&data.confidence>=55)return value
    }
    return null
  }
  for(const label of labels){
    let hp=await read(label.hp,'0123456789/',text=>{
      const match=text.replace(/\s/g,'').match(/^(\d{1,4})\/(\d{1,4})$/)
      if(match&&+match[1]>0&&+match[1]<=+match[2])return {target:+match[1],max:+match[2]}
    })
    if(!hp&&label.split){
      const number=canvas=>read(canvas,'0123456789',text=>/^\d{1,4}$/.test(text.trim())?Number(text):null)
      const target=await number(label.split[0]),max=await number(label.split[1])
      if(target&&target<=max)hp={target,max}
    }
    if(!hp)continue
    const intent=label.attack?await read(label.attack,'0123456789xX×',parseIntent):null
    const nearby=words.filter(w=>Math.abs(w.x-label.x)<.12&&w.y<label.y+.04&&w.y>label.y-.5&&
      !labels.some(other=>Math.abs(other.x-w.x)<Math.abs(label.x-w.x))).map(w=>w.text)
    enemies.push({...hp,...intent,preview:label.preview,x:label.x,y:label.y,top:label.top,words:nearby})
  }
  await matchFoes(image,enemies,signal).catch(()=>{})
  return enemies
}
