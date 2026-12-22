// The HUD is laid out relative to a 1920 x 1080 canvas.
// Only the top strip is sampled. Never treat a random red enemy HP bar as player HP.
let references
export async function loadReferences(){
  if(references)return references
  const data=await fetch('./vision.json?v=8').then(r=>r.json())
  for(const key of ['heroes','relics','bosses','potions','cards']){
    data[key]=Object.entries(data[key]).map(([id,encoded])=>{
      const pixels=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
      const cells=[]
      for(let i=0;i<pixels.length;i+=4){
        if(pixels[i+3]>175)cells.push([i,pixels[i],pixels[i+1],pixels[i+2]])
      }
      return {id,cells,pixels}
    }).filter(r=>r.cells.length>=8)
  }
  return references=data
}
function canvas(w,h){
  const el=document.createElement('canvas')
  el.width=w;el.height=h
  return el.getContext('2d',{willReadFrequently:true})
}
function matches(strip,templates,centers,sizes){
  const sample=canvas(9,9),best=new Map()
  sample.imageSmoothingQuality='high'
  for(const [cx,cy] of centers)for(const size of sizes){
    sample.drawImage(strip,cx-size/2,cy-size/2,size,size,0,0,9,9)
    const d=sample.getImageData(0,0,9,9).data
    for(const {id,cells} of templates){
      let error=0
      const limit=(best.get(id)??42)*cells.length*3
      for(const [i,r,g,b] of cells){
        error+=Math.abs(d[i]-r)+Math.abs(d[i+1]-g)+Math.abs(d[i+2]-b)
        if(error>=limit)break
      }
      if(error<limit){
        let x=0,y=0,xy=0,xx=0,yy=0
        for(const [i,r,g,b] of cells){
          const a=r+g+b,v=d[i]+d[i+1]+d[i+2]
          x+=a;y+=v;xy+=a*v;xx+=a*a;yy+=v*v
        }
        const n=cells.length, spread=(yy-y*y/n)
        if(spread>n*30*30&&xy-x*y/n>.57*Math.sqrt(spread*(xx-x*x/n)))best.set(id,error/(3*n))
      }
    }
  }
  const [[id,error=99]=[],[,next=42]=[]]=[...best].sort((a,b)=>a[1]-b[1])
  return {id,error,gap:next-error}
}
function grid(x,y,dx,dy,step=3){
  const centers=[]
  for(let u=x-dx;u<=x+dx;u+=step)for(let v=y-dy;v<=y+dy;v+=step)centers.push([u,v])
  return centers
}
function count(ctx,x,y,w,h,test){
  const pixels=ctx.getImageData(x,y,w,h).data
  let n=0
  for(let i=0;i<pixels.length;i+=4)if(test(pixels[i],pixels[i+1],pixels[i+2]))n++
  return n
}
const red=(r,g,b)=>r>130&&r>g*1.6&&r>b*1.35
function healthImage(strip){
  const hp=canvas(300,104)
  hp.fillStyle='white'
  hp.fillRect(0,0,300,104)
  hp.drawImage(strip,173,13,138,52,12,0,276,104)
  const pixels=hp.getImageData(0,0,300,104),d=pixels.data
  for(let i=0;i<d.length;i+=4)d[i]=d[i+1]=d[i+2]=red(d[i],d[i+1],d[i+2])?0:255
  hp.putImageData(pixels,0,0)
  return hp.canvas
}
export async function scanHUD(bitmap){
  const aspect=bitmap.width/bitmap.height
  if(aspect<1.2)return null
  const scale=aspect>3?1920/bitmap.width:Math.max(1920/bitmap.width,1080/bitmap.height)
  const strip=canvas(Math.round(bitmap.width*scale),160)
  strip.drawImage(bitmap,0,0,strip.canvas.width,bitmap.height*scale)
  if(count(strip,123,20,48,39,red)<500)return null
  const ref=await loadReferences()
  const portrait=matches(strip.canvas,ref.heroes,grid(51,39,6,6),[48,52,56,60])
  const boss=matches(strip.canvas,ref.bosses,grid(910,40,123,3),[39,43,47])
  const result={health:healthImage(strip.canvas),relics:[]}
  if(portrait.error<33&&portrait.gap>5)result.hero=portrait.id
  if(boss.error<31&&boss.gap>5){result.act=ref.acts[boss.id];result.boss=boss.id}
  // The ascension badge is orange in solo play and blue in co-op. No badge = unknown.
  const orange=count(strip,65,44,28,30,(r,g,b)=>r>170&&g>63&&g<160&&b<50)
  const blue=count(strip,65,44,28,30,(r,g,b)=>b>190&&g>146&&r<105)
  if(orange>100&&blue<50)result.team=false
  if(blue>100&&orange<50)result.team=true
  let missed=0
  for(let x=46;x<strip.canvas.width-28&&missed<3;x+=68){
    const m=matches(strip.canvas,ref.relics,grid(x,116,4,4,2),[54,58,60,64])
    if(m.error<29&&m.gap>4){
      result.relics.push({id:m.id,uncertain:m.error>21||m.gap<7})
      missed=0
    }else missed++
  }
  return result
}

