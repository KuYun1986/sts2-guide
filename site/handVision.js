// Battle cards form a tilted fan. Search the exposed centre-left of each
// illustration, ignoring the title, type ribbon and overlapping right edge.
const cells=[[-3,-2],[0,0],[-2,0],[1,-2],[-3,0],[-1,-1]]
for(let y=-2;y<=0;y++)for(let x=-3;x<=1;x++){
  if(!cells.some(([u,v])=>u===x&&v===y))cells.push([x,y])
}
const stride=cells.length*3
function templates(cards){
  const ref=new Uint8Array(cards.length*stride)
  let i=0
  for(const {pixels} of cards)for(const [x,y] of cells){
    const k=(40+9*y+x)*4
    for(let c=0;c<3;c++)ref[i++]=pixels[k+c]
  }
  return ref
}

// A sample covers about one ninth of the original portrait. Downsample
// once per scale and smooth the cells so the search can move in small steps.
const unit=24
function strip(image,width){
  const ratio=unit/width
  const w=Math.round(image.width*ratio),h=Math.min(42,Math.round(image.height*ratio))
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(image,0,h-image.height*ratio,w,image.height*ratio)
  const raw=ctx.getImageData(0,0,w,h).data,d=new Uint8Array(raw.length)
  for(let i=w*4+4;i<raw.length-w*4-4;i++){
    const r=w*4
    d[i]=(raw[i]*2+raw[i-4]*2+raw[i+4]*2+raw[i-r]+raw[i+r]+raw[i-r-4]+raw[i+r-4]+raw[i-r+4]+raw[i+r+4])/12
  }
  return {w,h,d}
}
function offsets(angle,w){
  const cos=Math.cos(angle)*unit/9,sin=Math.sin(angle)*unit/9
  return cells.map(([x,y])=>4*(Math.round(cos*x-sin*.76*y)+Math.round(sin*x+cos*.76*y)*w))
}
function search(image,width,ref,hits){
  const {w,h,d}=strip(image,width)
  const patch=new Uint8Array(stride)
  for(let x=12;x<w-10;x++){
    const angle=Math.max(-.26,Math.min(.26,(x-w/2)*.058/unit))
    const points=offsets(angle,w)
    for(let y=Math.max(8,h-31);y<h-1;y++){
      const start=4*(y*w+x)
      let hi=0,lo=765,n=0
      for(const offset of points){
        const i=Math.min(start+offset,d.length-4),v=d[i]+d[i+1]+d[i+2]
        hi=Math.max(hi,v);lo=Math.min(lo,v)
        patch[n++]=d[i];patch[n++]=d[i+1];patch[n++]=d[i+2]
      }
      if(hi-lo<110)continue
      let best=32*stride,id=-1
      for(let i=0;i<ref.length;i+=stride){
        let error=0
        for(let j=0;j<stride;j+=3){
          error+=Math.abs(patch[j]-ref[i+j])+Math.abs(patch[j+1]-ref[i+j+1])+Math.abs(patch[j+2]-ref[i+j+2])
          if(error>=best||j===9&&error>765){error=best;break}
        }
        if(error<best){best=error;id=i/stride}
      }
      if(id<0)continue
      hits.push({id,x:(x+.5)*image.width/w,y:image.height+(y+.5-h)*width/unit,width,angle,error:best/stride/(.55+Math.min(560,hi-lo)/540)})
    }
  }
}

