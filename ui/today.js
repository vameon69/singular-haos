'use strict'
const Today=(()=>{
 const t=(a,b)=>globalThis.haosEN?a:b,x=s=>esc(String(s??'')),core=globalThis.singularDay,c=globalThis.bizCore
 const api=(op,a={})=>call('pdfSave','documents',{op,a})
 const short=d=>new Date(d+'T12:00:00').toLocaleDateString(globalThis.haosEN?'en-GB':'ru-RU',{day:'numeric',month:'short',weekday:'short'})
 let epoch=0
 function reset(){epoch++;const slot=document.getElementById('tdHint');if(slot)slot.textContent=''}
 function signals(data){
  const a=data?.stats||{},cards=[]
  const put=(n,title,action,fn,g)=>{if(n)cards.push({n,title,action,fn,g})}
  const biz=v=>()=>BusinessHub.open(v)
  put(a.gaps,t('Balance risks','Риск нехватки денег'),t('Check forecast','Открыть прогноз'),biz('Покажи прогноз платежей на 30 дней'),'chart-line')
  put(a.late,t('Missed deadlines','Пропущенные сроки'),t('Review deadlines','Проверить сроки'),biz('overdue'),'calendar-clock')
  put(reminderDesk.todayCount(),t('Reminders through today','Напоминания до конца дня'),t('Open reminders','К напоминаниям'),()=>reminderDesk.open(),'bell')
  put(a.repeats,t('Repeated payments','Повторные списания'),t('Check subscriptions','Проверить подписки'),biz('bank'),'repeat')
  put(appCentre.pendingCount(),t('Apps changed','Новые и изменённые приложения'),t('Review with Guard','Проверить в Guard'),()=>go(10),'shield-check')
  put(a.week,t('Due within a week','В ближайшие 7 дней'),t('Open brief','Сводка'),biz(''),'calendar-days')
  put(a.sign,t('Awaiting approval','Ждут согласования'),t('Open queue','К документам'),biz('approval'),'file-check')
  put(a.renew,t('Renewals in 30 days','Продления за 30 дней'),t('Check terms','Проверить условия'),biz('renew'),'rotate-cw')
  put(a.stale,t('Outdated balances','Устаревшие остатки'),t('Review balances','Сверить остатки'),biz('Покажи прогноз платежей'),'landmark')
  put(a.unmatched,t('Unlinked transactions','Операции без связи'),t('Open statements','К выпискам'),biz('bank'),'receipt')
  const mail=data?.rules?.find(r=>r.enabled&&r.last===c.local()&&r.report?.mail?.length)
  if(mail)put(mail.report.mail.length,mail.type==='mail'?t('Unread in Gmail','Непрочитанные в Gmail'):t('Possible invoices','Возможные счета'),t('View report','Открыть отчёт'),()=>open('rules'),'mail')
  const failed=data?.rules?.filter(r=>r.enabled&&r.report?.failed).length
  put(failed,t('Automation needs attention','Сценарий требует внимания'),t('Check access','Проверить доступ'),()=>open('rules'),'timer')
  const tasks=typeof agentMemory!=='undefined'&&typeof agentMemory.list==='function'?agentMemory.list().filter(v=>['edit','review','preview'].includes(v.stage)):[]
  put(tasks.length,t('Agent work to revisit','Задачи агентов'),t('Resume latest','Продолжить'),()=>agentMemory.resume(tasks[0].id),'layers')
  if(pendingDraft())put(1,t('Sorting in progress','Разбор файлов'),t('Continue','Продолжить'),()=>resumeDraft(),'folder-open')
  return cards
 }
 async function refresh(){
  const slot=document.getElementById('tdHint')
  if(!slot||document.hidden)return
  const gen=epoch
  try{
   const data=await api('todayHint')
   if(gen!==epoch||!slot.isConnected)return
   if(!data?.stats)throw Error()
   const first=signals(data)[0]
   slot.textContent=first?first.title+' · '+first.n:short(c.local())
  }catch{if(gen===epoch&&slot.isConnected)slot.textContent=t('Refresh summary','Обновить сводку')}
 }
 function home(){
  setTimeout(refresh,110)
  return '<section id="tdBar" class="wrap"><button id="tdHome" onclick="Today.open()">'+icon('sunrise')+'<span><b>'+t('Today','Сегодня')+'</b><small id="tdHint">'+x(short(c.local()))+'</small></span>'+icon('chevron-right')+'</button><div id="taskSpot" aria-live="polite"></div><button onclick="Today.open(\'rules\')" title="'+t('Automations','Сценарии')+'">'+icon('workflow')+'<span>'+t('Automations','Сценарии')+'</span></button><button onclick="Today.open(\'travel\')" title="'+t('Flights','Перелёты')+'">'+icon('plane')+'<span>'+t('Flights','Перелёты')+'</span></button></section>'
 }
 setInterval(refresh,60000)
 window.addEventListener('focus',()=>setTimeout(refresh,250))
 window.onBusiness?.(type=>{
  if(type==='todayOpen'&&!modal.open)open('rules')
  if(type==='today'||type==='ready')refresh()
 })
 function open(tab='overview',q=''){
  if(modal.open||!withApps)return
  if(tab==='bank')return BusinessHub.open('bank')
  pop('Singular Today','<section id="td"><nav></nav><div id="tdBody"></div><small role="status" id="tdMsg"></small></section>')
  const root=$('#td'),body=$('#tdBody'),msg=$('#tdMsg'),gen=epoch,alive=()=>root.isConnected&&modal.open&&epoch===gen
  let funcs=[],data,pending=false,focusAfter=''
  const button=(text,fn,g='',cls='',id='')=>'<button type="button" class="'+cls+'" '+(g==='arrow-left'?'data-sheet-return ':'')+'data-td="'+(funcs.push(fn)-1)+'"'+(id?' id="td'+id+'"':'')+'>'+(g?icon(g):'')+x(text)+'</button>'
  const h=s=>'<h3>'+x(s)+'</h3>',hint=s=>'<small>'+x(s)+'</small>',bar=s=>'<div class="tdLine">'+s+'</div>'
  const row=(title,sub,acts)=>'<div class="tdRow"><span><b>'+x(title)+'</b>'+hint(sub)+'</span>'+bar(acts)+'</div>'
  const field=(k,label,v,type='text',attrs='')=>'<label>'+x(label)+'<input autocomplete="off" id="td'+k+'" type="'+type+'" value="'+x(v)+'" '+attrs+'></label>'
  const opts=(pairs,v)=>pairs.map(([k,n])=>'<option value="'+x(k)+'" '+(v===k?'selected':'')+'>'+x(n)+'</option>').join('')
  const select=(k,label,pairs,v)=>'<label>'+x(label)+'<select id="td'+k+'">'+opts(pairs,v)+'</select></label>'
  const val=k=>$('#td'+k)?.value?.trim()||''
  const toBusiness=(cmd='')=>leave(()=>BusinessHub.open(cmd,{back:()=>{modal.close();if(epoch===gen)open(tab,q)}}))
  const leave=fn=>{modal.close();setTimeout(()=>{if(!modal.open&&gen===epoch)fn()},80)}
  const show=html=>{if(!alive())return;body.classList.remove("tdSingle");body.innerHTML=html;paint();modal.scrollTop=0}
  async function run(fn){
   if(pending||!alive())return
   pending=true;root.inert=true;msg.textContent=''
   const wait=setTimeout(()=>{if(alive())msg.textContent=t('Checking…','Проверяю…')},400)
   try{await fn();if(msg.textContent.endsWith('…'))msg.textContent=''}
   catch{if(alive())msg.textContent=t('Check the fields, access and duplicate schedules. Reopen Today to refresh.','Проверьте поля, доступ и повторы. Для обновления откройте Today снова.')}
   finally{
    clearTimeout(wait);pending=false;root.inert=false
    if(focusAfter&&alive())root.querySelector(focusAfter)?.focus({preventScroll:true})
    focusAfter=''
   }
  }
  root.onclick=e=>{const b=e.target.closest('[data-td]');if(b)run(funcs[+b.dataset.td])}
  modal.addEventListener('close',function dispose(){if(alive())return;modal.removeEventListener('close',dispose);data=null;funcs=[];refresh()})
  async function get(op='todayList',a={}){
   const req=api(op,{...a,id:data?.id})
   // Only time out reads. A write or user-approved operation must never be retried implicitly.
   let timer
   try{
    const out=await (op==='todayList'?Promise.race([req,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error()),8000)})]):req)
    if(!out?.id||!alive()||!out.stats||!Array.isArray(out.rules)||!Array.isArray(out.orgs)||!Array.isArray(out.insights?.late)||!Array.isArray(out.insights?.soon))throw Error()
    data=out
   }finally{clearTimeout(timer)}
  }
  const aSmall=(n,limit)=>n>0&&n<=limit
  async function page(next){
   funcs=[];tab=next
   root.querySelector('nav').innerHTML=[['overview',t('Today','Сегодня'),'sunrise'],['rules',t('Automations','Сценарии'),'workflow'],['travel',t('Flights','Перелёты'),'plane']].map(([k,n,g])=>button(n,()=>{q='';return page(k)},g,k===tab?'tdSelected':'',k)).join('')
   data=null
   if(tab==='travel')return travel()
   show('<div class="tdLead" role="status">'+hint(t('Preparing your summary…','Собираю сводку…'))+'</div>')
   try{await get()}catch{
    if(!alive())return
    show('<div class="tdLead" role="alert">'+h(t('Summary unavailable','Сводка пока недоступна'))+hint(t('Try again or open a section directly.','Повтори запрос или открой нужный раздел напрямую.'))+
     bar(button(t('Try again','Повторить'),()=>page(next),'refresh-cw','outline','Retry'))+'</div>'+
     bar(button(t('Reminders','Напоминания'),()=>leave(()=>reminderDesk.open()),'bell','outline','Reminders')+
     button(t('Agent history','История агентов'),()=>leave(()=>go(5)),'history','outline')+
     button('Singular Guard',()=>leave(()=>go(10)),'shield-check','outline')))
    focusAfter='#tdRetry'
    return
   }
   if(tab==='rules')return q?editor(q):rules()
   const cards=signals(data)
   const focus=(r,late)=>{
    const note=[r.company,short(r.date),r.amount?new Intl.NumberFormat(globalThis.haosEN?'en-GB':'ru-RU',{minimumFractionDigits:2}).format(r.amount/100)+' '+r.unit:''].filter(Boolean).join(' · ')
    const draft=late&&r.kind==='in'
    const target='item|'+[r.org,r.entry,r.date,draft?'draft':'view'].join('|')
    return row((late?t('Overdue','Просрочено'):t('Coming up','Скоро'))+' · '+r.title,note,button(draft?t('Draft reminder','Подготовить напоминание'):t('Review item','К записи'),()=>toBusiness(target),draft?'mail':'arrow-up-right','outline','Focus'+r.entry))
   }
   const rows=[...data.insights.late.map(r=>focus(r,true)),...data.insights.soon.map(r=>focus(r,false)),
    ...cards.filter(z=>!(z.g==='calendar-clock'&&aSmall(data.stats.late,data.insights.late.length)||z.g==='calendar-days'&&aSmall(data.stats.week,data.insights.soon.length))).map(z=>row(z.title+' · '+z.n,'',button(z.action,()=>leave(z.fn),z.g,'outline')))]
   let at=-1
   function step(i){
    at=Math.min(rows.length-1,Math.max(i,-1))
    const solo=at>=0
    body.classList.toggle('tdSingle',solo)
    const items=body.querySelectorAll('#tdList>.tdRow')
    items.forEach((el,k)=>{el.hidden=solo&&k!==at})
    $('#tdMode').textContent=solo?t('Show all','Показать все'):t('One at a time','По одному')
    $('#tdMode').setAttribute('aria-pressed',String(solo))
    $('#tdPager').hidden=!solo
    $('#tdPrev').disabled=at<=0
    $('#tdNext').disabled=at>=rows.length-1
    $('#tdPosition').textContent=solo?(at+1)+t(' of ',' из ')+rows.length:''
    focusAfter=solo?(at===rows.length-1?'#tdPrev':'#tdNext'):'#tdMode'
   }
   const mode=rows.length>1?button(t('One at a time','По одному'),()=>step(at<0?0:-1),'','outline','Mode'):''
   const nav=mode?'<div id="tdPager" hidden>'+button(t('Previous','Назад'),()=>step(at-1),'chevron-left','outline','Prev')+'<span id="tdPosition"></span>'+button(t('Next','Дальше'),()=>step(at+1),'chevron-right','outline','Next')+'</div>':''
   const tile=(label,desc,fn,g,id='')=>button(label,fn,g,'tdTile',id).replace('</button>',hint(desc)+'</button>')
   const tools='<div class="tdTools">'+
    tile(t('Business','Бизнес'),t('Companies and contracts','Организации и договоры'),()=>toBusiness(),'briefcase-business')+
    tile(t('Money','Деньги'),t('Statements and cash flow','Выписки и движение денег'),()=>toBusiness('bank'),'landmark','Bank')+
    tile(t('Agent history','История агентов'),t('Return to a task','Вернуться к задаче'),()=>leave(()=>go(5)),'history')+'</div>'
   show('<div class="tdLead"><div class="tdLine">'+hint('SINGULAR TODAY   /   '+short(c.local()).toUpperCase())+button(t('Refresh','Обновить'),()=>page(tab),'refresh-cw')+'</div></div>'+
    tools+'<div class="tdLine">'+h(rows.length?t('What needs attention','Что требует внимания'):t('Nothing urgent in connected sources','В подключённых разделах нет срочных дел'))+mode+'</div>'+
    hint(t('Checked on this PC. Add Gmail under Automations.','Проверено на ПК. Gmail можно подключить в сценариях.'))+
    nav+'<div id="tdList" aria-live="polite" aria-atomic="true">'+rows.join('')+'</div><div id="pToday"></div>')
   if(typeof Pulse!=='undefined'&&$('#pToday'))Pulse.today($('#pToday'),leave,()=>{if(gen===epoch)open(tab,q)})
  }
  const types=core.types.map((k,i)=>[k,[t('Payments and deadlines','Оплаты и сроки'),t('Gmail · invoice subjects','Gmail · письма о счетах'),t('Compare two documents','Сравнить два документа'),t('Repeated charges','Повторные списания'),t('Gmail · unread','Gmail · непрочитанные')][i]])
  const days=core.days.map((k,i)=>[k,(globalThis.haosEN?'Daily|Weekdays|Mondays|Tuesdays|Wednesdays|Thursdays|Fridays|Saturdays|Sundays':'Ежедневно|По будням|Пн|Вт|Ср|Чт|Пт|Сб|Вс').split('|')[i]])
  const label=(list,k)=>list.find(z=>z[0]===k)?.[1]||''
  const sample=t('Every Monday at 09:00 collect invoices from Gmail','Каждый понедельник в 09:00 собери счета из Gmail')
  function rules(){
   q=''
   show(h(t('What should Live check?','Что проверять автоматически?'))+bar(field('Prompt',t('Describe a schedule','Опишите расписание'),'', 'text','maxlength="220" placeholder="'+x(sample)+'"')+button(t('Set up','Настроить'),()=>editor(val('Prompt')),'plus','primary','New'))+
    hint(t('Runs on an unlocked PC while HAOS is open, including the tray. A missed check runs later the same day.','Работает на разблокированном ПК, в том числе в трее. Пропущенную проверку повторим в тот же день.'))+
    data.rules.map(r=>row(label(types,r.type),label(days,r.day)+' · '+r.time+(r.enabled?'':t(' · Paused',' · Пауза'))+(r.last?' · '+short(r.last)+(r.report?.failed?t(' · Check access',' · Ошибка доступа'):''):''),
     (r.report?button(t('Report','Отчёт'),()=>report(r),'file-text','outline'):'')+button(t('Run now','Проверить'),async()=>{await get('todayRun',{rule:r.id});report(data.rules.find(z=>z.id===r.id))},'play','outline')+
     button(r.enabled?t('Pause','Пауза'):t('Enable','Включить'),async()=>{await get('todayToggle',{rule:r.id});rules()})+
     button(t('Delete','Удалить'),()=>show(h(t('Remove this schedule and report?','Удалить сценарий и отчёт?'))+bar(button(t('Cancel','Отмена'),rules)+button(t('Remove','Удалить'),async()=>{await get('todayRemove',{rule:r.id});rules()},'trash-2','outline')))))).join('')+
    h(t('Start with a template','Готовые сценарии'))+bar(types.map(([k,n])=>button(n,()=>editor('',k),'plus','outline')).join('')))
  }
  function editor(text,type){
   const p=core.proposal(text)
   show(h(t('Review schedule','Проверьте расписание'))+(text?hint(text):'')+
    select('Kind',t('Action','Действие'),types,type||p.type)+bar(select('Day',t('Repeat','Повторять'),days,p.day)+field('Time',t('Local time','Местное время'),p.time,'time'))+
    '<div id="tdConfig"></div>'+hint(t('Saves the latest report here. No emails, payments or document changes.','Сохраняет последний отчёт на ПК. Без отправки писем, платежей и правок.'))+
    bar(button(t('Back','Назад'),rules,'arrow-left')+button(t('Enable schedule','Включить сценарий'),async()=>{
     await get('todayAdd',{day:val('Day'),time:val('Time'),type:val('Kind'),org:val('Org'),before:val('Old'),after:val('Current'),confirm:true});rules()
    },'check','primary','Save')))
   const config=()=>{
    const key=val('Kind'),box=$('#tdConfig'),options=data.orgs.filter(o=>o.files.length>=2)
    if(key==='compare'){
     box.innerHTML=hint(t('Compare text in two saved PDF or Word files. Add both under Organizations.','Сравним текст двух PDF или Word. Добавьте обе версии в «Организации».'))+select('Org',t('Organization','Организация'),options.map(o=>[o.id,o.name]))+'<div id="tdVersions"></div>'
     const versions=()=>{
      const files=options.find(o=>o.id===val('Org'))?.files.map(f=>[f.id,f.name])||[]
      $('#tdVersions').innerHTML=files.length?select('Old',t('Original','Было'),files,files.at(-2)[0])+select('Current',t('New version','Стало'),files,files.at(-1)[0]):''
     }
     $('#tdOrg').onchange=versions;versions()
    }else box.innerHTML=hint(['mail','invoices'].includes(key)?t('Uses a connected Gmail session. Reads and saves up to 8 subjects and senders. Reconnect in Live when access expires.','Нужен доступ к Gmail в Live. Сохраним до 8 тем и отправителей. Когда доступ истечёт, подключите заново.')+(key==='invoices'?t(' 14 days. Review company suggestions and payment status.',' За 14 дней. Проверьте компанию и статус оплаты сами.'):t(' 7 days.',' За 7 дней.')):t('Checks all your organizations on this PC.','Проверим все ваши организации на этом ПК.'))
    $('#tdSave').disabled=key==='compare'&&!options.length
   }
   $('#tdKind').onchange=config;config()
  }
  function report(r){
   const z=r.report,a=z.stats
   const start=bar(button(t('Back','Назад'),rules,'arrow-left')+hint(new Date(r.at).toLocaleString()))+h(label(types,r.type))
   const mail=()=>leave(()=>liveRuns.open(''))
   show(start+(z.failed?hint(t('Could not check the source. Review permissions or files and run again.','Источник недоступен. Проверьте доступ или файлы и повторите.'))+(/mail|invoices/.test(r.type)?button('Gmail · Live',mail,'mail','outline'):''):
    z.mail?h(t('Messages','Писем')+' · '+z.mail.length)+hint(t('Subject matches only. Company names are suggestions.','По темам писем. Проверьте привязку к организации.'))+z.mail.map(m=>row(m.subject,m.from+' · '+short(c.local(new Date(m.when))),x(m.company||t('Review','Уточнить')))).join('')+
     bar((z.mail.length?button(t('Export CSV','Сохранить CSV'),async()=>{const v=await api('todayCSV',{id:data.id,rule:r.id});if(v?.failed)throw Error();if(v?.saved)toast(t('Saved','Сохранено'))},'file-down','outline'):'')+button(t('Review in Live','Открыть в Live'),r.type==='invoices'?()=>toBusiness('invoices'):mail,'mail','primary')):
    z.names?hint(z.names.join(' → ')+(z.scan?' · OCR':''))+h(t('Lines removed / added','Строк удалено / добавлено')+' · '+z.removed+' / '+z.added)+hint(t('First six of each. Check the originals.','Первые шесть каждого вида. Сверьте с оригиналами.'))+z.lines.map(hint).join(''):
    bar(hint(t('Overdue','Просрочено')+' · '+a.late)+hint(t('Balance risks','Риски')+' · '+a.gaps)+hint(t('Week','Неделя')+' · '+a.week)+hint(t('Renewals','Продления')+' · '+a.renew)+hint(t('Repeated debits','Повторы')+' · '+a.repeats))+
     z.lines.map(hint).join('')+bar(button(t('Review','Проверить'),()=>toBusiness(r.type==='repeats'?'bank':''),'arrow-up-right','outline'))))
  }
  function travel(){
   const seed=core.route(q),offers=[]
   let itinerary=''
   show('<div class="tdLead">'+hint('SINGULAR LIVE   /   TRAVEL')+h(t('Compare a week of flights','Рейсы на семь дней'))+hint(t('One adult, one way. Prices and stops come from your selected offers.','Один взрослый, в одну сторону. Цены и пересадки берём из выбранных вами предложений.'))+'</div>'+
    bar(field('From',t('From · IATA','Откуда · IATA'),seed.from,'text','placeholder="KRR" maxlength="3"')+field('To',t('To · IATA','Куда · IATA'),seed.to,'text','placeholder="TBS" maxlength="3"')+field('Start',t('First day','Первый день'),seed.start,'date','min="'+c.local()+'"'))+
    '<div id="tdWeek"></div><div id="tdDetails"></div><div id="tdOffers"></div>'+
    '<details><summary>'+t('Passenger form assistant · Chrome','Заполнение данных пассажира · Chrome')+'</summary>'+
    hint(t('Optional add-on for azimuth.ru and flyredwings.com. Export to a local folder. In chrome://extensions enable developer mode, choose Load unpacked and select Singular-Travel.','Отдельное расширение для azimuth.ru и flyredwings.com. Сохраните его локально. В chrome://extensions включите режим разработчика, нажмите «Загрузить распакованное расширение» и выберите папку Singular-Travel.'))+
    hint(t('Open it on the passenger page. Check the site and fields before filling. Unsupported forms need manual entry. Never dictate passport details. Confirm and pay on the website.','Откройте на странице пассажира. Проверьте домен и поля. Если форма не распознана, заполните вручную. Не диктуйте паспортные данные. Покупку и оплату подтвердите на сайте.'))+
    bar(button(t('Export extension','Сохранить расширение'),()=>call('pdfSave','travel',{export:true}),'download','outline','Addon'))+'</details>')
   const week=$('#tdWeek'),details=$('#tdDetails'),results=$('#tdOffers')
   const kinds=[['unknown',t('Check stops','Уточнить')],['direct',t('Nonstop','Прямой')],['via',t('With stops','С пересадкой')]]
   const draw=()=>{
    const groups=[...new Set(offers.map(o=>o.unit))].sort()
    results.innerHTML=groups.length?h(t('Your offers · lowest price first','Ваши варианты · сначала дешевле'))+groups.map(u=>{
     const price=Math.min(...offers.filter(o=>o.unit===u&&o.type==='direct').map(o=>o.n))
     const best=offers.find(o=>o.type==='direct'&&o.unit===u&&o.n===price)
     return best?hint(t('Lowest nonstop fare entered · ','Самый выгодный прямой из добавленных · ')+short(best.day)+' · '+best.price+' '+u):''
    }).join('')+
     groups.map(u=>offers.filter(o=>o.unit===u).sort((a,b)=>a.n-b.n).map(o=>row(short(o.day)+' · '+o.time+' · '+label(kinds,o.type),o.via, '<b>'+x(new Intl.NumberFormat(globalThis.haosEN?'en-GB':'ru-RU',{maximumFractionDigits:2}).format(o.n/100)+' '+u)+'</b>'+button(t('Open date','К рейсам'),()=>search(o.day),'arrow-up-right','outline')+button(t('Remove','Убрать'),()=>{offers.splice(offers.indexOf(o),1);draw()}))).join('')).join(''):''
    paint()
   }
   const search=async day=>{
    const [from,to]=itinerary.split('-')
    if(!await call('pdfSave','travel',{from,to,day}))throw Error()
   }
   function pick(day){
    details.innerHTML=bar('<b>'+x(short(day))+'</b>'+button(t('Search on Aviasales','Найти на Aviasales'),()=>search(day),'arrow-up-right','primary','Search'))+
     field('Offer',t('Paste a fare or enter details below','Вставьте текст тарифа или заполните ниже'),'', 'text','maxlength="1100" placeholder="10:40 · '+t('Nonstop','Без пересадок')+' · 15 300 ₽"')+
     bar(field('Price',t('Price','Цена'),'','text','inputmode="decimal"')+select('Currency',t('Currency','Валюта'),c.units.map(u=>[u,u]),'RUB')+select('Stops',t('Flight','Рейс'),kinds))+
     bar(field('Depart',t('Departure','Вылет'),'','time')+field('Carrier',t('Airline / flight','Компания / рейс'),'','text','maxlength="45"')+button(t('Compare','Сравнить'),()=>{
      const price=val('Price'),n=c.cents(price),unit=val('Currency'),time=val('Depart'),via=val('Carrier'),type=val('Stops')
      if(!n||offers.length>=40)return toast(t('Check amount · up to 40 offers','Проверьте цену · до 40 вариантов'))
      if(!offers.some(o=>o.day===day&&o.time===time&&o.unit===unit&&o.n===n&&o.type===type&&o.via===via))offers.push({price,n,unit,time,via,type,day})
      pick(day);draw()
     },'plus','outline','Compare'))
    $('#tdOffer').oninput=()=>{
     const r=core.offer(val('Offer'))
     $('#tdPrice').value=r.price;$('#tdStops').value=r.type;$('#tdDepart').value=r.time
     if(c.units.includes(r.unit))$('#tdCurrency').value=r.unit
    }
    week.querySelectorAll('button').forEach(b=>b.classList.toggle('tdSelected',b.textContent===short(day)))
    paint()
   }
   function dates(){
    const a=val('From').toUpperCase(),b=val('To').toUpperCase(),start=val('Start')
    if(itinerary!==a+'-'+b){offers.length=0;itinerary=a+'-'+b;draw()}
    details.innerHTML=''
    if(!core.flight(a,b,start)||!core.flight(a,b,c.plus(start,6))){week.innerHTML=hint(t('Use different three-letter city or airport codes and valid dates.','Укажите разные трёхбуквенные коды аэропортов или городов и проверьте даты.'));return}
    week.innerHTML=bar(Array.from({length:7},(_,i)=>{const day=c.plus(start,i);return button(short(day),()=>pick(day))}).join(''));pick(start)
   }
   for(const k of ['From','To','Start'])$('#td'+k).oninput=dates
   dates()
  }
  run(()=>page(tab))
 }
 return {open,reset,home,refresh}
})()
