'use strict'
// All calculations are in integer minor units. No cross-company funding or implicit FX.
;((root,create)=>{
 if(typeof module!=='undefined'&&module.exports)module.exports=create(require('./biz-core.js'))
 else root.bizForecast=create(root.bizCore)
})(globalThis,c=>{
 const scenarios=['plan','delay','dry']
 function simulate(account,days,mode){
  let amount=account.start
  const points=[],reserve=account.reserve
  let missing=null,short=null,lowest=null,totalIn=0n,totalOut=0n
  for(const day of days){
   const credit=mode==='plan'?day.in:mode==='delay'?day.lag:0n
   const before=amount
   amount+=credit-day.out
   totalIn+=credit;totalOut+=day.out
   const point={date:day.date,before,credit,out:day.out,balance:amount,day}
   if(!missing&&amount<0n)missing=point
   if(!short&&amount<reserve)short=point
   if(!lowest||amount<lowest.balance)lowest=point
   points.push(point)
  }
  return {mode,points,lowest,firstGap:missing,firstRisk:short,end:amount,totalIn,totalOut,needed:lowest.balance<reserve?reserve-lowest.balance:0n}
 }
 function accountFor(org,unit){
  const snapshot=org.business?.balances?.find(b=>b.unit===unit)
  if(!snapshot)return null
  let change=0n
  for(const e of org.business.entries){
   if(e.unit!==unit||!c.money(e.kind))continue
   // A balance is a snapshot of actual cash. A later reversal of a pre-snapshot
   // entry changes its outstanding status, not the cash recorded by the user.
   for(const v of e.events)if(!v.void&&v.at>snapshot.at&&!(v.bank&&(v.included||v.when<snapshot.date)))change+=(e.kind==='in'?1n:-1n)*BigInt(v.amount)
  }
  return {snapshot,start:BigInt(snapshot.value)+change,change,reserve:BigInt(snapshot.reserve)}
 }
 // A choice refers to exactly one occurrence, not every invoice in a series.
 const receiptId=r=>JSON.stringify([r.org.id,r.e.id,r.date])
 function project(orgs,today=c.local(),horizon=30,mode='plan',{lagDays=7,receipt=''}={}){
  if(!Number.isSafeInteger(lagDays)||lagDays<1||lagDays>90||typeof receipt!=='string')throw Error('scenario')
  if(!c.valid(today)||![7,30,90].includes(horizon)||!scenarios.includes(mode))throw Error('forecast')
  const dates=Array.from({length:horizon},(_,i)=>c.plus(today,i))
  const until=dates.at(-1),accounts=[]
  for(const org of orgs){
   const groups=new Map()
   function bucket(unit){
    if(!groups.has(unit))groups.set(unit,[])
    return groups.get(unit)
   }
   for(const s of org.business?.balances||[])bucket(s.unit)
   for(const r of c.expand(org,today,until)){
    if(!r.done&&c.money(r.e.kind)&&r.date<=until)bucket(r.e.unit).push(r)
   }
   for(const [unit,rows] of groups){
    const account=accountFor(org,unit)
    const days=dates.map(date=>({date,in:0n,out:0n,lag:0n,inRows:[],outRows:[],lagRows:[]}))
    const byDate=new Map(days.map(d=>[d.date,d]))
    const lateIn=[],lateOut=[]
    let unpaid=0n,urgent=0n
    for(const r of rows){
     const n=BigInt(r.left),day=byDate.get(r.date)
     if(r.e.kind==='in'){
      if(!day){lateIn.push(r);unpaid+=n;continue}
      day.in+=n;day.inRows.push(r)
      const delayed=!receipt||receiptId(r)===receipt
      const lag=delayed?byDate.get(c.plus(r.date,lagDays)):day
      if(lag){lag.lag+=n;lag.lagRows.push(r)}
     }else{
      if(!day){lateOut.push(r);urgent+=n}
      const d=day||days[0];d.out+=n;d.outRows.push(r)
     }
    }
    const v={org,unit,account,lateIn,lateOut,unpaid,urgent,rows,until}
    if(account){
     v.stale=account.snapshot.date<c.plus(today,-7)||account.snapshot.date>today
     v.plan=simulate(account,days,'plan')
     v.current=mode==='plan'?v.plan:simulate(account,days,mode)
     v.risk=v.current.firstRisk
    }
    v.rank=v.current?.firstGap?0:v.risk?1:!account?2:v.stale||urgent||unpaid?3:4
    accounts.push(v)
   }
  }
  accounts.sort((a,b)=>a.rank-b.rank||(a.risk?.date||'').localeCompare(b.risk?.date||'')||a.unit.localeCompare(b.unit))
  return {accounts,until,horizon,mode,gaps:accounts.filter(a=>a.current?.firstGap),watch:accounts.filter(a=>a.risk&&!a.current.firstGap),missing:accounts.filter(a=>!a.account),stale:accounts.filter(a=>a.stale)}
 }
 const intent=s=>{
  const q=s.toLowerCase().replace(/ё/g,'е')
  const mode=/без (?:оплат|поступлен|выручк)|не (?:оплатят|заплатят|поступят)|no (?:income|receipts|inflows)|without (?:payments|income)/.test(q)?'dry':/задерж|позже|опозд|late payment|delay|week late|days? late/.test(q)?'delay':'plan'
  // Isolate the delay phrase before reading the duration of the forecast.
  let lagDays=7,unsupported=false
  const duration=mode!=='delay'?q:q.replace(/(?:задерж[а-я]*|позже|опозд[а-я]*|delay(?:ed)?)(?:\s+(?:платеж[а-я]*|оплат[а-я]*|поступлен[а-я]*|receipts?|payments?|by|на|сроком|of)){0,4}\s+(\d+)\s*[- ]?\s*(?:день|дня|дней|дн\.?|days?)|\b(\d+)\s*[- ]?\s*(?:день|дня|дней|дн\.?|days?)\s+(?:late|later|позже|delay|задержки)/iu,(raw,before,after)=>{
   const n=Number(before||after)
   if(n>=1&&n<=90)lagDays=n
   else unsupported=true
   return ''
  })
  const horizon=/\b90\b|квартал|quarter|три месяца|three months/.test(duration)?90:/\b30\b|месяц|month/.test(duration)?30:/\b7\b/.test(duration)||/недел|week/.test(duration)&&mode!=='delay'?7:30
  const matches=/бизнес копилот|бизнес копайлот|business copilot|кассов.{0,4} разрыв|денежн.{0,4} поток|прогноз.{0,18}(денег|платеж|по компан|остат|финанс|бизнес)|финансов.{0,4} прогноз|хватит ли (?:нам )?(денег|средств)|не хватит денег|риски по (?:компан|организаци)|cash ?flow|cash (?:gap|shortfall|forecast)|enough cash|what if (?:clients|customers)|если (?:нам не заплатят|клиенты (?:не |задержат))/.test(q)
  if(unsupported)return {mode:'plan',horizon,matches,lagUnsupported:true}
  return {mode,horizon,matches,...(mode==='delay'?{lagDays}:{})}
 }
 return {project,intent,accountFor,receiptId}
})
