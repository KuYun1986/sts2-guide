// Encounter identities match the 12 map icons. A boss can have more than one body.
export const bosses=[
  ['VANTOM',1,'墨影幻靈','連擊 循環 防守','用低費多段攻擊消耗滑溜，保留大招。'],
  ['CEREMONIAL_BEAST',1,'儀式獸','爆發 循環 減攻','犁擊生效後，集中傷害打到擊暈門檻。'],
  ['THE_KIN',1,'眷族祭司與信徒','群攻 減攻 爆發','群攻兼顧信徒，集中火力擊倒祭司。',['KIN_PRIEST','KIN_FOLLOWER']],
  ['WATERFALL_GIANT',1,'瀑布巨獸','防守 爆發 成長','壓力砲會增傷，擊倒後還要留防禦擋爆炸。'],
  ['SOUL_FYSH',1,'靈魂異魚','循環 防守 連擊','用抽牌處理呼喚，避開無形回合再爆發。'],
  ['LAGAVULIN_MATRIARCH',1,'樂加維林族母','成長 爆發 減攻','趁沉睡建立增益，醒來後儘早結束戰鬥。'],
  ['THE_INSATIABLE',2,'無饜沙蟲','循環 爆發 能量','保留能量打出倉皇脫逃，避免沙坑倒數歸零。'],
  ['KNOWLEDGE_DEMON',2,'知識惡魔','循環 減攻 成長','減少詛咒卡手，降低多段攻擊的威脅。'],
  ['KAISER_CRAB',2,'帝皇蟹','群攻 防守 減攻','兩側同步削血，留意背襲和螃蟹之怒。',['CRUSHER','ROCKET']],
  ['QUEEN',3,'女王','群攻 減攻 成長','處理融合體的同時，盡快集中攻擊女王。',['QUEEN','TORCH_HEAD_AMALGAM']],
  ['TEST_SUBJECT',3,'實驗體','成長 減攻 循環','準備連續三個型態，少用低效技能觸發激怒。'],
  ['AEONGLASS',3,'永世沙漏','成長 爆發 防守','力量會加速上升，避免只顧防守拖長戰鬥。']
].map(([id,act,name,needs,tip,units=[id]])=>({id:id+'_BOSS',act,name,needs:needs.split(' '),tip,units}))
export const activeBoss=s=>bosses.find(b=>b.act===s.act&&b.id===s.boss)
const tests={
  群攻:t=>/所有敵人|全體敵人|每個敵人/.test(t)&&/傷害|中毒|惡兆|失去生命/.test(t),
  連擊:t=>/造成 (?:[2-9]|\d\d|X) 次|兩次|傷害 (?:[2-9]|X) 次|小刀/.test(t),
  減攻:t=>/施加[^。]*虛弱|敵人[^。]*失去 \d+ 層力量/.test(t),
  循環:t=>/抽(?:取)? ?(?:\d+|X|一|兩) ?張牌|抽牌直到|消耗你手牌中/.test(t),
  防守:t=>/獲得 (?:[8-9]|\d\d|X) 點格擋|冰霜|無形|鍍甲|敏捷|抵銷傷害/.test(t),
  爆發:t=>/造成 (?:1[2-9]|[2-9]\d|\d{3,}) 點傷害|施加[^。]*易傷|傷害翻倍/.test(t),
  能量:t=>/獲得 \d+ 能量|能量上限|額外獲得.*能量/.test(t),
  成長:(t,c)=>/獲得[^。]*(?:力量|集中|敏捷|瞄準)|施加[^。]*(?:中毒|惡兆)|鑄造/.test(t)||c.type==='能力'&&/每當|每回合|回合開始|回合結束/.test(t)
}
export function fits(c,k,plus=false){
  if(!c)return false
  const t=plus&&c.improved||c.text||''
  return tests[k](t,c)&&!(c.type==='詛咒'||c.type==='狀態')
}
export function readiness(s,engine,b=activeBoss(s)){
  if(!b)return []
  return b.needs.map((key,i)=>{
    const matches=s.deck.filter(e=>fits(engine.cards.get(e.id),key,e.plus))
    const relics=s.relics.filter(id=>engine.relics.has(id)&&fits(engine.relics.get(id),key))
    const want=Math.max(1,Math.ceil(s.deck.length/(i?14:10)))
    const count=matches.length+Number(relics.length>0)
    return {key,want,count,missing:Math.max(0,want-count),examples:[...new Set([...matches.map(e=>engine.cards.get(e.id).name),...relics.map(id=>engine.relics.get(id).name)])]}
  })
}
export function matchup(b,needs,c,plus=false){
  if(!b)return null
  const row=needs.find(r=>r.missing&&fits(c,r.key,plus))
  if(!row)return null
  return {n:row===needs[0]?16:10,why:b.name+'戰補強'+row.key+'（現有 '+row.count+'／建議 '+row.want+'）'}
}
