export const seven=['SURVIVOR','STRIKE_SILENT','PREPARED','BACKFLIP','SUCKER_PUNCH','NEUTRALIZE','STRIKE_SILENT']
export const ten=[...seven,'DEFEND_SILENT','DASH','DEFEND_SILENT']

// The game displays only the tops of cards in a curved, overlapping row.
export async function handFixture(p,ids,width=1280,crop=false,plus=-1){
  const buffer=await p.evaluate(async({ids,width,crop,plus})=>{
    const h=crop?164:720
    const canvas=Object.assign(document.createElement('canvas'),{width,height:Math.round(h*width/1280)})
    const g=canvas.getContext('2d')
    g.scale(width/1280,width/1280)
    g.fillStyle='#101322'
    g.fillRect(0,0,1280,h)
    const cards=await fetch('data.json').then(r=>r.json()).then(d=>d.cards)
    for(const [i,id] of ids.entries()){
      const c=cards.find(c=>c.id===id)
      const img=new Image()
      img.src='art/cards/'+id.toLowerCase()+'.webp'
      await img.decode()
      const offset=(i-(ids.length-1)/2)*Math.min(128,900/(ids.length-1))
      g.save()
      g.translate(640+offset,h-75+Math.abs(offset)*.115)
      g.rotate(offset*.00042)
      g.fillStyle='#457d29'
      g.fillRect(-73,-79,146,210)
      g.drawImage(img,-65,-50,130,100)
      g.fillStyle='#a9a39c'
      g.fillRect(-64,-72,128,19)
      g.fillRect(-15,43,30,15)
      g.fillStyle='#155a4a'
      g.fillRect(-75,-79,24,23)
      g.textAlign='center'
      g.font='bold 15px "Noto Sans CJK TC"'
      g.strokeStyle='#171a1d'
      g.lineWidth=2.5
      g.strokeText(c.cn,0,-57)
      g.fillStyle=plus===i?'#5dff3a':'white'
      g.fillText(c.cn,0,-57)
      g.restore()
    }
    return canvas.toDataURL('image/jpeg',.89).split(',')[1]
  },{ids,width,crop,plus})
  return {name:'hand.jpg',mimeType:'image/jpeg',buffer:Buffer.from(buffer,'base64')}
}
