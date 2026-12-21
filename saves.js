// Slot 1 keeps the original per-hero record. Other slots use independent
// keys so a tab editing one adventure never rewrites the other three.
export const slots=[1,2,3,4]
const activeKey='spire-active-slot'
function key(id){
  if(!slots.includes(id))throw Error('無效的存檔編號。')
  return id===1?'spire-runs-v1':'spire-runs-v1-'+id
}
export function saveStore(storage,heroes){
  const seen=new Map()
  function read(id){
    const raw=storage.getItem(key(id))
    if(raw===null){
      seen.set(id,null)
      return null
    }
    const data=JSON.parse(raw)
    if(!heroes.includes(data?.hero)||!data[data.hero])throw Error('無法讀取存檔。')
    for(const hero of heroes){
      const run=data[hero]
      if(run!=null&&(run.hero!==hero||!Array.isArray(run.deck)||!Array.isArray(run.relics)))throw Error('無法讀取職業進度。')
    }
    seen.set(id,raw)
    return data
  }
  function write(id,data){
    const previous=seen.get(id)
    if(storage.getItem(key(id))!==previous)throw Error('存檔已在其他分頁變更，請重新整理。')
    if(data===null){
      storage.removeItem(key(id))
      seen.set(id,null)
      return
    }
    if(data.updatedAt&&previous===JSON.stringify(data))return
    const updatedAt=Date.now()
    const raw=JSON.stringify({...data,updatedAt})
    storage.setItem(key(id),raw)
    data.updatedAt=updatedAt
    seen.set(id,raw)
  }
  function activate(id){
    key(id)
    storage.setItem(activeKey,String(id))
  }
  const active=Number(storage.getItem(activeKey))
  return {active:slots.includes(active)?active:1,read,write,activate}
}