// Undo fan rotation before checking the fine detail. Compare only pixels
// still inside the frame. A good colour match alone is not enough.
function verify(ctx,image,source,hit){
  const {x,y,width,angle}=hit
  const size=48,h=36
  ctx.setTransform(1,0,0,1,0,0)
  ctx.clearRect(0,0,64,52)
  ctx.translate(32,26)
  ctx.scale(size/width,h/(width*.76))
  ctx.rotate(-angle)
  ctx.drawImage(image,x-width*.41,y-width*.32,width*.76,width*.63,-width*.41,-width*.32,width*.76,width*.63)
  const scene=ctx.getImageData(0,0,64,52).data
  let best=null
  for(const scale of [.94,1,1.06]){
    for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
      let aa=0,bb=0,ab=0,err=0,n=0
      for(let v=-9;v<=6;v+=2)for(let u=-15;u<=4;u+=2){
        const i=((v+18)*48+u+24)*4
        const j=((26+Math.round(v*scale)+dy)*64+32+Math.round(u*scale)+dx)*4
        if(scene[j+3]<240||scene[j+515]<240)continue
        for(let c=0;c<3;c++){
          err+=Math.abs(source[i+c]-scene[j+c])
          n++
          for(const step of [1,0]){
            const a=source[i+c-(step?8:384)]-source[i+c+(step?8:384)]
            const b=scene[j+c-(step?8:512)]-scene[j+c+(step?8:512)]
            aa+=a*a;bb+=b*b;ab+=a*b
          }
        }
      }
      if(n<120)continue
      const detail=ab/Math.sqrt(aa*bb||1),error=err/n,score=detail-error/150
      if(!best||score>best.score){
        const k=width/size
        best={...hit,detail,error,score,width:width*scale,
          x:x+k*(dx*Math.cos(angle)-dy*Math.sin(angle)),y:y+k*(dx*Math.sin(angle)+dy*Math.cos(angle))}
      }
    }
  }
  return best
}
function titlePlus(ctx,image,hit){
  ctx.setTransform(1,0,0,1,0,0)
  ctx.clearRect(0,0,64,28)
  ctx.translate(32,14+68)
  ctx.scale(140/hit.width,140/hit.width)
  ctx.rotate(-hit.angle)
  ctx.drawImage(image,-hit.x,-hit.y)
  const d=ctx.getImageData(0,0,64,24).data
  let green=0
  for(let i=0;i<d.length;i+=4)if(d[i+1]>160&&d[i+1]>d[i]*1.35&&d[i+1]>d[i+2]*1.3)green++
  return green>40
}
export async function findHand(image,cards,signal){
  const ref=templates(cards),hits=[]
  const wide=image.width/image.height>2.6
  const min=Math.max(38,Math.min(image.width*.081,image.height*.16))
  const max=Math.min(image.width*(wide ? .32 : .16),image.height*1.45)
  for(let w=Math.max(min,image.width*.066);w<=max;w*=1.11){
    signal?.throwIfAborted()
    search(image,w,ref,hits)
    await new Promise(resolve=>setTimeout(resolve,0))
  }
  // Reserve candidates along the entire row. A busy illustration in
  // the middle must not crowd the two partially visible ends out.
  const candidates=[],bins=new Uint8Array(16)
  for(const hit of hits.sort((a,b)=>a.error-b.error)){
    const bin=Math.floor(hit.x/image.width*bins.length)
    if(bins[bin]>=9)continue
    if(candidates.some(t=>t.id===hit.id&&Math.abs(t.x-hit.x)<hit.width*.13&&Math.abs(t.y-hit.y)<hit.width*.14&&Math.abs(t.width-hit.width)<hit.width*.19))continue
    bins[bin]++
    candidates.push(hit)
  }
  const canvas=document.createElement('canvas')
  canvas.width=64;canvas.height=52
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.imageSmoothingQuality='high'
  const refs=new Map()
  for(const {id} of candidates){
    if(refs.has(id))continue
    const img=new Image()
    img.src='art/cards/'+cards[id].id.toLowerCase()+'.webp'
    refs.set(id,img.decode().then(()=>{
      ctx.setTransform(1,0,0,1,0,0)
      ctx.drawImage(img,0,0,48,36)
      return ctx.getImageData(0,0,48,36).data
    }).catch(()=>null))
  }
  await Promise.all(refs.values())
  const matches=[]
  for(const hit of candidates){
    signal?.throwIfAborted()
    const source=await refs.get(hit.id)
    if(!source)continue
    const best=verify(ctx,image,source,hit)
    if(best&&best.detail>.55&&best.error<36&&best.score>.38)matches.push(best)
  }
  const found=[]
  for(const hit of matches.sort((a,b)=>b.score-a.score)){
    if(found.some(t=>Math.abs(t.x*image.width-hit.x)<.46*Math.max(hit.width,t.width*image.width)))continue
    found.push({...hit,id:cards[hit.id].id,plus:titlePlus(ctx,image,hit),uncertain:hit.detail<.67||hit.score<.54,
      x:hit.x/image.width,y:hit.y/image.height,width:hit.width/image.width})
  }
  found.sort((a,b)=>a.x-b.x)
  // A patch of the turn button can look like a small card. Only drop it
  // when the remaining full-screen fan is centred and has two clear edges.
  if(!wide&&found.length>=5){
    for(const side of [0,found.length-1]){
      const end=found[side],inside=found[side?side-1:1],opposite=found[side?0:found.length-1]
      if(end.uncertain&&!inside.uncertain&&!opposite.uncertain&&
        Math.abs(inside.x+opposite.x-1)<.018&&Math.abs(inside.y-opposite.y)<.025&&
        end.y<=inside.y&&end.width<inside.width*.92&&end.width<opposite.width*.92){
        found.splice(side,1)
        break
      }
    }
  }
  return found
}
