import {cost} from './engine.js?v=19'

// One enemy, one player turn plus its resolution. A simulation never edits the run.
export function turnDefaults(s){
  const has=id=>s.relics.includes(id)
  return {
    energy:3,incoming:0,hits:1,target:0,enemyBlock:0,
    block:has('ANCHOR')?10:0,strength:Number(has('VAJRA'))+3*Number(has('SWORD_OF_JADE')),
    dex:Number(has('ODDLY_SMOOTH_STONE')),vigor:has('AKABEKO')?8:0,
    vulnerable:Number(has('BAG_OF_MARBLES')),weak:Number(has('RED_MASK')),reduction:0,
    poison:has('TWISTED_FUNNEL')?4:0,doom:0,osty:has('PHYLACTERY_UNBOUND')?7:has('BOUND_PHYLACTERY')?1:0,
    stars:has('DIVINE_DESTINY')?7:has('DIVINE_RIGHT')?3:0,
    aim:has('STORYTELLER')?12:has('SONG_BOW')?6:0,
    arrows:1,pierced:0,stretch:has('EXERCISE_MAT')?6:0,
    lightning:has('INFUSED_CORE')?3:has('CRACKED_CORE')?1:0,
    frost:0,focus:Number(has('DATA_DISK')),slots:has('RUNIC_CAPACITOR')?6:3,
    attacks:0,skills:0,emptyDraw:false
  }
}