// Normalize the play area, including captures with a Windows title bar.
export function playArea(bitmap){
  const aspect=bitmap.width/bitmap.height
  if(aspect<1.25||aspect>=16/9)return bitmap
  const extra=Math.round(bitmap.height*1920/bitmap.width-1080)
  if(extra<4)return bitmap
  const sample=canvas(1920,extra+90)
  sample.drawImage(bitmap,0,0,1920,1080+extra)
  const rows=[]
  for(let y=17;y<extra+62;y++){
    if(count(sample,123,y,48,1,red)>10)rows.push(y)
  }
  if(rows.length<20||rows.length>50)return bitmap
  const shift=Math.min(extra,Math.max(0,Math.round((rows[0]+rows.at(-1))/2)-39))
  const ctx=canvas(1920,1080)
  ctx.drawImage(bitmap,0,-shift,1920,1080+extra)
  return ctx.canvas
}
const yellow=(r,g,b)=>r>193&&g>136&&g<231&&b<133&&r>g*1.09&&g>b*1.36
const ivory=(r,g,b)=>r>207&&g>199&&b>155&&r>=b
function cropDigits(source,x,y,w,h,mask){
  const data=source.getImageData(x,y,w,h),d=data.data
  let n=0
  for(let i=0;i<d.length;i+=4){
    const show=mask(d[i],d[i+1],d[i+2])
    if(show)n++
    d[i]=d[i+1]=d[i+2]=show?0:255
    d[i+3]=255
  }
  if(n<30)return null
  const input=canvas(w,h),out=canvas(w*3+30,h*3+30)
  input.putImageData(data,0,0)
  out.fillStyle='white'
  out.fillRect(0,0,out.canvas.width,out.canvas.height)
  out.drawImage(input.canvas,15,15,w*3,h*3)
  return out.canvas
}
function coinLeft(ctx,x,y){
  for(let left=x-46;left<=x-15;left++){
    if(count(ctx,left,y-10,3,20,yellow)>=9&&count(ctx,left,y-13,25,26,yellow)>85)return left
  }
  return null
}
export async function marketImage(image){
  if(Math.abs(image.width/image.height-16/9)>.045)return null
  const ctx=canvas(1920,1080)
  ctx.drawImage(image,0,0,1920,1080)
  const gold=count(ctx,322,15,46,46,yellow)>120?cropDigits(ctx,371,16,111,46,yellow):null
  // Price labels sit below the items. Only read digits beside a coin, never scores above.
  const layout=[
    ...[438,700,961,1221,1481].map(x=>['card',x,544,267]),
    ...[454,728].map(x=>['card',x,917,641]),
    ...[961,1110,1261,1410].map(x=>['relic',x,735,674]),
    ...[961,1110,1261].map(x=>['potion',x,876,823]),
    ['remove',1474,963]
  ]
  const coins=layout.map(([,x,y])=>coinLeft(ctx,x,y))
  if(coins.filter(x=>x!=null).length<3)return gold?{gold}:null
  const ref=await loadReferences()
  const slots=layout.map(([kind,x,y,cy],i)=>{
    const left=coins[i]
    const digits=left==null?null:cropDigits(ctx,left+28,y-13,51,26,(r,g,b)=>red(r,g,b)||ivory(r,g,b)||(g>182&&r>88&&b<75&&g>r*1.21))
    if(x===1410&&left==null)return null
    const slot={kind,digits}
    if(kind==='card'){
      const crop=canvas(432,96)
      crop.drawImage(ctx.canvas,x-72,cy-16,144,32,0,0,432,96)
      slot.title=crop.canvas
      const art=canvas(180,180)
      art.drawImage(ctx.canvas,x-90,cy+4,180,137,0,0,180,180)
      const m=matches(art.canvas,ref.cards,grid(90,90,4,6,2),[140,150,160,168,176])
      if(m.error<29&&m.gap>7)slot.id=m.id
    }else if(kind!=='remove'){
      const m=matches(ctx.canvas,ref[kind+'s'],grid(x,cy,6,9),[56,60,64,68,72,76,80,84,88,92,96,100,104])
      if(m.error<32&&m.gap>5)slot.id=m.id
    }
    return slot
  })
  return {gold,slots:slots.filter(Boolean)}
}

