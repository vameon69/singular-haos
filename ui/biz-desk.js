'use strict'
const BusinessHub=(()=>{
 const c=globalThis.bizCore,en=()=>!!globalThis.haosEN,t=(a,b)=>en()?a:b,x=v=>esc(String(v??''))
 const match=s=>globalThis.bizForecast.intent(s).matches||/singular business|утренн.{0,4} сводк|сводк.{0,15}(бизнес|организаци|компани|догов|платеж)|кто нам должен|кому (?:мы )?должны|что (?:пора |нужно )?продл|сроки продлен|покажи (?:мои )?(?:платежи|оплаты|просрочки|продления|обязательства|согласования|контрагент)|(?:создай|выстави|подготовь) (?:сч[её]т(?=\s|[.!?]|$)|акт |акт$|коммерческое предложени)|morning brief|business (?:brief|summary|dashboard)|who owes us|what do we owe|(?:show|check) (?:my )?(?:obligations|renewals|approvals|invoices|payments)|create (?:an? )?(?:invoice|proposal)/i.test(s)
 let unread=false
 const link=()=>'<button id="bizLink" onclick="DocumentsHub.open({business:true})">'+icon('briefcase-business')+t('Business','Бизнес')+'<span id="bizDot" '+(unread?'':'hidden')+'></span></button><button id="cashLink" onclick="BusinessHub.open(&quot;bank&quot;)">'+icon('landmark')+t('Money','Деньги')+'</button>'
 window.onBusiness?.(type=>{
  if(type==='today'||type==='todayOpen')return
  if(type==='open'&&!modal.open)return open()
  unread=true
  const dot=document.getElementById('bizDot');if(dot)dot.hidden=false
  if(type==='ready'&&!modal.open)toast(t('Morning brief ready · Business','Сводка готова · Бизнес'))
 })
 function open(cmd='',resume=null){
  if(modal.open&&!resume)return
  unread=false;const dot=document.getElementById('bizDot');if(dot)dot.hidden=true
  pop('Singular Business','<section id="biz"><div id="bizTop"></div><div id="bizContent"></div><small id="bizStatus" role="status"></small></section>')
  const root=$('#biz'),top=$('#bizTop'),content=$('#bizContent'),status=$('#bizStatus')
  const alive=()=>root.isConnected&&modal.open
  let busy=false,state,selected='',page='overview',filter='week',party='',month='',today=c.local(),mailBusy=false
  let actions=[],view,scope,org,book,partners,rows
  let chosenDay='',monthQuery='',dateField='due',onlyOpen=false,dayReturn=null
  const labels={task:t('Obligation','Обязательство'),in:t('Receivable','Нам заплатят'),out:t('Payable','К оплате'),renew:t('Renewal','Продление'),act:t('Acceptance statement','Акт'),invoice:t('Invoice','Счёт'),offer:t('Proposal','Предложение')}
  const officialName=o=>en()?o.companyEN||o.company:o.company||o.companyEN
  const name=o=>haosDocumentsCore.orgLabel(o,state.orgs,en())
  // A new store snapshot contains new organization objects. Cache labels
  // per snapshot, never changing the document used by an approval.
  const captions=new WeakMap()
  function fileLabel(o,f){
   if(!captions.has(o))captions.set(o,haosDocumentsCore.documentLabels(o.files,en()))
   return captions.get(o).get(f.id)?.display||f.name
  }
  const date=s=>new Date(s).toLocaleDateString(en()?'en-GB':'ru-RU',{timeZone:'UTC',day:'numeric',month:'short',year:s.slice(0,4)!==today.slice(0,4)?'numeric':undefined})
  const fmt=(n,u)=>{const k=BigInt(n);return (k/100n).toLocaleString(en()?'en-US':'ru-RU')+(k%100n?(en()?'.':',')+c.pad(Number(k%100n)):'')+' '+u}
  const warn=msg=>{status.innerText=msg;status.scrollIntoView({block:'nearest'})}
  const btn=(s,fn,i='',cls='outline',id='')=>'<button type="button" class="'+cls+'" '+((i==='arrow-left'||id==='Cancel')?'data-sheet-return ':'')+'data-c="'+(actions.push(fn)-1)+'"'+(id?' id="biz'+id+'"':'')+'>'+(i?icon(i):'')+x(s)+'</button>'
  const field=(k,label,v='',type='text',attr='')=>'<label>'+x(label)+'<input name="'+k+'" type="'+type+'" value="'+x(v)+'" '+attr+' autocomplete="off"></label>'
  const check=(k,label,value)=>'<label class="bzCheck"><input name="'+k+'" type="checkbox" '+(value?'checked':'')+'>'+x(label)+'</label>'
  const opts=(vs,v)=>vs.map(([id,s])=>'<option value="'+x(id)+'" '+(String(id)===String(v)?'selected':'')+'>'+x(s)+'</option>').join('')
  const select=(k,label,vs,v)=>'<label>'+x(label)+'<select name="'+k+'">'+opts(vs,v)+'</select></label>'
  const bar=s=>'<div class="bzBar">'+s+'</div>'
  const hint=s=>'<small>'+x(s)+'</small>'
  const empty=s=>'<div class="bzEmpty">'+icon('circle-check')+'<span>'+x(s)+'</span></div>'
  function show(s){
   content.innerHTML=s;paint();modal.scrollTop=0
  }
  const ownerDay=setInterval(()=>{
   if(!alive())return clearInterval(ownerDay)
   if(!busy&&today!==c.local()&&root.querySelector('.bzHero,#cpAsk,#bizGrid')&&state)render()
  },30000)
  
  const val=k=>root.querySelector('[name="'+k+'"]')?.value||''
  const api=async(op,a={})=>{
   const r=await call('pdfSave','documents',{op,a:{rev:state?.rev,org:org?.id,en:en(),...a}})
   if(!alive())throw Error()
   if(r?.duplicate)throw Error('duplicate')
   if(r?.failed||r?.untrusted||r?.missingCert)throw Error(r.missingCert?'cert':/bizSign|bizImport/.test(op)?'signature':'failed')
   if(r?.rev)state=r
   return r
  }
  async function run(fn){
   if(busy||!alive())return
   busy=true;status.innerText='';root.inert=true
   const timer=setTimeout(()=>{if(alive())status.innerText=t('Working…','Обрабатываю…')},350)
   try{await fn()}catch(e){if(alive())warn(({cert:t('Matching Windows certificate unavailable.','Нет подходящего сертификата Windows.'),signature:t('Check the document, fingerprint, chain trust and revocation status. Approval not recorded.','Проверьте документ, отпечаток, доверие и отзыв сертификата. Согласование не принято.'),duplicate:t('Already recorded. Check for duplicates.','Такая запись уже есть. Проверьте историю.'),input:t('Check the required fields, date and amount.','Проверьте обязательные поля, дату и сумму.')})[e.message]||t('Could not finish. Check your input and reopen Business if the profile changed.','Не получилось. Проверьте данные и откройте раздел заново, если профиль сменился.'))}
   finally{clearTimeout(timer);if(status.innerText===t('Working…','Обрабатываю…'))status.innerText='';root.inert=false;busy=false;if(alive())sheetNav.refresh()}
  }
  root.onclick=ev=>{const v=ev.target.closest('button[data-c]');if(v)run(actions[+v.dataset.c])}
  root.onsubmit=ev=>{ev.preventDefault();const f=ev.target;run(()=>f.submitAction(Object.fromEntries(new FormData(f))))}
  const closer=new MutationObserver(()=>{
   if(alive())return
   closer.disconnect();clearInterval(ownerDay)
   if(mailBusy)call('apps','liveRun',{op:'contractStop'}).catch(()=>{})
   state=null;actions=[];monthQuery='';dayReturn=null
   root.remove()
  })
  closer.observe(modal,{attributes:true,attributeFilter:['open'],childList:true})
  function form(title,html,submit,label=t('Save','Сохранить'),back=render){
   show(bar(backTo(back)+'<h3>'+x(title)+'</h3>')+'<form id="bizForm">'+html+bar('<button id="bizSave" class="primary" type="submit">'+x(label)+'</button>')+'</form>')
   $('#bizForm').submitAction=submit
  }
  const ask=(msg,fn,yes)=>show('<h3>'+x(msg)+'</h3>'+bar(btn(t('Cancel','Отмена'),render,'','outline','Cancel')+btn(yes,fn,'check','primary','Yes')))
  function go(next){dayReturn=null;page=next;party='';render()}
  function returnHere(trigger){
   const owner=requestOwner
   const snapshot={selected,page,filter,party,month,chosenDay,monthQuery,dateField,onlyOpen,topic,scroll:modal.scrollTop,back:resume?.back,trigger}
   return ()=>{if(requestOwner===owner)open('',snapshot)}
  }
  function docs(){DocumentsHub.open({selected,back:returnHere('#bizOrgs')})}
  function news(){
   const labels=scope.flatMap(o=>[o.company,o.companyEN]).filter(v=>v?.trim().length>=2)
   if(!labels.length)return warn(t('Add a company name to search the news.','Добавьте название компании для поиска новостей.'))
   const back=returnHere('#bizPulse'),owner=requestOwner
   modal.close()
   setTimeout(()=>{if(!modal.open&&owner===requestOwner)Pulse.open('',labels,null,back)},80)
  }
  // Register navigation by action, never by a company name or email subject.
  // Replacing the content also removes the previous view's route.
  const backTo=fn=>'<span hidden data-biz-back="'+(actions.push(fn)-1)+'"></span>'
  sheetNav.bind(root,()=>{
   const marker=content.querySelector('[data-biz-back]')
   if(marker)return ()=>{
    if(alive()&&!busy&&marker.isConnected&&permitLeave())run(actions[+marker.dataset.bizBack])
   }
   if(root.querySelector('[data-sheet-return]')||!resume?.back)return
   return ()=>{if(alive()&&!busy&&permitLeave())resume.back()}
  })
  function permitLeave(){
   const form=root.querySelector('#bizForm')
   return !form?.dataset.edited||confirm(t('Discard unsaved changes?','Выйти без сохранения изменений?'))
  }
  root.addEventListener('input',ev=>{if(ev.target.form?.id==='bizForm')ev.target.form.dataset.edited='1'})
  root.addEventListener('click',ev=>{
   if(ev.target.closest('#bizTop button, [data-sheet-return]')&&!permitLeave())ev.stopImmediatePropagation()
  },true)
  const choose=fn=>{
   if(org)return fn()
   show('<h3>'+t('Choose an organization','Выберите организацию')+'</h3>'+bar(scope.map(o=>btn(name(o),()=>{selected=o.id;render();return fn()},'building-2')).join('')+backTo(render)))
  }
  const switchPage=next=>btn(t(...next.slice(1)),()=>go(next[0]),'',next[0]===page?'bzTab use':'bzTab',next[0])
  function render(){
   if(!alive())return
   actions=[];today=c.local()
   if(!month)month=today.slice(0,7)+'-01'
   const all=state.orgs
   if(!all.length){
    top.innerHTML=''
    return show('<div class="bzHero"><small>SINGULAR LIVE</small><h3>'+t('Start with your organization','Начните с организации')+'</h3>'+hint(t('Add a company, then import a contract or enter the first due date.','Добавьте компанию, затем загрузите договор или укажите первый срок.'))+bar(btn(t('Organizations','Организации'),docs,'building-2','primary','Orgs'))+'</div>')
   }
   scope=selected?all.filter(o=>o.id===selected):all
   org=scope.length===1?scope[0]:null;book=org?.business
   partners=scope.flatMap(o=>(o.business?.partners||[]).map(p=>({o,p})))
   view=page==='calendar'?null:c.digest(scope,today,c.plus(today,35))
   top.innerHTML=bar('<select aria-label="'+t('Organization','Организация')+'" id="bizScope">'+opts([['',t('All organizations','Все организации')+' · '+all.length],...all.map(o=>[o.id,name(o)])],selected)+'</select>'+btn(t('Company card','Карточка компании'),docs,'building-2','','Orgs')+btn(t('Company news','Новости компаний'),news,'newspaper','outline','Pulse')+btn(state.prefs.enabled?state.prefs.time:t('Brief off','Сводка выкл.'),settings,'bell','outline','Time'))+
    bar([['overview','Brief','Сводка'],['copilot','Copilot','Copilot'],['bank','Money','Деньги'],['calendar','Calendar','Календарь'],['partners','Partners','Контрагенты'],['files','Documents','Документы'],['sign','Approvals','Согласование']].map(switchPage).join(''))
   $('#bizScope').onchange=ev=>{if(!permitLeave()){ev.target.value=selected;return}bankMonth='';bankKind='all';bankSearch='';selected=ev.target.value;party='';if(receipt)mode='plan';receipt='';focusKey='';dayReturn=null;render()}
   ;({overview,copilot,bank,calendar,partners:directory,files,sign:approvals})[page]()
  }
  const forecast=globalThis.bizForecast
  const lagWarning=t('Use a delay of 1 to 90 days. Showing the original schedule.','Выберите задержку от 1 до 90 дней. Показан исходный план.')
  let {mode,horizon,matches,lagDays=7,lagUnsupported}=forecast.intent(cmd),receipt='',focusKey='',topic='cash',question=''
  const amountText=(v,u)=>v<0n?'−'+fmt(-v,u):fmt(v,u)
  const accountKey=a=>a.org.id+':'+a.unit
  function chooseForecast(a){receipt='';focusKey=a?accountKey(a):'';page='copilot';topic='cash';render()}
  function insight(){
   const z=forecast.project(scope,today),first=z.accounts[0]
   if(!first)return ''
   const u=first.unit,b=first.current?.firstGap||first.risk
   const message=b?(first.current.firstGap?t('Cash gap','Кассовый разрыв'):t('Reserve at risk','Риск для резерва'))+' · '+date(b.date)+' · '+name(first.org)+' · '+u:
    z.missing.length?t('Add balances for a forecast','Укажите остатки для прогноза'):z.stale.length?t('Refresh old balances','Обновите остатки'):t('30-day forecast','Прогноз на 30 дней')
   return '<div class="cpBrief">'+btn('Copilot',()=>{mode='plan';horizon=30;chooseForecast(first)},'sparkles','outline','Brief')+'<span>'+x(message)+'</span></div>'
  }
  function balance(o,a){
   if(!a&&o.business?.balances?.length>=c.units.length)return warn(t('Choose an existing balance to reconcile it.','Выберите существующий остаток для сверки.'))
   const value=a?.account?.snapshot,txt=n=>(n/100).toFixed(2)
   const unit=a?.unit||(en()?'USD':'RUB')
   form(t('Available cash','Деньги на счетах'),hint(name(o))+
    (a?'<b>'+unit+'</b>':select('unit',t('Currency','Валюта'),c.units.filter(u=>!o.business?.balances?.some(b=>b.unit===u)).map(u=>[u,u]),unit))+
    '<div class="bzGrid">'+field('value',t('Available now','Доступно сейчас'),a?.account?(a.account.start<0n?'-':'')+fmt(a.account.start<0n?-a.account.start:a.account.start,'').replace(/[\s,]/g,m=>m===','&&!en()?'.':''):'','text','required maxlength="19"')+
    field('reserve',t('Minimum reserve','Неснижаемый остаток'),value?txt(value.reserve):'0','text','required maxlength="19"')+'</div>'+
    hint(t('Enter the combined balance for this company and currency. Include all payments recorded so far. Later entries adjust it automatically. No bank connection.','Сложите доступные деньги компании в одной валюте с учётом уже отмеченных оплат. Дальнейшие отметки изменят остаток. Связи с банком нет.'))+
    (value?hint(t('Last reconciliation · ','Последняя сверка · ')+date(value.date))+bar(btn(t('Remove balance','Убрать остаток'),()=>ask(t('Remove this balance? Obligations will stay.','Удалить остаток? Обязательства сохранятся.'),async()=>{await api('bizBalance',{org:o.id,unit,remove:true});chooseForecast()},t('Remove','Удалить')),'trash-2')):''),async data=>{
      const parse=s=>{
       const v=s.trim().replace(/\s/g,'').replace(',','.')
       if(!/^-?\d{1,11}(?:\.\d{1,2})?$/.test(v))throw Error('input')
       return (v.startsWith('-')?-1:1)*c.cents(v.replace('-',''))
      }
      const val=parse(data.value),reserve=parse(data.reserve)
      if(reserve<0)throw Error('input')
      const currency=a?unit:data.unit
      await api('bizBalance',{org:o.id,unit:currency,value:val,reserve})
      chooseForecast({org:o,unit:currency})
    },t('Save balance','Сохранить остаток'))
  }
  function spark(a){
   const points=a.current.points,threshold=a.account.reserve,baseline=a.plan.points
   const all=points.concat(baseline)
   const min=all.reduce((n,z)=>Math.min(n,Number(z.balance)),Math.min(0,Number(a.account.start)))
   const max=all.reduce((n,z)=>Math.max(n,Number(z.balance)),Math.max(0,Number(threshold),Number(a.account.start)))
   const px=i=>8+624*i/points.length,py=n=>max===min?62:12+98*(max-Number(n))/(max-min)
   function curve(rows){
    let path='M8 '+py(a.account.start)
    rows.forEach((p,i)=>{path+=' H'+px(i+1)+' V'+py(p.balance)})
    return path
   }
   const path=curve(points),low=points.indexOf(a.current.lowest)
   const heads=points.map((p,i)=>py(p.balance))
   return '<div class="cpPlot" id="cpPlot" role="slider" tabindex="0" aria-label="'+t('Cash balance by day','Остаток по дням')+'" aria-valuemin="1" aria-valuemax="'+points.length+'" aria-valuenow="'+(low+1)+'" data-points="'+heads.join(',')+'">'+
    '<svg class="cpGraph" aria-hidden="true" viewBox="0 0 640 126" preserveAspectRatio="none"><path d="M8 '+py(0)+'H632" stroke="currentColor" opacity=".4"/>'+
    (threshold?'<path d="M8 '+py(threshold)+'H632" stroke="var(--mint)" stroke-dasharray="5 5"/>':'')+
    '<path d="'+path+'V117H8Z" fill="currentColor" opacity=".075"/>'+
    (mode!=='plan'?'<path id="cpReference" d="'+curve(baseline)+'" fill="none" stroke="var(--dim)" stroke-width="1.6" stroke-dasharray="3 4" stroke-linejoin="round"/>':'')+
    '<path d="'+path+'" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>'+
    '<line id="cpGuide" y1="6" y2="117" stroke="currentColor" stroke-width="1" opacity=".7"/><circle id="cpCursor" r="4.5" stroke="var(--panel)" stroke-width="1.5" fill="currentColor"/></svg></div>'
  }
  function inspectForecast(a){
   const plot=content.querySelector('#cpPlot'),panel=content.querySelector('#cpInspect')
   if(!a?.current||!plot||!panel)return
   const points=a.current.points,rows=a.plan.points,u=a.unit,heads=plot.dataset.points.split(',')
   let index=-1
   function point(i){
    const next=Math.min(points.length-1,Math.max(0,i))
    if(index===next)return
    index=next
    const p=points[index],base=rows[index],at=8+624*(index+1)/points.length
    const value=[date(p.date),t('End of day','На конец дня')+' · '+amountText(p.balance,u),
     t('Receipts','Поступления')+' · '+fmt(p.credit,u),t('Payments','Платежи')+' · '+fmt(p.out,u)]
    if(mode!=='plan')value.push(t('On time','По срокам')+' · '+amountText(base.balance,u))
    plot.setAttribute('aria-valuenow',String(index+1))
    plot.setAttribute('aria-valuetext',value.join(' / '))
    const guide=plot.querySelector('#cpGuide'),cursor=plot.querySelector('#cpCursor')
    guide.setAttribute('x1',String(at));guide.setAttribute('x2',String(at))
    cursor.setAttribute('cx',String(at));cursor.setAttribute('cy',heads[index])
    panel.innerHTML='<strong>'+x(value[0])+'</strong><b>'+x(amountText(p.balance,u))+'</b>'+
     hint('+'+fmt(p.credit,u)+' / −'+fmt(p.out,u))+(mode!=='plan'?hint(value[4]):'')
   }
   const follow=e=>{
    const r=plot.getBoundingClientRect()
    if(r.width>0)point(Math.round(((e.clientX-r.left)*640/r.width-8)*points.length/624)-1)
   }
   plot.onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons)follow(e)}
   plot.onpointerdown=e=>{if(e.button===0){follow(e);plot.focus({preventScroll:true})}}
   plot.onkeydown=e=>{
    const step={ArrowRight:1,ArrowLeft:-1,ArrowUp:1,ArrowDown:-1,PageUp:7,PageDown:-7}
    if(e.altKey||e.ctrlKey||e.metaKey)return
    if(Object.hasOwn(step,e.key))point(index+step[e.key])
    else if(e.key==='Home')point(0)
    else if(e.key==='End')point(points.length-1)
    else return
    e.preventDefault()
   }
   point(points.indexOf(a.current.lowest))
  }
  function lagOptions(a,incoming){
   const choices=[...new Set([1,3,7,10,14,21,30,45,60,90,lagDays])].sort((a,b)=>a-b)
   const ids=incoming.map(forecast.receiptId)
   const rows=incoming.map((r,i)=>[i,[date(r.date),r.partner?.name,r.e.title,fmt(r.left,a.unit)].filter(Boolean).join(' · ')])
   const one=incoming[ids.indexOf(receipt)],shift=one?date(one.date)+' → '+date(c.plus(one.date,lagDays)):t('All accounts in scope','Все выбранные компании и валюты')
   const deferred=a.plan.totalIn-a.current.totalIn
   const note=shift+(deferred>0n?t(' · Beyond this period: ',' · За пределами периода — ')+fmt(deferred,a.unit):'')+
    t(' · Forecast only. Due dates stay unchanged.',' · Даты в календаре не меняются.')
   return '<div class="cpLag"><label>'+t('Delay in days','Дней задержки')+'<select id="cpLag">'+opts(choices.map(n=>[n,n]),lagDays)+'</select></label>'+
    '<label>'+t('Apply delay to','Задержать в прогнозе')+'<select id="cpReceipt">'+opts([[-1,t('All scheduled receipts','Все ожидаемые поступления')],...rows],ids.indexOf(receipt))+'</select></label></div><div id="cpLagNote" role="status">'+hint(note)+'</div>'
  }
  const riskLabel=a=>!a.account?t('Balance needed','Нужен остаток'):a.current.firstGap?t('Cash gap','Кассовый разрыв'):a.risk?t('Below reserve','Ниже резерва'):a.stale?t('Refresh balance','Сверить остаток'):t('Within plan','В пределах плана')
  function accountView(a){
   const u=a.unit,p=a.current,base=a.account
   const metric=(label,n)=>'<div>'+hint(label)+'<b>'+x(amountText(n,u))+'</b></div>'
   if(!base)return '<div class="cpPane"><b>'+x(name(a.org)+' · '+u)+'</b>'+hint(t('Enter a balance to see shortfalls. Missing cash data is never treated as zero.','Введите остаток для расчёта. Пока его нет, вывод о нехватке денег сделать нельзя.'))+bar(btn(t('Set balance','Указать остаток'),()=>balance(a.org,a),'wallet','primary','Balance'))+'</div>'
   const point=p.firstGap||p.firstRisk||p.lowest
   const title=p.firstGap?t('Short by ','Не хватит ')+fmt(-point.balance,u)+' · '+date(point.date):p.firstRisk?t('Below reserve by ','Ниже резерва на ')+fmt(base.reserve-point.balance,u)+' · '+date(point.date):t('Lowest balance · ','Минимум · ')+amountText(point.balance,u)+' · '+date(point.date)
   return '<section class="cpPane '+(p.firstGap?'cpRisk':p.firstRisk?'cpWatch':'cpOk')+'">'+bar('<span>'+x(name(a.org)+' / '+u)+'</span>'+btn(t('Reconcile','Сверить остаток'),()=>balance(a.org,a),'wallet','outline','Balance'))+
    '<h3>'+x(title)+'</h3>'+
    (a.stale?'<strong class="bad">'+t('Balance older than 7 days. Reconcile first.','Остаток старше недели. Сначала сверьте с банком.')+'</strong>':'')+
    '<div class="cpMetrics">'+metric(t('Available','Сейчас'),base.start)+metric(t('Receipts','Поступления'),p.totalIn)+metric(t('Payments','Расходы'),p.totalOut)+metric(t('At end','В конце'),p.end)+'</div>'+
    spark(a)+'<div class="cpTicks">'+hint(date(today))+hint(t('Reserve · ','Резерв · ')+fmt(base.reserve,u))+hint(date(a.until))+'</div>'+
    '<div id="cpInspect" class="cpInspect"></div>'+
    hint(mode==='plan'?t('Inspect a day with your mouse or arrow keys.','Выберите день мышью или стрелками.'):t('Dotted line · on time. Use the mouse or arrows to compare days.','Точками показан план без задержек. Выберите день мышью или стрелками.'))+
    hint(t('Balance as of ','Остаток от ')+date(base.snapshot.date)+t(' · Recorded since then ',' · Учтено после сверки ')+amountText(base.change,u))+
    (mode!=='plan'?hint(t('Base case minimum · ','Минимум без задержек · ')+amountText(a.plan.lowest.balance,u)+t(' · End balance change ',' · Разница к концу ')+amountText(p.end-a.plan.end,u)):'')+'</section>'
  }
  function explain(a){
   const p=a.current
   if(!p)return ''
   const ca=p.firstGap||p.firstRisk||p.lowest,u=a.unit
   const big=r=>[...r].sort((a,b)=>b.left-a.left)
   const reasons=big(ca.day.outRows)
   const result=bar('<b>'+t('Why · ','Расчёт · ')+date(ca.date)+'</b>')+
    hint(amountText(ca.before,u)+' + '+fmt(ca.credit,u)+' − '+fmt(ca.out,u)+' = '+amountText(ca.balance,u))+
    (reasons.length?list(reasons):'')
   const actions=[]
   if(p.needed>0n)actions.push(hint(t('Additional amount needed to stay above the reserve throughout · ','Чтобы удержать резерв весь период, потребуется ещё ')+fmt(p.needed,u)+' · '+date(p.lowest.date)))
   if(a.urgent)actions.push(hint(t('Overdue payments included today · ','Просроченные расходы учтены сегодня · ')+fmt(a.urgent,u)))
   const overdue=big(a.lateIn)
   if(overdue.length)actions.push('<b>'+t('Confirm late receipts · ','Уточнить задержанные поступления · ')+fmt(a.unpaid,u)+'</b>'+hint(t('Excluded from forecast. Check before recording.','Не вошли в прогноз. Сверьте перед отметкой.'))+list(overdue))
   const targets=big(a.rows.filter(r=>r.e.kind==='in'&&!r.late&&r.date<=ca.date))
   if(p.needed&&targets.length)actions.push('<b>'+t('Confirm collection dates','Уточнить даты поступлений')+'</b>'+list(targets.slice(0,3)))
   if(p.needed&&reasons.length)actions.push(hint(t('Check the largest payment and the due date in the contract. Any date change needs agreement.','Сверьте крупнейший платёж со сроком в договоре. Изменение даты согласуйте с контрагентом.')))
   if(!actions.length)actions.push(hint(t('Check that rent, payroll and other expenses are included.','Убедитесь, что внесены аренда, зарплаты и другие расходы.')))
   return '<div class="cpReason">'+result+'</div><div class="cpReason"><h3>'+t('Next steps','Что проверить')+'</h3>'+actions.join('')+'</div>'
  }
  function timeline(a){
   if(!a.current)return list(a.rows)
   const rows=a.current.points.filter(z=>z.out||z.credit)
   return '<details class="bzBreak cpTimeline"><summary>'+t('Daily breakdown','По дням')+' · '+rows.length+'</summary>'+rows.map(z=>'<details><summary>'+x(date(z.date)+'    +'+fmt(z.credit,a.unit)+'   −'+fmt(z.out,a.unit)+'   →   '+amountText(z.balance,a.unit))+'</summary>'+list(z.day.outRows.concat(mode==='plan'?z.day.inRows:mode==='delay'?z.day.lagRows:[]))+'</details>').join('')+'</details>'
  }
  async function interpret(text){
   question=text.trim()
   if(!question)return
   const q=question.toLowerCase()
   let intent=forecast.intent(q),choice=''
   if(intent.lagUnsupported||intent.mode!=='plan'||intent.matches)choice='cash'
   else if(/мы должны|кому (?:я )?должен|we owe|i owe|кредитор/.test(q))choice='spend'
   else if(/должен|должн|задолж|дебитор|owes|receiv|просроч.*поступ/.test(q))choice='collect'
   else if(/расход|заплат|оплат|потрат|outgoing|payable|expenses/.test(q))choice='spend'
   else if(/продл|renew|истека/.test(q))choice='renew'
   else if(/миним|резерв|остат|cash|balance|reserve/.test(q))choice='cash'
   else{
    const answer=await call('pdfSave','businessQuestion',question)
    if(!alive())return
    if(answer?.missing)return warn(t('Try “Cash flow for 30 days”, “Who owes us?” or “Renewals”. Singular Local can parse other wording.','Попробуйте «Кассовый разрыв на 30 дней», «Кто нам должен?» или «Продления». Для других формулировок доступен Singular Local.'))
    if(answer?.failed||!answer?.result||answer.result==='other')return warn(t('Ask about balances, payments or renewals.','Уточните вопрос про остатки, оплаты или продления.'))
    choice=answer.result
   }
   if(['delay','dry'].includes(choice)){intent.mode=choice;choice='cash'}
   topic=choice;mode=intent.mode;lagUnsupported=intent.lagUnsupported;horizon=intent.horizon;lagDays=intent.lagDays||7;receipt=''
   const companies=state.orgs.filter(o=>[o.company,o.companyEN].some(s=>s?.length>=3&&q.includes(s.toLowerCase())))
   if(companies.length===1)selected=companies[0].id
   if(/всем (компани|организаци)|all companies/.test(q))selected=''
   focusKey='';render()
  }
  function copilot(){
   const z=forecast.project(scope,today,horizon,mode,{lagDays,receipt}),all=z.accounts
   const a=all.find(s=>accountKey(s)===focusKey)||all[0]
   const incoming=a?.rows.filter(r=>r.e.kind==='in'&&r.date>=today)||[]
   if(mode==='delay'&&receipt&&!incoming.some(r=>forecast.receiptId(r)===receipt)){
    // A shorter horizon can remove the focused receipt. Never silently delay everyone.
    receipt='';mode='plan';copilot()
    $('#cpAsk')?.insertAdjacentHTML('afterend',hint(t('Selected receipt outside the forecast. Showing the original schedule.','Поступление не входит в прогноз. Показан исходный план.')))
    return
   }
   const title=t('Business Copilot','Business Copilot')
   const controls=bar('<h3>'+title+'</h3>'+[7,30,90].map(n=>btn(n+t(' days',' дн.'),()=>{horizon=n;if(a)focusKey=accountKey(a);render()},'',n===horizon?'bzChip use':'bzChip','H'+n)).join('')+
    btn(t('Balance','Остаток'),()=>choose(()=>balance(org)), 'plus','outline','NewBalance'))
   const options=[['plan',t('On time','По срокам')],['delay',t('Late receipts','С задержкой')],['dry',t('No receipts','Без поступлений')]]
   const askBox='<form id="cpAsk">'+field('question','',question,'search','maxlength="260" required aria-label="Business Copilot" placeholder="'+t('Ask about cash flow, expenses or renewals','Спросите о деньгах, расходах или продлениях')+'"')+'<button type="submit" class="outline" id="cpSubmit">'+icon('arrow-up')+t('Ask','Спросить')+'</button></form>'
   const modes=bar(options.map(([id,label])=>btn(label,()=>{topic='cash';mode=id;lagUnsupported=false;receipt='';if(a)focusKey=accountKey(a);render()},'',topic==='cash'&&mode===id?'bzChip use':'bzChip','Mode'+id)).join(''))
   const optionsTopic=[['collect',t('Who owes us?','Кто нам должен?')],['spend',t('Largest expenses','Крупные расходы')],['renew',t('Renewals','Продления')]]
   const other=bar(optionsTopic.map(([id,label])=>btn(label,()=>{topic=id;mode='plan';render()},'',topic===id?'bzChip use':'bzChip','Ask'+id)).join(''))
   const head=controls+askBox+(topic==='cash'&&mode==='plan'&&lagUnsupported?'<b role="status" class="bad">'+x(lagWarning)+'</b>':'')+modes
   let body=''
   if(topic==='cash'){
    if(!a)body=empty(t('Enter a balance or add a payment to start.','Укажите остаток или добавьте платёж для первого расчёта.'))+bar(add()+upload())
    else{
     body='<div class="cpPortfolio">'+bar(hint(t('Cash gaps · ','Разрывы · ')+z.gaps.length+'   /   '+t('Below reserve · ','Ниже резерва · ')+z.watch.length+'   /   '+t('Missing balances · ','Нет остатков · ')+z.missing.length))+
      (all.length>1?'<select aria-label="'+t('Company and currency','Компания и валюта')+'" id="cpPick">'+opts(all.map(s=>[accountKey(s),name(s.org)+' · '+s.unit+' · '+riskLabel(s)+(s.risk?' · '+date((s.current.firstGap||s.risk).date):'')]),accountKey(a))+'</select>':'')+'</div>'+
      (mode==='delay'&&a.account&&incoming.length?lagOptions(a,incoming):'')+accountView(a)+explain(a)+timeline(a)
    }
    body+=hint(t('End-of-day estimate from recorded obligations only. Late receipts are excluded, overdue expenses count today. Scenarios never change the ledger.','Прогноз на конец дня по внесённым обязательствам. Просроченные поступления исключены, просроченные расходы учтены сегодня. Сценарии не меняют записи.'))
   }else{
    const items=scope.flatMap(o=>c.expand(o,today,z.until)).filter(r=>!r.done&&r.due<=z.until&&r.e.kind===({collect:'in',spend:'out',renew:'renew'})[topic])
    const groups=new Map()
    for(const r of items){
     const k=r.org.id+':'+r.e.unit
     if(!groups.has(k))groups.set(k,[])
     groups.get(k).push(r)
    }
    body='<h3>'+x(optionsTopic.find(o=>o[0]===topic)?.[1])+' · '+date(z.until)+'</h3>'+hint(t('Including overdue items.','Включая просроченные записи.'))+
     ([...groups.values()].map(ar=>{
      ar.sort((a,b)=>topic==='spend'?b.left-a.left:a.due.localeCompare(b.due))
      const v=ar[0],total=ar.reduce((n,r)=>n+BigInt(r.left),0n)
      return '<section class="cpReason"><b>'+x(name(v.org)+' · '+(total?fmt(total,v.e.unit):ar.length))+'</b>'+list(ar)+'</section>'
     }).join('')||empty(t('Nothing due in this period','В этом периоде нет обязательств')))
   }
   show(head+other+body)
   $('#cpAsk').submitAction=data=>interpret(data.question)
   const pick=$('#cpPick')
   if(pick)pick.onchange=()=>{
    const scroll=modal.scrollTop
    if(receipt)mode='plan'
    focusKey=pick.value;receipt='';render()
    modal.scrollTop=scroll;$('#cpPick')?.focus({preventScroll:true})
   }
   if(topic==='cash'&&a)inspectForecast(a)
   const delay=$('#cpLag'),target=$('#cpReceipt')
   if(delay&&target){
    const recalculate=ev=>{
     const scroll=modal.scrollTop,id=ev.target.id
     lagDays=Number(delay.value)
     const row=incoming[Number(target.value)]
     receipt=row?forecast.receiptId(row):''
     focusKey=accountKey(a)
     render();modal.scrollTop=scroll;document.getElementById(id)?.focus({preventScroll:true})
    }
    delay.onchange=target.onchange=recalculate
   }
  }
  async function settings(){
   const boot=await call('login')
   form(t('Morning brief','Утренняя сводка'),check('enabled',t('Every day for all organizations','Ежедневно по всем организациям'),state.prefs.enabled)+field('time',t('Local time','Время на ПК'),state.prefs.time,'time','required')+
    hint(t('HAOS stays in the tray while tracking. If the PC is asleep, the brief arrives after wake or next launch that day. Windows notifications only include counts.','При активном учёте HAOS остаётся в трее. Если ПК спит, сводка придёт после пробуждения или запуска в тот же день. В уведомлении Windows только количество.'))+
    (boot?.supported&&!boot.enabled&&!boot.blocked?check('boot',t('Start HAOS in the tray at Windows sign-in','Запускать HAOS в трее при входе в Windows'),false):hint(boot?.enabled?t('Startup enabled','Автозапуск включён'):t('Check startup in Windows.','Проверьте автозапуск в Windows.'))),async a=>{
     await api('bizSettings',{enabled:!!a.enabled,time:a.time})
     render()
     if(a.boot&&!(await call('login','tray')).enabled)warn(t('Enable startup in Windows settings.','Разрешите автозапуск в Windows.'))
    })
  }
  function line(r){
   const {e,org:o,partner:p,done,late,paid,left,due}=r
   const contract=page==='calendar'&&dateField==='date'
   const at=contract?r.date:due
   const key=o.id+'|'+e.id+'|'+r.date
   const act=()=>{if(page==='calendar')dayReturn={key,scroll:modal.scrollTop};detail(r)}
   const when=at===today?t('Today','Сегодня'):date(at)
   const badge=done?t('Done','Готово'):late?e.notice?t('Notice overdue','Срок уведомления прошёл'):t('Overdue','Просрочка'):''
   const note=e.notice?contract?t('Give notice by ','Уведомить до ')+date(due):t('Ends ','Окончание ')+date(r.date):''
   return '<button class="bzLine" data-entry="'+x(key)+'" data-c="'+(actions.push(act)-1)+'"><span class="bzWhen '+(done?'good':late?'bad':at===today?'soon':'')+'">'+x(when)+(badge?hint(badge):'')+'</span><span><b>'+x(e.title)+'</b>'+hint([name(o),p?.name,labels[e.kind],note,paid&&!done?t('Partial','Частично'):''].filter(Boolean).join(' · '))+'</span><b>'+x(c.money(e.kind)?fmt(done?e.amount:left,e.unit):'')+'</b>'+icon('chevron-right')+'</button>'
  }
  function list(items){
   let count=60
   if(dayReturn&&page==='calendar'){
    const index=items.findIndex(r=>r.org.id+'|'+r.e.id+'|'+r.date===dayReturn.key)
    if(index>=60)count=60*(Math.floor(index/60)+1)
   }
   const id=actions.length
   const first=items.slice(0,count).map(line).join('')
   if(items.length<=count)return first
   return first+'<div id="bzMore'+id+'">'+btn(t('Show more','Ещё'),()=>{
    const next=items.slice(count,count+60)
    const el=$('#bzMore'+id)
    el.insertAdjacentHTML('beforebegin',next.map(line).join(''));count+=60
    if(count>=items.length)el.remove()
    paint()
   })+'</div>'
  }
  const add=()=>btn(t('New item','Добавить'),()=>choose(()=>edit()),'plus','primary','Add')
  const upload=()=>btn(t('Read contract','Разобрать договор'),()=>choose(()=>attach(true)),'scan-text','outline','Read')
  function overview(){
   const v=view
   const day=new Date().toLocaleDateString(en()?'en-GB':'ru-RU',{weekday:'long',day:'numeric',month:'long'})
   const sums=ar=>ar.map(a=>fmt(a.amount,a.unit)).join(' · ')||'—'
   const count=(label,n,k,style='')=>'<button class="bzStat '+style+'" data-c="'+(actions.push(()=>{filter=k;render()})-1)+'">'+hint(label)+'<b>'+x(n)+'</b></button>'
   const focus=v.late[0]||v.now[0]||v.week[0]||v.renew[0]
   const priority=focus?(focus.late?t('Overdue','Просрочено'):focus.due===today?t('Today','Сегодня'):date(focus.due))+' · '+focus.e.title:v.waiting.length?t('Approvals waiting','Ждут согласования'):t('No deadlines this week','На неделе нет срочных дел')
   const filters={week:[t('Through 7 days','На неделю'),v.week],late:[t('Overdue','Просрочки'),v.late],in:[labels.in,v.open.filter(r=>r.e.kind==='in')],out:[labels.out,v.open.filter(r=>r.e.kind==='out')],renew:[t('Renewals','Продления'),v.open.filter(r=>r.e.kind==='renew')],all:[t('All','Все'),v.open],done:[t('Completed','Готово'),v.rows.filter(r=>r.done).reverse()]}
   const archived=scope.flatMap(o=>(o.business?.entries||[]).filter(e=>e.archived).map(e=>({o,e})))
   if(archived.length)filters.archived=[t('Archive','Архив'),archived]
   if(!filters[filter])filter='week'
   const [_,items]=filters[filter]
   const breakdown=scope.length>1?'<details class="bzBreak"><summary>'+t('By organization','По организациям')+' · '+scope.length+'</summary>'+scope.map(o=>{
    const d=c.digest([o],today)
    return '<button class="bzPartner" data-c="'+(actions.push(()=>{selected=o.id;filter='week';render()})-1)+'">'+icon('building-2')+'<span><b>'+x(name(o))+'</b>'+hint([t('Overdue','Просрочки')+' · '+d.late.length,t('Renewals','Продления')+' · '+d.renew.length,t('Approvals','Согласования')+' · '+d.waiting.length].join(' / '))+'</span><span>'+hint(t('In · ','Ожидаем · ')+sums(d.incoming))+hint(t('Out · ','К оплате · ')+sums(d.outgoing))+'</span>'+icon('chevron-right')+'</button>'
   }).join('')+'</details>':''
   const pick=Object.entries(filters).filter(([k,[s,ar]])=>k==='week'||k===filter||ar.length).map(([k,[s,ar]])=>btn(s+' · '+ar.length,()=>{filter=k;render()},'',filter===k?'bzChip use':'bzChip','filter'+k)).join('')
   show('<div class="bzHero"><small>SINGULAR LIVE &nbsp; / &nbsp; '+x(day)+'</small><h3>'+x(priority)+'</h3>'+hint(focus?[name(focus.org),focus.partner?.name,labels[focus.e.kind],focus.e.notice?t('Give notice by ','Уведомить до ')+date(focus.due):'',focus.left?fmt(focus.left,focus.e.unit):''].filter(Boolean).join(' · '):t('Track amounts and dates here. Payments require your confirmation.','Добавьте договор или срок. Оплаты отмечаются с вашим подтверждением.'))+
    bar((focus?btn(t('Review','Посмотреть'),()=>detail(focus),'arrow-up-right'):upload())+add()+(focus?upload():'')+btn('Gmail',inbox,'mail','','Mail'))+'</div>'+
    hint(t('Next 7 days including today and overdue · remaining balances','Ближайшие 7 дней, сегодня и просрочки · остатки'))+
    '<div class="bzStats">'+count(t('Overdue','Просрочено'),v.late.length,'late',v.late.length?'bad':'')+count(t('Expected','Ожидаем'),sums(v.incoming),'in','good')+count(t('To pay','К оплате'),sums(v.outgoing),'out')+count(t('Renewals · 30 days','Продления · 30 дней'),v.renew.length,'renew')+'</div>'+
    (v.waiting.length?bar(btn(t('Approvals','На согласовании')+' · '+v.waiting.length,()=>go('sign'),'list-checks')):'')+
    insight()+breakdown+bar(pick)+'<div>'+(!items.length?empty(t('Nothing here yet','Здесь пока нет записей')):filter==='archived'?items.map(({o,e})=>bar('<b>'+x(e.title)+'</b>'+hint(name(o))+btn(t('Restore','Вернуть'),async()=>{await api('bizArchive',{org:o.id,entry:e.id,confirm:true});filter='all';render()},'archive-restore'))).join(''):list(items))+'</div>'+
    hint(t('Stored on this PC · Only confirmed dates are tracked.','На этом ПК · Учитываются подтверждённые сроки.')))
  }
  function calendar(){
   const m=new Date(month),n=c.month(month,1)
   const title=m.toLocaleDateString(en()?'en-GB':'ru-RU',{timeZone:'UTC',month:'long',year:'numeric'})
   const hasNotice=scope.some(o=>o.business?.entries.some(e=>!e.archived&&e.notice))
   if(!hasNotice)dateField='due'
   const items=c.calendarRows(scope,month,today,dateField)
   if(chosenDay<month||chosenDay>=n)chosenDay=''
   const header=(id,label,glyph,disabled)=>'<button type="button" id="biz'+id+'" aria-label="'+x(label)+'" title="'+x(label)+'" class="bzMonthArrow"'+(disabled?' disabled':'')+'>'+icon(glyph)+'</button>'
   const label=t('Search this month','Поиск по месяцу')
   const newEntry=()=>choose(()=>edit({date:chosenDay||(today>=month&&today<n?today:month)}))
   const choices=hasNotice?'<select id="bizDayBasis" aria-label="'+t('Show by','Какие даты показывать')+'">'+
    opts([['due',t('Action dates','Когда действовать')],['date',t('Contract dates','Даты по договору')]],dateField)+'</select>':''
   const grid=(en()?['Mo','Tu','We','Th','Fr','Sa','Su']:['Пн','Вт','Ср','Чт','Пт','Сб','Вс']).map(hint).join('')+'<i></i>'.repeat((m.getUTCDay()+6)%7)
   let cells=''
   for(let day=month;day<n;day=c.plus(day,1)){
    cells+='<button type="button" data-day="'+day+'"'+(day===today?' aria-current="date"':'')+'><span>'+Number(day.slice(8))+'</span><b></b></button>'
   }
   show('<div class="bzMonthHead">'+header('PrevMonth',t('Previous month','Предыдущий месяц'),'chevron-left',month==='2000-01-01')+
    '<h3 id="bzMonthLabel" aria-live="polite">'+x(title)+'</h3>'+header('NextMonth',t('Next month','Следующий месяц'),'chevron-right',month==='2099-12-01')+
    '<button type="button" class="outline" id="bizToday">'+t('Today','Сегодня')+'</button>'+choices+btn(t('New item','Добавить'),newEntry,'plus','primary','Add')+'</div>'+
    (hasNotice?hint(dateField==='due'?t('Renewals appear on the last day to give notice.','Продления показаны в последний день для уведомления.'):t('Renewals appear on the contract end date. Notice may be due earlier.','Продления показаны на дату окончания договора. Уведомить может понадобиться раньше.')):'')+
    '<div class="bzMonthTools"><div class="bzMonthSearch">'+icon('search')+'<input id="bizDayQuery" autocomplete="off" maxlength="120" aria-label="'+label+'" value="'+x(monthQuery)+'" placeholder="'+t('Search by task, company or partner','Найти задачу, компанию или контрагента')+'">'+
    header('ClearMonth',t('Clear search','Очистить поиск'),'x',false)+'</div><label class="bzCheck"><input id="bizDayOpen" type="checkbox" '+(onlyOpen?'checked':'')+'>'+t('Open only','Только открытые')+'</label></div>'+
    '<div class="bzCal" id="bizGrid" role="group" aria-labelledby="bzMonthLabel">'+grid+cells+'</div>'+
    '<div class="bzAgendaHead"><strong id="bizDayLabel"></strong><button class="outline" type="button" id="bizAllDays">'+t('Full month','Весь месяц')+'</button><small role="status" id="bizMonthCount"></small></div>'+
    '<div id="bizDays"></div>')
   const gridEl=$('#bizGrid'),q=$('#bizDayQuery'),days=$('#bizDays'),allDays=$('#bizAllDays'),clear=$('#bizClearMonth')
   const limit=actions.length
   const source=items.map(r=>({r,text:[r.e.title,r.org.company,r.org.companyEN,r.partner?.name,labels[r.e.kind],r.e.unit,r.date,r.due].filter(Boolean).join(' ')}))
   let byDay=new Map(),matches=[]
   const cellsByDate=new Map(Array.from(gridEl.querySelectorAll('[data-day]'),b=>[b.dataset.day,b]))
   function filterDays(){
    const keys=localSearch.words(monthQuery)
    byDay=new Map();matches=[]
    for(const entry of source){
     const r=entry.r
     if(onlyOpen&&r.done||!localSearch.accepts(entry.text,keys))continue
     matches.push(r)
     const k=r[dateField]
     if(!byDay.has(k))byDay.set(k,[])
     byDay.get(k).push(r)
    }
    for(const [day,cell] of cellsByDate){
     const rows=byDay.get(day)||[],open=rows.filter(r=>!r.done),late=open.filter(r=>r.late).length
     const badge=cell.querySelector('b')
     const count=open.length
     badge.textContent=count?(count>99?'99+':count):rows.length?'✓':''
     badge.className=late?'bad':count?'waiting':rows.length?'good':''
     const tooltip=[date(day),count?t('Open','Открыто')+' · '+count:'',late?t('Overdue','Просрочено')+' · '+late:'',rows.length>count?t('Done','Готово')+' · '+(rows.length-count):''].filter(Boolean).join('  /  ')
     cell.setAttribute('aria-label',tooltip);cell.title=tooltip
    }
    clear.hidden=!monthQuery
    drawDay()
   }
   function drawDay(){
    // Result rows register commands in actions. Retire the previous set on every filter change.
    actions.length=limit
    const rows=chosenDay?byDay.get(chosenDay)||[]:matches
    const open=rows.filter(r=>!r.done).length,late=rows.filter(r=>r.late).length
    const focusDay=chosenDay||((today>=month&&today<n)?today:month)
    for(const [day,b] of cellsByDate){
     b.tabIndex=day===focusDay?0:-1
     b.setAttribute('aria-pressed',String(day===chosenDay))
    }
    $('#bizDayLabel').textContent=chosenDay?date(chosenDay):t('This month','За месяц')
    $('#bizMonthCount').textContent=[t('Open','Открыто')+' · '+open,late?t('Overdue','Просрочено')+' · '+late:'',rows.length>open?t('Done','Готово')+' · '+(rows.length-open):''].filter(Boolean).join('    /    ')
    allDays.hidden=!chosenDay
    days.innerHTML=rows.length?list(rows):'<div class="bzEmpty">'+icon(monthQuery?'search':'calendar-days')+x(monthQuery?t('No matching items','Нет совпадений'):onlyOpen?t('No open items','Нет открытых записей'):t('No events','Нет записей'))+'</div>'
    paint()
   }
   function changeMonth(destination,day='',focusId=''){
    if(!alive()||!c.valid(destination)||busy)return
    month=destination;chosenDay=day;render()
    const at=day?content.querySelector('[data-day="'+day+'"]'):focusId&&document.getElementById(focusId)
    if(at&&!at.disabled)at.focus({preventScroll:true})
   }
   const chooseDay=(day,toggle)=>{
    if(!c.valid(day)||!alive()||busy)return
    if(!cellsByDate.has(day))return changeMonth(day.slice(0,7)+'-01',day)
    chosenDay=toggle&&chosenDay===day?'':day
    drawDay()
    cellsByDate.get(day).focus({preventScroll:true})
   }
   gridEl.onclick=e=>{const b=e.target.closest('[data-day]');if(b)chooseDay(b.dataset.day,true)}
   gridEl.onkeydown=e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return
    const day=e.target.dataset.day
    if(!day)return
    const offsets={ArrowUp:-7,ArrowDown:7,ArrowLeft:-1,ArrowRight:1}
    const k=e.key
    const next=Object.hasOwn(offsets,k)?c.plus(day,offsets[k]):k==='Home'?month:k==='End'?c.plus(n,-1):k==='PageUp'?c.month(day,-1):k==='PageDown'?c.month(day,1):''
    if(next){e.preventDefault();chooseDay(next,false)}
   }
   $('#bizPrevMonth').onclick=()=>changeMonth(c.month(month,-1),'','bizPrevMonth')
   $('#bizNextMonth').onclick=()=>changeMonth(n,'','bizNextMonth')
   $('#bizToday').onclick=()=>changeMonth(today.slice(0,7)+'-01',today)
   if(hasNotice)$('#bizDayBasis').onchange=e=>{dateField=e.target.value;changeMonth(month,'','bizDayBasis')}
   $('#bizDayOpen').onchange=e=>{onlyOpen=e.target.checked;filterDays()}
   allDays.onclick=()=>{const b=cellsByDate.get(chosenDay);chosenDay='';drawDay();b?.focus({preventScroll:true})}
   q.oninput=()=>{monthQuery=q.value;filterDays()}
   clear.onclick=()=>{q.value='';monthQuery='';filterDays();q.focus()}
   q.onkeydown=e=>{
    if(e.isComposing)return
    if(e.key==='Escape'&&monthQuery){e.preventDefault();e.stopPropagation();clear.click()}
    if(e.key==='Enter'&&days.querySelectorAll('.bzLine').length===1){e.preventDefault();days.querySelector('.bzLine').click()}
   }
   filterDays()
   if(dayReturn){
    const saved=dayReturn;dayReturn=null
    setTimeout(()=>{
     if(!alive()||!days.isConnected)return
     const target=Array.from(days.querySelectorAll('.bzLine')).find(b=>b.dataset.entry===saved.key)
     if(target){modal.scrollTop=saved.scroll;target.focus({preventScroll:true})}
    },0)
   }
  }
  function draftReminder(r){
   const ref=r.e.title+' · '+fmt(r.left,r.e.unit)
   const text=t('Hello,\n\nCould you confirm the payment date for '+ref+'? The due date was '+r.date+'. If you have already paid, please share the payment reference.\n\nThank you,\n','Добрый день!\n\nПодскажите, пожалуйста, когда ожидать оплату по «'+ref+'»? Срок оплаты был '+date(r.date)+'. Если вы уже оплатили, пришлите, пожалуйста, номер платёжного поручения.\n\nСпасибо!\n')+officialName(r.org)
   show('<h3>'+t('Payment reminder','Напоминание об оплате')+'</h3>'+hint(t('Editable draft. Send it yourself.','Черновик можно изменить. Отправьте его самостоятельно.'))+'<textarea id="bzLetter" rows="8">'+x(text)+'</textarea>'+bar(backTo(()=>detail(r))+btn(t('Select text','Выделить текст'),()=>$('#bzLetter').select(),'text-select','primary')))
  }
  let bankMonth='',bankKind='all',bankSearch=''
  function bank(){
   const {repeats,unmatched}=singularDay.ledger(scope)
   const items=scope.flatMap(o=>(o.business?.bank||[]).map(v=>({o,v}))).sort((a,b)=>b.v.when.localeCompare(a.v.when))
   const free=new Set(unmatched.map(({org,v})=>org.id+'|'+v.hash))
   const signed=(n,u)=>(n<0n?'−':'')+fmt(n<0n?-n:n,u)
   const heading=(v)=>'<h3>'+x(v)+'</h3>'
   const line=(o,v)=>'<div class="bzDoc"><div><b>'+x(v.memo)+'</b>'+hint([name(o),v.when,free.has(o.id+'|'+v.hash)?t('Unlinked','Без связи'):t('Reconciled','Сверено')].join(' · '))+'</div>'+bar('<b>'+x((v.kind==='out'?'−':'+')+fmt(v.amount,v.unit))+'</b>'+btn(t('Remove','Убрать'),()=>ask(t('Remove this row and undo its payment record?','Убрать строку и отменить связанную отметку?'),async()=>{await api('bankRemove',{org:o.id,hash:v.hash,confirm:true});render()},t('Remove','Убрать')),'trash-2'))+'</div>'
   const allRows=items
   const periods=[...new Set(items.map(({v})=>v.when.slice(0,7)))]
   if(!periods.includes(bankMonth))bankMonth=''
   const names={all:t('All transactions','Все операции'),in:t('Incoming','Поступления'),out:t('Outgoing','Расходы'),free:t('Unlinked','Без связи')}
   const list=(n=30)=>{
    const filtered=allRows.filter(({v,o})=> (!bankMonth||v.when.startsWith(bankMonth))&&
     (bankKind==='all'||v.kind===bankKind||bankKind==='free'&&free.has(o.id+'|'+v.hash))&&
     (!bankSearch||[v.memo,name(o),v.unit].join(' ').toLowerCase().includes(bankSearch.trim().toLowerCase())))
    const sums=new Map()
    for(const {o,v} of filtered){
     const k=o.id+'|'+v.unit
     if(!sums.has(k))sums.set(k,{o,unit:v.unit,in:0n,out:0n})
     sums.get(k)[v.kind]+=BigInt(v.amount)
    }
    const tile=(label,value)=>'<div>'+hint(label)+'<strong>'+x(value)+'</strong></div>'
    const stats=Array.from(sums.values(),v=>'<section class="cashOverview">'+heading(name(v.o)+' · '+v.unit)+'<div class="cashTiles">'+
      tile(names.in,fmt(v.in,v.unit))+tile(names.out,fmt(v.out,v.unit))+
      tile(t('Net movement','Изменение'),signed(v.in-v.out,v.unit))+'</div></section>').join('')
    const controls='<div class="cashTools"><select aria-label="'+t('Period','Период')+'" id="cashPeriod">'+opts([['',t('All dates','Все даты')],...periods.map(s=>[s,new Date(s+'-01T00:00:00Z').toLocaleDateString(en()?'en-GB':'ru-RU',{timeZone:'UTC',month:'long',year:'numeric'})])],bankMonth)+'</select>'+
     '<select aria-label="'+t('Type','Тип операции')+'" id="cashKind">'+opts(Object.entries(names),bankKind)+'</select>'+
     '<input type="search" id="cashQuery" maxlength="90" value="'+x(bankSearch)+'" placeholder="'+t('Description or company','Назначение или компания')+'" aria-label="'+t('Search transactions','Поиск по операциям')+'"></div>'
    const overview='<div class="cashHead"><div>'+heading(t('Money','Деньги'))+hint(t('Imported statements · CSV, XLSX or PDF · up to 600 rows','По выпискам · CSV, XLSX или PDF до 600 строк'))+'</div>'+
      bar(btn(t('Add statement','Добавить выписку'),()=>choose(importBank),'file-up','primary','ImportBank')+
      btn(t('Forecast','Прогноз'),()=>chooseForecast(null),'chart-line','outline','CashForecast')+
      btn(t('Invoices in Gmail','Счета в Gmail'),()=>choose(()=>inbox('newer_than:14d {subject:invoice subject:счет subject:счёт}')),'mail'))+'</div>'
    if(!allRows.length)return show(overview+'<div class="cashEmpty">'+icon('chart-no-axes-combined')+
     heading(t('See where your money goes','Куда уходят деньги'))+
     hint(t('Import a statement with Date, Amount, Currency and Description. Use a minus sign for debits. Review rows before saving.','Добавьте выписку с датой, суммой, валютой и назначением. Расходы укажите со знаком минус. Перед сохранением можно проверить строки.'))+'</div>')
    const warnings=(!bankMonth&&bankKind==='all'&&!bankSearch&&repeats.length)?
      '<details><summary>'+x(t('Check repeated debits','Похожие списания'))+' · '+repeats.length+'</summary>'+
       repeats.slice(0,20).map(z=>'<div class="bzDoc">'+hint(name(z.org)+' · '+(z.monthly?t('Possible subscription','Возможная подписка'):t('Within two days','В течение двух дней')))+'<b>'+x(z.v.memo+' · '+fmt(z.v.amount,z.v.unit)+' × '+z.count)+'</b></div>').join('')+'</details>':''
    const lines=filtered.length?stats+hint(t('Totals reflect the visible selection including transfers between your own accounts.','Суммы по выбранным операциям включают переводы между своими счетами.'))+
     warnings+heading(t('Transactions','Операции')+' · '+filtered.length)+filtered.slice(0,n).map(({o,v})=>line(o,v)).join('')+
     (filtered.length>n?btn(t('Show more','Ещё'),()=>{const y=modal.scrollTop;list(n+30);modal.scrollTop=y},'chevron-down'):''):
     empty(t('No matching transactions','Нет подходящих операций'))+btn(t('Reset filters','Сбросить фильтры'),()=>{bankMonth='';bankKind='all';bankSearch='';list()})
    const keep=document.activeElement?.id,pos=keep==='cashQuery'?document.activeElement.selectionStart:0
    show(overview+controls+lines)
    $('#cashPeriod').onchange=ev=>{bankMonth=ev.target.value;list()}
    $('#cashKind').onchange=ev=>{bankKind=ev.target.value;list()}
    $('#cashQuery').oninput=ev=>{bankSearch=ev.target.value;list()}
    if(['cashQuery','cashPeriod','cashKind'].includes(keep)){
     const node=document.getElementById(keep)
     node.focus({preventScroll:true})
     if(keep==='cashQuery')node.setSelectionRange(pos,pos)
    }
   }
   list()
  }
  async function importBank(){
   const packet=await api('bankPreview')
   if(!packet)return
   const {rows,skip,dup,scan,token}=packet
   const counts=t('Skipped ','Пропущено ')+skip+t(' · Possible duplicates ',' · Возможные повторы ')+dup
   if(!rows.length)return warn(counts+' · '+t('No new rows. Try CSV with the listed columns.','Нет новых строк. Попробуйте CSV с указанными столбцами.'))
   show(bar(backTo(render)+'<h3>'+x(name(org))+' · '+rows.length+'</h3>')+hint(counts+(scan?t(' · OCR, verify every digit',' · OCR, проверьте цифры'):'')+' · '+t('Only linked items change your forecast.','На прогноз влияют только связанные оплаты.'))+
    '<div id="bzReview">'+rows.map((v,i)=>'<div class="bzDoc"><div>'+check('take'+i,v.when+' · '+v.memo,!scan)+(v.match?check('post'+i,t('Record payment for ','Отметить оплату за ')+v.match.title+' · '+v.match.date,false):hint(t('No unique match','Нет точного совпадения')))+'</div><b>'+x((v.kind==='out'?'−':'+')+fmt(v.amount,v.unit))+'</b></div>').join('')+'</div>'+
    (rows.some(v=>v.match)?check('included',t('Already in my balance','Платежи уже включены в остаток'),true):'')+bar(btn(t('Review import','Проверить выбор'),confirmBank,'check','primary','CheckBank')))
   const on=k=>root.querySelector('[name="'+k+'"]')?.checked
   function confirmBank(){
    const selected=rows.map((_,i)=>i).filter(i=>on('take'+i)),post=selected.filter(i=>on('post'+i)),included=!!on('included')
    if(!selected.length)return warn(t('Select at least one row.','Выберите хотя бы одну строку.'))
    const message=name(org)+' · '+t('Import rows ','Добавить строк ')+selected.length+t(' · Record payments ',' · Отметить оплат ')+post.length
    const layer=document.createElement('div')
    for(const child of [...content.children])layer.appendChild(child)
    const back=()=>{content.replaceChildren(...layer.childNodes);paint()}
    show('<h3>'+x(message)+'?</h3>'+bar(btn(t('Cancel','Отмена'),back,'','outline','Cancel')+btn(t('Confirm','Подтвердить'),async()=>{
     await api('bankApply',{token,selected,post,included,confirm:true});render();warn(t('Statement saved','Выписка сохранена'))
    },'check','primary','AcceptBank')))
   }
  }
  function detail(r){
   const {org:o,e,partner:p,date:occ,due,paid,left}=r
   const money=c.money(e.kind),title=e.kind==='in'?t('Record receipt','Отметить поступление'):e.kind==='out'?t('Record payment','Отметить оплату'):e.kind==='renew'?t('Record decision','Записать решение'):t('Complete','Выполнить')
   const f=o.files.find(v=>v.id===e.source)
   const history=e.events.filter(j=>j.date===occ).map(j=>bar(hint(date(j.when))+'<b>'+x(j.void?t('Reversed','Отменено'):money?fmt(j.amount,e.unit):t('Completed','Готово'))+'</b>'+hint(j.memo)+(j.void?'':btn(t('Undo','Отменить отметку'),()=>ask(t('Undo this record?','Отменить эту отметку?'),async()=>{await api('bizUndo',{org:o.id,entry:e.id,event:j.id,confirm:true});render()},t('Undo','Отменить')),'undo-2')))).join('')
   show(bar(backTo(render)+hint([name(o),p?.name,labels[e.kind]].filter(Boolean).join(' · ')))+'<h3>'+x(e.title)+'</h3>'+
    hint((e.notice?t('Notice by ','Уведомить до ')+date(due)+' · ':'')+t('Due ','Срок ')+date(occ)+(e.every?' · '+t('Every ','Каждые ')+e.every+t(' mo.',' мес.'):'')+(e.end?' · '+t('through ','по ')+date(e.end):''))+
    (money?'<b>'+x(fmt(e.amount,e.unit)+' · '+t('Recorded ','Учтено ')+fmt(paid,e.unit)+' · '+t('Left ','Остаток ')+fmt(left,e.unit))+'</b>':'')+hint(e.note)+(r.late&&e.kind==='in'?bar(btn(t('Draft reminder','Напомнить об оплате'),()=>draftReminder(r),'mail')):'')+
    (f?bar(exportBtn(o,f)):e.source?hint(t('File removed','Файл удалён')):'')+history+bar((r.done?'':btn(title,()=>post(r),'check','primary','Post'))+
    (!e.events.length?btn(t('Edit','Изменить'),()=>{selected=o.id;render();edit(e)},'pencil'):'')+
    btn(t('Archive series','В архив'),()=>ask(t('Stop tracking this item and its repeats?','Остановить учёт этой записи и всех её повторов?'),async()=>{await api('bizArchive',{org:o.id,entry:e.id,confirm:true});render()},t('Archive','В архив')),'archive'))+
    (e.kind==='renew'?hint(t('This records your decision only. Notify your partner separately.','Решение останется здесь. Уведомление контрагенту отправьте отдельно.')):''))
  }
  function post(r,mail){
   const {org:o,e,left}=r
   form(e.title,hint(name(o)+' · '+(r.partner?.name||'')+' · '+labels[e.kind])+(mail?hint(mail.name):'')+
    (left?field('amount',t('Amount','Сумма')+' · '+e.unit,((mail?.charge.n||left)/100).toFixed(2),'text','required inputmode="decimal"'):'')+
    field('when',t('Actual date','Фактическая дата'),mail?.day&&c.valid(mail.day)?mail.day:today,'date','required max="'+today+'"')+
    field('memo',e.kind==='renew'?t('Decision','Решение'):t('Note / reference','Комментарий или номер операции'),mail?'Gmail':'','text','maxlength="150" '+(e.kind==='renew'?'required':''))+
    hint(t('Record only after checking. No transfer, renewal or email will be initiated.','Подтвердите после сверки. Деньги не переводятся, договор не продлевается, письма не отправляются.')),async a=>{
     const amount=c.cents(a.amount)
     if(left&&(!amount||amount>left))throw Error('input')
     await api('bizPost',{org:o.id,entry:e.id,date:r.date,amount,when:a.when,memo:a.memo,receipt:mail?.hash})
     if(page==='calendar'){render();return}
     filter=amount===left?'done':'all';go('overview')
    },t('Confirm record','Подтвердить отметку'),()=>detail(r))
  }
  function edit(e={}){
   const kinds=['task','in','out','renew'].map(k=>[k,labels[k]])
   const doc=org.files.filter(f=>f.kind==='doc'&&f.extension!=='p7s')
   if(e.kind==='pay')kinds.unshift(['pay',t('Choose payment direction','Кто платит?')])
   const days=e.days?field('base',t('Starting date + ','Базовая дата + ')+e.days+t(' calendar days',' календ. дней'),'','date'):''
   const pay=()=>c.money(val('kind'))
   form(e.id?t('Edit item','Изменить запись'):t('Track a deadline','Добавить срок'),hint(name(org))+
    (e.clause?'<div class="bzQuote">'+x(e.clause)+hint(t('Suggestion only. Verify dates and direction.','Проверьте срок и направление платежа по оригиналу.'))+'</div>':'')+
    field('title',t('Title','Название'),e.title||'','text','required maxlength="155"')+
    '<div class="bzGrid">'+select('kind',t('Type','Тип'),kinds,e.kind||'task')+
    select('partner',t('Partner','Контрагент'),[['',t('No partner','Без привязки')],...partners.map(({p})=>[p.id,p.name])],e.partner||party)+days+
    field('date',t('Due or expiry date','Срок или дата окончания'),e.date||'','date','required')+
    field('notice',t('Notice · days before expiry','Уведомить за столько дней'),e.notice||0,'number','min="0" max="365"')+
    field('amount',t('Amount','Сумма'),e.amount?(e.amount/100).toFixed(2):'','text','inputmode="decimal"')+
    select('unit',t('Currency','Валюта'),c.units.map(v=>[v,v]),e.unit||(en()?'USD':'RUB'))+
    select('every',t('Repeat','Повтор'),[[0,t('Once','Один раз')],[1,t('Monthly','Ежемесячно')],[3,t('Quarterly','Ежеквартально')],[6,t('Twice a year','Раз в полгода')],[12,t('Yearly','Ежегодно')]],e.every||0)+
    field('end',t('Repeat until · optional','Повторять до · необязательно'),e.end||'','date')+'</div>'+
    select('source',t('Document','Документ'),[['','—'],...doc.map(f=>[f.id,fileLabel(org,f)])],e.source)+
    field('note',t('Terms / note','Условия или заметка'),e.note||e.clause||'','text','maxlength="600"')+
    hint(state.prefs.enabled?t('Daily brief at ','Ежедневная сводка в ')+state.prefs.time+t(' · HAOS stays in the tray.',' · HAOS останется в трее.'):t('Brief off','Сводка отключена')),async a=>{
     if(a.kind==='pay'||!a.title.trim()||pay()&&!c.cents(a.amount)||!c.valid(a.date)||+a.every&&a.end&&a.end<a.date)throw Error('input')
     const res=await api('bizEntry',{...a,entry:e.id,every:+a.every,end:+a.every?a.end:'',notice:a.kind==='renew'?+a.notice:0,amount:c.cents(a.amount)})
     if(res&&e.remaining?.length){render();suggest(e.remaining,e.source);return}
     if(page==='calendar'){
      const date=a.kind==='renew'&&dateField==='due'?c.plus(a.date,-Number(a.notice||0)):a.date
      chosenDay=c.valid(date)?date:a.date;month=chosenDay.slice(0,7)+'-01'
      monthQuery='';onlyOpen=false;dayReturn=null;render();return
     }
     filter='all';go('overview')
    },t('Track','Отслеживать'))
   const update=()=>{
    for(const [k,ok] of Object.entries({amount:pay(),unit:pay(),notice:val('kind')==='renew',end:+val('every')>0})){
     const node=$('#bizForm').elements[k];node.disabled=!ok;node.parentElement.hidden=!ok
    }
   }
   $('#bizForm').onchange=ev=>{
    if(ev.target.name==='base'&&c.valid(ev.target.value))$('#bizForm').elements.date.value=c.plus(ev.target.value,e.days)
    update()
   };update()
  }
  function directory(){
   const record=partners.find(v=>v.p.id===party)
   if(record){
    const {p,o}=record
    const items=view.rows.filter(r=>r.e.partner===p.id)
    const pay=(o.business?.entries||[]).filter(e=>e.partner===p.id).flatMap(e=>e.events.map(j=>({j,e}))).sort((a,b)=>b.j.at-a.j.at)
    return show(bar(backTo(()=>go('partners'))+'<h3>'+x(p.name)+'</h3>'+btn(t('Edit','Изменить'),()=>partnerForm(p),'pencil'))+
     hint([name(o),p.tax,p.address,p.email,p.note].filter(Boolean).join(' · '))+bar(add()+btn(t('Create PDF','Создать PDF'),()=>printForm(),'file-plus-2','outline','Make'))+
     bar(o.files.filter(f=>f.partner===p.id).map(f=>exportBtn(o,f)).join(''))+
     '<h3>'+t('Activity','История')+'</h3>'+pay.map(({e,j})=>bar(hint(date(j.when))+'<b>'+x(e.title)+'</b>'+x(j.void?t('Reversed','Отменено'):j.amount?fmt(j.amount,e.unit):t('Done','Готово'))+hint(j.memo))).join('')+
     list(items))
   }
   show(bar(btn(t('New partner','Новый контрагент'),()=>choose(()=>partnerForm()),'plus','primary','NewPartner')+add())+
    (partners.length?field('find',t('Name or tax ID','Название или ИНН'))+partners.map(({o,p})=>'<button class="bzPartner" data-c="'+(actions.push(()=>{selected=o.id;party=p.id;render()})-1)+'">'+icon('building-2')+'<span><b>'+x(p.name)+'</b>'+hint([name(o),p.tax].filter(Boolean).join(' · '))+'</span>'+hint(t('Open','Активно')+' · '+view.open.filter(r=>r.e.partner===p.id).length)+icon('chevron-right')+'</button>').join(''):empty(t('Add a partner for invoices and activity history','Добавьте контрагента для счетов и истории операций'))))
   const find=root.querySelector('[name=find]')
   if(find)find.oninput=()=>root.querySelectorAll('.bzPartner').forEach(el=>el.hidden=!el.textContent.toLowerCase().includes(find.value.toLowerCase()))
  }
  function partnerForm(p={}){
   form(t('Partner','Контрагент'),hint(name(org))+field('name',t('Name','Название'),p.name,'text','required maxlength="155"')+
    field('tax',t('Tax ID','ИНН / регистрационный номер'),p.tax)+field('email','Email',p.email,'email')+
    field('address',t('Address','Адрес'),p.address)+field('note',t('Note','Заметка'),p.note),async a=>{
     await api('bizPartner',{...a,partner:p.id});go('partners')
    })
  }
  const exportBtn=(o,f)=>btn(fileLabel(o,f),async()=>{if(await api('export',{org:o.id,id:f.id}))warn(t('Saved a copy','Копия сохранена'))},'download')
  function files(){
   const ar=scope.flatMap(o=>o.files.filter(f=>f.kind==='doc').map(f=>({o,f}))).sort((a,b)=>b.f.when-a.f.when)
   show(bar(upload()+btn(t('Create PDF','Создать PDF'),()=>choose(()=>printForm()),'file-plus-2','outline','Make')+btn(t('Add file','Прикрепить'),()=>choose(()=>attach(false)),'paperclip')+btn('Gmail',inbox,'mail'))+
    hint(t('Download a copy to review it. Originals stay in the local organization vault.','Сохраните копию для просмотра. Оригиналы остаются в локальном хранилище организации.'))+
    (ar.length?ar.map(({o,f})=>'<div class="bzDoc">'+bar(exportBtn(o,f)+hint(name(o)))+bar(f.extension!=='p7s'?btn(t('Find dates','Найти сроки'),()=>{selected=o.id;render();return extract(f)},'scan-text')+btn(t('Approve','Согласовать'),()=>{selected=o.id;render();routeForm(f)},'list-checks'):'')+'</div>').join(''):empty(t('Add a PDF, DOCX, image or XLSX','Добавьте PDF, DOCX, изображение или XLSX'))))
  }
  async function attach(analyze){
   const result=await api('attach',{group:'other'})
   if(!result)return
   go('files')
   if(analyze)await extract(org.files.at(-1))
  }
  async function extract(f){
   const res=await api('bizExtract',{id:f.id})
   suggest(res.items,f.id)
  }
  function suggest(items,source){
   show(bar(backTo(render)+'<h3>'+t('Review dates','Сверьте сроки')+'</h3>')+
    hint(t('Local suggestions may miss clauses. Check against the complete original.','Локальный разбор может пропустить условия. Сверьте с полным оригиналом.'))+
    (items.length?items.map((v,i)=>'<div class="bzQuote">'+x(v.clause)+bar(btn(v.date?date(v.date):t('Set date','Уточнить дату'),()=>edit({...v,source,remaining:items.filter((_,j)=>i!==j)}),'calendar-plus')+hint(labels[v.kind]||t('Payment','Платёж'))+hint(v.amount?fmt(v.amount,v.unit):''))+'</div>').join(''):empty(t('No clear deadlines. Add one manually.','Явных сроков не нашлось. Добавьте вручную.')))+bar(btn(t('Enter manually','Ввести вручную'),()=>edit({source}),'plus')))
  }
  function printForm(type='invoice'){
   if(!partners.length)return show(hint(t('First add a partner to this organization.','Сначала добавьте контрагента этой организации.'))+bar(btn(t('Add partner','Добавить контрагента'),()=>partnerForm(),'plus')))
   form(t('Create PDF','Создать PDF'),hint(name(org))+
    '<div class="bzGrid">'+select('type',t('Document','Документ'),['invoice','act','offer'].map(k=>[k,labels[k]]),type)+
    select('partner',t('Customer','Заказчик'),partners.map(({p})=>[p.id,p.name]),party)+
    field('num','№','','text','required maxlength="44"')+field('issued',t('Issued','Дата'),today,'date','required')+
    field('due',t('Due / valid until','Срок / действует до'),c.plus(today,7),'date')+select('unit',t('Currency','Валюта'),c.units.map(v=>[v,v]),en()?'USD':'RUB')+'</div>'+
    field('service',t('Description','Описание услуги'),'','text','required maxlength="450"')+field('amount',t('Total','Итого'),'','text','required')+
    check('track',t('Track invoice payment','Отслеживать оплату счёта'),true)+
    hint(t('Draft in your vault. Check bank details, tax and wording before use.','Черновик сохранится у организации. Перед отправкой проверьте реквизиты, налоги и текст.')),async a=>{
     if(!c.cents(a.amount)||a.type==='invoice'&&a.track&&!a.due||a.due&&a.due<a.issued)throw Error('input')
     await api('bizPrint',{...a,track:!!a.track,amount:c.cents(a.amount)});go('files')
    },t('Create PDF','Создать PDF'))
   const update=()=>{const f=$('#bizForm').elements;f.track.parentNode.hidden=f.type.value!=='invoice';f.due.parentElement.firstChild.nodeValue=({invoice:t('Payment due','Срок оплаты'),act:t('Service date','Дата услуги'),offer:t('Valid until','Действует до')})[f.type.value]}
   $('#bizForm').onchange=update;update()
  }
  function inbox(query=''){
   const mail=async(op,data={})=>{
    mailBusy=true
    try{const v=await call('apps','liveRun',{op,en:en(),...data});if(!alive())throw Error();return v}finally{mailBusy=false}
   }
   form('Gmail',hint(t('Find a receipt or contract. Only selected messages are read. No automatic payments.','Найдите квитанцию или договор. Live прочитает только выбранные письма. Оплаты подтверждаете вы.'))+
    field('query',t('Sender or subject','Отправитель или тема'),typeof query==='string'?query:'','search','required minlength="3" maxlength="140"'),async a=>{
     const info=await mail('info')
     if(!info.mail?.connected){
      if(!info.mail?.logged)return warn(t('Sign in to Singular ID first.','Сначала войдите в Singular ID.'))
      return show(bar(backTo(inbox)+btn(info.mail.pending?t('Check access','Проверить доступ'):t('Connect Gmail','Подключить Gmail'),async()=>{
       const r=await mail(info.mail.pending?'claim':'begin');inbox()
       warn(r.connected?t('Connected. Repeat the search.','Подключено. Повторите поиск.'):t('Complete sign-in in the browser.','Завершите вход в браузере.'))
      },'mail')))
     }
     const results=await mail('contractSearch',{query:a.query})
     show(bar(btn(t('Search again','Искать ещё'),inbox,'arrow-left'))+(results.length?results.map(m=>'<div class="bzDoc">'+hint(m.from)+btn(m.subject||t('No subject','Без темы'),async()=>{
      const [msg]=await mail('businessRead',{ids:[m.id]})
      const hits=msg.charge?view.open.filter(r=>r.e.unit===msg.charge.unit&&r.left>=msg.charge.n):[]
      hits.sort((a,b)=>Number(b.left===msg.charge.n)-Number(a.left===msg.charge.n))
      show(bar(backTo(inbox)+'<b>'+x(msg.name)+'</b>')+
       (msg.charge?hint(t('Possible payment · ','Возможная оплата · ')+fmt(msg.charge.n,msg.charge.unit)+t(' · Verify sender and transaction. Amount alone is not proof.',' · Сверьте отправителя и операцию. Совпадения суммы недостаточно.')):hint(t('No unambiguous receipt','Однозначной квитанции нет')))+
       (msg.charge&&!hits.length?empty(t('No matching balance','Нет подходящих остатков')):'')+
       hits.map(r=>bar(btn(r.e.title+' · '+fmt(r.left,r.e.unit),()=>post(r,msg),'check')+hint([name(r.org),r.partner?.name,labels[r.e.kind],date(r.date)].filter(Boolean).join(' · ')))).join('')+
       (msg.terms.length?bar(btn(t('Review terms','Разобрать условия'),()=>choose(()=>suggest(msg.terms,'')),'calendar-days')):''))
     },'mail-open')+'</div>').join(''):empty(t('No results','Писем нет'))))
    },t('Find','Найти'))
  }
  function routeForm(f){
   if(!org.people.length)return show(hint(t('Add an employee under Organizations first.','Сначала добавьте сотрудника в «Организациях».'))+bar(btn(t('Organizations','Организации'),docs,'building-2')))
   const step=i=>'<div class="bzStep">'+select('person'+i,t('Employee ','Сотрудник ')+(i+1),org.people.map(p=>[p.id,haosDocumentsCore.staffLabel(p,org.people,en())]),org.people[i]?.id)+field('cert'+i,'SHA-256','','text','required maxlength="100"')+'</div>'
   let n=1
   form(t('Approval sequence','Порядок согласования'),bar(exportBtn(org,f))+hint(t('Check each employee’s certificate SHA-256 separately. Each person signs exactly this file. Share the file and collect detached .p7s signatures yourself.','Сверьте SHA-256 сертификата каждого сотрудника по независимому каналу. Передайте им копию документа и получите отдельные подписи .p7s.'))+
    '<div id="bizSteps">'+step(0)+'</div>'+bar(btn(t('Next employee','Ещё сотрудник'),()=>{if(n<Math.min(12,org.people.length))$('#bizSteps').insertAdjacentHTML('beforeend',step(n++))},'plus')+
    btn(t('Remove last','Убрать последнего'),()=>{if(n>1){$('#bizSteps').lastElementChild.remove();n--}},'minus')+
    btn(t('My certificates','Мои сертификаты'),async()=>{
     const certs=(await api('bizCerts')).list
     $('#bizAvailable').innerHTML=certs.length?certs.map(cert=>'<div class="bzQuote">'+x(cert.subject)+hint(cert.id)+btn(t('Use for last signer','Для последнего подписанта'),()=>{$('#bizForm').elements['cert'+(n-1)].value=cert.id})+'</div>').join(''):hint(t('No eligible signing certificate.','Нет доступных сертификатов для подписи.'))
    },'key-round'))+'<div id="bizAvailable"></div>',async a=>{
     const steps=Array.from({length:n},(_,i)=>({person:a['person'+i],cert:a['cert'+i].replace(/[\s:]/g,'').toLowerCase()}))
     if(steps.some(s=>!/^[0-9a-f]{64}$/.test(s.cert)))throw Error('input')
     await api('bizRoute',{id:f.id,steps});go('sign')
    },t('Start review','Начать согласование'))
  }
  function approvals(){
   const routes=scope.flatMap(o=>(o.business?.routes||[]).map(r=>({o,r}))).sort((a,b)=>b.r.started-a.r.started)
   show(bar(btn(t('Choose document','Выбрать документ'),()=>go('files'),'files','primary'))+
    hint(t('Exchange files manually. Windows checks the signature and certificate chain, which can require network access.','Обмен файлами вручную. Для проверки подписи и цепочки доверия Windows может потребоваться сеть.'))+
    (routes.length?routes.map(({o,r})=>{
     const f=o.files.find(z=>z.id===r.file),next=r.steps.find(s=>!s.signed)
     const runSign=async op=>{if(await api(op,{org:o.id,route:r.id,id:f.id}))render()}
     return '<article class="bzQuote">'+bar('<b>'+x(name(o))+'</b>'+exportBtn(o,f)+hint(r.closed?t('Completed','Согласовано'):r.rejected?t('Stopped','Остановлено'):t('Waiting for ','Ожидаем ')+next.name))+
      hint('SHA-256 · '+r.digest)+r.steps.map((s,i)=>bar('<b>'+x((i+1)+'. '+s.name)+'</b>'+hint(s.cert)+(s.signed?exportBtn(o,o.files.find(f=>f.id===s.proof)):'')+hint(s.subject))).join('')+
      (next&&!r.rejected?bar(btn(t('Import .p7s','Принять .p7s'),()=>runSign('bizImport'),'file-check-2')+btn(t('Sign on this PC','Подписать на ПК'),()=>runSign('bizSign'),'key-round')+btn(t('Stop','Остановить'),()=>ask(t('Stop review?','Остановить маршрут?'),async()=>{await api('bizStop',{org:o.id,route:r.id,confirm:true});render()},t('Stop','Остановить')))):'')+'</article>'
    }).join(''):empty(t('Choose a document and add reviewers','Выберите документ и укажите согласующих'))))
  }
  run(async()=>{
   await api('list')
   if(resume?.company&&state.orgs.some(o=>o.id===resume.company))selected=resume.company
   if(resume?.page){
    ;({selected,page,filter,party,month,chosenDay,monthQuery,dateField,onlyOpen,topic}=resume)
    if(!state.orgs.some(o=>o.id===selected))selected=''
    render()
    requestAnimationFrame(()=>{if(alive()){root.querySelector(resume.trigger||'#bizOrgs')?.focus({preventScroll:true});modal.scrollTop=resume.scroll}})
    return
   }
   if(matches){
    page='copilot'
    const choices=state.orgs.filter(o=>[o.company,o.companyEN].some(s=>s?.length>=3&&cmd.toLowerCase().includes(s.toLowerCase())))
    if(choices.length===1)selected=choices[0].id
   }
   if(/нам должен|owes us/i.test(cmd))filter='in'
   else if(/мы должны|мы платить|do we owe/i.test(cmd))filter='out'
   else if(/продл|renew/i.test(cmd))filter='renew'
   else if(/просроч|overdue/i.test(cmd))filter='late'
   else if(/платеж|оплат|payment/i.test(cmd))filter='all'
   if(/согласован|approval/i.test(cmd))page='sign'
   if(/контрагент/i.test(cmd))page='partners'
   if(cmd==='bank')page='bank'
   render()
   if(cmd.startsWith('item|')){
    const [,company,entry,day,action]=cmd.split('|')
    const found=view.rows.find(r=>r.org.id===company&&r.e.id===entry&&r.date===day&&!r.done)
    if(!found)return warn(t('Item changed. Review the brief.','Запись изменилась. Сверьтесь со сводкой.'))
    return action==='draft'&&found.late&&found.e.kind==='in'?draftReminder(found):detail(found)
   }
   if(state.orgs.length&&cmd==='invoices')choose(()=>inbox('newer_than:14d {subject:invoice subject:счет subject:счёт}'))
   if(!matches&&state.orgs.length&&/создай|подготовь|выстави|create /i.test(cmd))choose(()=>printForm(/акт/i.test(cmd)?'act':/предложен|proposal/i.test(cmd)?'offer':'invoice'))
  })
 }
 return {open,link,match}
})()
