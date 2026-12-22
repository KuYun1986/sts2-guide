// Supplemental edges for nested assignments and branches omitted from the v0.115.0 export.
// Each position is the current move index in the source catalog. Arrays are possible successors.
const alternate=[1,0],repeatSecond=[1,1],wake=[[0,1]]
const fixes={
  AXEBOT:[2,2,1],BOWLBUG_ROCK:wake,BOWLBUG_SILK:alternate,BRUTE_RUBY_RAIDER:alternate,
  CALCIFIED_CULTIST:repeatSecond,CHOMPER:alternate,CROSSBOW_RUBY_RAIDER:alternate,
  DAMP_CULTIST:repeatSecond,DEVOTED_SCULPTOR:repeatSecond,ENTOMANCER:[1,2,0],
  FAT_GREMLIN:[1,[]],FUZZY_WURM_CRAWLER:[2,0,1],GAS_BOMB:[[]],LAGAVULIN_MATRIARCH:wake,
  LOUSE_PROGENITOR:[2,0,1],PUNCH_CONSTRUCT:[2,0,1],ROCKET:[1,3,3,4,5,0],
  SEWER_CLAM:alternate,SLIMED_BERSERKER:[3,2,0,1],SLUMBERING_BEETLE:wake,
  SNEAKY_GREMLIN:repeatSecond,THE_FORGOTTEN:alternate,THE_LOST:alternate,
  TOUGH_EGG:repeatSecond,TRACKER_RUBY_RAIDER:repeatSecond,
  DECIMILLIPEDE_SEGMENT:[2,0,1,4,[0,1,2]],FLAIL_KNIGHT:[[1,2],[0,1,2],[0,1,2]],
  FLYCONID:[[1,2],[0,2],[0,1]],HUNTER_KILLER:[[1,2],[2],[1,2]],
  LEAF_SLIME_S:alternate,SCROLL_OF_BITING:[2,[0,1],1],SLITHERING_STRANGLER:[[1,2],0,0],
  SLUDGE_SPINNER:[[1,2],[0,2],[0,1]],SPECTRAL_KNIGHT:[1,[1,2],1],
  TWIG_SLIME_M:[[0,1],0],THE_OBSCURA:[[1,2,3],[2,3],[1,3],[1,2]],
  FOSSIL_STALKER:Array(3).fill([0,1,2]),FAKE_MERCHANT_MONSTER:[[1,2,3],[0,2,3],[0,1],[0,1,2]],
  TWO_TAILED_RAT:[[1,2,3],[0,2,3],[0,1,3],[0,1,2,3]]
}
export function paths(a,byId){
  const id=a.id.startsWith('DECIMILLIPEDE_SEGMENT_')?'DECIMILLIPEDE_SEGMENT':a.id==='MYSTERIOUS_KNIGHT'?'FLAIL_KNIGHT':a.id
  const states=byId[id].attack_pattern?.states||[]
  return a.moves.map((m,i)=>{
    if(m.intent==='Escape')return []
    const fixed=fixes[id]?.[i]
    if(fixed!=null)return [fixed].flat()
    const resolve=(key,depth=0)=>{
      if(!key||depth>4)return []
      const found=states.filter(s=>s.id===key)
      if(!found.length)return [a.moves.findIndex(x=>x.id===key)]
      return found.flatMap(s=>s.type==='move'?[a.moves.findIndex(x=>x.id===s.move_id)]:
        (s.branches||[]).flatMap(b=>b.move_id===m.id&&['CannotRepeat','UseOnlyOnce'].includes(b.repeat)?[]:resolve(b.move_id,depth+1)))
    }
    const ids=resolve(states.find(s=>s.move_id===m.id)?.next).filter(n=>n>=0)
    return ids.length?[...new Set(ids)]:null
  })
}
