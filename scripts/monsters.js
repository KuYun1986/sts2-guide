// Bestiary build for the guide only. Art and stats are not used by the separate duel.
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Converter} from 'opencc-js'
import {paths} from './monsterPaths.js'
import db from '../site/data.json' with {type:'json'}

const raw='https://raw.githubusercontent.com/'
const codex='ptrlrd/spire-codex/4fb7cdf19abd7faf8ab0615ef2bc7c1fd84f30d0'
const extra='kaku1130/slaythespire2/6332ae0698d18fb24a875627ebd31b1f0ebbd25e/assets/'
const version='v0.115.0'
const cn=Converter({from:'t',to:'cn'})
const tw=Converter({from:'cn',to:'t'})
const get=(path,local)=>local&&existsSync(local)?readFileSync(local):
  execFileSync('curl',['-fsSL','--retry','2',raw+path],{maxBuffer:8000000})
const dir=process.env.MONSTER_DATA
const data=(lang,type='monsters')=>JSON.parse(get(codex+'/data-beta/'+version+'/'+lang+'/'+type+'.json',dir&&dir+'/'+lang+'-'+type+'.json'))
const byId=rows=>Object.fromEntries(rows.map(x=>[x.id,x]))
const source=data('zht'),zh=byId(data('zhs')),en=byId(data('eng')),powers=byId(data('zht','powers'))
const out='site/art/monsters/'
mkdirSync(out,{recursive:true})
const alternate={CRUSHER:'hive/crusher',ROCKET:'hive/rocket',SCROLL_OF_BITING:'glory/scroll-of-biting',LIVING_FOG:'underdocks/living-fog',CUBEX_CONSTRUCT:'shared/cubex-construct',FOSSIL_STALKER:'underdocks/fossil-stalker',MYSTERIOUS_KNIGHT:'hive/mysterious-knight',TUNNELER:'hive/tunneler'}
function portrait(a){
  const file=a.image_url.split('/').pop().replace('.webp','.png')
  const alt=alternate[a.id]
  const icon={BYRDINE_MONSTER:'byrdine',WUPPY:'wuppy'}[a.id]
  const url=alt?extra+'monsters/images/'+alt+'.webp':icon?extra+'relics/images/event/'+icon+'.png':
    codex+'/backend/static/images/monsters/'+file
  const target=out+a.id.toLowerCase()+'.webp'
  if(!existsSync(target)||process.env.REBUILD_MONSTERS){
    const local=alt?'k/'+alt.split('/').pop()+'.webp':'art/'+file
    const input=get(url,dir&&dir+'/'+local)
    execFileSync('convert',['-','-trim','+repage','-thumbnail','440x340>','-quality','89',target],{input})
  }
  return icon?'夥伴圖示':file.includes('placeholder')?'資料庫共用示意圖':''
}
const names={'Swing 1':'揮擊一','Swing 2':'揮擊二',Thrash2:'狂擊二',Stun:'暈眩','Swipe Random':'隨機爪擊',Headbutt:'頭槌','First Acid Goop':'首次酸液','Galvanic Burst':'流電爆發',Slash2:'斬擊二',Prep:'準備',Slice:'切割',Nothing:'無動作','Puppet Strings':'傀儡絲線',Enrage:'激怒',Smother:'窒息','Tackle 2':'衝撞二','Tackle 3':'衝撞三','Tackle 4':'衝撞四'}
const intents={Attack:'攻擊',Buff:'強化',Debuff:'弱化',Defend:'防禦',Status:'狀態牌',Sleep:'沉睡',Summon:'召喚',Heal:'治療',Escape:'逃跑',Unknown:'特殊',Special:'特殊',Stun:'暈眩'}
const parts={BACK:['後段','后段'],MIDDLE:['中段','中段'],FRONT:['前段','前段']}
const acts={'Act 1 - Overgrowth':'密林','Act 1 - Underdocks':'暗港','Act 2 - Hive':'蟲巢','Act 3 - Glory':'榮耀'}
const summoner={GUARDBOT:'組裝師',NOISEBOT:'組裝師',STABBOT:'組裝師',ZAPBOT:'組裝師'}
const glossary={
  RAMPART:'玩家回合開始時，砲塔操手獲得 # 點格擋。',
  REATTACH:'若其他部位仍然存活，則在 2 回合後以 # 點生命復活。',
  PERSONAL_HIVE:'每次受到攻擊牌命中時，每層會將 1 張暈眩加入攻擊者的抽牌堆。',
  STRENGTH:'每擊傷害依力量層數增加。',DEXTERITY:'從卡牌獲得的格擋依敏捷層數增加。',
  THORNS:'每次受到攻擊時，依荊棘層數反擊。',RITUAL:'回合結束時，依儀式層數獲得力量。',
  RAVENOUS:'有敵人死亡時，立刻吞食、被擊暈並獲得對應層數的力量。',
  CONSTRICT:'蛇行絞殺者存活期間，玩家每回合結束時受到等同層數的傷害。',
  ENRAGE:'每當玩家打出技能牌，獲得相應層數的力量。',VITAL_SPARK:'所有技能牌都帶有對應層數的污穢。',
  ESCAPE_ARTIST:'倒數歸零時離開戰鬥。',STEAM_ERUPTION:'被擊殺後，於玩家下回合結束時依累積層數造成傷害。',
  ARTIFACT:'每層可抵消一次弱化效果。',SLUMBER:'累計行動或失去生命達指定次數後醒來。'
}
const used=new Set()
function power(q){
  const id=q.power_id
  used.add(id)
  return {id,n:q.amount,high:q.amount_ascension,target:q.target}
}
// Values omitted by the codex parser, checked against monster stats. Pairs are base and high ascension.
const highBlock={AXE_RUBY_RAIDER:6,AXEBOT:15,BOWLBUG_EGG:8,LAGAVULIN_MATRIARCH:14,LOUSE_PROGENITOR:18,MAGI_KNIGHT:9,NIBBIT:6,SEAPUNK:8,THE_OBSCURA:7,TUNNELER:37}
const highStrength={AXEBOT:4,BOWLBUG_NECTAR:16,CEREMONIAL_BEAST:4,CRUSHER:3,KIN_FOLLOWER:3,KIN_PRIEST:3,KNOWLEDGE_DEMON:3,LOUSE_PROGENITOR:7,MYTE:3,NIBBIT:3,OVICOPTER:4,PHANTASMAL_GARDENER:3,ROCKET:3,SEAPUNK:2,SKULKING_COLONY:4,TEST_SUBJECT:3,THE_INSATIABLE:3}
const notes={
 AEONGLASS:{INCREASING_INTENSITY:['棄牌堆加入 1 張凋萎。力量 +3，之後每次額外 +1。','棄牌堆加入 2 張凋萎。力量 +4，之後每次額外 +1。']},
 CHOMPER:{SCREECH:'棄牌堆加入 3 張暈眩。'},EYE_WITH_TEETH:{DISTRACT:'棄牌堆加入 3 張暈眩。'},
 FABRICATOR:{FABRICATE:'組裝機器人手下。',FABRICATING_STRIKE:'攻擊並組裝機器人手下。'},
 FOGMOG:{ILLUSION:'召喚幻象。'},HAUNTED_SHIP:{HAUNT:'棄牌堆加入 5 張暈眩。'},
 KNOWLEDGE_DEMON:{CURSE_OF_KNOWLEDGE:'選一張詛咒。三次選擇均可選崩解，另一選項依序為心智侵蝕、怠惰、衰朽。'},
 LAGAVULIN_MATRIARCH:{SOUL_SIPHON:'玩家力量、敏捷各 −2。'},
 LEAF_SLIME_M:{STICKY_SHOT:'棄牌堆加入 2 張黏液覆體。'},LEAF_SLIME_S:{GOOP:'棄牌堆加入 1 張黏液覆體。'},
 LIVING_FOG:{BLOAT:'有空位時召喚瓦斯炸彈。'},MAGI_KNIGHT:{DAMPEN:'魔導騎士存活時，玩家的卡牌全部降級。'},
 MECHA_KNIGHT:{FLAMETHROWER:'手牌加入 4 張灼傷。'},MYTE:{TOXIC:'手牌加入 2 張劇毒。'},
 NOISEBOT:{NOISE:'抽牌堆、棄牌堆各加入 1 張暈眩。'},OVICOPTER:{LAY_EGGS:'召喚堅硬蟲卵。'},
 PHROG_PARASITE:{INFECT:'棄牌堆加入 3 張感染。'},SHRINKER_BEETLE:{SHRINKER:'玩家的攻擊牌傷害減少 30%。'},
 SLIMED_BERSERKER:{VOMIT_ICHOR:'棄牌堆加入 10 張黏液覆體。'},SOUL_FYSH:{BECKON:'抽牌堆、棄牌堆各加入 1 張呼喚。',GAZE:'棄牌堆加入 1 張呼喚。'},
 TEST_SUBJECT:{RESPAWN:'第一次重生進入第二型態，第二次進入第三型態。',MULTI_CLAW:'起始 3 擊，每次施放後增加 1 擊。',BURNING_GROWL:['棄牌堆加入 3 張灼傷。','棄牌堆加入 5 張灼傷。']},
 THE_FORGOTTEN:{MIASMA:'玩家失去 2 點敏捷。',DREAD:'額外加上自身敏捷。'},THE_LOST:{DEBILITATING_SMOG:'玩家失去 2 點力量。'},
 THE_INSATIABLE:{LIQUIFY_GROUND:'形成流沙，抽牌堆與棄牌堆各加入 3 張倉皇脫逃。'},
 THE_OBSCURA:{ILLUSION:'召喚幻象。',SAIL:'友方獲得 3 層力量。'},
 TOUGH_EGG:{HATCH:['孵化為幼蟲，生命 19–22。','孵化為幼蟲，生命 20–23。']},
 TWIG_SLIME_M:{STICKY_SHOT:'棄牌堆加入 1 張黏液覆體。'},TWO_TAILED_RAT:{CALL_FOR_BACKUP:'有空位時召喚雙尾鼠。'},
 VANTOM:{DISMEMBER:'棄牌堆加入 3 張傷口。',PREPARE:'自身獲得 2 層力量。'},
 WATERFALL_GIANT:{PRESSURE_GUN:'每次施放後，下一次壓力砲傷害 +5。',EXPLODE:'依死亡時累積的蒸汽噴發層數造成傷害。',ABOUT_TO_BLOW:'死亡後進入倒數，下回合結束時爆炸。'},
 WRIGGLER:{WRIGGLE:'棄牌堆加入 1 張感染。'},QUEEN:{BURN_BRIGHT_FOR_ME:'其他友方各獲得 1 層力量。',DREAD_INITIAL:'特殊模式開場。'}
}
function move(a,r){
  const id=a.id
  let damage=r.damage, note=notes[id]?.[r.id]
  const ps=(r.powers||[]).map(power)
  if(id==='FLYCONID'&&r.id==='VULNERABLE_SPORES')damage=undefined
  if(id==='AXEBOT'&&r.id==='BOOT_UP'){
    ps.length=0
    note=['每重生一次，啟動時多獲得 3 層力量。','每重生一次，啟動時多獲得 4 層力量。']
  }
  if(id==='SPINY_TOAD'&&r.id==='SPIKE_EXPLOSION')note='攻擊後失去 5 層荊棘。'
  if(id==='TEST_SUBJECT'&&r.id==='RESPAWN'){
    ps[0].when='第二型態'
    ps[1].when='第三型態'
    note='進入第三型態時失去適應性與疼痛戳刺。'
  }
  if(id==='CEREMONIAL_BEAST'&&r.id==='PLOW')ps.push({id:'STRENGTH',n:2,target:'self',when:'仍有犁擊時 · 自身'})
  if(id==='ENTOMANCER'&&r.id==='PHEROMONE_SPIT'){
    ps.length=0
    note='個人蜂巢未滿 3 層時，個人蜂巢和力量各 +1。已滿 3 層或沒有蜂巢時，力量 +2。'
  }
  if(id==='WATERFALL_GIANT'){
    if(r.id==='PRESSURE_GUN')damage={normal:20,ascension:23}
    if(['RAM','SIPHON','PRESSURE_GUN','PRESSURE_UP','STOMP'].includes(r.id))ps.push(power({power_id:'STEAM_ERUPTION',amount:3,target:'self'}))
  }
  if(id==='THE_FORGOTTEN'&&r.id==='DREAD')damage={normal:13,ascension:15}
  if(id==='TEST_SUBJECT'&&r.id==='MULTI_CLAW')damage={...damage,hit_count:3}
  if(id.startsWith('DECIMILLIPEDE_')&&r.id==='REATTACH')note='其他部位仍存活時，2 回合後以 25 點生命復活。'
  for(const q of ps){
    if(q.id==='STRENGTH'&&highStrength[id]&&!(id==='CEREMONIAL_BEAST'&&r.id==='PLOW'))q.high=highStrength[id]
    if(q.id==='PLOW')q.high=160
    if(q.id==='RITUAL'&&id==='DAMP_CULTIST')q.high=6
    if(q.id==='VITAL_SPARK')q.high=3
    if(q.id==='STEAM_ERUPTION'&&r.id==='PRESSURIZE')q.high=20
  }
  if(!note&&!r.damage&&!ps.length&&!r.block&&!r.heal){
    if(r.intent==='Sleep')note='本次行動休眠，不發動攻擊。'
    else if(r.intent==='Stun')note='本次行動無法攻擊。'
    else if(r.intent==='Escape')note='離開戰鬥。'
    else if(r.id==='NOTHING')note='沒有獨立的攻擊行動。'
    else if(r.id==='DEAD')note='此部位暫時失去行動能力。'
  }
  const intent=r.intent.split(' + ').map(t=>{assert(intents[t]);return intents[t]})
  return {name:names[r.name]||r.name,intent,damage,block:r.block,highBlock:r.block?highBlock[id]:undefined,
    heal:r.id==='SIPHON'?10:r.heal,highHeal:r.id==='SIPHON'?15:undefined,ps,note}
}
function hp(lo,hi){
  assert(lo>0&&(!hi||hi>=lo))
  return hi&&hi!==lo?lo+'–'+hi:String(lo)
}
const companions=['BYRDINE_MONSTER','BYRDPIP','OSTY','PAELS_LEGION','WUPPY']
function passives(a){
  const ps=(a.innate_powers||[]).map(power)
  if(a.id.startsWith('DECIMILLIPEDE_SEGMENT_'))return passives(byId(source).DECIMILLIPEDE_SEGMENT)
  if(a.id==='MYSTERIOUS_KNIGHT')ps.push(power({power_id:'STRENGTH',amount:6}),power({power_id:'PLATING',amount:6}))
  if(a.id==='SEWER_CLAM')ps.push(power({power_id:'PLATING',amount:8,amount_ascension:9}))
  if(a.id==='ROCKET')ps.push(power({power_id:'SURROUNDED',amount:1,target:'player'}))
  return ps
}
const sourceById=byId(source)
const monsters=source.map(a=>{
  const {id,type}=a
  const seg=id.startsWith('DECIMILLIPEDE_SEGMENT_')?parts[id.split('_').at(-1)]:null
  const test=id==='TEST_SUBJECT'
  const name=seg?'殘殺千足蟲・'+seg[0]:test?'實驗體':a.name
  const simplified=seg?'残杀千足虫・'+seg[1]:test?zh[id].name.split('#')[0].trim():zh[id].name
  const hpBase=test?'100 → 200 → 300':hp(a.min_hp,a.max_hp)
  const hpHigh=test?'111 → 212 → 313':a.min_hp_ascension?hp(a.min_hp_ascension,a.max_hp_ascension):hpBase
  const region=[...new Set((a.encounters||[]).flatMap(e=>e.act?[acts[e.act]]:e.encounter_id.includes('EVENT')?['事件']:[]))]
  if(id==='DECIMILLIPEDE_SEGMENT')region.push('蟲巢')
  if(id==='TUNNELER'&&!region.includes('蟲巢'))region.push('蟲巢')
  if(summoner[id])region.push('榮耀')
  if(!region.length)region.push(companions.includes(id)?'夥伴':'特殊')
  const encounter=[...new Set((a.encounters||[]).map(e=>e.encounter_name).filter(n=>n&&n!==name))]
  if(summoner[id])encounter.push(summoner[id]+'召喚')
  const pattern=a.attack_pattern
  const moves=a.moves.map(r=>move(a,r))
  const first=moves[a.moves.findIndex(r=>r.id===pattern?.initial_move)]?.name
  const style={cycle:'固定模式',conditional:'依條件行動',random:'隨機行動',mixed:'混合模式'}[pattern?.type]
  const note=test?'編號會隨擊敗次數改變。三個型態依次重生，第二型態多重爪擊，第三型態改用割裂、強力撲擊與熾燃低吼。':
    id==='DECIMILLIPEDE_SEGMENT'?'此為各部位的共用資料。實戰分前、中、後三段，生命分開計算。':
    id==='ENTOMANCER'?'費洛蒙噴吐會依個人蜂巢的層數改變效果。':
    id==='AXEBOT'?'每次重生，生命上限額外增加 10。':
    id==='OSTY'?'表列初始值，實際生命隨召喚量變化。':
    a.min_hp===9999?'特殊單位，表列數字為資料庫設定值。':''
  return {id,name,cn:simplified,en:en[id].name,type,artNote:portrait(a),region,encounter,hp:hpBase,high:hpHigh,
    innate:passives(a),moves,style,first,note,next:paths(a,sourceById),
    aliases:[cn(name),tw(simplified),a.name,zh[id].name].filter(n=>n!==name&&n!==simplified)}
})
const effects={}
for(const id of used){
  const {name,description}=powers[id]
  const text=glossary[id]||description.replace(/\[\/?(gold|blue|red|green|b|purple)\]/g,'').replace(/this creature/ig,'此單位').replace(/\[Amount\]|\{\}/g,'#')
  assert(!/[a-zA-Z\[\]{}]/.test(text),id+text)
  effects[id]={name,text}
}
const status=Object.fromEntries(db.cards.filter(c=>['WITHER','BURN','DAZED','WOUND','TOXIC','INFECTION','BECKON','SLIMED','FRANTIC_ESCAPE','DISINTEGRATION','SLOTH','MIND_ROT','WASTE_AWAY'].includes(c.id)).map(c=>[c.name,[...(c.keywords||[]),c.text].filter(Boolean).join(' · ')]))
assert.equal(monsters.length,117)
assert.equal(new Set(monsters.map(a=>a.id)).size,117)
assert.equal(monsters.flatMap(a=>a.moves).length,349)
writeFileSync('site/monsters.json',JSON.stringify({version,monsters,effects,status}))
