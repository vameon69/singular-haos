'use strict'
// At 16 kHz, 3200 mono PCM16 samples are 200 ms of speech.
class VoiceProcessor extends AudioWorkletProcessor{
 constructor(){
  super()
  this.buf=new Int16Array(3200)
  this.fill=0;this.done=false
  this.port.onmessage=e=>{
   if(e.data!=='stop'||this.done)return
   this.done=true
   this.flush()
   this.port.postMessage('end')
  }
 }
 flush(){
  if(!this.fill)return
  const part=this.buf.slice(0,this.fill).buffer
  this.port.postMessage(part,[part])
  this.fill=0
 }
 process(inputs){
  if(this.done)return false
  const input=inputs[0]?.[0]
  if(input)for(const sample of input){
   this.buf[this.fill++]=Math.round(Math.min(1,Math.max(-1,sample))*32767)
   if(this.fill===3200)this.flush()
  }
  return true
 }
}
registerProcessor('local-voice',VoiceProcessor)
