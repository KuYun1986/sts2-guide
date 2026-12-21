// Prepare compact catalogue thumbnails from the same data revision as the guide.
// ART_DIR may contain a local copy of the original PNG files.
import {execFileSync} from 'node:child_process'
import {existsSync,mkdirSync,readFileSync} from 'node:fs'
import beta from './beta-art.json' with {type:'json'}
import db from '../site/data.json' with {type:'json'}
const guide='8fa966bd40295cc5932e65615925ec0388894ec5'
const supplement=new Set(('BLAZE MIDNIGHT OUTRAGE BLADE_SYMPHONY CONCOCT FADE SIDESTEP CONSTELLATION PLOT TUTOR CACOPHONY SOULBOUND UNDERWORLD HIBERNATE IMITATION_LEARNING ONE_FOR_ALL THE_BALL ABUNDANCE DOWSING DOWSING_ROD NEOWS_SACRIFICE AMBERGRIS').split(' '))
const title=s=>s.toLowerCase().split('_').map(w=>w[0].toUpperCase()+w.slice(1)).join('')
for(const group of ['relics','potions','cards']){
  mkdirSync('site/art/'+group,{recursive:true})
  for(const {id,color} of db[group]){
    const output='site/art/'+group+'/'+id.toLowerCase()+'.webp'
    if(existsSync(output)&&!(process.env.REBUILD_BETA&&beta[id.toLowerCase()+".png"]))continue
    const path=beta[id.toLowerCase()+'.png']
    if(path){
      const image=process.env.BETA_ART_DIR?readFileSync(process.env.BETA_ART_DIR+'/'+path.split('/').at(-1)):
        execFileSync('curl',['-fsSL','--retry','2','https://raw.githubusercontent.com/'+path])
      const options=group==='cards'?['-crop','284x216+114+100','+repage']:
        id==='PRECISION_POTION'?['-crop','80x80+14+12','+repage']:['-thumbnail','128x128']
      execFileSync('convert',['-',...options,'-quality','88',output],{input:image})
      continue
    }
    const file=group+'/'+(id==='MAD_SCIENCE'?'mad_science_skill':id.toLowerCase())+'.png'
    const extra=supplement.has(id)
    const key=(group==='cards'?title(id==='ABUNDANCE'?'colorless':color)+'-':'')+title(id)
    const source=extra?'Sandman-OC/slay-the-spire-2-guide/'+guide+'/assets/img/StS2_'+key+'.webp':
      'ptrlrd/spire-codex/'+db.revision+'/backend/static/images/'+file
    const input=process.env.ART_DIR&&!extra?readFileSync(process.env.ART_DIR+'/'+file):
      execFileSync('curl',['-fsSL','--retry','2','https://raw.githubusercontent.com/'+source],{maxBuffer:8000000})
    const options=group==='cards'?(extra?['-crop','386x225+107+155','+repage']:['-thumbnail','400x304']):['-thumbnail','128x128']
    execFileSync('convert',['-',...options,'-quality','84',output],{input})
  }
}