// Ancient choices have gold titles in a vertical column. Locate the column
// first so a cropped list and a full game screen use the same coordinates.
export async function rewardImage(image){
  const scale=Math.min(1,2000/image.width,1200/image.height)
  const w=Math.round(image.width*scale),h=Math.round(image.height*scale)
  const ctx=canvas(w,h)
  ctx.drawImage(image,0,0,w,h)
  const d=ctx.getImageData(0,0,w,h).data
  const rows=[]
  for(let y=0;y<h;y++){
    const row=[]
    for(let x=0,i=y*w*4;x<w;x++,i+=4){
      if(d[i]>194&&d[i+1]>143&&d[i+1]<234&&d[i+2]<126&&d[i]-d[i+1]>22&&d[i+1]-d[i+2]>60)row.push(x)
    }
    rows.push(row)
  }
  // Group adjacent gold pixels. One title should begin at the same
  // horizontal position in each row, even if descriptions wrap.
  const labels=[]
  for(let y=0;y<h;y++){
    if(rows[y].length<3)continue
    const top=y,points=[]
    while(y<h&&(rows[y].length>=3||rows[y+1]?.length>=3))points.push(...rows[y++])
    const height=y-top
    if(height<7||height>60||points.length<height*2)continue
    points.sort((a,b)=>a-b)
    for(let i=0;i<points.length;){
      const x=points[i++]
      while(i<points.length&&points[i]-points[i-1]<height*.72)i++
      const width=points[i-1]-x
      if(width>=height*.9&&width<=height*16)labels.push({x,y:top,height,width})
    }
  }
  const triples=[]
  for(const a of labels){
    const below=labels.filter(b=>Math.abs(a.x-b.x)<a.height*.45&&b.y>a.y+2.7*a.height&&b.y<a.y+14*a.height&&Math.abs(a.height-b.height)<a.height*.4)
    for(const b of below){
      const dy=b.y-a.y
      if(dy>a.height*7)continue
      for(const c of below){
        const delta=Math.abs(c.y-b.y-dy)
        if(delta<dy*.25)triples.push({labels:[a,b,c],dy,err:delta+Math.abs(a.x-b.x)+Math.abs(a.x-c.x)+Math.abs(dy-4.2*a.height)*.25})
      }
    }
  }
  if(!triples.length)return null
  const ref=await loadReferences()
  const {labels:titles,dy}=triples.sort((a,b)=>a.err-b.err)[0]
  const step=Math.max(1,dy*.032)
  return titles.map(({x,y,width,height})=>{
    const cx=x-.43*dy,cy=y+.30*dy
    const m=cx>0?matches(ctx.canvas,ref.relics,grid(cx,cy,step*3,step*3,step),[.46,.50,.54,.58,.62,.66,.70,.74].map(k=>k*dy)):null
    const title=cropDigits(ctx,Math.round(x-2),y-2,width+5,height+4,yellow)
    return {title,id:m&&m.error<31&&m.gap>4?m.id:null,uncertain:!m||m.error>22||m.gap<7}
  })
}
