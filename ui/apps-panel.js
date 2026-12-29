'use strict'
const appCentre=(()=>{
 const t=(a,b)=>globalThis.haosEN?a:b
 const tabs=()=>[t('Library','Библиотека'),t('Windows','Окна'),'Singular Guard',t('Tabs','Вкладки'),t('Workspaces','Пространства')]
 const api=(name,arg)=>call('apps',name,arg)
 const db=new Map(),images=new Map()
 let windowQuery='',windowMode=0,windowTask=0,windowReady=false
 let usage={on:false,observed:0}
 let view=0,search='',sort='smart',pending=0,scan,watch=true,open=[],gen=0,task=0,windowsError=false,catalogError='',loaded=false,windowTimer,filter='all'
 const root=()=>document.querySelector('#appsPanel')
 const shelfKey='haos.app.categories.v1'
 let shelfOpen=false
 try{shelfOpen=localStorage.getItem(shelfKey)==='open'}catch{}
 function toggleShelf(open,remember=true){
  const b=root()?.querySelector('[data-op=categories]'),row=root()?.querySelector('#acSections')
  if(!b||!row)return
  shelfOpen=open
  if(remember)try{localStorage.setItem(shelfKey,open?'open':'closed')}catch{}
  b.setAttribute('aria-expanded',String(open))
  row.hidden=!open
  return b
 }
 const countApps=n=>t(n+' app'+(n===1?'':'s'),n+' '+(n%100>=11&&n%100<=14?'приложений':n%10===1?'приложение':n%10>=2&&n%10<=4?'приложения':'приложений'))
 const pendingText=()=>t('Review ','Проверить ')+countApps(pending)
 const badge=()=>'<span class="acBadge" '+(!pending?'hidden':'')+'>'+pendingText()+'</span>'
 let historyRows=[],total=0,historyToken=0,revision=-1,historyNote='',expanded=false,loadingOlder=false
 let checking='',picking='',timer
 function status(data){
  pending=data.pending;scan=data.scan
  const el=document.querySelector('aside .acBadge')
  if(el){el.hidden=!pending;el.textContent=pendingText();el.parentElement.title=pending?pendingText():'Singular Guard'}
  if(root()&&view===2){
   renderScan();review()
   if(revision!==data.revision)fetchHistory()
  }
 }
 function glyph(id,type='scanApp'){
  const a=id&&db.get(id)
  const fallback=type==='scanFolder'?'folder':type==='scanFile'?'file-text':a?groups()[category(a)][1]:'app-window'
  return '<span class="acGlyph acCheckIcon" aria-hidden="true"'+(a?' data-img="'+esc(id)+'"':'')+'>'+icon(fallback)+'</span>'
 }
 async function fetchHistory(more=false){
  const el=document.getElementById('acScan')
  if(!el||view!==2)return
  const token=++historyToken,start=more?historyRows.length:0
  loadingOlder=more
  try{
   const h=await api('scanHistory',start)
   if(token!==historyToken||!el.isConnected)return
   if(more&&h.rev!==revision)return fetchHistory()
   if(!Array.isArray(h.rows))throw Error()
   historyRows=more?historyRows.concat(h.rows):h.rows
   total=h.count;revision=h.rev
   if(!more)expanded=false
   historyNote=h.unreadable?t('Could not read local history.','Не удалось прочитать историю на ПК.'):h.volatile?t('Some results are available only until you exit.','Часть результатов доступна только до выхода.'):''
  }catch{
   if(token!==historyToken||!el.isConnected)return
   historyNote=t('Could not load history.','Не удалось загрузить историю.')
  }
  if(token!==historyToken)return
  loadingOlder=false
  renderScan()
 }
 function summary(r){
  const labels={
   clear:t('No threats detected','Угроз не обнаружено'),complete:t('No clear verdict','Нет однозначного результата'),
   error:t('Check failed','Не удалось проверить'),attention:t('Needs attention','Требует внимания'),
   changed:t('Changed during scan','Объект изменился'),signed:t('Valid signature · match','Подпись действительна · совпадение'),
   review:t('Check the publisher','Сверьте издателя'),risk:t('High risk','Высокий риск'),
   unverified:t('Publisher unverified','Издатель не подтверждён'),unreadable:t('Record unavailable','Запись недоступна')
  }
  const help={attention:t('Detection or error. Check Windows Security before opening.','Возможна угроза или ошибка. До открытия проверьте в «Безопасности Windows».'),
   error:t('Check Microsoft Defender and access permissions.','Проверьте доступность Defender и права доступа.'),
   changed:t('Repeat the scan before opening.','Повторите проверку перед открытием.'),
   complete:t('Review the result in Windows Security.','Проверьте результат в «Безопасности Windows».')}
  const good=r.status==='clear'||r.status==='signed'
  const date=r.at?new Date(r.at).toLocaleString(globalThis.haosEN?'en-GB':'ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):''
  const source=r.kind==='publisher'?t('Publisher','Издатель'):'Microsoft Defender'
  return '<div class="acRisk acReceipt '+(good?'ok':'warn')+'" data-result="'+esc(r.status)+'">'+glyph(r.id,r.kind)+'<div><b dir="auto">'+esc(r.label)+'</b><small>'+source+(date?' · '+esc(date):'')+'</small>'+(help[r.status]?'<small>'+help[r.status]+'</small>':'')+'</div><span>'+icon(good?'circle-check':'triangle-alert')+esc(labels[r.status]||labels.error)+'</span></div>'
 }
 function historyPanel(){
  const title=t('Check history','История проверок')
  const limit=expanded?historyRows.length:3
  const toggle=total>3?button('expandScans',expanded?'chevron-up':'chevron-down',expanded?t('Collapse','Свернуть'):t('Show more','Показать ещё')+' · '+(total-3),'',true,'acFold'):''
  const more=expanded&&total>limit?button('moreScans','plus',t('Load more','Загрузить ещё')+' · '+Math.min(total-limit,50),'',true,'acFold'):''
  return (historyNote?'<div class="acHint" tabindex="-1" role="status">'+esc(historyNote)+'</div>':'')+(total?'<div class="acHistoryHead" tabindex="-1">'+heading(title,total)+'<div class="acHistoryActions">'+button('clearScans','trash-2',t('Clear history','Очистить историю'))+button('checksTop','arrow-up',t('Back to checks','К проверкам'))+'</div>'+'</div><div id="acReceipts">'+historyRows.slice(0,limit).map(summary).join('')+'</div><div class="acFoldBar">'+more+toggle+'</div>':'')
 }
 function activeScan(){
  const running=scan?.status==='busy'
  if(!running&&!picking)return ''
  const text=running?t('Scanning with Defender','Проверка Defender'):picking==='scanApp'?t('Waiting for confirmation','Ожидается подтверждение'):t('Waiting for selection','Ожидается выбор')
  return '<div class="acProgress" role="status" aria-live="polite">'+icon('loader-circle')+'<div><b>'+text+'</b>'+(running?'<small dir="auto">'+esc(scan.label)+'</small>':'')+'</div><time aria-hidden="true"></time><i></i></div>'
 }
 function updateTimer(){
  clearInterval(timer)
  const el=document.querySelector('#acScan .acProgress time')
  if(!el||scan?.status!=='busy')return
  const tick=()=>{
   if(!el.isConnected){clearInterval(timer);return}
   const n=Math.max(0,Math.floor((Date.now()-scan.at)/1000))
   el.textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
  }
  timer=setInterval(tick,1000);tick()
 }
 function reviewJump(){
  const jump=document.getElementById('acReviewLink')
  if(!jump)return
  const busy=scan?.status==='busy'||!!picking
  const links=(pending?button('showPending','scan-search',t('Queue','Очередь')+' · '+countApps(pending),'',true,'acJump'):'')+
   button('showDefender',busy?'loader-circle':'shield-check',busy?scan?.status==='busy'?t('Scan in progress','Идёт проверка'):t('Waiting…','Ожидание…'):'Defender','',true,busy?'acJump':'')+
   (total||historyNote?button('showHistory','history',t('History','История'),'',true):'')
  if(jump.dataset.model===links)return
  const focus=captureFocus()
  jump.dataset.model=links
  jump.innerHTML='<h2>'+t('What would you like to check?','Что проверить?')+'</h2><div>'+links+'</div>'
  recoverFocus(focus)
 }

 function init(){
  windowOverview.init()
  window.addEventListener('focus',()=>{if(view===1&&root()&&!modal.open)windows()})
  document.addEventListener('keydown',findHere)
  window.onAppsChanged?.(data=>{
   const changed=pending!==data.pending
   status(data)
   if(changed&&root())load()
  })
  window.onAppsOpen?.(()=>{if(!modal.open)enter(2);else toast(t('Review app changes in Singular Guard','Проверьте изменения в Singular Guard'))})
  api('state').then(status).catch(()=>{})
 }
 const button=(op,glyph,label,id='',show=false,cls='')=>'<button class="'+cls+'" data-op="'+op+'" data-key="'+esc(id)+'" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+icon(glyph)+(show?esc(label):'')+'</button>'
 const heading=(s,n='')=>'<div class="acHead"><strong>'+esc(s)+'</strong><span>'+n+'</span></div>'
 const hint=s=>'<div class="acHint">'+esc(s)+'</div>'
 let entryCard='',focusEntry=false
 function enter(n,q=''){resetWindows();view=n;search=q;filter='all';go(n===2?10:9)}
 function navigate(n,card=''){
  if(![0,1,2,3,4].includes(n))return
  entryCard=n===3&&/^[0-9a-f]{64}$/.test(card)?card:''
  focusEntry=n===3
  enter(n)
  if(n!==3)root()?.querySelector('.acNav .on')?.focus({preventScroll:true})
 }
 function request(s){
  if(/^(?:(?:покажи|открой|show|open) )?(?:рабочие пространства|workspaces)$/i.test(s.trim())){query='';navigate(4);return true}
  s=s.trim().replace(/[.!?]+$/,'')
  if(/^(?:проверь|проверить|проверка|check|scan) (?:письмо|сообщение|смс|sms|email|message|qr(?:-код| code)?|удал[её]нный доступ|remote access)$/i.test(s)){
   query='';enter(2);if(/доступ|remote/i.test(s))singularGuard.run('Remote');else singularGuard.openTool(/qr/i.test(s)?'QR':'Message');return true
  }
  if(/^(?:(?:проверь|проверить|просканируй) (?:все |мои )?(?:программы|приложения)(?: на (?:подделки|фейки|подмену|скам))?|найди (?:фейковые|поддельные) приложения|(?:scan|check) (?:all |my )?apps(?: for fakes)?|find fake apps)$/i.test(s)){query='';enter(2);singularGuard.scanApps();return true}
  if(/^(?:singular guard|guard|проверь (?:кошел[её]к|кошельки|расширения|установщик|автозапуск|ссылку)|check (?:wallets?|extensions|startup|website))$/i.test(s)){query='';enter(2);return true}
  if(/^(?:(?:покажи|открой|show|open) )?(?:мультиокно|window overview)$/i.test(s)){query='';windowOverview.show();return true}
  if(/^(?:(?:покажи|открой) (?:все )?|(?:show|open) (?:my )?)?(открытые окна|открытые приложения|open windows|running apps|мои окна)$/i.test(s)){query='';enter(1);return true}
  if(/^(?:проверь|проверить|просканируй) (?:папку|файл|приложения|компьютер) на вирусы$|^scan (?:a |my )?(?:file|folder|apps) for (?:viruses|malware)$/i.test(s)){query='';enter(2);return true}
  if(/^(?:(?:покажи|открой|show|open) )?(мои приложения|приложения|my apps|apps)$/i.test(s)){query='';enter(0);return true}
  const links=browserIntent.parse(s)
  if(links){
   if(platform.demo||platform.os!=='Windows'){toast(t('Saved tabs are available on Windows.','Сохранённые вкладки доступны на Windows.'));return true}
   if(links.blocked){
    const message=links.reason==='cancel'?t('Search cancelled. No links opened.','Поиск отменён. Ссылки не открывались.'):
     links.reason==='set'?t('Search one link set by name. Use quotes for a precise match.','Ищите по названию одного набора. Для точного совпадения используйте кавычки.'):
     links.reason==='conflict'?t('Use one search and one profile. Put complex names in quotes.','Укажите один запрос и один профиль. Сложные названия заключите в кавычки.'):
     t('Search by site name and profile only.','Укажите только название сайта и профиль.')
    toast(message);return true
   }
   query='';entryCard='';focusEntry=true;enter(3,links);return true
  }
  const found=s.match(/^(?:запусти(?: приложение)?|открой приложение|launch|open app) (.{1,55})$/i)
  if(found&&!/[,;\/\\]| и | and /i.test(found[1])){query='';enter(0,found[1]);return true}
  return false
 }
 function accept(data){
  if(!Array.isArray(data?.rows))throw new Error(t('Could not load apps. Try again.','Не удалось загрузить приложения. Попробуйте ещё раз.'))
  usage=data.usage||{on:false,observed:0}
  db.clear()
  for(const app of data.rows)db.set(app.id,app)
  loaded=true;catalogError='';watch=data.enabled;scan=data.scan
  status({pending:data.rows.filter(a=>a.new).length,scan,revision:data.revision})
 }
 async function load(force=false){
  const token=++task
  try{
   const data=await api(force?'refresh':'list')
   if(token===task)accept(data)
  }catch(e){if(token===task)catalogError=e.message}
  if(root()&&token===task){if(view===2&&document.querySelector('#guardRoot')){renderScan();review()}else draw()}
 }
 async function windows(){
  if(view>1||!root())return
  const token=++windowTask,owner=root()
  let rows
  try{rows=await api('windows')}catch{}
  if(token!==windowTask||root()!==owner||view>1)return
  // Enumeration rotates action IDs. Keep the same DOM and compositor slots when just those IDs changed.
  if(view===1&&windowReady&&Array.isArray(rows)&&rows.length&&document.querySelector('.acOverview')&&rows.length===open.length&&
   rows.every((w,i)=>w.focusRef&&w.focusRef===open[i].focusRef&&w.mini===open[i].mini&&w.image===open[i].image&&w.browser===open[i].browser&&w.vision===open[i].vision&&w.title===open[i].title)){
   const ids=new Map(rows.map(w=>[w.focusRef,w.id]))
   for(const tile of owner.querySelectorAll('.acOverview .acWindow')){
    for(const b of tile.querySelectorAll('button'))b.dataset.key=ids.get(tile.dataset.ref)
   }
   open=rows;windowOverview.align();return
  }
  windowReady=true
  windowsError=!Array.isArray(rows)
  open=windowsError?[]:rows
  renderWindows()
 }
 function captureFocus(){
  const a=document.activeElement
  if(!a?.dataset?.op||!root()?.contains(a))return
  const row=a.closest('.acWindow')
  return {op:a.dataset.op,key:a.dataset.key,ref:row?.dataset.ref,second:row&&a===row.lastElementChild}
 }
 function recoverFocus(f){
  if(!f||modal.open||!root()||document.activeElement!==document.body)return
  const el=root()
  let target
  if(f.ref){
   const row=[...el.querySelectorAll('.acWindow')].find(r=>r.dataset.ref===f.ref)
   target=row?(f.second?row.lastElementChild:row.firstElementChild):el.querySelector('.acWindowFilters .on,#acSearch')
  }else target=[...el.querySelectorAll('[data-op]')].find(b=>b.dataset.op===f.op&&b.dataset.key===f.key)
  const b=target||el.querySelector('.acTopFilters .on,.acWindowFilters .on')||el.querySelector('.acNav .on')
  if(!b)return
  b.focus({preventScroll:true})
  const box=b.getBoundingClientRect()
  if(box.top<80||box.bottom>innerHeight)b.scrollIntoView({block:'center',behavior:'instant'})
 }
 function moveFocus(e){
  if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.isComposing||modal.open)return
  const launch=e.target.closest('.acTile .acLaunch')
  if(launch&&(e.key==='ContextMenu'||(e.key==='F10'&&e.shiftKey))){
   e.preventDefault()
   if(!e.repeat)launch.closest('.acTile').querySelector('[data-op=info]')?.click()
   return
  }
  if(e.shiftKey)return
  if(e.key==='Escape'&&e.target.closest('#acSections,[data-op=categories]')&&shelfOpen){
   e.preventDefault();toggleShelf(false)?.focus();return
  }
  if(e.key==='ArrowDown'&&e.target.matches('[data-op=categories]')){
   e.preventDefault();toggleShelf(true);(root().querySelector('#acSections .on')||root().querySelector('#acSections button'))?.focus();return
  }
  if(e.key==='End'&&e.target.closest('.acTopFilters')&&e.target.matches('[aria-pressed]')&&!shelfOpen)toggleShelf(true,false)
  const key=e.key
  if(!['Home','End','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(key))return
  const item=e.target
  if(item.matches('#acSearch,#acWindowFind')){
   if(key==='ArrowDown'){
    const target=root().querySelector(view===0?'.acLaunch':'.acWindows .acWindow button:first-child')
    if(target){e.preventDefault();target.focus()}
   }
   return
  }
  const nav=item.closest('.acNav'),filters=item.closest('.acFilters')
  const selector=item.matches('.sgActions button')?'.sgActions button:enabled':item.matches('.sgFilters button')?'.sgFilters button':nav?'.acNav [data-op=tab]':filters?'.acFilters [aria-pressed]':item.matches('.acLaunch')?'.acLaunch':item.matches('.acWindow button:first-child')?'.acWindow button:first-child':''
  if(!selector)return
  const list=[...root().querySelectorAll(selector)].filter(b=>b.getClientRects().length)
  const pos=list.indexOf(item)
  if(pos<0)return
  let next
  if(key==='Home')next=list[0]
  else if(key==='End')next=list.at(-1)
  else if(key==='ArrowRight'||key==='ArrowLeft')next=list[pos+(key==='ArrowLeft'?-1:1)]
  else if(!nav){
   const sign=key==='ArrowDown'?1:-1
   const r=item.getBoundingClientRect(),middle=r.x+r.width/2
   let dy=Infinity,dx=Infinity
   for(const b of list){
    const box=b.getBoundingClientRect(),delta=(box.y-r.y)*sign,d=Math.abs(box.x+box.width/2-middle)
    if(delta>r.height*.55&&(delta<dy-3||Math.abs(delta-dy)<3&&d<dx)){next=b;dy=delta;dx=d}
   }
   if(!next&&sign<0)next=root().querySelector('#acSearch,#acWindowFind')
  }else return
  e.preventDefault()
  if(next)next.focus()
 }
 function findHere(e){
  if(e.defaultPrevented||e.shiftKey||e.altKey||!(e.ctrlKey||e.metaKey)||e.code!=='KeyF'||e.isComposing||document.querySelector('dialog[open]'))return
  const q=root()?.querySelector('#acSearch,#acWindowFind,#bmFind,#wsFind,#sgFind')
  if(q){e.preventDefault();q.focus();q.select()}
 }
 const words=s=>s.normalize('NFKC').toLowerCase().replaceAll('ё','е').trim().split(/\s+/u).filter(Boolean)
 function includesWords(s,tokens){
  const name=s.normalize('NFKC').toLowerCase().replaceAll('ё','е')
  return tokens.every(word=>name.includes(word))
 }
 function windowTools(){
  const find=t('Find a window by title','Найти окно по заголовку')
  return '<div class="wsTools"><div class="acSearch acWindowFind">'+icon('search')+'<input id="acWindowFind" aria-controls="acWin" type="search" spellcheck="false" autocomplete="off" maxlength="140" value="'+esc(windowQuery)+'" aria-label="'+find+'" placeholder="'+find+'"><kbd>Ctrl F</kbd></div>'+button('spacesNew','layers-3',t('Save workspace','Сохранить пространство'),'',true,'outline')+'</div><div id="acWindowModes"></div><div id="acWin"></div>'
 }
 function windowChoices(){
  const q=words(windowQuery)
  const matches=q.length?open.filter(w=>includesWords(w.title,q)):open
  const counts=[matches.length,matches.filter(w=>!w.mini).length,matches.filter(w=>w.mini).length,matches.filter(w=>w.browser).length]
  const labels=[t('All windows','Все окна'),t('Not minimized','Не свёрнуты'),t('Minimized','Свёрнутые'),t('Browsers','Браузеры')]
  if(!counts[windowMode])windowMode=0
  const el=document.querySelector('#acWindowModes')
  if(el)el.innerHTML='<div class="acWindowFilters acFilters" role="group" aria-label="'+t('Window filters','Фильтры окон')+'">'+labels.map((label,i)=>!counts[i]?'':'<button data-op="mode" data-key="'+i+'" class="'+(i===windowMode?'on':'')+'" aria-pressed="'+(i===windowMode)+'">'+label+'<span>'+counts[i]+'</span></button>').join('')+'</div>'
  if(el)el.insertAdjacentHTML('beforeend',windowOverview.controls())
  if(windowMode===3)return matches.filter(w=>w.browser)
  return windowMode?matches.filter(w=>!!w.mini===(windowMode===2)):matches
 }
 function resetWindows(){windowQuery='';windowMode=0}
 function unmount(){
  workspaceView.unmount()
  windowOverview.detach()
  clearInterval(timer);historyToken++;revision=-1;expanded=false;loadingOlder=false
  gen++;windowTask++;clearInterval(windowTimer)
  open=[];windowReady=false;windowsError=false;resetWindows()
  if(view===0){search='';filter='all'}
 }
 function mount(){
  if(view!==4)workspaceView.unmount()
  windowOverview.detach()
  if(page===10)view=2
  else if(view===2)view=0
  if(view!==3&&typeof browserShelf!=='undefined')browserShelf.unmount()
  gen++;windowTask++;clearInterval(windowTimer)
  if(view>1){open=[];windowReady=false;windowsError=false;resetWindows()}
  const el=root()
  el.innerHTML='<div class="acNav">'+[0,1,3,4,2].map(i=>button('tab',['grid-2x2','panels-top-left','shield-check','bookmark','layers-3'][i],tabs()[i],String(i),true,view===i?'on':'')).join('')+'<span></span>'+button('refresh','refresh-cw',t('Refresh','Обновить'))+'</div><div id="acBody"></div>'
  el.onkeydown=moveFocus
  el.querySelector('.acNav .on')?.setAttribute('aria-current','page')
  el.onclick=e=>{const b=e.target.closest('button[data-op]');if(b)action(b)}
  if(view===4){workspaceView.mount(el.querySelector('#acBody'));paint();return}
  if(view===3){browserShelf.mount(el.querySelector('#acBody'),search,entryCard,focusEntry);entryCard='';focusEntry=false;search='';paint();return}
  draw();if(view!==1)load();if(view===2)return
  windows()
  windowTimer=setInterval(()=>{
   if(!root()){clearInterval(windowTimer);return}
   if(view!==2&&!document.hidden&&!modal.open&&!root().querySelector('#acWin:hover,#acWin:focus-within'))windows()
  },5000)
 }
 function draw(){
  const frame=document.querySelector('#acBody')
  if(!frame||view>=3)return
  const saved=captureFocus(),input=frame.querySelector('#acSearch,#acWindowFind'),focused=input&&input===document.activeElement,caret=input?.selectionStart,end=input?.selectionEnd
  const sortLabel=sort==='smart'?t('Sort alphabetically','Сортировать по алфавиту'):t('Group by category','Сгруппировать по разделам')
  const searchBar='<div class="acSearch">'+icon('search')+'<input id="acSearch" aria-controls="acLibrary" maxlength="140" spellcheck="false" type="search" autocomplete="off" value="'+esc(search)+'" placeholder="'+t('Find an app','Найти приложение')+'" aria-label="'+t('Find an app','Найти приложение')+'">'+button('sort',sort==='smart'?'shapes':'arrow-down-a-z',sort==='smart'?t('By category','По категориям'):t('By name','По алфавиту'),'',true)+'</div>'
  frame.innerHTML=view===0?searchBar+'<div id="acFilterArea"></div><div id="acWin"></div><div id="acLibrary"></div>':view===1?windowTools():'<div id="acReviewLink"></div><div id="guardRoot"></div><div id="acReview"></div><div id="acScan"></div>'
  if(view===0){
   const q=document.querySelector('#acSearch')
   const toggle=frame.querySelector('[data-op=sort]')
   toggle.title=sortLabel
   toggle.setAttribute('aria-label',toggle.textContent.trim()+' · '+sortLabel)
   q.setAttribute('aria-keyshortcuts','Control+F')
   q.oninput=()=>{search=q.value;library();renderWindows()}
   q.onkeydown=e=>{if(e.key==='Escape'&&!e.isComposing){e.preventDefault();q.value=search='';library();renderWindows()}}
   library()
  }else if(view===1){
   const q=frame.querySelector('#acWindowFind')
   q.oninput=()=>{windowQuery=q.value;renderWindows()}
   q.onkeydown=e=>{if(e.key==='Escape'&&!e.isComposing){e.preventDefault();q.value=windowQuery='';renderWindows()}}
  }
  if(focused){const q=frame.querySelector('#acSearch,#acWindowFind');q?.focus({preventScroll:true});q?.setSelectionRange(caret,end)}
  if(view===2){singularGuard.draw();renderScan();review();fetchHistory()}
  else renderWindows()
  paint()
  recoverFocus(saved)
 }
 function windowMark(w){
  // A page title is untrusted. Keep the real browser icon visible beside a local service monogram.
  const title=String(w.title||'').trim()
  const site=w.browser&&title.replace(/\s+[—–-]\s+(?:Google Chrome|Microsoft Edge|Mozilla Firefox|Opera|Brave|Яндекс Браузер)$/i,'').match(/(?:^| [—–-] )(Gmail|ChatGPT|YouTube|GitHub|Google Drive|Google Docs|Google Calendar|Google Meet|Google Sheets|Figma|Notion|Slack|Telegram|WhatsApp|LinkedIn|Discord|Reddit|Outlook|Claude|Gemini|Яндекс Почта|Google Диск)$/i)?.[1]
  const mark=site||title||'HAOS'
  const text=({'gmail':'M','github':'GH','youtube':'YT','chatgpt':'AI','whatsapp':'WA'})[mark.toLowerCase()]||Array.from(mark.match(/[\p{L}\p{N}]/gu)||['?'])[0].toUpperCase()
  const pic=/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(w.image||'')?'<img alt="" draggable="false" src="'+w.image+'">':''
  const glyph=({'gmail':'mail','яндекс почта':'mail','youtube':'play','google drive':'folder','google диск':'folder','google calendar':'calendar','google meet':'video','google docs':'file-text','google sheets':'table-2','telegram':'send'})[mark.toLowerCase()]
  const avatar=site&&glyph?icon(glyph):esc(text)
  return '<span class="acFace'+(site?' site':'')+'" aria-hidden="true">'+(site||!pic?'<i>'+avatar+'</i>':'')+pic+'</span>'
 }
 function renderWindows(){
  const el=document.querySelector('#acWin')
  if(!el)return
  const saved=captureFocus()
  if(view===0&&(filter!=='all'||search||!open.length)){el.innerHTML='';recoverFocus(saved);return}
  const list=view===0?open.slice(0,3):windowChoices()
  const present=t('Bring to front','На передний план'),mini=t('Minimize','Свернуть'),restore=t('Restore','Развернуть')
  const header=view===0?heading(t('Open windows','Открытые окна'),open.length)+button('tab','arrow-up-right',t('All windows','Все окна'),'1',true,'acMore'):''
  const filtered=!!(windowQuery||windowMode)
  const empty=windowsError?t('Window list unavailable','Список окон недоступен'):!windowReady?t('Finding windows…','Ищу окна…'):!open.length?t('No other windows are open.','Других открытых окон нет.'):t('No windows match these filters.','По этим условиям окон нет.')
  el.innerHTML=header+(list.length?'<div class="'+(view===0?'acGrid acStrip':windowOverview.grid?'acWindows acOverview':'acWindows')+'">'+list.map(w=>{
   const title=esc(w.title),secondary=w.mini?restore:mini
   const content=view===1&&windowOverview.grid?windowOverview.stage(w,windowMark(w)):windowMark(w)+'<span><b dir="auto">'+title+'</b>'+(view===1?'<small>'+(w.mini?t('Minimized','Свёрнуто'):t('Open','Открыто'))+'</small>':'')+'</span>'
   return '<div data-ref="'+esc(w.focusRef||w.id)+'" data-vision="'+esc(w.vision||'')+'" class="acWindow '+(w.mini?'acMin':'')+'"><button data-op="restore" data-key="'+esc(w.id)+'" title="'+title+'" aria-label="'+(w.mini?restore:present)+' · '+title+'">'+content+'</button>'+button(w.mini?'restore':'minimize',w.mini?'maximize-2':'minus',secondary+' · '+w.title,w.id)+'</div>'
  }).join('')+'</div>':'<div class="acHint acEmpty" role="status">'+esc(empty)+(windowsError?button('refresh','refresh-cw',t('Retry','Повторить'),'',true):filtered&&windowReady?button('resetWindows','rotate-ccw',t('Clear filters','Сбросить фильтры'),'',true):'')+'</div>')
  paint()
  recoverFocus(saved)
  if(view===1)windowOverview.attach()
 }
 const groups=()=>[
  [t('Pinned','Закреплённые'),'star'],[t('Browsers','Браузеры'),'globe'],[t('Communication','Общение'),'messages-square'],
  [t('Work','Работа'),'briefcase-business'],[t('Creative','Творчество'),'palette'],[t('Development','Разработка'),'code-xml'],
  [t('Games','Игры'),'gamepad-2'],[t('Security','Безопасность'),'shield'],[t('Utilities','Утилиты'),'blocks'],
  [t('AI','ИИ'),'brain'],[t('Technical','Технические'),'cpu'],[t('Media','Медиа'),'music'],
  [t('Cloud & files','Облако и файлы'),'folder'],[t('Finance','Финансы'),'wallet'],[t('Other','Другие'),'box']
 ]
 // Match product names before generic words. A category is never evidence of authenticity.
 const rules=[
  [7,/эцп|э[ц]?п browser plug|рутокен|rutoken|ePass\d* token|token manager|^keeper\b|smartpss|^happ\b|authy|safenet|bitdefender|lastpass/i],
  [10,/реестр|^рудесктоп|^rud[e]?sktop|^msi center|activex|конфигуратор|[kк]онфигуратор|remote control|vnc\b|putty|procexp|process explorer|sysinternals/],
  [8,/автоматические субтитры|действие щелчком|таблица символов|начало работы|лицензи|[- ]license|readme\b|дополнительная информация/],
  [3,/^1[cс][ :]|(?:толстый|тонкий) клиент|записки|заметки|onenote|evernote|sticky notes/],
  [12,/localsend|send anywhere|airdroid|file transfer/],
  [2,/^(?:ime|max|макс)(?:$|[\s.:_-](?:desktop|messenger|app|windows|чат|мессенджер|beta|[0-9]|lite|для|—|–))|^ime(?:desktop|messenger)|telegram|whatsapp|discord|slack|signal\b|teams\b|outlook|thunderbird|zoom\b|почт|mail\b|сообщени|чаты|viber|skype|wechat|element desktop|messenger|webex|mattermost|icq\b|rocket.chat|vk\b|вконтакте|одноклассники|instagram|facebook|reddit|snapchat|guilded|twinkle|tamtam|контакты/],
  [8,/^hp(?:\b|smart|scan|print|support|audio|jumpstart|connected)|hewlett.packard|epson|xerox|brother\b|canon\b|принтер|печать|печат[ьи]|сканер|printer/],
  [9,/\b(?:chat\s?gpt|openai|gpt|gemini|claude|anthropic|perplexity|deepseek|copilot|codex|grok|mistral|ollama|jan|qwen|lm studio|gpt4all|comfyui|stable diffusion|midjourney|chatbot|chatbox|anythingllm|gigachat|open webui|notebooklm|poe|kimi|singular haos|ai assistant|ai studio|ai chat|flowise|openrouter|lovable|windsurf|cursor)\b|нейросет|гигачат|алиса (?:ai|ии)|яндексгпт/],
  [7,/безопасн|защит|антивирус|брандмауэр|security|defender|antivirus|vpn|password|kaspersky|парол|keepass|bitwarden|malwarebytes|dr.web|eset\b|avast|authenticator|amnezia|wireguard|шифрован|криптопро|сертификат|adguard|proton pass/],
  [13,/банк|banking|wallet|кошел[её]к|bitcoin|blockchain|binance|bybit|coinbase|криптовалют|ledger live|tradingview|metatrader|финанс|деньги|paypal/],
  [12,/onedrive|google drive|dropbox|icloud|диск яндекс|яндекс.?диск|yandex[ .]?disk|облако|google диск|гугл диск|mega(?:sync)?\b|nextcloud|syncthing|проводник|file explorer|total commander|filezilla|winscp|torrent|qbittorrent|файлов|обмен с окружением|nearby share|quick share|загрузк|download manager|передач[аи] файл/],
  [1,/chrome|chromium|firefox|browser|браузер|\bopera|vivaldi|brave|microsoft edge|^edge\b|^yandex$|^яндекс$|waterfox|duckduckgo|tor browser|librewolf|safari/],
  [3,/word\b|excel|pdf|acrobat|notion|onenote|office|блокнот|notepad|powerpoint|документ|reader|таблиц|obsidian|libreoffice|календар|calendar|планировщик задач microsoft|список дел|заметк|stick[y ]|^access\b|publisher|visio|onenote|outlook|todoist|asana|trello|power bi|teams meeting|to do\b|miro\b|microsoft (project|365|loop)|^project\b|1с[: ]|справочник|journal|журнал windows/],
  [4,/3ds max|autocad|coreldraw|фото|камер|photos|adobe|paint|camera|figma|blender|davinci|capcut|clipchamp|inkscape|gimp\b|krita|obs studio|audacity|редактор (?:видео|фото|изображен|аудио)|изображен|рисование|скриншот|lightshot|snipping|ножницы|screenshot|sharex|designer|affinity|sketchup|fl studio|vegas|ableton|canva|запись звука|диктофон|sound recorder/],
  [5,/visual studio|android studio|vs code|код\b|git\b|github|gitlab|python|docker|unity|unreal engine|jetbrains|разработ|node[. ]?js|code\b|developer|sdk\b|mysql|postgres|database|mongodb|dbeaver|sql server|java\b|php\b|npm\b|vscode|postman|pycharm|intellij|webstorm|rider\b|sublime|xcode|dev home|godot|cmake|debugger|flutter|nuget|jdk\b|anaconda|powershell ise/],
  [6,/\bsteam|epic games|xbox|battle.net|game|игр|minecraft|solitaire|коллекция пасьянсов|пасьянс|roblox|riot\b|valorant|fortnite|counter.strike|ubisoft|rockstar|^ea\b|gog\b|wargaming|world of|playstation|bethesda|overwolf|bluestacks|ldplayer/],
  [11,/видео|воспроиз|музык|video|music|spotify|vlc|player|кино|youtube|twitch|netflix|медиа|media\b|itunes|подкаст|радио|запись голоса|аудио|tv\b|tiktok|звукозапис/],
  [10,/терминал|terminal|powershell|командн|command prompt|cmd\b|диспетчер|диагност|сведения о систем|служб[ыа]|редактор реестр|реестр|системн|администр|конфигурац|драйвер|управление (?:компьют|диск|печат)|монитор|оборудован|инициатор|оптимизац|ресурс|восстановлен|событи|верси[ия]|источник данных|планировщик|памят|архиваци|defrag|firewall|сеть|подключение к удал|удал[её]нн|remote|виртуальн|device manager|computer management|tools windows|diagnostic|driver|utility setup|nvidia|geforce|radeon|directx|realtek|intel\b|amd\b|msi afterburner|cpu.z|gpu.z|aida64|hwinfo|crystaldisk|speedtest|virtualbox|vmware|wsl\b|linux|ubuntu|debian|hyper.v|putty|ssh\b|anydesk|rustdesk|teamviewer|wireshark|fiddler|odbc|regedit|панель управлен|environment|event viewer|task manager|system information|system configuration|performance monitor|services\b|windows tools|recovery|server\b|system32/],
  [8,/windows|систем|панель|архив|настрой|параметр|управлен|tool|winrar|7.zip|средств|устройств|explorer|clock|часы|калькул|calc|погод|weather|карты|maps\b|магазин|store\b|помощ|help|язык|language|символ|шрифт|экран|голос|очистк|резервн|проверка|будильник|специальн|лупа|клавиатур|сенсор|выполнить|связь с телефон|phone link|новости|news\b|поиск|поиска|центр отзыв|советы|tips\b|снимок|проектор|bluetooth|character map|magnifier|narrator|feedback hub|компонент|установ|setup\b|installer|uninstall|удаление|обновлен|update|launcher|logitech|samsung|asus|lenovo|dell\b|powertoys|assistant|поддержк|support|translate|переводчик|распознаван|монтаж|синхронизац|смешанная реальность|питани|battery|почерк|размер|рабочи[йе] стол|сочетан|печати|факс/]
 ]
 const categories=new WeakMap()
 function category(a){
  if(Number.isInteger(a.section)&&a.section>0&&a.section<15)return a.section
  if(a.wallet)return 7
  if(!categories.has(a)){
   const name=a.name.normalize('NFKC').trim().toLowerCase().replace(/[®™]/g,'').replace(/\s+/g,' ')
   categories.set(a,rules.find(([,pattern])=>pattern.test(name))?.[0]??14)
  }
  return categories.get(a)
 }
 function tile(a,section){
  const g=groups()[category(a)]
  const detail=filter==='rare'&&a.stats?timeLabel(a.stats.seconds)+t(' in 30 days',' за 30 дней'):a.wallet?t('Check publisher','Сверьте издателя'):a.new?t('New shortcut','Новый ярлык'):section===category(a)?'':g[0]
  return '<div class="acTile"><button class="acLaunch" data-op="start" aria-keyshortcuts="Shift+F10" data-key="'+esc(a.id)+'" title="'+esc(a.name)+'"><span class="acGlyph" aria-hidden="true" data-img="'+esc(a.id)+'">'+icon(g[1])+'</span><span><b dir="auto">'+esc(a.name)+'</b>'+(detail?'<small>'+esc(detail)+'</small>':'')+'</span></button>'+button('pin','star',(a.pinned?t('Unpin','Открепить'):t('Pin','Закрепить'))+' · '+a.name,a.id,false,a.pinned?'acFav':'acPin')+button('info','ellipsis',t('Details and scan','Сведения и проверка')+' · '+a.name,a.id)+'</div>'
 }
 function icons(parent=document){
  const nodes=[...parent.querySelectorAll('[data-img]')].filter(el=>!el.querySelector("img"))
  const next=async()=>{
   while(nodes.length){
    const el=nodes.shift()
    if(!el.isConnected)continue
    const id=el.dataset.img
    if(!images.has(id))images.set(id,api('icon',id).catch(()=>''))
    const url=await images.get(id)
    if(el.isConnected&&/^data:image\/png;base64,/.test(url)){const img=new Image();img.alt='';img.src=url;el.replaceChildren(img)}
   }
  }
  for(let n=0;n<5;n++)next()
 }
 function renderFilters(list){
  const el=document.getElementById('acFilterArea')
  if(!el)return []
  const defs=[
   ['all',t('All','Все'),'layout-grid',a=>true],
   ['pinned',t('Pinned','Закреплённые'),'star',a=>a.pinned],
   ['rare',t('Rarely used','Редко используемые'),'clock-3',a=>a.stats?.rare],
   ['hidden',t('Hidden','Скрытые'),'eye-off',a=>a.hidden],
   ...groups().slice(1).map(([name,g],i)=>['c'+(i+1),name,g,a=>category(a)===i+1])
  ]
  const choices=defs.map(([key,title,g,match])=>({key,title,g,apps:list.filter(a=>(key==='hidden'||!a.hidden)&&match(a))}))
  // Never expose hidden shortcuts automatically, even for a search with only hidden hits.
  const tabs=choices.filter(c=>c.apps.length)
  const current=tabs.find(c=>c.key===filter)||choices[0]
  filter=current.key
  const top=tabs.filter(c=>!c.key.startsWith('c'))
  const categories=tabs.filter(c=>c.key.startsWith('c'))
  const renderTab=c=>'<button data-op="filter" data-key="'+c.key+'" aria-pressed="'+(filter===c.key)+'" class="'+(filter===c.key?'on':'')+'">'+(c.key.startsWith('c')?'':icon(c.g))+esc(c.title)+'<span>'+c.apps.length+'</span></button>'
  const activeCategory=filter.startsWith('c')
  const label=t('Categories','Разделы')
  const chooser=categories.length?'<button data-op="categories" aria-expanded="'+shelfOpen+'" aria-controls="acSections" aria-label="'+label+(activeCategory?' · '+esc(current.title)+' '+current.apps.length:'')+'" class="acChooser'+(activeCategory?' on':'')+'">'+(activeCategory?esc(current.title)+' <span>'+current.apps.length+'</span>':label)+icon('chevron-down')+'</button>':''
  el.innerHTML='<div class="acFilters acTopFilters" role="group" aria-label="'+t('Filter apps','Фильтры приложений')+'">'+top.map(renderTab).join('')+chooser+button('usage','chart-no-axes-column',usage.on?t('Tracking on','Статистика вкл.'):t('Enable stats','Включить статистику'),'',true,'acUsage')+'</div>'+
   (categories.length?'<div id="acSections" class="acFilters acCategories" role="group" aria-label="'+label+'"'+(shelfOpen?'':' hidden')+'>'+categories.map(renderTab).join('')+'</div>':'')+
   (filter==='hidden'?'<div class="acExplain">'+t('Hidden only in this library. To bring an app back, choose ⋯ → Show in library.','Скрыты только в библиотеке. Чтобы вернуть приложение, нажмите ⋯ → Вернуть в библиотеку.')+'</div>':filter==='rare'?'<div class="acExplain">'+(usage.on?t('At most one day used and under 15 min in 30 days. At least 7 observed days per app. Days recorded so far: ','Не больше одного дня использования и меньше 15 минут за 30 дней. Нужно 7 дней наблюдения за приложением. Дней с данными — ')+usage.observed:t('Enable local statistics to identify rarely used apps. No activity history is imported.','Включите статистику для оценки частоты использования. Данные собираются с момента включения.'))+'</div>':'')
  return current.apps
 }
 function timeLabel(seconds){
  const m=Math.floor(seconds/60)
  if(seconds===0)return t('0 min','0 мин')
  if(!m)return t('< 1 min','< 1 мин')
  return (m>=60?Math.floor(m/60)+t(' h ',' ч '):'')+m%60+t(' min',' мин')
 }
 function usagePanel(data){
  const s=data.stats
  const numbers=s?[[timeLabel(s.seconds),t('Active time','Активное время')],[s.visits,t('Visits','Переходы')],[s.days,t('Days used','Активных дней')]]:[]
  const sub=s?(s.last?t('Last active ','Последняя активность ')+new Date(s.last).toLocaleString(globalThis.haosEN?'en-GB':'ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):s.days||s.visits||s.seconds?t('Last activity date unavailable','Дата последней активности неизвестна'):t('No activity recorded yet','Активность пока не зафиксирована')):t('Not enough information to associate a window with this shortcut.','Не удалось однозначно связать окно с ярлыком.')
  return '<div class="acStats"><div class="acStatTitle">'+icon('chart-no-axes-column')+t('Activity · last 30 days','Активность за 30 дней')+'</div>'+
   (!data.usage?.on?'<small>'+t('Local activity tracking is off.','Локальный учёт активности выключен.')+'</small>'+button('usage','power',t('Enable stats','Включить статистику'),'',true,'outline'):(s?'<div class="acNumbers">'+numbers.map(([value,name])=>'<span><strong>'+esc(value)+'</strong><small>'+name+'</small></span>').join('')+'</div>':'')+'<small>'+esc(sub)+'</small><small>'+t('Visits count switches to the app while HAOS runs.','Считаем переходы в приложение, пока запущена HAOS.')+'</small>')+'</div>'
 }
 function library(){
  const el=document.querySelector('#acLibrary')
  if(!el)return
  const saved=captureFocus(),q=search.toLowerCase().trim(),tokens=words(q),list=[...db.values()].filter(a=>!tokens.length||includesWords(a.name,tokens)).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}))
  const rows=renderFilters(list)
  const sections=new Map()
  for(const a of rows){
   const key=filter==='rare'?-2:filter==='pinned'?0:filter!=='all'?category(a):sort==='smart'?(a.pinned?0:category(a)):-1
   if(!sections.has(key))sections.set(key,[])
   sections.get(key).push(a)
  }
  const count=t('All apps','Все приложения'),review=pending&&filter==='all'&&!q?button('tab','shield-alert',pendingText(),'2',true,'acNew'):''
  let message=''
  if(catalogError)message='<div class="acHint acEmpty" role="status">'+esc(catalogError)+button('refresh','refresh-cw',t('Retry','Повторить'),'',true)+'</div>'
  else if(!loaded)message=hint(t('Reading Start menu…','Читаю меню «Пуск»…'))
  else if(!rows.length){
   if(list.some(a=>a.hidden)){
    const note=q?t('Matches are in Hidden.','Совпадения есть в разделе «Скрытые».'):t('All apps are hidden.','Все приложения скрыты.')
    message='<div class="acHint acEmpty" role="status">'+note+button('filter','eye-off',t('Show hidden apps','Показать скрытые'),'hidden',true)+'</div>'
   }else{
    const note=q?t('No apps match your search.','Приложения не найдены.'):t('No shortcuts found in the Start menu.','В меню «Пуск» не найдены ярлыки.')
    const reset=q?button('resetApps','rotate-ccw',t('Clear filters','Сбросить фильтры'),'',true):button('refresh','refresh-cw',t('Refresh','Обновить'),'',true)
    message='<div class="acHint acEmpty" role="status">'+note+reset+'</div>'
   }
  }
  el.innerHTML=message+(!sections.size?review:'')+[...sections].sort((a,b)=>a[0]-b[0]).map(([k,items],index)=>{
   const label=k===-2?t('Rarely used','Редко используемые'):k===-1?count:groups()[k][0]
   const row=heading(label,items.length)
   return (index===0&&review?'<div class="acPair">'+row+review+'</div>':row)+'<div class="acGrid">'+items.map(a=>tile(a,k)).join('')+'</div>'
  }).join('')
  icons();paint();recoverFocus(saved)
 }
 function walletHint(){return '<div class="acRisk">'+icon('shield-alert')+'<span>'+t('Possible wallet. Verify the publisher and download source independently. Never type a recovery phrase to verify an account or unlock a reward.','Возможно, это кошелёк. Сверьте издателя и источник загрузки с официальным сайтом. Не вводите сид-фразу для проверки аккаунта или получения награды.')+'</span></div>'}
 function renderScan(){
  const el=document.querySelector('#acScan')
  if(!el)return
  const focus=captureFocus()
  el.innerHTML='<div class="acShield" tabindex="-1"><div class="acSeal">'+icon('shield-check')+'</div><div><h2>Microsoft Defender</h2><p>'+t('Check a file, folder or an app from the library. A scan cannot confirm that a wallet is genuine.','Проверьте файл, папку или приложение из библиотеки. Сканирование не подтверждает подлинность кошелька.')+'</p><div class="acBar">'+button('scanFile','file-search',t('Scan file','Проверить файл'),'',true,'primary')+button('scanFolder','folder-search',t('Scan folder','Проверить папку'),'',true,'outline')+button('tab','layout-grid',t('Library','Библиотека'),'0',true)+'</div></div></div>'+
   activeScan()+historyPanel()
  const busy=scan?.status==='busy'||!!picking
  el.setAttribute('aria-busy',String(busy))
  document.querySelectorAll('#appsPanel [data-op^=scan],#acScan [data-op=clearScans]').forEach(b=>b.disabled=busy)
  const fold=el.querySelector('[data-op=expandScans]')
  if(fold){fold.setAttribute('aria-controls','acReceipts');fold.setAttribute('aria-expanded',String(expanded))}
  reviewJump();updateTimer();icons(el);paint();recoverFocus(focus)
 }
 function review(){
  const el=document.querySelector('#acReview')
  if(!el)return
  const focus=captureFocus()
  const news=[...db.values()].filter(a=>a.new)
  reviewJump()
  el.innerHTML='<div class="acQueue">'+heading(t('Apps to review','Приложения на проверку'),news.length)+'<div class="acHistoryActions">'+button('watch',watch?'bell':'bell-off',watch?t('Alerts on','Уведомления вкл.'):t('Alerts off','Уведомления выкл.'),'',true,watch?'acOn':'outline')+button('checksTop','arrow-up',t('Back to checks','К проверкам'))+'</div></div>'+
   (catalogError?hint(catalogError):!loaded?hint(t('Loading…','Загрузка…')):!news.length?hint(watch?t('No new shortcuts to review.','Новых ярлыков для проверки нет.'):t('Monitoring off.','Наблюдение выключено.')):
    '<p class="acExplain">'+t('New or updated apps. Check the publisher and select Reviewed to remove an entry.','Новые и обновлённые приложения. Сверьте издателя и нажмите «Просмотрено», чтобы убрать запись.')+'</p>'+
    news.map(a=>{
     const running=scan?.status==='busy'&&scan.id===a.id
     const verifying=checking===a.id
     const caption=running?t('Scanning with Defender…','Проверяет Defender…'):verifying?t('Checking publisher…','Сверяем издателя…'):''
     return '<div class="acWatch acPending">'+glyph(a.id)+'<div><b dir="auto">'+esc(a.name)+'</b>'+(caption?'<small role="status">'+caption+'</small>':'')+'</div>'+
      button('info',verifying?'loader-circle':'scan-search',t('Check publisher','Сверить издателя'),a.id,true,'outline')+
      button('scanApp',running?'loader-circle':'shield-check','Defender · '+a.name,a.id,false,'outline')+'</div>'
    }).join(''))
  el.querySelectorAll('[data-op=scanApp]').forEach(b=>b.disabled=!!picking||scan?.status==='busy')
  el.querySelector('[data-op=watch]').setAttribute('aria-pressed',String(watch))
  for(const b of el.querySelectorAll('[data-op=info]'))b.setAttribute('aria-label',b.textContent.trim()+' · '+db.get(b.dataset.key)?.name)
  icons(el);paint();recoverFocus(focus)
 }
 async function details(id,fromQueue=false){
  const a=db.get(id)
  if(!a)return
  const tags=groups()
  const auto=tags[category({...a,section:0})][0]
  const section='<label class="acChoose">'+t('App category','Раздел приложения')+'<select id="acSection"><option value="0">'+t('Automatic','Автоматически')+' · '+esc(auto)+'</option>'+tags.slice(1).map(([title],i)=>'<option value="'+(i+1)+'" '+(a.section===i+1?'selected':'')+'>'+esc(title)+'</option>').join('')+'</select></label>'
  const visibility=fromQueue?'':'<button id="acVisibility" class="outline">'+icon(a.hidden?'eye':'eye-off')+(a.hidden?t('Show in library','Вернуть в библиотеку'):t('Hide','Скрыть'))+'</button>'
  pop(a.name,'<div class="acOrganize">'+section+visibility+'</div><div id="acDetails">'+hint(t('Checking publisher…','Проверяю издателя…'))+'</div>')
  const node=document.querySelector('#acDetails')
  const title=modal.querySelector('h2')
  title.id='acDetailTitle'
  title.dir='auto'
  title.insertAdjacentHTML('beforebegin',glyph(id))
  icons(modal);paint()
  const owner=root()
  modal.addEventListener('close',()=>{if(owner===root()&&node.isConnected)recoverFocus({op:'info',key:id})},{once:true})
  const visibilityButton=document.querySelector('#acVisibility')
  if(visibilityButton)visibilityButton.onclick=async()=>{
   visibilityButton.disabled=true
   try{
    const result=await api(a.hidden?'unhide':'hide',id)
    accept(result)
    if(owner!==root())return
    if(node.isConnected)modal.close()
    if(view===0){library();renderWindows()}
    toast(a.hidden?t('Back in the library','Приложение снова в библиотеке'):t('Moved to Hidden. Guard stays active.','Перенесено в «Скрытые». Guard продолжает проверку.'))
   }catch(e){toast(e.message);visibilityButton.disabled=false}
  }
  const picker=document.querySelector('#acSection')
  picker.onchange=async()=>{
   picker.disabled=true
   const next=Number(picker.value)
   try{
    const result=await call('apps','section',id,next)
    accept(result)
    a.section=next
    if(!node.isConnected||root()!==owner||!modal.open){if(root()===owner&&view===0)library();return}
    if(filter.startsWith('c'))filter='c'+category(a)
    draw()
    toast(t('Category saved','Раздел сохранён')+' · '+tags[category(a)][0])
   }catch(e){picker.value=String(a.section||0);toast(e.message)}
   finally{picker.disabled=false}
  }
  async function inspect(retryFocus=false){
   node.innerHTML=hint(t('Checking publisher…','Проверяю издателя…'))
   node.setAttribute('aria-busy','true')
   let info
   if(fromQueue){checking=id;review()}
   node.innerHTML='<div class="acInspect" role="status"><b>'+t('Checking publisher…','Сверяем издателя…')+'</b>'+icon('loader-circle')+'</div>'
   icons(node);paint()
   try{info=await api(fromQueue?'reviewPublisher':'info',id)}catch{}
   finally{if(checking===id){checking='';review()}}
   if(!node.isConnected||!modal.open||owner!==root())return
   node.removeAttribute('aria-busy')
   if(!info||typeof info.status!=='string'){
    node.innerHTML='<div class="acHint acEmpty" role="status">'+t('Could not load app details.','Не удалось получить сведения о приложении.')+button('retryDetails','refresh-cw',t('Retry','Повторить'),id,true,'outline')+'</div>'
    const retry=node.querySelector('button')
    retry.onclick=()=>inspect(true).catch(e=>toast(e.message))
    if(retryFocus&&document.activeElement===modal)retry.focus()
    paint()
    return
   }
   const labels={Missing:t('File missing or unavailable','Файл отсутствует или недоступен'),Valid:t('Valid signature','Подпись действительна'),NotSigned:t('Unsigned','Без подписи'),Unknown:t('Not verified','Не проверена'),HashMismatch:t('Signature mismatch','Подпись не совпадает'),NotTrusted:t('Untrusted signature','Нет доверия к подписи')}
   node.innerHTML=(info.guard?.wallet||a.wallet?walletHint():'')+(info.guard?singularGuard.item(info.guard,true,info):'')+heading(t('Publisher','Издатель'))+'<p>'+esc(info.publisher||t('Publisher unverified','Издатель не подтверждён'))+'</p><small class="acSignature">'+esc(labels[info.status]||info.status)+'</small>'+heading(info.package?t('Package folder','Папка пакета'):t('Executable','Исполняемый файл'))+'<p dir="ltr">'+esc(info.target||t('Unavailable','Недоступно'))+'</p><div class="acBar">'+(info.target?button('scanApp','scan-line',t('Scan','Проверить'),id,true,'primary'):'')+(a.new?button('seen','check',t('Reviewed','Просмотрено'),id,true,'outline'):'')+(info.guard?.level==='risk'?'':button('start','arrow-up-right',t('Open','Открыть'),id,true))+'</div>'
   node.insertAdjacentHTML('beforeend',usagePanel(info))
   if(retryFocus&&[document.body,modal].includes(document.activeElement))modal.querySelector('#acSection')?.focus()
   if(info.thumb)node.insertAdjacentHTML('beforeend','<details class="acCert"><summary>'+t('Certificate details','Сертификат издателя')+'</summary><p>'+esc(info.issuer)+'</p><small>'+t('Valid until ','Действует до ')+esc(info.validUntil)+'</small><p dir="ltr">'+esc(info.thumb)+'</p>'+(info.saved?'<small>'+t('Saved on this PC','Сохранён на этом ПК')+'</small>':info.status==='Valid'&&info.guard?.level!=='risk'?button('saveSigner','shield-check',t('Remember signer','Запомнить издателя'),id,true,'outline'):'')+'</details>')
   node.insertAdjacentHTML('beforeend','<div class="acRemove">'+button('remove','trash-2',t('Uninstall app…','Удалить приложение…'),id,true)+'</div>')
   node.querySelector('[data-op="saveSigner"]')?.setAttribute('data-cert',info.thumb)
   node.onclick=e=>{const b=e.target.closest('button[data-op]');if(b){modal.close();action(b)}}
   paint()
  }
  await inspect()
 }
 async function action(b){
  const {op,key}=b.dataset
  if(b.getAttribute('aria-disabled')==='true')return
  try{
   b.setAttribute('aria-disabled','true')
   if(op==='tab'){
    const n=Number(key)
    if(n!==view){resetWindows();filter='all';if((n===2)!==(page===10))enter(n);else{view=n;search='';mount()}}
    root()?.querySelector('.acNav .on')?.focus({preventScroll:true})
    return
   }
   if(op==='layout'){windowOverview.choose(key);renderWindows();return}
   if(op==='mode'){windowMode=Number(key);renderWindows();return}
   if(op==='resetApps'){filter='all';search='';draw();root()?.querySelector('#acSearch')?.focus();return}
   if(op==='resetWindows'){resetWindows();draw();document.querySelector('#acWindowFind')?.focus();return}
   if(op==='spacesNew'){workspaceView.jump();return}
   if(op==='refresh'){if(view===4)return await workspaceView.refresh(true);if(view===3)return await browserShelf.refresh();if(view===1)return await windows();await Promise.all([load(true),windows()]);return}
   if(op==='sort'){sort=sort==='smart'?'alpha':'smart';draw();return}
   if(op==='categories'){toggleShelf(!shelfOpen);return}
   if(op==='filter'){filter=key;library();renderWindows();return}
   if(op==='usage'){accept(await api('usage',!usage.on));draw();return}
   if(op==='saveSigner'){if(await call('apps',op,key,b.dataset.cert))toast(t('Signer saved','Издатель сохранён'));return}
   if(op==='remove'){
    const result=await api('remove',key)
    if(result==='finished'){toast(t('Windows finished the request. Refreshing the list.','Windows завершила запрос. Обновляю список.'));await load(true)}
    return
   }
   if(view===2&&(op==='watch'||op==='seen')){
    const owner=root(),rows=[...owner.querySelectorAll('.acPending [data-op=info]')]
    const index=rows.findIndex(row=>row.dataset.key===key)
    accept(await api(op,op==='watch'?!watch:key))
    if(op==='seen'&&index>=0&&owner===root()&&view===2&&!modal.open&&(!document.activeElement||document.activeElement===document.body||document.activeElement===rows[index])){
     const next=owner.querySelectorAll('.acPending [data-op=info]')
     ;(next[index]||next[index-1]||owner.querySelector('[data-op=watch]'))?.focus()
    }
    return
   }
   if(op==='watch'||op==='pin'||op==='seen'){accept(await api(op,op==='watch'?!watch:key));draw();return}
   if(op==='checksTop'||op==='showHistory'||op==='showDefender'){
    const top=op==='checksTop',history=op==='showHistory'
    const target=document.querySelector(top?'#acReviewLink':history?'.acHistoryHead,#acScan .acHint':'#acScan .acShield')
    target?.scrollIntoView({block:'start'})
    const dest=top?document.querySelector('.sgActions button:enabled')||document.querySelector('#acReviewLink button'):target
    dest?.focus({preventScroll:true})
    return
   }
   if(op==='showPending'){
    const queue=document.getElementById('acReview')
    queue?.scrollIntoView({block:'start'})
    queue?.querySelector('.acPending [data-op=info]')?.focus({preventScroll:true})
    return
   }
   if(op==='clearScans'){if(await api(op))await fetchHistory();return}
   if(op==='moreScans'||op==='expandScans'){
    if(loadingOlder)return
    if(op==='expandScans')expanded=!expanded
    if(expanded&&(historyRows.length<=3||op==='moreScans'))await fetchHistory(true)
    else renderScan()
    document.querySelector('#acScan [data-op=expandScans]')?.focus({preventScroll:true})
    return
   }
   if(op==='info')return await details(key,!!b.closest('#acReview'))
   if(op==='start')return await windowOverview.launch(b,key,db.get(key),()=>api('start',key))
   if(op==='restore'||op==='minimize'){
    const card=b.closest('.acWindow')
    card?.classList.add('acSwitching')
    setTimeout(()=>card?.classList.remove('acSwitching'),360)
    if(!await api(op,key))toast(t('Windows could not switch to that window. Refresh and try again.','Windows не смогла переключить окно. Обновите список.'))
    const token=gen;setTimeout(()=>{if(gen===token)windows()},320);return
   }
   if(op.startsWith('scan')){
    if(picking||scan?.status==='busy')return
    if(view!==2)enter(2)
    picking=op;renderScan();review()
    if(op==='scanApp')document.querySelector('#acScan')?.scrollIntoView({block:'center'})
    try{
     const data=await api(op,key)
     if(data){
      scan=data
      if(!root()||view!==2)toast(t('Scan finished. See Singular Guard.','Проверка завершена. См. Singular Guard.'))
      else await fetchHistory()
     }
    }finally{picking='';renderScan();review()}
   }
  }catch(e){toast(e.message)}finally{b.removeAttribute('aria-disabled')}
 }
 return {pendingCount:()=>Number(pending)||0,init,mount,unmount,badge,request,navigate,glyph,icons,refreshWindows:()=>view===1&&windows()}
})()
