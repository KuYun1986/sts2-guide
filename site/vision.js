// The HUD is laid out relative to a 1920 x 1080 canvas.
// Only the top strip is sampled. Never treat a random red enemy HP bar as player HP.
let references
async function loadReferences(){
  if(references)return references
  const data=await fetch('./vision.json').then(r=>r.json())
  for(const key of ['heroes','relics','bosses']){
    data[key]=Object.entries(data[key]).map(([id,encoded])=>{
      const pixels=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
      const cells=[]
      for(let i=0;i<pixels.length;i+=4){
        if(pixels[i+3]>175)cells.push([i,pixels[i],pixels[i+1],pixels[i+2]])
      }
      return {id,cells}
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
  if(boss.error<31&&boss.gap>5)result.act=ref.acts[boss.id]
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
