import {mkdirSync,copyFileSync} from 'node:fs'
mkdirSync('site/ocr',{recursive:true})
const copy=(path,name=path.split('/').at(-1))=>copyFileSync('node_modules/'+path,'site/ocr/'+name)
for(const file of ['tesseract.min.js','worker.min.js']) copy('tesseract.js/dist/'+file)
for(const variant of ['','-simd']) copy('tesseract.js-core/tesseract-core'+variant+'-lstm.wasm.js')
for(const lang of ['chi_tra','chi_sim','eng']) copy('@tesseract.js-data/'+lang+'/4.0.0_best_int/'+lang+'.traineddata.gz')
copy('tesseract.js/LICENSE.md','LICENSE.txt')
copy('tesseract.js-core/LICENSE','core-LICENSE.txt')