const shotsToPull=['RECALL','UPROOT','WREST']
const evoke=['DUALCAST','MULTI_CAST']
const timedPowers={
  AFTERIMAGE:'after',RAGE:'rage',ACCURACY:'accuracy',CALCIFY:'calcify',
  CHILD_OF_THE_STARS:'child',BLACK_HOLE:'blackHole',THE_SEALED_THRONE:'throne',
  LULLABY:'lullaby',VIOLENT_CHORD:'chord',TUNE:'tune',SONG_PATH:'song',
  PANACHE:'panache',OBLIVION:'oblivion',CALTROPS:'thorns',ENVENOM:'venom'
}
function action(entry,i,cards){
  const c=cards.get(entry.id),id=c.id
  const t=entry.plus&&c.improved||c.text
  const num=(re,src=t)=>Number(src.match(re)?.[1]||0)
  // Never award triggered, future or ally effects as immediate damage or block.
  const conditionalNow=shotsToPull.includes(id)||['NAIL','BONE_SHARDS'].includes(id)
  const source=conditionalNow?t.replace(/^若[^，]+，則?/,''):t
  const direct=source.replace(/ +造成/g,'造成').split(/。\s*/).filter(part=>!/(?:每當|回合開始|回合結束|下回合|下個回合|每回合|下一回合|其他玩家|另一名玩家|盟友|本場戰鬥中每|手牌中每|^每有|^每打出|^當你|^本回合每|^若|^如果)/.test(part)).join('。')
  const first=re=>num(re,direct)
  const xHits=/造成 X 次|傷害 X 次/.test(t)
  const scaling=['FINISHER','FLECHETTES','BARRAGE','LUNAR_BLAST','RADIATE','FIEND_FIRE','HELIX_DRILL'].includes(id)
  const damage=scaling?num(/造成 (\d+) 點傷害/):first(/(?:^|。|，|、|敵人|敵方|奧斯提|箭矢)造成(?: [0-9X]+ 次|兩次)? ?(\d+) 點傷害/)
  const shot=t.startsWith('射出一支箭矢')
  const block=id==='BONE_SHARDS'||id==='SECOND_WIND'?num(/獲得 (\d+) 點格擋/):first(/(?:^|。|，|並)獲得 (\d+) 點格擋/)
  const draw=first(/抽 (\d+) 張牌/)
  const weak=first(/施加[^。]*?(\d+) 層虛弱/)||first(/施加 (\d+) 層易傷[與和]虛弱/)
  const vuln=first(/施加[^。]*?(\d+) 層易傷/)||first(/施加 (\d+) 層虛弱[與和]易傷/)
  const energy=entry.energy??cost(c,entry.plus)
  const trigger=timedPowers[id]
  const amount=id==='CHILD_OF_THE_STARS'?num(/獲得 (\d+) 點格擋/):['PANACHE','BLACK_HOLE'].includes(id)?num(/造成 (\d+) 點傷害/):num(/(\d+)/)
  return {i,c,id,energy,override:entry.energy!=null,stars:c.stars||0,t,damage,block,shot,draw,weak,vuln,trigger,amount,
    pull:shotsToPull.includes(id),ostyAttack:/^奧斯提(?:對所有敵人 )?造成/.test(t)||id==='BONE_SHARDS',
    times:first(/造成 (\d+) 次 /)||first(/點傷害 (\d+) 次/)||(/造成兩次|點傷害兩次/.test(direct)?2:1),
    aim:first(/獲得 (\d+) 層瞄準/),multiplier:num(/效果為 (\d+) 倍/)||1,
    summon:first(/召喚 (\d+)/),melody:[...'哇啾嘰'].filter(m=>c.name.includes(m)),
    gain:first(/(?:^|。)獲得 (\d+) 能量/),starGain:first(/(?:^|。)獲得 (\d+) 星辰/),
    strength:first(/(?:^|。)獲得 (\d+) 層力量/),dex:first(/(?:^|。)獲得 (\d+) 層敏捷/),
    stretch:first(/獲得 (\d+) 層伸展/),xHits,
    reduction:first(/敵人(?:本回合)?失去 (\d+) 層力量/),
    loss:first(/(?:^|。)失去 (\d+) 點生命/),
    poison:id==='BUBBLE_BUBBLE'?num(/施加 (\d+) 層中毒/):first(/施加 (\d+) 層中毒/),
    doom:first(/施加 (\d+) 層惡兆/),
    lightning:first(/凝聚 (\d+) 個閃電/),frost:id==='CHILL'?1:first(/凝聚 (\d+) 個冰霜/),
    focus:first(/獲得 (\d+) 層集中/)-first(/失去 (\d+) 層集中/),
    shivs:first(/將 (\d+) 張小刀加入/),exhaust:c.keywords.includes('消耗')&&!(entry.plus&&c.up?.remove_exhaust),
    choice:/丟棄|消耗你|消耗 \d+ 張牌|隨機|選擇|轉化|抽牌堆頂部|將.+加入你的手牌|打出你/.test(t)
  }
}
function prepare(s,cards){
  const v={...turnDefaults(s),...s.turn}
  v.hits=Math.max(1,Math.min(20,v.hits|0))
  v.energy=Math.max(0,Math.min(99,v.energy|0))
  v.attacks=Math.max(0,Math.min(999,v.attacks|0))
  v.skills=Math.max(0,Math.min(999,v.skills|0))
  const actions=(s.hand||[]).slice(0,10).map((e,i)=>action(e,i,cards))
  const slots=Math.min(20,Math.max(0,v.slots))
  v.lightning=Math.max(0,v.lightning)
  v.frost=Math.max(0,v.frost)
  const orbs='L'.repeat(Math.min(slots,v.lightning))+'F'.repeat(Math.min(Math.max(0,slots-v.lightning),v.frost))
  const initial={...v,...s.mechanics,stunned:false,slots,orbs,mask:0,hp:s.hp,enemy:v.target||null,notes:'',damage:0,utility:0,
    energySpent:0,freeHand:false,cheap:false,noDraw:false,intangible:false,quiet:1,exposeShot:1,honing:1,claw:0,ostyHits:0,shivs:0,thorns:0,
    reflection:false,remaining:10,plays:0,starTotal:0,after:0,child:0,throne:0,
    rage:0,accuracy:0,calcify:0,blackHole:0,oblivion:0,venom:0,panache:0,
    lullaby:0,chord:0,song:0,tune:0,draws:0}
  return {initial,actions,s,has:id=>s.relics.includes(id)}
}
function spendFor(p,a,ctx){
  if(p.freeHand&&a.energy!=='X')return 0
  if(p.cheap&&a.energy>1)return 1
  if(a.override)return a.energy
  if(a.id==='FLATTEN'&&p.ostyHits)return 0
  if(a.id==='CODA')return Math.max(0,a.energy-2*p.notes.length)
  if(a.id==='CHO_LIMBS'&&/[哇嘰]/.test(p.notes))return Math.max(0,a.energy-2)
  if(a.energy==='X')return p.energy
  if(ctx.has('BRILLIANT_SCARF')&&p.plays===5)return 0
  return a.energy+Number(a.c.type==='能力'&&ctx.has('SPIKED_GAUNTLETS'))
}
function reason(p,a,ctx){
  if(p.hp<=0)return '生命已耗盡'
  if(p.enemy===0)return '目標已擊倒'
  if(!a)return '找不到這張手牌'
  if(p.mask&1<<a.i)return '這張手牌已用過或已離手'
  if(p.remaining<=0||ctx.has('VELVET_CHOKER')&&p.plays>=6)return '已達本回合出牌上限'
  if(a.c.team&&!ctx.s.team)return '限多人模式'
  if(!['攻擊','技能','能力'].includes(a.c.type)||a.energy==null||a.energy<0||a.c.keywords.includes('無法打出'))return '這張牌無法主動打出'
  if(a.id==='GRAND_FINALE'&&!p.emptyDraw)return '需先確認抽牌堆已空'
  if(a.id==='THE_GAMBIT'||/立刻死亡|擊敗自己/.test(a.t))return '未模擬即死條件，請另外評估'
  if(a.energy==='X'&&!p.energy&&!ctx.has('CHEMICAL_X'))return '沒有可用的 X 費能量'
  const spend=spendFor(p,a,ctx)
  if(spend>p.energy)return '能量不足，還差 '+(spend-p.energy)+' 點'
  if(a.stars==='X'?!p.stars:a.stars>p.stars)return '星辰不足'
  if(a.shot&&!p.arrows)return '沒有箭矢，先拔箭或補充箭矢'
  if((a.pull||a.id==='NAIL')&&!p.pierced)return '需要目標處於貫穿狀態'
  if(evoke.includes(a.id)&&!p.orbs.length)return '沒有可激發的閃電或冰霜球'
  if(a.ostyAttack&&!p.osty)return '請先召喚奧斯提'
  if(a.id==='BUBBLE_BUBBLE'&&!p.poison)return '需要目標已中毒'
  if(a.id==='CLASH'&&ctx.actions.some(b=>!(p.mask&1<<b.i)&&b.c.type!=='攻擊'))return '手牌中仍有非攻擊牌'
  if(a.loss&&a.loss-Number(ctx.has('TUNGSTEN_ROD'))>=p.hp)return '失去生命後無法存活'
  return ''
}
function hit(p,amount,bypass=false){
  if(amount<=0||p.enemy===0)return
  const shield=bypass?0:Math.min(p.enemyBlock,amount)
  p.enemyBlock-=shield
  let loss=amount-shield
  if(loss&&p.slippery){loss=1;p.slippery--}
  if(p.perHit)loss=Math.min(loss,p.perHit)
  if(p.hardShell){loss=Math.min(loss,p.limit);p.limit-=loss}
  p.damage+=loss+shield
  if(p.enemy!=null)p.enemy=Math.max(0,p.enemy-loss)
  if((p.stunShield&&shield>0&&!p.enemyBlock)||(p.stunAt&&loss&&p.enemy>0&&p.enemy<=p.stunAt))p.stunned=true
}
function orb(p,type,has,active){
  if(type==='L')hit(p,Math.max(0,(active?8:3)+p.focus+Number(has('INFUSED_CORE'))))
  if(type==='F')p.block+=Math.max(0,(active?5:2)+p.focus)
}
function channel(p,type,has){
  if(!p.slots)return
  if(p.orbs.length===p.slots){
    orb(p,p.orbs[0],has,true)
    p.orbs=p.orbs.slice(1)
  }
  p.orbs+=type
}
function attackTriggers(n,has){
  n.attacks++
  n.block+=n.rage+Number(has('DAUGHTER_OF_THE_WIND'))
  if(n.attacks%3===0){
    if(has('ORNAMENTAL_FAN'))n.block+=4
    if(has('SHURIKEN'))n.strength++
    if(has('KUNAI'))n.dex++
    if(has('KUSARIGAMA'))hit(n,6)
  }
}
function strike(n,amount,times,has,osty=false){
  const raw=Math.max(0,Math.floor((amount+(osty?n.calcify:n.strength+n.vigor))*(n.vulnerable?(has('PAPER_PHROG')?1.75:1.5):1)))
  for(let k=0;k<times&&n.enemy!==0;k++){
    const perHit=n.flutter?Math.floor(raw/2):raw
    const priorBlock=n.enemyBlock,unblocked=perHit>priorBlock
    hit(n,perHit)
    if(unblocked&&n.flutter){
      n.flutter--
      if(!n.flutter)n.stunned=true
    }
    if(unblocked&&n.venom)n.poison+=n.venom+Number(has('SNECKO_SKULL'))
    if(perHit>=30&&has('MIGHTY_WINGS'))n.strength+=2
    if(n.reaper&&unblocked)n.doom+=perHit-Math.min(perHit,priorBlock)
  }
  if(!osty)n.vigor=0
}
function play(p,a,ctx){
  const {id,c}=a,{has}=ctx
  const spend=spendFor(p,a,ctx),stars=a.stars==='X'?p.stars:a.stars
  const x=a.stars==='X'?stars:spend+Number(a.energy==='X'&&has('CHEMICAL_X'))*2
  const n={...p,mask:p.mask|1<<a.i,energy:p.energy-spend+a.gain,stars:p.stars-stars+a.starGain+p.throne,
    hp:p.hp-Math.max(0,a.loss-Number(has('TUNGSTEN_ROD'))),plays:p.plays+1,remaining:p.remaining-1}
  const attack=c.type==='攻擊'
  n.energySpent+=spend
  const held=()=>ctx.actions.filter(b=>!(n.mask&1<<b.i))
  if(id==='BULLET_TIME')n.freeHand=true
  if(id==='ENLIGHTENMENT')n.cheap=true
  if(id==='WRAITH_FORM')n.intangible=true
  if(id==='DOUBLE_ENERGY')n.energy*=2
  if(id==='ENCORE')n.remaining=Math.min(n.remaining,1)
  if(id==='EXPOSE'){if(n.stunShield&&n.enemyBlock)n.stunned=true;n.enemyBlock=0}
  if(stars&&!p.starTotal&&has('MINI_REGENT'))n.strength++
  n.starTotal+=stars
  n.block+=p.after+p.child*stars
  if(has('GALACTIC_DUST'))n.block+=10*(Math.floor(n.starTotal/10)-Math.floor(p.starTotal/10))
  if(p.blackHole)hit(n,p.blackHole*(Number(stars>0)+Number(a.starGain>0)+Number(p.throne>0)))
  let times=a.xHits?x:a.times
  if(['MELODIC_SHOT','RHYTHM_STRIKE'].includes(id))times+=p.notes.length
  if(id==='HEAVENLY_DRILL'&&x>=4)times*=2
  if(id==='FINISHER')times=p.attacks
  if(id==='FLECHETTES')times=held().filter(b=>b.c.type==='技能').length
  if(id==='BARRAGE')times=p.orbs.length
  if(id==='LUNAR_BLAST')times=p.skills
  if(id==='RADIATE')times=p.stars-ctx.initial.stars+p.starTotal
  if(id==='HELIX_DRILL')times=p.energySpent
  if(id==='FIEND_FIRE')times=held().length
  if(id==='DISMANTLE'&&p.vulnerable)times=2
  if(id==='RATTLE')times+=p.ostyHits
  if(id==='WAH_BLAST'&&/[啾嘰]/.test(p.notes))times=2
  if(id==='SPITE'&&p.hp<ctx.s.hp)times=Number(a.t.match(/擊中 (\d+)/)?.[1]||2)
  if(times>1&&has('THUMBSCREW'))times++
  let base=id==='BODY_SLAM'?p.block:a.damage
  if(id==='UNLEASH')base+=p.osty
  if(id==='CLAW'){base+=n.claw;n.claw+=Number(a.t.match(/提高 (\d+)/)?.[1]||0)}
  if(id==='WAH_HAMMER'&&p.pierced)base*=2
  if(id==='SHIV')base+=p.accuracy
  if(c.name.includes('打擊')&&has('STRIKE_DUMMY'))base+=3
  if(id==='QUIETUS')n.quiet=a.t.includes('三倍')?3:2
  if(id==='DISLIKE_YOU')n.exposeShot=a.t.includes('75%')?1.75:1.5
  if(id==='HONING')n.honing*=2
  if(a.shot){
    base=Math.floor((base+p.aim*a.multiplier)*p.quiet*p.exposeShot*p.honing)
    n.quiet=n.exposeShot=1
    n.aim=0
    n.arrows--
  }
  if(attack&&base)strike(n,base,times,has,a.ostyAttack)
  if(p.pierced&&attack&&base)n.pierced=Math.max(0,p.pierced-times)
  if(a.pull)n.pierced=0
  if(p.pierced&&!n.pierced){
    n.arrows++
    if(has('TWINE'))n.block+=4
    if(id==='EPIC_RETRIEVAL')n.energy+=Number(a.t.match(/獲得 (\d+)/)?.[1]||0)
  }
  if(id==='BOW_SMACK'&&p.pierced)n.energy++
  if(a.shot)n.pierced=3
  if(id==='QUIVER')n.arrows++
  if(id==='BLOSSOM_SHOT')n.stretch+=n.damage-p.damage
  if(id==='MIRAGE'&&p.poison)n.block+=Math.max(0,p.poison+p.dex)
  if(a.block){
    let count=1
    if(id==='HARMONIC_SHIELD')count+=p.notes.length
    if(id==='CHO_LIMBS'||id==='CHO_FIRM'&&p.arrows)count=2
    if(id==='DEATHS_DOOR'&&p.doom>ctx.initial.doom)count=3
    if(id==='SECOND_WIND'){
      const lost=held().filter(b=>b.c.type!=='攻擊')
      for(const b of lost)n.mask|=1<<b.i
      count=lost.length
      if(has('CHARONS_ASHES'))hit(n,3*count)
    }
    n.block+=Math.max(0,a.block+p.dex)*count+p.stretch
    n.stretch=0
  }
  n.stretch+=a.stretch
  n.aim+=a.aim*(id==='BRACE'?x:1)
  n.osty+=a.summon*(id==='DIRGE'?x:1)
  if(id==='BONE_SHARDS')n.osty=0
  if(a.ostyAttack){n.ostyHits++;if(has('BONE_FLUTE'))n.block+=2}
  n.strength+=a.strength
  n.dex+=a.dex
  n.focus+=a.focus
  function debuff(key,amount){
    if(!amount)return
    if(n.artifact)n.artifact--
    else n[key]+=amount
  }
  debuff('vulnerable',a.vuln)
  debuff('weak',a.weak)
  debuff('reduction',a.reduction)
  if(a.poison)for(let k=0;k<(id==='BOUNCING_FLASK'?Number(a.t.match(/中毒 (\d+)/)?.[1]||1):1);k++)debuff('poison',a.poison+Number(has('SNECKO_SKULL')))
  if(id==='OUTBREAK'){hit(n,n.poison,true);n.poison=Math.max(0,n.poison-1)}
  n.doom+=a.doom+p.oblivion+(id==='NO_ESCAPE'?Math.floor(p.doom/10)*5:0)
  if(id==='END_OF_DAYS'&&n.enemy!=null&&n.doom>=n.enemy)n.enemy=0
  if(id==='REAPER_FORM')n.reaper=true
  if(id==='REFLECT')n.reflection=true
  if(id==='FLAME_BARRIER')n.thorns+=Number(a.t.match(/造成 (\d+)/)?.[1]||0)
  if(a.trigger)n[a.trigger]+=a.amount
  if(id==='STEADY_CADENCE'){if(!p.noDraw)n.draws+=p.notes.length;n.notes=''}
  for(const note of a.melody){
    if(n.notes.includes(note))continue
    n.notes+=note
    if(note==='哇')hit(n,p.chord)
    if(note==='啾')n.block+=p.song
    if(note==='嘰')n.aim+=p.tune
    if(n.notes.length===3)n.block+=p.lullaby
  }
  if(id==='CAPACITOR')n.slots+=Number(a.t.match(/(\d+)/)?.[1]||0)
  for(let i=0;i<a.lightning;i++)channel(n,'L',has)
  for(let i=0;i<a.frost;i++)channel(n,'F',has)
  if(evoke.includes(id)){
    for(let i=0;i<(id==='DUALCAST'?2:x);i++)orb(n,n.orbs[0],has,true)
    n.orbs=n.orbs.slice(1)
  }
  if(attack)attackTriggers(n,has)
  if(c.type==='技能'&&++n.skills%3===0&&has('LETTER_OPENER'))hit(n,5)
  if(c.type==='能力'&&has('LOST_WISP'))hit(n,8)
  if(a.exhaust&&has('CHARONS_ASHES'))hit(n,3)
  if(n.plays%5===0)hit(n,p.panache)
  const shivs=id==='STORM_OF_STEEL'?held().length:a.shivs
  if(/消耗你的手牌|丟棄你的手牌/.test(a.t)){
    if(a.t.includes('消耗你的手牌')&&has('CHARONS_ASHES'))hit(n,3*held().length)
    n.mask=(1<<ctx.actions.length)-1
  }
  if(id==='VOID_FORM')n.remaining=0
  if(shivs){
    // Resolve the deterministic free attacks as a group, up to the hand/play limit.
    const free=10-held().length
    for(let i=0;i<Math.min(free,shivs)&&n.remaining&&n.enemy!==0;i++){
      if(has('VELVET_CHOKER')&&n.plays>=6)break
      strike(n,4+n.accuracy,1,has)
      attackTriggers(n,has)
      n.block+=n.after
      n.shivs++;n.plays++;n.remaining--
      if(has('CHARONS_ASHES'))hit(n,3)
      if(n.plays%5===0)hit(n,p.panache)
    }
  }
  if(!p.noDraw)n.draws+=a.draw
  if(n.draws>p.draws)n.emptyDraw=false
  if(id==='BATTLE_TRANCE'||id==='BULLET_TIME')n.noDraw=true
  n.utility+=(n.draws>p.draws?3:0)+(a.vuln&&!p.vulnerable?2:0)+(a.starGain||a.aim||a.gain?1:0)
  return n
}

