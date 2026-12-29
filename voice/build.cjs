'use strict'
// Node 22+. Keep all upstream artifacts outside the source checkout.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8')
const root='https://raw.githubusercontent.com/dkaraush/tinyasr/39021c5372df3d311c9968583c60331e03ab097b/web/'
const models='https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/models/'
async function asset(url,hash){
 const filename=url.split('/').pop()
 let data
 if(process.argv[2])data=fs.readFileSync(path.join(process.argv[2],filename))
 else{
  const res=await fetch(url,{signal:AbortSignal.timeout(180000)})
  if(!res.ok)throw Error(filename+' download failed '+res.status)
  data=Buffer.from(await res.arrayBuffer())
 }
 if(crypto.createHash('sha256').update(data).digest('hex')!==hash)throw Error('Unexpected content '+filename)
 return data.toString('base64')
}
;(async()=>{
 const pkg={
  engine:await asset(root+'tinyasr.wasm','feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7'),
  model:await asset(models+'en-ru-uk.tzf.gz','5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53'),
  activity:await asset(models+'silero_vad.onnx.gz','4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13'),
  worker:read('decoder.js'),worklet:read('../ui/speech-worklet.js')
 }
 const license=read('../LICENSE')+'\n'+read('SILERO-LICENSE.txt')
 const html=read('layout.html').replace('@@LICENSE@@',()=>license.replaceAll('&','&amp;').replaceAll('<','&lt;'))
  .replace('@@DATA@@',()=>JSON.stringify(pkg).replaceAll('<','\\u003c'))
  .replace('@@CLIENT@@',()=>read('client.js'))
 fs.writeFileSync('Singular-Voice.html',html)
 console.log('Built Singular-Voice.html')
})().catch(err=>{console.error(err.message);process.exitCode=1})
