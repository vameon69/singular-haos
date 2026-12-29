'use strict'
// Calendar arithmetic is deliberately independent of timezone offsets and DST.
;((root,create)=>{
 const api=create()
 if(typeof module!=='undefined'&&module.exports)module.exports=api
 else root.bizCore=api
})(globalThis,()=>{
 const iso=d=>d.toISOString().slice(0,10),pad=n=>String(n).padStart(2,'0')
 const local=(d=new Date())=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())
 const valid=s=>typeof s==='string'&&/^20\d\d-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&iso(new Date(s))===s
 const plus=(s,n)=>iso(new Date(Date.parse(s)+n*86400000))
 function month(s,n){
  const d=new Date(s),day=d.getUTCDate()
  d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n)
  const next=new Date(d);next.setUTCMonth(next.getUTCMonth()+1,0)
  d.setUTCDate(Math.min(day,next.getUTCDate()))
  return iso(d)
 }
 const units=['RUB','USD','EUR','AED','KZT','GEL','CNY','GBP','TRY','UZS','BYN','AMD','KGS','CHF','INR','CAD','AUD','PLN']
 function cents(raw){
  const s=String(raw).trim().replace(/[\s\u00a0]/g,'').replace(',','.')
  if(!/^\d{1,11}(\.\d{1,2})?$/.test(s))return 0
  const [whole,frac='']=s.split('.')
  return Number(whole)*100+Number(frac.padEnd(2,'0'))
 }
 const money=k=>k==='in'||k==='out'
 const notice=(item,when)=>plus(when,-(item.notice||0))
 function occurrence(org,partner,e,date,due,events,today){
  const paid=events.reduce((a,v)=>a+v.amount,0),left=e.amount-paid
  const done=money(e.kind)?left===0:!!events.length
  return {org,partner,e,date,due,events,paid,left,done,late:!done&&due<today}
 }
 // A renewal notice can fall in a different month or year than the contract end.
 // Jump to the original series' first candidate month, preserving month-end anchors.
 const ordinal=s=>Number(s.slice(0,4))*12+Number(s.slice(5,7))
 function calendarRows(orgs,first,today=local(),basis='due'){
  if(!valid(first)||!first.endsWith('-01')||!valid(today)||!['due','date'].includes(basis))throw Error('month')
  const next=month(first,1),out=[]
  for(const org of orgs){
   const book=org.business
   if(!book?.entries?.length)continue
   const partners=new Map((book.partners||[]).map(p=>[p.id,p]))
   for(const e of book.entries){
    if(e.archived)continue
    const lead=basis==='due'&&e.notice||0
    const a=lead?plus(first,lead):first,b=lead?plus(next,lead):next
    if(e.date>=b||e.end&&e.end<a||!e.every&&e.date<a)continue
    const start=e.every?Math.max(0,Math.ceil((ordinal(a)-ordinal(e.date))/e.every)):0
    for(let i=start;i<1200;i++){
     const date=i?month(e.date,i*e.every):e.date
     if(date>=b||!valid(date)||e.end&&date>e.end)break
     if(date>=a)out.push(occurrence(org,partners.get(e.partner),e,date,notice(e,date),e.events.filter(v=>!v.void&&v.date===date),today))
     if(!e.every)break
    }
   }
  }
  return out.sort((a,b)=>a[basis].localeCompare(b[basis])||a.e.title.localeCompare(b.e.title))
 }
 function expand(org,today,until){
  const rows=[],book=org.business||{}
  for(const e of book.entries||[]){
   if(e.archived)continue
   const partner=book.partners.find(p=>p.id===e.partner)
   const byDay=new Map()
   for(const v of e.events)if(!v.void){
    if(!byDay.has(v.date))byDay.set(v.date,[])
    byDay.get(v.date).push(v)
   }
   for(let i=0;i<1200;i++){
    const date=i?month(e.date,i*e.every):e.date
    if(!valid(date)||e.end&&date>e.end)break
    const due=notice(e,date)
    const events=byDay.get(date)||[]
    if(i&&due>until&&!events.length)break
    rows.push(occurrence(org,partner,e,date,due,events,today))
    if(!e.every||due>until)break
   }
  }
  return rows
 }
 function digest(orgs,today=local(),until=plus(today,30)){
  const rows=orgs.flatMap(o=>expand(o,today,until)).sort((a,b)=>a.due.localeCompare(b.due)||a.e.title.localeCompare(b.e.title))
  // Inclusive of today, exclusive of the start of day 8 (as in Copilot).
  const weekEnd=plus(today,7),renewEnd=plus(today,30)
  const open=rows.filter(x=>!x.done),week=open.filter(x=>x.due<weekEnd)
  const totals=kind=>{
   const map=new Map()
   for(const r of week)if(r.e.kind===kind)map.set(r.e.unit,(map.get(r.e.unit)||0n)+BigInt(r.left))
   return Array.from(map,([unit,n])=>({unit,amount:n.toString()}))
  }
  const waiting=orgs.flatMap(org=>(org.business?.routes||[]).filter(r=>!r.closed&&!r.rejected&&r.steps.some(s=>!s.signed)).map(route=>({org,route})))
  return {rows,open,week,waiting,late:week.filter(x=>x.late),now:week.filter(x=>x.due===today),renew:open.filter(x=>x.e.kind==='renew'&&x.due<renewEnd),incoming:totals('in'),outgoing:totals('out')}
 }
 function fromText(raw){
  const compact=String(raw).slice(0,350000).replace(/[\p{Cc}\p{Cf}\s]+/gu,' ')
  const result=[],seen=new Set()
  const hint=/оплат|оплач|плат[её]ж|уплат|перечисл|выплат|заплат|сч[её]т|invoice|payment|pay\b|due|renew|expir|extend|пролонг|продле|продл[иё]|действ|истека|окончан|срок|предостав|переда|направ|сда[тч]|постав|deliver|submit|deadline|обязу|выполн|подпис|notice|terminat/i
  function parse(s){
   if(!hint.test(s))return
   const deadline=s.match(/(?:срок оплаты|оплатить до|срок поставки|действует до|payment due|due date|pay by|expires on|valid through|deliver by)\s*[:\-]?\s*(?=\d)/i)
   const focused=deadline?s.slice(deadline.index):s
   const m=focused.match(/(?:^|[^\d])(?:(20\d\d)-(\d{2})-(\d{2})|(\d{1,2})[.\/-](\d{1,2})[.\/-](20\d\d)|(\d{1,2})\s+(января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)\s+(20\d\d))(?!\d)/i)
   const ru='января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ')
   const ambiguous=!deadline&&(s.match(/\d{1,4}[.\/-]\d{1,2}[.\/-]\d{1,4}/g)||[]).length>1
   const date=m&&!ambiguous?[m[1]||m[6]||m[9],pad(m[2]||m[5]||ru.indexOf(m[8]?.toLowerCase())+1),pad(m[3]||m[4]||m[7])].join('-'):''
   const rel=s.match(/(?:в течение|не позднее|within)\s+(\d{1,3})\s*(?:календарных\s*)?(?:дн|день|дня|days?)/i)
   if(!m&&!rel&&!/\d+\s*(?:рабоч|business|дн|days?)|ежемесяч|monthly/i.test(s))return
   const renew=/renew|expir|extend|пролонг|продл|действует до|истека|уведом|notice|terminat/i.test(s)
   const pay=/оплат|плат[её]ж|уплат|перечисл|выплат|сч[её]т|invoice|payment|pay\b/i.test(s)
   const n=s.match(/(?:за|before|at least)\s+(\d{1,3})\s*(?:календарных\s*)?(?:дн|день|дня|days?)/i)||s.match(/(\d{1,3})\s+days?\s+(?:prior|before)/i)
   const vals=[...(s.match(/(?:итого|total)\s+(.+)/i)?.[1]||s).replace(/\b\d{1,4}[.\/-]\d{1,2}[.\/-]\d{1,4}\b/g,' ').matchAll(/(\d(?:[\d \u00a0]*\d)?(?:[.,]\d{1,2})?)\s*(₽|руб|\$|€|RUB|USD|EUR|AED|KZT|GEL|CNY|GBP|TRY|UZS|BYN)|(\$|€|USD|EUR|RUB|AED)\s*(\d[\d ]*(?:[.,]\d{1,2})?)/gi)]
   const v=vals.length===1?vals[0]:null,currency=(v?.[2]||v?.[3]||'').toUpperCase()
   const entry={kind:renew?'renew':pay?'pay':'task',date:valid(date)&&!rel?date:'',days:rel?+rel[1]:0,notice:renew&&n&&+n[1]<=365?+n[1]:0,
    title:s.slice(0,120),clause:s.slice(0,550),amount:v?cents(v[1]||v[4]):0,unit:({'₽':'RUB','РУБ':'RUB','$':'USD','€':'EUR'})[currency]||currency,every:/ежемесяч|monthly/i.test(s)?1:0}
   if(!seen.has(s)){result.push(entry);seen.add(s)}
  }
  for(const clause of compact.split(/(?:[;!?]|\.(?!\d))\s+|(?=\s\d{1,2}\.\d{1,2}\.\s)/)){
   if(result.length>=40)break
   for(let i=0;i<clause.length&&result.length<40;i+=500)parse(clause.slice(i,i+550).trim())
  }
  return result
 }
 return {local,valid,plus,month,cents,money,notice,expand,digest,calendarRows,fromText,units,pad}
})

