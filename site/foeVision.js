// Search above each detected health bar, independent of card and HUD matching.
// Each point is an opaque cell of the corresponding guide portrait.
let references
async function templates(){
  if(references)return references
  const data=await fetch('./monsterPrints.json?v=19').then(r=>r.json())
  return references=Object.entries(data).map(([id,[ratio,encoded]])=>{
    const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
    const points=[]
    for(let k=0;k<bytes.length;k+=4){
      const i=bytes[k],r=bytes[k+1],g=bytes[k+2],b=bytes[k+3]
      points.push({x:((i%16)-7.5)/16,y:(15.5-(i>>4))/16,r,g,b,v:r+g+b})
    }
    return {id,ratio,points}
  })
}
export async function matchFoes(image,labels,signal){
  const refs=await templates()
  const canvas=document.createElement('canvas')
  const w=canvas.width=Math.round(270*image.width/image.height)
  canvas.height=270
  const ctx=canvas.getContext('2d')
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(image,0,0,w,270)
  const pixels=ctx.getImageData(0,0,w,270).data
  for(const label of labels){
    signal.throwIfAborted()
    const ceiling=Math.round(label.top*270)-2
    const found=[],cx=Math.round(label.x*w),bottom=Math.round(label.y*270)
    for(const {id,ratio,points} of refs){
      let error=43,correlation=0
      const count=points.length
      for(let height=20;height<=150&&height<bottom-ceiling;height=Math.ceil(height*1.13)){
        const width=height*ratio
        if(width>202||width<12)continue
        const offsets=points.map(p=>4*(Math.round(p.x*width)-Math.round(p.y*height)*w))
        for(let dx=-12;dx<=12;dx+=3)for(let gap=2;gap<=Math.min(49,bottom-height-ceiling);gap+=3){
          const left=cx+dx
          if(left-width/2<0||left+width/2>=w)continue
          const base=((bottom-gap)*w+left)*4
          let sum=0,x=0,y=0,xx=0,yy=0,xy=0
          const limit=3*error*count
          for(let k=0;k<count;k++){
            const pos=base+offsets[k],p=points[k],r=pixels[pos],g=pixels[pos+1],b=pixels[pos+2]
            sum+=Math.abs(p.r-r)+Math.abs(p.g-g)+Math.abs(p.b-b)
            if(sum>=limit)break
            const s=r+g+b
            x+=p.v;y+=s;xx+=p.v*p.v;yy+=s*s;xy+=p.v*s
          }
          if(sum>=limit||yy-y*y/count<count*2700)continue
          const corr=(xy-x*y/count)/Math.sqrt((xx-x*x/count)*(yy-y*y/count))
          if(corr>.56){error=sum/(3*count);correlation=corr}
        }
      }
      if(correlation)found.push({id,error,correlation})
    }
    label.art=found.sort((a,b)=>a.error-b.error+(b.correlation-a.correlation)*45).slice(0,8)
    await new Promise(r=>setTimeout(r,0))
  }
}