// Resolve passives, poison, individual hits and finally Doom.
function settle(p,{has,s,initial}){
  const n={...p}
  if(n.enemy!==0){
    if(!n.block&&has('ORICHALCUM'))n.block=6
    for(const type of n.orbs)orb(n,type,has,false)
    hit(n,n.poison,true)
  }
  const block=n.block,preKill=n.enemy===0
  const alreadyWeak=initial.displayedAttack&&initial.weak>0
  const weakFactor=p.weak&&!alreadyWeak?(has('PAPER_KRANE') ? 0.6 : 0.75):1
  const perHit=Math.min(p.intangible?1:Infinity,Math.floor(Math.max(0,p.incoming-p.reduction)*weakFactor*
    (p.notes.length===3&&has('CONDUCTORS_BATON') ? 0.75 : 1)))
  const interrupted=n.stunned
  let incoming=0,blocked=0,absorbed=0,received=0
  for(let k=0;!interrupted&&k<p.hits&&p.incoming>0&&n.hp>0&&n.enemy!==0;k++){
    incoming+=perHit
    const guard=Math.min(n.block,perHit)
    blocked+=guard
    n.block-=guard
    const bodyguard=Math.min(n.osty,perHit-guard)
    absorbed+=bodyguard
    n.osty-=bodyguard
    const loss=Math.max(0,perHit-guard-bodyguard-Number(has('TUNGSTEN_ROD')))
    received+=loss
    n.hp=Math.max(0,n.hp-loss)
    if(n.hp>0)hit(n,n.thorns+(n.reflection?guard:0))
  }
  const doomKill=n.hp>0&&n.enemy>0&&n.doom>=n.enemy
  if(doomKill)n.enemy=0
  const stunned=n.enemy!==0&&interrupted
  const interruptedNext=!!(n.enemy!==0&&!interrupted&&(n.stunned||p.imbalance&&incoming>0&&blocked===incoming))
  return {stunned,interruptedNext,block,remainingBlock:n.block,damage:n.damage,extraDamage:n.damage-p.damage,hp:n.hp,enemy:n.enemy,
    enemyBlock:n.enemyBlock,incoming,blocked,absorbed,received,preKill,doomKill,selfLoss:s.hp-p.hp}
}
function effects(p,n,a){
  const list=[]
  const delta=(key,label)=>{
    const d=n[key]-p[key]
    if(d)list.push(label+(d>0?' +':' ')+d)
  }
  if(n.shivs>p.shivs)list.push('連打 '+(n.shivs-p.shivs)+' 張小刀')
  if(n.damage>p.damage)list.push('傷害 '+(n.damage-p.damage))
  if(n.hp<p.hp)list.push('失去 '+(p.hp-n.hp)+' 生命')
  for(const [key,label] of Object.entries({block:'格擋',aim:'瞄準',arrows:'箭矢',pierced:'貫穿',stretch:'伸展',stars:'星辰',
    osty:'奧斯提',strength:'力量',dex:'敏捷',focus:'集中',weak:'敵方虛弱',vulnerable:'敵方易傷',reduction:'敵方降力',
    poison:'中毒',doom:'惡兆',draws:'抽牌'}))delta(key,label)
  if(n.orbs!==p.orbs)list.push('充能球 '+(n.orbs.replaceAll('L','雷').replaceAll('F','冰')||'無'))
  if(n.notes!==p.notes)list.push('旋律 '+(n.notes||'無'))
  if(n.energy>p.energy)delta('energy','淨能量')
  if(n.freeHand&&!p.freeHand)list.push('手牌本回合免費')
  if(n.intangible&&!p.intangible)list.push('無形生效')
  if(n.cheap&&!p.cheap)list.push('手牌費用降至 1')
  if(a.trigger)list.push(a.c.name+' 生效')
  if(n.enemy===0)list.push('擊倒目標')
  else if(!p.stunned&&n.stunned)list.push('觸發擊暈')
  if(p.artifact>n.artifact)list.push('消耗人工製品 '+(p.artifact-n.artifact)+' 層')
  return list.join(' · ')
}

