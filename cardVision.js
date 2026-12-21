// Search the centre of a portrait. Card frames, type ribbons and energy
// costs obscure the outer cells, and may differ between languages and mods.
const cells=[]
for(let y=-2;y<=2;y++)for(let x=-3;x<=3;x++)cells.push([x,y])
const order=[0,34,6,28,17,15,11,23,19,8,26,12,22]
for(let i=0;i<cells.length;i++)if(!order.includes(i))order.push(i)
const samples=order.map(i=>cells[i])
function signatures(cards){
  const rgb=new Uint8Array(cards.length*samples.length*3)
  let n=0
  for(const {pixels} of cards){
    for(const [x,y] of samples){
      const k=((y+4)*9+x+4)*4
      for(let c=0;c<3;c++)rgb[n++]=pixels[k+c]
    }
  }
  return rgb
}
function pyramid(image,w,h){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(image,0,0,w,h)
  return ctx.getImageData(0,0,w,h).data
}
// Reject poor matches after a few sampled cells, before checking the full patch.
function coarse(image,width,ref,results){
  const w=Math.round(image.width*9/width),h=Math.round(image.height*9/(width*.76))
  const d=pyramid(image,w,h)
  const offsets=samples.map(([x,y])=>4*(x+y*w))
  const patch=new Uint8Array(3*offsets.length)
  for(let y=2;y<h-2;y++)for(let x=3;x<w-3;x++){
    let lo=765,hi=0
    for(let j=0;j<offsets.length;j++){
      const k=(y*w+x)*4+offsets[j],v=d[k]+d[k+1]+d[k+2]
      if(v>hi)hi=v
      if(v<lo)lo=v
      patch[3*j]=d[k];patch[3*j+1]=d[k+1];patch[3*j+2]=d[k+2]
    }
    if(hi-lo<155)continue
    let best=41*patch.length,id=-1
    for(let i=0;i<ref.length;i+=patch.length){
      let error=0
      for(let j=0;j<patch.length;j+=3){
        error+=Math.abs(patch[j]-ref[i+j])+Math.abs(patch[j+1]-ref[i+j+1])+Math.abs(patch[j+2]-ref[i+j+2])
        if(error>=best||j===9&&error>720||j===30&&error>1590){error=best;break}
      }
      if(error<best){best=error;id=i/patch.length}
    }
    if(id===-1)continue
    const distance=best/patch.length
    let variation=0
    for(let c=0;c<3;c++){
      let sum=0,ss=0
      for(let j=c;j<patch.length;j+=3){
        const t=ref[id*patch.length+j]
        sum+=t;ss+=t*t
      }
      variation+=Math.sqrt(ss/samples.length-(sum/samples.length)**2)
    }
    const normalized=distance/(10+variation/3)
    if(normalized<.64)results.push({id,x:(x+.5)*image.width/w,y:(y+.5)*image.height/h,width,error:normalized})
  }
}
function refine(ctx,image,ref,hit,fine=false,offsets=fine?[-2,0,2]:[-4,0,4]){
  const {x,y,width,id}=hit
  const k=id*samples.length*3
  let best=null
  for(const scale of fine?[.96,1,1.04]:[.93,1,1.07]){
    const size=width*scale,h=size*.76
    ctx.clearRect(0,0,81,81)
    ctx.drawImage(image,x-size/2,y-h/2,size,h,0,0,81,81)
    const data=ctx.getImageData(0,0,81,81).data
    for(const dy of offsets)for(const dx of offsets){
      let err=0,xy=0,aa=0,bb=0,sa=0,sb=0
      for(let j=0;j<samples.length;j++){
        const [u,v]=samples[j]
        const pos=4*(40+u*9+dx+(40+v*9+dy)*81)
        let a=0,b=0
        for(let c=0;c<3;c++){
          const avg=(data[pos+c]+data[pos+c-12]+data[pos+c+12]+data[pos+c-972]+data[pos+c+972])/5
          const t=ref[k+j*3+c]
          err+=Math.abs(avg-t)
          a+=avg;b+=t
        }
        xy+=a*b;aa+=a*a;bb+=b*b;sa+=a;sb+=b
      }
      const n=samples.length
      const corr=(xy-sa*sb/n)/Math.sqrt((aa-sa*sa/n)*(bb-sb*sb/n))
      const error=err/(n*3),score=corr-error/100
      if(corr>.76&&error<30&&(!best||score>best.score)){
        best={id,x:x+dx*size/81,y:y+dy*h/81,width:size,error,corr,score}
      }
    }
  }
  return best
}
const overlaps=(a,b)=>Math.abs(a.x-b.x)<.55*Math.max(a.width,b.width)&&Math.abs(a.y-b.y)<.55*Math.max(a.width,b.width)
function upgraded(image,hit){
  const {x,y,width:w}=hit
  const canvas=document.createElement('canvas')
  canvas.width=150;canvas.height=24
  const ctx=canvas.getContext('2d')
  ctx.drawImage(image,x-w*.41,y-w*.49,w*.82,w*.14,0,0,150,24)
  const d=ctx.getImageData(0,0,150,24).data
  let green=0
  for(let i=0;i<d.length;i+=4)if(d[i+1]>170&&d[i+1]>d[i]*1.5&&d[i+1]>d[i+2]*1.45)green++
  return green>40
}
// Check the finer edges against the actual catalogue image. This rejects
// similar colour blocks in card frames, mod panels and combat backgrounds.
async function detailScores(image,hits,signal){
  const maps=new Map()
  for(const {id} of hits){
    if(maps.has(id))continue
    const art=new Image()
    art.src='art/cards/'+id.toLowerCase()+'.webp'
    maps.set(id,art.decode().then(()=>pyramid(art,23,17)).catch(()=>null))
  }
  await Promise.all([...maps.values()])
  const canvas=document.createElement('canvas')
  canvas.width=23;canvas.height=17
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.imageSmoothingQuality='high'
  for(const hit of hits){
    signal?.throwIfAborted()
    const source=await maps.get(hit.id)
    if(!source)continue
    const {x,y,width:w}=hit
    ctx.clearRect(0,0,23,17)
    ctx.drawImage(image,x-w/2,y-w*.38,w,w*.76,0,0,23,17)
    const patch=ctx.getImageData(0,0,23,17).data
    let dot=0,aa=0,bb=0
    for(let v=4;v<=12;v++)for(let u=3;u<=19;u++){
      const i=(v*23+u)*4
      for(let j=i;j<i+3;j++)for(const d of [4,92]){
        const a=source[j-d]-source[j+d],b=patch[j-d]-patch[j+d]
        dot+=a*b;aa+=a*a;bb+=b*b
      }
    }
    hit.detail=dot/Math.sqrt(aa*bb||1)
  }
}
// In a cropped reward row there is no second row to identify missing
// columns. Use spacing only to locate patches to verify against the atlas.
function rewardColumns(xs,width,imageWidth){
  xs.sort((a,b)=>a-b)
  const gaps=xs.slice(1).map((x,i)=>x-xs[i])
  const steps=gaps.filter(d=>d>width&&d<width*1.95).sort((a,b)=>a-b)
  const pitch=steps[Math.floor(steps.length/2)]||width*1.35
  const missing=[]
  for(const [i,gap] of gaps.entries()){
    const count=Math.round(gap/pitch)
    if(count<2||Math.abs(gap/count-pitch)>pitch*.18)continue
    for(let n=1;n<count;n++)missing.push(xs[i]+gap*n/count)
  }
  // Also check the two outer edges when a complete card would fit.
  for(const x of [xs[0]-pitch,xs.at(-1)+pitch]){
    if(x>=width*.45&&x<=imageWidth-width*.45)missing.push(x)
  }
  return missing
}
// Recheck missing art at the observed scale, including single-row rewards.
function checkGrid(ctx,image,cards,refs,verified){
  if(verified.length<2)return []
  const width=verified.map(h=>h.width).sort((a,b)=>a-b)[Math.floor(verified.length/2)]
  const grid=verified.filter(h=>Math.abs(h.width-width)<width*.15)
  function axis(prop){
    const groups=[]
    for(const h of grid){
      const group=groups.find(g=>Math.abs(g[0]-h[prop])<width*.25)
      if(group)group.push(h[prop])
      else groups.push([h[prop]])
    }
    return groups.map(g=>g.reduce((a,b)=>a+b,0)/g.length)
  }
  const xs=axis('x'),ys=axis('y'),extra=[]
  if(xs.length<2||xs.length*ys.length>grid.length*2)return []
  if(ys.length>1&&grid.length<4)return []
  const columns=ys.length===1?rewardColumns(xs,width,image.width):xs
  for(const x of columns)for(const y of ys){
    if(verified.some(hit=>overlaps(hit,{x,y,width})))continue
    const h=width*.76
    ctx.clearRect(0,0,9,9)
    ctx.drawImage(image,x-width/2,y-h/2,width,h,0,0,9,9)
    const pixels=ctx.getImageData(0,0,9,9).data
    let best=32*samples.length*3,id=-1
    for(let i=0;i<cards.length;i++){
      let error=0
      for(const [u,v] of samples){
        const k=(40+v*9+u)*4
        for(let c=0;c<3;c++)error+=Math.abs(pixels[k+c]-cards[i].pixels[k+c])
        if(error>=best)break
      }
      if(error<best){best=error;id=i}
    }
    if(id===-1)continue
    // Estimated centres can be off by a few pixels. Sample intermediate
    // offsets before applying the same colour and edge checks.
    const hit=refine(ctx,image,refs,{x,y,width,id},true,[-2,-1,0,1,2])
    if(hit?.score>.69&&hit.corr>.86)extra.push({...hit,id:cards[id].id,plus:upgraded(image,hit)})
  }
  return extra
}
export async function findPortraits(image,cards,signal){
  const refs=signatures(cards),hits=[]
  const max=Math.min(image.width*1.12,image.height*1.45)
  const min=Math.max(54,image.width/18,image.height/12)
  for(let w=min;w<max;w*=1.16){
    signal?.throwIfAborted()
    coarse(image,w,refs,hits)
    await new Promise(resolve=>setTimeout(resolve,0))
  }
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=81
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.imageSmoothingQuality='high'
  const kept=[],checked=[]
  for(const hit of hits.sort((a,b)=>a.error-b.error)){
    if(checked.length>=450)break
    if(checked.some(t=>t.id===hit.id&&Math.abs(t.width-hit.width)<hit.width*.2&&Math.abs(t.x-hit.x)<.12*hit.width&&Math.abs(t.y-hit.y)<.12*hit.width))continue
    if(checked.length%60===0){
      signal?.throwIfAborted()
      await new Promise(resolve=>setTimeout(resolve,0))
    }
    checked.push(hit)
    const candidate=refine(ctx,image,refs,hit)
    if(candidate&&candidate.score>.62){
      const precise=refine(ctx,image,refs,candidate,true)
      kept.push(precise&&precise.score>candidate.score?precise:candidate)
    }
  }
  const found=[]
  for(const hit of kept.sort((a,b)=>b.score-a.score)){
    if(found.some(other=>overlaps(hit,other)&&other.id===cards[hit.id].id))continue
    if(hit.score<.70||hit.corr<.86||hit.error>21)continue
    found.push({...hit,id:cards[hit.id].id,plus:upgraded(image,hit)})
  }
  await detailScores(image,found,signal)
  const verified=[]
  for(const hit of found){
    if(hit.detail<.62||hit.detail==null)continue
    if(verified.some(other=>overlaps(hit,other)))continue
    hit.uncertain=hit.detail<.72||hit.score<.75||found.some(other=>other.id!==hit.id&&
      overlaps(hit,other)&&other.detail>.62&&other.score>hit.score-.05)
    verified.push(hit)
  }
  const extra=checkGrid(ctx,image,cards,refs,verified)
  await detailScores(image,extra,signal)
  for(const hit of extra){
    if(hit.detail>=.65)verified.push({...hit,uncertain:hit.score<.75||hit.detail<.72})
  }
  const sorted=[]
  while(verified.length){
    verified.sort((a,b)=>a.y-b.y)
    const first=verified[0],row=verified.filter(a=>a.y-first.y<first.width*.48)
    sorted.push(...row.sort((a,b)=>a.x-b.x))
    verified.splice(0,row.length)
  }
  return sorted.map(h=>({...h,x:h.x/image.width,y:h.y/image.height,width:h.width/image.width}))
}
