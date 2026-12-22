export const cards=[
  ['赤爪',1,7,0,0,'M66 72L99 22 80 75 M89 82l43-69-24 65 M118 78l43-58-27 56'],
  ['水幕',1,0,7,0,'M106 11l41 17-7 36-34 25-34-25-7-36ZM106 24v52l22-19 7-23Z'],
  ['破曉',2,15,0,0,'M58 81L136 12 170 8 153 32 79 75 102 51ZM79 44l29 34-15 6-23-38Z'],
  ['流火',0,3,0,0,'M108 7Q145 33 127 48L148 35Q161 83 110 88Q64 88 74 34L92 55Q111 48 108 7M111 52Q110 64 96 72Q119 93 126 64Z'],
  ['冰鏡',1,0,5,1,'M106 7l40 43-40 43-40-43ZM106 22L83 50l23 26 23-26ZM106 34l9 16-9 16-9-16Z'],
  ['追星',1,5,0,1,'M133 8l4 21 23 9-24 6-12 23-4-21-23-4 23-10ZM109 50L59 87 91 51ZM94 35L53 65 77 39Z'],
  ['潮城',2,0,14,0,'M65 26h14v12h11V15h13v12h9V15h13v23h12V26h13l-6 50-35 12-39-12ZM97 75l11-1 11 1V58Q108 41 97 58Z'],
  ['微瀾',0,0,3,0,'M52 53Q103 49 98 14Q145 21 136 50L154 44Q133 76 114 62Q127 40 110 38Q95 66 52 53M58 75Q88 57 111 73Q139 83 159 61Q140 99 106 84Q88 72 58 75'],
  ['穿雲',1,8,0,0,'M48 78L120 28 111 18 162 9 140 56 132 44Z M78 72L142 63 89 80Z','pierce'],
 ['飛沫',0,0,2,1,'M76 34Q60 57 77 59Q94 55 76 34M114 9Q63 75 113 88Q161 76 114 9M119 44Q139 76 107 79Z'],
 ['燼雨',2,12,0,0,'M66 69L97 12 85 66 70 78Z M99 78L133 13 119 76 103 89Z M136 70L162 36 154 70 140 81Z','burn'],
 ['霧衣',1,0,6,0,'M104 9L151 32 142 84 107 63 69 84 61 32ZM105 20L86 37 106 55 128 37Z','weaken'],
 ['星墜',3,27,0,0,'M129 7L124 36 156 52 123 60 108 94 99 67 58 64 96 44 89 17 110 30Z'],
 ['返潮',1,0,4,0,'M157 50Q131 117 64 72L57 86 54 41 97 56 80 60Q110 90 157 50M55 42Q90 -9 141 26L148 11 155 52 113 40 127 34Q97 12 55 42','echo'],
 ['炙風',1,6,0,0,'M45 43Q124 50 137 8L151 25Q119 60 45 43M63 56Q127 68 161 32Q136 90 63 56M89 76L143 69 116 92Z','echo'],
 ['雪壁',2,0,11,1,'M55 75L82 29 91 43 111 7 152 78ZM90 49L110 23 127 55 111 46 103 58Z']
].map(([name,cost,attack,block,draw,path,effect])=>({name,cost,attack,block,draw,path,effect,hot:attack>0}))
export const basic=cards.length
for(const c of cards.slice()){
  const n=[2,3,5,8][c.cost]
  cards.push({...c,name:c.name+'⁺',attack:c.attack?c.attack+n:0,block:c.block?c.block+n:0})
}
export const effects={pierce:'穿透護盾',burn:'本場每回合灼燒 3',weaken:'本回合敵攻 −4',echo:'若換色，再得 1 能量'}
export function describe(c){
  return [c.attack?c.attack+' 傷害':c.block+' 格擋',c.draw?'抽 1 張':'',effects[c.effect]].filter(Boolean).join('，')
}
export const acts=['月影渡口','霜晶峽谷','赤霞天門']
export const stops=['初戰','岔路','市集','險道','營火','首領']
export const charms=[
  ['暖玉','每場勝利回復 5 生命'],['日輪','每張火牌傷害 +2'],['冰環','每張潮牌格擋 +2'],
  ['晨鐘','首回合多 1 能量，抽 1 張'],['流星砂','共鳴穿透傷害 +5'],['潮汐石','每回合開始獲得 3 格擋'],
  ['錦囊','每回合多抽 1 張'],['星燈','每逢偶數回合多 1 能量'],['白羽','每場戰鬥開始獲得 10 格擋']
]
export const foes=[
 ['潮翼',42,[7,11,5,10],0,0],['沙鉗',49,[5,10,12],4,1],['霧靈',68,[9,6,16],6,2],['月蝕王',84,[8,13,5,17],7,0],
 ['冰螯',62,[8,13,9],6,1],['雪魄',67,[12,6,14],7,2],['凜翼',88,[9,16,8,18],8,0],['玄冰甲',111,[11,8,19,13],10,1],
 ['灼魂',80,[11,14,10],7,2],['火翎',85,[14,8,16],9,0],['熔岩鉗',108,[12,17,11,21],10,1],['燼之主',148,[13,10,20,14,22],12,2]
].map(([name,hp,pattern,guard,shape])=>({name,hp,pattern,guard,shape}))
export function difficulty(rank){
  if(!Number.isInteger(rank)||rank<1||rank>10)throw Error('難度必須為 1 到 10 階')
  return {percent:100+(rank-1)*5,bonus:rank-1+Math.max(0,rank-7),rest:27-rank,heal:35-rank*2}
}
export function starter(hot=6){
  const fire=[0,2,3,5,0,0,5,0,2],water=[1,4,7,6,1,1,4,1,6]
  return [...fire.slice(0,hot),...water.slice(0,12-hot)]
}
function random(s){
  s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0
  return s.seed/4294967296
}
function shuffle(list,rng=Math.random){
 for(let i=list.length-1;i>0;i--){
   const j=Math.floor(rng()*(i+1))
   ;[list[i],list[j]]=[list[j],list[i]]
 }
 return list
}
function drawCards(t,n){
 for(let i=0;i<n&&t.hand.length<10;i++){
   if(!t.pile.length){
     if(!t.discard.length)break
     t.pile=shuffle(t.discard,()=>random(t));t.discard=[]
   }
   t.hand.push(t.pile.pop())
 }
}
const choose=(s,list,n)=>shuffle([...list],()=>random(s)).slice(0,n)
const loot=s=>choose(s,[2,3,4,5,6,7,8,9,10,11,12,13,14,15],3)
const treasures=(s,n)=>choose(s,charms.map((_,i)=>i).filter(i=>!s.items.includes(i)),n)
const has=(s,i)=>s.items.includes(i)
const heal=(s,n)=>{s.hp=Math.min(s.max,s.hp+n)}
function note(s,text){
  s.message=text
  s.log.push(text)
  if(s.log.length>80)s.log.shift()
}
export function start(rank=1,hot=6,seed=Math.floor(Math.random()*4294967296)){
  difficulty(rank)
  if(!Number.isInteger(hot)||hot<3||hot>9)throw Error('牌組比例錯誤')
  const s={rank,hot,seed,hp:60,max:60,gold:35,act:0,step:0,deck:starter(hot),items:[],wins:0,turns:0,log:[]}
  enter(s)
  return s
}
function enter(s){
  s.offers=[]
  if(s.step===0){
    s.first=Math.floor(random(s)*2)
    battle(s,s.first)
  }
  if(s.step===1||s.step===3)s.phase='fork'
  if(s.step===2){
    s.phase='shop'
    s.offers=loot(s)
    s.trinket=treasures(s,1)[0]
    s.removed=false
    s.tonic=true
  }
  if(s.step===4)s.phase='camp'
  if(s.step===5)battle(s,3)
}
function advance(s){s.step++;enter(s)}
function newHand(s){
  const morning=has(s,3)&&s.round===1
  s.energy=3+Number(morning)+Number(has(s,7)&&s.round%2===0)
  s.armor=(has(s,5)?3:0)+(has(s,8)&&s.round===1?10:0)
  s.weak=0
  drawCards(s,5+Number(morning)+Number(has(s,6)))
}
function battle(s,kind){
  const foe=s.act*4+kind
  const enemy=Math.round(foes[foe].hp*difficulty(s.rank).percent/100)
  Object.assign(s,{foe,enemy,total:enemy,phase:'fight',round:1,shield:0,flips:0,last:null,burn:0,
    hand:[],pile:shuffle([...s.deck],()=>random(s)),discard:[]})
  newHand(s)
  note(s,acts[s.act]+' · 遭遇'+foes[foe].name+(kind===3?'，留意蓄盾與重擊。':'，交替出火牌和潮牌可觸發共鳴。'))
}
export function intent(s){
  const {pattern,guard}=foes[s.foe]
  const i=(s.round-1)%pattern.length
  const hit=pattern[i]+difficulty(s.rank).bonus+2*Math.floor((s.round-1)/pattern.length)
  return {hit:Math.max(0,hit-s.weak),guard:pattern[i]===Math.min(...pattern)?guard:0}
}
export const resonance=s=>has(s,4)?11:6
function apply(t,id){
  const c=cards[id],swap=t.last!==null&&t.last!==c.hot
  t.energy-=c.cost
  if(swap)t.flips++
  t.last=c.hot
  const burst=t.flips===2?resonance(t):0
  if(burst)t.flips=0
  const attack=c.attack+(c.hot&&has(t,1)?2:0)
  const absorbed=c.effect==='pierce'?0:Math.min(t.shield,attack)
  t.shield-=absorbed
  t.enemy=Math.max(0,t.enemy-attack+absorbed-burst)
  t.armor+=c.block+(!c.hot&&has(t,2)?2:0)
  if(c.effect==='burn')t.burn+=3
  if(c.effect==='weaken')t.weak+=4
  if(c.effect==='echo'&&swap)t.energy++
  return burst
}
function win(s){
  s.turns++
  s.wins++
  const boss=s.step===5,elite=s.foe%4===2
  s.earned=boss?45:elite?55:30
  s.gold+=s.earned
  if(has(s,0))heal(s,5)
  s.prize=elite?treasures(s,1)[0]:null
  if(elite)s.items.push(s.prize)
  s.phase=boss?s.act===2?'won':'treasure':'reward'
  s.offers=boss?treasures(s,3):loot(s)
  note(s,'擊敗'+foes[s.foe].name+'，獲得 '+s.earned+' 金幣。')
}
export function play(s,i){
  if(s.phase!=='fight'||!Number.isInteger(i))return
  const id=s.hand[i],c=cards[id]
  if(!c||c.cost>s.energy)return
  const before=s.enemy,armor=s.armor
  s.hand.splice(i,1)
  const burst=apply(s,id)
  if(s.enemy&&c.draw)drawCards(s,c.draw)
  s.discard.push(id)
  note(s,[c.name,before>s.enemy?'傷害 '+(before-s.enemy):'',burst?'含共鳴 '+burst:'',s.armor>armor?'格擋 +'+(s.armor-armor):'',c.draw?'抽 1 張':''].filter(Boolean).join(' · '))
  if(!s.enemy)win(s)
}
export function end(s){
  if(s.phase!=='fight')return
  s.enemy=Math.max(0,s.enemy-s.burn)
  if(!s.enemy)return win(s)
  const {hit,guard}=intent(s),damage=Math.min(s.hp,Math.max(0,hit-s.armor))
  s.hp-=damage
  s.turns++
  note(s,'第 '+s.round+' 回合 · 敵攻 '+hit+'，抵擋 '+Math.min(hit,s.armor)+'，失去 '+damage+' 生命。')
  if(!s.hp){s.phase='lost';return}
  s.shield=guard
  s.discard.push(...s.hand)
  s.hand=[]
  s.round++
  newHand(s)
}
export const prices=[35,40,45,65,25,35]
export function action(s,op,i){
  const offer=s.offers[i],rules=difficulty(s.rank)
  switch(s.phase){
    case 'fight':
      if(op==='play')play(s,i)
      if(op==='end')end(s)
      break
    case 'fork':
      if(op==='fight')battle(s,1-s.first)
      if(op==='elite'&&s.step===3)battle(s,2)
      if(s.step===1){
        if(op==='trade'&&s.hp>6){s.gold+=55;s.hp-=6;note(s,'打撈寶箱，獲得 55 金幣。');advance(s)}
        if(op==='spring'){heal(s,10);note(s,'飲用泉水，回復生命。');advance(s)}
      }
      break
    case 'reward':
      if(op==='take'&&offer!=null){s.deck.push(offer);note(s,'已加入「'+cards[offer].name+'」。');advance(s)}
      if(op==='skip'){s.gold+=10;note(s,'已略過選牌，獲得 10 金幣。');advance(s)}
      break
    case 'treasure':
      if(op==='take'&&offer!=null){
        s.items.push(offer);heal(s,rules.heal)
        s.act++;s.step=0;enter(s)
      }
      break
    case 'shop':
      if(op==='leave'){s.message='';advance(s);break}
      if(op==='remove'&&!s.removed&&s.deck.length>8&&s.deck[i]!=null&&s.gold>=prices[5]){
        const [removed]=s.deck.splice(i,1)
        s.removed=true;s.gold-=prices[5]
        note(s,'已移除「'+cards[removed].name+'」。')
      }
      if(op!=='buy'||s.gold<prices[i])break
      if(i===3&&s.trinket!=null){
        s.items.push(s.trinket);note(s,'取得'+charms[s.trinket][0]);s.trinket=null
      }else if(i===4&&s.tonic&&s.hp<s.max){
        heal(s,15);s.tonic=false;note(s,'已飲用回復藥。')
      }else if(offer!=null){
        s.deck.push(offer);s.offers[i]=null;note(s,'已加入「'+cards[offer].name+'」。')
      }else break
      s.gold-=prices[i]
      break
    case 'camp':
      if(op==='rest'){heal(s,rules.rest);advance(s)}
      if(op==='upgrade'&&s.deck[i]<basic){s.deck[i]+=basic;advance(s)}
  }
}
export function bestMove(s){
 let best=null
 function search(t,hand,order,draw){
   const lost=Math.max(0,intent(t).hit-t.armor)
   const score=t.enemy<=t.burn?10000-order.length:(s.enemy-t.enemy)+draw*1.3-lost*1.5-(lost>=t.hp?500:0)+t.flips+t.burn*1.5
   if(!best||score>best.score)best={score,order}
   if(t.enemy<=t.burn)return
   const seen=new Set()
   for(const i of hand){
     const id=s.hand[i],c=cards[id]
     if(c.cost>t.energy||seen.has(id))continue
     seen.add(id)
     const next={...t};apply(next,id)
     search(next,hand.filter(n=>n!==i),order.concat(i),draw+c.draw)
   }
 }
 search(s,s.hand.map((_,i)=>i),[],0)
 return best.order
}