export function simulateTurn(s,cards,order){
  const ctx=prepare(s,cards),steps=[],warnings=new Set()
  let p=ctx.initial,problem=null
  for(const index of order){
    if(p.enemy===0)break
    const a=ctx.actions[index]
    const why=reason(p,a,ctx)
    if(why){problem={index,reason:why};break}
    const next=play(p,a,ctx)
    const desc=effects(p,next,a)
    if(a.shivs||next.shivs>p.shivs)warnings.add('計入生成後可立即打出的小刀')
    if(!desc)warnings.add(a.c.name+' 的效果未計入或尚未觸發')
    if(next.draws>p.draws)warnings.add('抽到新牌後請更新手牌再試算')
    if(a.choice&&!a.shivs)warnings.add(a.c.name+' 的選牌、棄牌或隨機效果需自行核對')
    steps.push({index,spend:spendFor(p,a,ctx),remaining:next.energy,effects:desc||'未計入額外效果',after:next})
    p=next
  }
  const outcome=settle(p,ctx)
  return {initial:ctx.initial,order:steps.map(step=>step.index),steps,problem,warnings:[...warnings],outcome,
    damage:outcome.damage,block:outcome.block,energy:p.energy}
}
function grade(p,ctx){
  const o=settle(p,ctx)
  const lost=ctx.s.hp-o.hp
  if(!o.hp)return -1e6+o.damage-o.received*3-o.selfLoss*3
  if(o.enemy===0)return 1e7-lost*1000-p.plays*10+Math.min(99,p.energy)*.01
  const defense=ctx.s.hp<=ctx.s.max*.35?4:1.6
  return (o.stunned?24:o.interruptedNext?8:0)+Math.min(o.damage,1e6)-lost*defense+p.utility+Math.min(p.doom,o.enemy??p.doom)*.45-p.plays*.05
}

