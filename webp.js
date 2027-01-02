// Serve only the browser encoder and its license, never node_modules.
import {copyFileSync,mkdirSync} from 'node:fs'
mkdirSync('public/webp/codec/enc',{recursive:true})
for(const file of ['LICENSE','encode.js','encode.core.js','codec.js','image-data.js','meta.js','features.js',
  'codec/enc/webp_enc.js','codec/enc/webp_enc.wasm','codec/enc/webp_enc_simd.js','codec/enc/webp_enc_simd.wasm']){
  copyFileSync('node_modules/@jsquash/webp/'+file,'public/webp/'+file)
}