// Keep a bounded group of candidate orders. Different copies have separate bits.
export function recommendTurn(s,cards){
  const ctx=prepare(s,cards)
  // Prefer applying free Weak first only when the simulated outcomes tie.
  // A lethal line or a better setup (e.g. Vulnerable first) still wins.
  const compare=(a,b)=>b.score-a.score||b.freeWeak-a.freeWeak
  let best={p:ctx.initial,order:[],score:grade(ctx.initial,ctx),freeWeak:0}
  let beam=[best]
  for(let depth=0;depth<ctx.actions.length&&beam.length;depth++){
    const candidates=new Map()
    for(const {p,order,freeWeak} of beam){
      const seen=new Set()
      for(const a of ctx.actions){
        if(reason(p,a,ctx))continue
        const copy=a.id+'|'+a.t+'|'+a.energy+'|'+a.override
        if(seen.has(copy))continue
        seen.add(copy)
        const n=play(p,a,ctx)
        const score=grade(n,ctx)
        const opensWithWeak=depth===0&&!p.weak&&a.weak>0&&spendFor(p,a,ctx)===0
        const candidate={p:n,score,order:[...order,a.i],freeWeak:opensWithWeak?1:freeWeak}
        if(compare(candidate,best)<0)best=candidate
        if(!n.remaining||n.enemy===0)continue
        const key=[n.mask,n.energy,n.stars,n.aim,n.pierced,n.arrows,n.orbs,n.block,n.osty,n.hp,n.strength,n.dex,
          n.vigor,n.stretch,n.notes,n.quiet,n.exposeShot,n.poison,n.doom,n.enemyBlock,n.remaining,n.energySpent,n.stunned,n.artifact,n.flutter,n.limit,n.slippery,n.weak,n.vulnerable,n.reduction].join(',')
        if(!candidates.has(key)||compare(candidate,candidates.get(key))<0)candidates.set(key,candidate)
      }
    }
    beam=[...candidates.values()].sort(compare).slice(0,100)
  }
  return simulateTurn(s,cards,best.order)
}
