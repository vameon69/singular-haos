// Only local destinations. Opening search never submits the composer or asks a provider.
const quickActions=(()=>{
 const pageSize=36
 const t=(en,ru)=>globalThis.haosEN?en:ru
 const localApps=()=>typeof withApps!=='undefined'&&withApps&&!platform.demo&&platform.os==='Windows'&&typeof browserShelf!=='undefined'&&typeof appCentre.navigate==='function'
 let current=null,installed=false,guardReturn=false
 const shortcut=()=>['macOS','iOS'].includes(platform.os)?'⌘ K':'Ctrl K'
 const ariaKeys=()=>shortcut().startsWith('⌘')?'Meta+k':'Control+k'
 function launcher(){
  return (globalThis.haosEN?"<button type=\"button\" class=\"quickLauncher\" onclick=\"quickActions.open()\" aria-label=\"Find an action\" aria-haspopup=\"dialog\" aria-keyshortcuts=\"":'<button type="button" class="quickLauncher" onclick="quickActions.open()" aria-label="Найти действие" aria-haspopup="dialog" aria-keyshortcuts="')+ariaKeys()+(globalThis.haosEN?"\" title=\"Find an action · ":'" title="Найти действие · ')+shortcut()+'">'+icon('search')+(globalThis.haosEN?"<span>Find an action</span><kbd>":'<span>Найти действие</span><kbd>')+shortcut()+'</kbd></button>'
 }
 function planButton(){
  return (globalThis.haosEN?"<button class=\"outline quickInPlan\" type=\"button\" title=\"Search Plan · ":'<button class="outline quickInPlan" type="button" title="Поиск в плане · ')+shortcut()+'" aria-keyshortcuts="'+ariaKeys()+'" aria-haspopup="dialog" onclick="quickActions.open()">'+icon('search')+(globalThis.haosEN?" Find</button>":' Найти</button>')
 }
 function focus(node,highlight=node){
  if(!node)return
  if(!node.matches('input,textarea,select,button,a[href],summary,[tabindex]'))node.tabIndex=-1
  node.focus({preventScroll:true})
  highlight.scrollIntoView({block:'nearest',inline:'nearest'})
  highlight.classList.add('quickTarget')
  node.addEventListener('blur',()=>highlight.classList.remove('quickTarget'),{once:true})
 }
 function visit(n,selector){
  if(page!==n)go(n,{localOnly:true})
  else $('aside').classList.remove('open')
  const target=(selector&&$(selector))||$('article h1')
  if(n===6&&typeof prefReveal==='function'){
   $('#settingsDesk')?.prefStop?.()
   prefReveal(target)
  }
  focus(target)
 }
 function shop(n){
  if(n!==3||page!==8||!$('.makerBox'))market.switchTo(n)
  else $('aside').classList.remove('open')
  focus(n===3&&$('.makerBox textarea')||$('.shopTabs [aria-current=page]')||$('article h1'))
 }
 const endName=path=>path.split(/[\\/]/).filter(Boolean).at(-1)||(globalThis.haosEN?"Folder":'Папка')
 const planRoot=()=>modal.open&&modal.querySelector('.routePlan,.reviewPlan:not(.largeChoice)')
 function commands(){
  const items=[],demo=platform.demo,mail=connectionInfo()
  const add=(glyph,title,sub,tags,run)=>items.push({glyph,title,sub,tags,run})
  if(typeof singularLive!=='undefined'&&singularLive.available())add('AudioLines','Singular Live',t('Explain, show or act in this window','Объяснить, показать или выполнить в этом окне'),'live лайв голос подсказка помощник help voice assistant',singularLive.open)
  if(!sorting&&pendingDraft()){
   const draft=sortPlan
   const valid=run=>()=>draft===sortPlan&&!sorting&&pendingDraft()?run():toast((globalThis.haosEN?"The plan has changed.":'План изменился. Откройте поиск заново.'))
   add('FolderOpen',draft.stats?(globalThis.haosEN?"Continue review":'Продолжить проверку'):(globalThis.haosEN?"Continue organizing":'Продолжить разбор'),
    endName(draft.root)+(draft.stats&&!draft.items.length?(globalThis.haosEN?" · Large files to review · ":' · Крупных для разбора ')+draft.book.availableLarge.length:
     (globalThis.haosEN?" · Selected ":' · Выбрано ')+selection().length+(globalThis.haosEN?" of ":' из ')+eligibleTotal(draft)),
    (globalThis.haosEN?"return draft resume folder review sorting files plan":'вернуться черновик план файлы папка возобновить сортировка продолжить'),valid(resumeDraft))
   if(!draft.stats){
    if(draft.advice)add('ListChecks',(globalThis.haosEN?"Sorting suggestions":'Предложения по сортировке'),(globalThis.haosEN?"Review suggestions · ":'Отметьте подходящие варианты · ')+draft.advice.rows.length,(globalThis.haosEN?"recommendations rules advice organize":'советы рекомендации codex ии правила'),valid(reviewAdvice))
    add('SlidersHorizontal',(globalThis.haosEN?"Plan filters":'Фильтры плана'),(globalThis.haosEN?"Types, size, dates and exceptions":'Типы, размер, даты и исключения'),(globalThis.haosEN?"filters dates size large empty skip exceptions sort files":'срок даты размер крупные большие пустые объем только пропустить кроме файлы фильтр сортировка'),valid(sortScope.edit))
   }
  }
  if(busy)add('Loader',(globalThis.haosEN?"Current request":'Текущий запрос'),demo?(globalThis.haosEN?"Preparing an example":'Готовится пример'):(globalThis.haosEN?"Waiting for a response":'Ожидаем ответ Codex'),(globalThis.haosEN?"status pending stop cancel":'статус ожидание остановить'),()=>busy?pending():visit(5))
  const maker=market.makerStatus()
  const openMaker=()=>add('WandSparkles',maker?(globalThis.haosEN?"Continue in AI builder":'Продолжить в мастере ИИ'):(globalThis.haosEN?"AI builder":'Мастер ИИ'),maker||(globalThis.haosEN?"Agent, plugin or automation":'Агент, плагин или автоматизация'),(globalThis.haosEN?"create agents plugins automations no code builder draft designer":'мастер ии создать создание агента агент плагин автоматизацию без кода программирования конструктор черновики maker'),()=>shop(3))
  const settings=()=>add('Settings2',prefDraft?(globalThis.haosEN?"Return to settings":'Вернуться к настройкам'):(globalThis.haosEN?"Settings":'Настройки'),prefDraft?(globalThis.haosEN?"Unsaved changes":'Есть несохранённые правки'):(globalThis.haosEN?"Profile, appearance and files":'Профиль, оформление и файлы'),(globalThis.haosEN?"settings preferences profile language theme appearance account privacy":'параметры настройка имя должность подпись тема светлая темная компактные заставка профиль настройки settings')+(prefDraft?(globalThis.haosEN?" Continue with the draft":' продолжить черновик'):''),()=>visit(6,'[data-pref-tab][aria-selected=true]'))
  if(maker)openMaker()
  if(prefDraft)settings()
  const draft=!!(query.trim()||attached.length||projectName)
  if(draft)add('MessageSquare',(globalThis.haosEN?"Return to draft":'Вернуться к запросу'),(globalThis.haosEN?"Draft · Attachments · ":'Черновик · Вложений ')+attached.length,(globalThis.haosEN?"home chat continue request text attachment draft":'главная чат продолжить запрос текст написать вложение черновик'),()=>visit(0,'#ask'))
  if(folder)add('FolderOpen',(globalThis.haosEN?"Current folder":'Текущая папка'),endName(folder.path)+' · '+folder.rows.length+(globalThis.haosEN?" items":' элементов'),(globalThis.haosEN?"my files current working folder view files":'мои файлы рабочая открытая папка поиск искать список открыть файл'),()=>visit(1,'#filter'))
  if(!sorting){
   if(pendingPlan()||folder&&fileSelection.count()){
    add('Folders',(globalThis.haosEN?"Move to one folder":'Собрать в одну папку'),(globalThis.haosEN?"Review the selection or plan first":'Из подборки или плана · Сначала сверка'),
     (globalThis.haosEN?"group merge collect move selected files project common folder":'собери объединить объединение проект в общую папку перенести отмеченные файлы из разных групп'),()=>projectFolder.start())
   }
   if(folder&&fileSelection.count()){
    const source=folder
    add('ListChecks',(globalThis.haosEN?"Organize selected":'Разобрать отмеченные'),endName(folder.path)+(globalThis.haosEN?" · Selected ":' · Отмечено ')+fileSelection.count(),
     (globalThis.haosEN?"selection selected files organize group":'выбор выбранные отметки отмеченные выделенные подборка файлы разбор сортировка'),()=>source===folder?fileSelection.review():toast((globalThis.haosEN?"The folder has changed. Repeat search.":'Папка изменилась. Повторите поиск.')))
   }
   if(typeof fileFinder!=='undefined')add('Search',(globalThis.haosEN?"Find files":'Найти файлы'),demo?(globalThis.haosEN?"Search the sample folder":'Поиск в учебной папке'):(globalThis.haosEN?"By name, type, size and date":'По имени, типу, размеру и дате'),
    (globalThis.haosEN?"find files downloads large video folder pdf filter documents size dates search":'поиск покажи искать найди файл файлы загрузки загрузках большие крупные папка видео фото документы pdf фильтры размер дата посмотреть search найти'),()=>fileFinder.start())
   add('Download',(globalThis.haosEN?"Organize downloads":'Разобрать загрузки'),demo?(globalThis.haosEN?"Sample files · Set filters":'Учебные файлы · Настроить фильтры'):(globalThis.haosEN?"Filter by type, size or date before review":'Типы, размер и даты перед просмотром плана'),
    (globalThis.haosEN?"sort organize downloads folder clean files size large":'разбери разбор размер крупные объем распредели разложить разложи разобрать упорядочить порядок отсортировать сортировать сортировка папку файлы загрузки загрузок downloads sort'),()=>sortScope.start('downloads'))
   add('FolderTree',(globalThis.haosEN?"Organize folder":'Разобрать папку'),folder?(globalThis.haosEN?"Choose the current folder or another one":'Выбрать текущую или другую папку'):(globalThis.haosEN?"Choose a folder and set filters":'Выбрать папку и настроить фильтры'),
    (globalThis.haosEN?"organize sort size large files current folder filters":'разбери разбор размер крупные объем разложить разложи упорядочить порядок отсортировать сортировать сортировка фильтр файлы папки текущая folder sort'),()=>sortScope.start(folder?'current':'choose'))
   if(!demo)add('Files',(globalThis.haosEN?"Find duplicates and large files":'Найти дубликаты и крупные файлы'),(globalThis.haosEN?"Duplicates, large files and old temporary files":'Точные копии, крупные и старые временные файлы'),
    (globalThis.haosEN?"check duplicates copies storage space clean junk large old temporary files":'найти проверь проверить дубликаты копии мусор очистить почистить уборка место размер большие крупные старые временные ненужные файлы папки загрузки загрузок duplicates'),()=>reviewFolder())
  }
  if(localApps()){
   add('Bookmark',t('Saved tabs','Сохранённые вкладки'),t('Bookmarks by browser profile','Закладки по профилям браузера'),
    'tabs bookmarks profiles websites browser links вкладка вкладки закладка закладки профили браузер сайты ссылки',()=>appCentre.navigate(3))
   add('LayoutGrid',t('App library','Библиотека приложений'),t('Installed and pinned apps','Установленные и закреплённые'),
    'applications apps library programs software pinned приложения программы избранное закрепленные',()=>appCentre.navigate(0))
   add('Layers3',t('Workspaces','Рабочие пространства'),t('Apps, tabs and layout','Приложения, вкладки и окна'),'workspace desktop рабочие пространства набор окон раскладка',()=>appCentre.navigate(4))
   add('PanelsTopLeft',t('Open windows','Открытые окна'),t('Switch or minimize windows','Переключить или свернуть окно'),
    'multiview overview мультиокно running apps window windows minimize открытые окна окно свернуть развернуть переключить',()=>appCentre.navigate(1))
   if(typeof linkDesk!=='undefined')add('Link',t('Review a link','Проверить ссылку'),t('Singular Guard · Remove tags or show QR','Singular Guard · Убрать метки или показать QR'),t('check URL clean website tracking private share qr link to phone','проверь сайт адрес очистить ссылку убрать метки приватность отправить фишинг QR показать ссылку на телефон'),()=>linkDesk.open())
   add('ShieldCheck','Singular Guard',t('Security checks','Проверки безопасности'),
    'guard protection check security scam phishing защита безопасность фишинг скам вирусы',()=>appCentre.navigate(2))
  }
  add('History',(globalThis.haosEN?"History & undo":'История и откат'),lastMove?(globalThis.haosEN?"Last operation · ":'Последняя операция · ')+lastMove.count+(globalThis.haosEN?" files":' файлов'):(globalThis.haosEN?"File moves in My Files":'К журналу перемещений в «Моих файлах»'),
   (globalThis.haosEN?"restore undo rollback reverse moves files history log":'перемещения разбор вернуть отменить восстановить откатить файлы журнал история сортировка undo history'),()=>visit(1,'#moveHistoryLink'))
  add('CalendarClock',(globalThis.haosEN?"Create schedule":'Создать расписание'),demo?(globalThis.haosEN?"Try a sample rule":'Демонстрация правила'):(globalThis.haosEN?"Set up and test a rule":'Параметры и пробный запуск'),
   (globalThis.haosEN?"downloads files folder daily evening night automatic automation schedule timer task rule":'разбирай разбирать папку файлы загрузки загрузок каждый день ежедневно вечером вечер ночью автоматически автоматизация расписание создай таймер задача новое правило schedule'),()=>schedules.setup())
  add('Calendar',(globalThis.haosEN?"My schedules":'Мои расписания'),(globalThis.haosEN?"Scheduled tasks in My Files":'К списку задач в «Моих файлах»'),
   (globalThis.haosEN?"schedule automation tasks background pause resume":'расписание автоматизации пауза фон задачи запланированные расписания schedule'),()=>visit(1,'#scheduleLink'))
  if(!draft)add('MessageSquare',(globalThis.haosEN?"New request":'Написать запрос'),demo?(globalThis.haosEN?"Home · Sample response":'Главная · Учебный ответ'):(globalThis.haosEN?"Home · Request and attachments":'Главная · Запрос и вложения'),(globalThis.haosEN?"home message ask question help codex prompt chat AI":'главная чат сообщение задать вопрос помощь ии codex промпт chat'),()=>visit(0,'#ask'))
  add('FolderClosed',demo?(globalThis.haosEN?"My files":'Мои файлы'):folder?(globalThis.haosEN?"Select another folder":'Выбрать другую папку'):(globalThis.haosEN?"My files":'Мои файлы'),demo?(globalThis.haosEN?"Sample folder":'Учебная папка'):(globalThis.haosEN?"Choose a folder on this PC":'К выбору папки на ПК'),
   (globalThis.haosEN?"select browse change my files attach file folder":'выбрать сменить мои файлы открыть прикрепить документ вложение добавить файл папка проводник files folder'),()=>visit(1,'#pickFolderLink'))
  add('Route',(globalThis.haosEN?"Choose a model":'Выбрать модель'),modes[state.mode]+(demo?(globalThis.haosEN?" · Demo":' · Демо'):''),(globalThis.haosEN?"change automatic model selection gpt chatgpt codex AI local":'ии модель выбор сменить поменять автовыбор нейросеть gpt chatgpt codex ai'),models)
  if(historyItems.length){
   const latest=historyItems[0]
   add('MessagesSquare',(globalThis.haosEN?"Last reply":'Последний ответ'),latest.time+(globalThis.haosEN?" · This session":' · Этот сеанс'),(globalThis.haosEN?"codex chat request history replies responses":'кодекс чат история запросы ответы codex'),()=>historyItems.includes(latest)?showReply(historyItems.indexOf(latest)):visit(5))
  }
  add('ListChecks',(globalThis.haosEN?"My requests":'Мои запросы'),(globalThis.haosEN?"Response history · ":'История ответов · ')+historyItems.length,(globalThis.haosEN?"Response history chats codex task mail requests":'история ответов чат codex задачи переписка requests'),()=>visit(5))
  if(!demo)add('ShieldCheck',(globalThis.haosEN?"Codex runs":'Запуски Codex'),(globalThis.haosEN?"Data shared in this session":'Какие данные передавались в этом сеансе'),(globalThis.haosEN?"security privacy requests":'конфиденциальность безопасность данные запросы журнал отправки ии приватность'),()=>codexSession.show())
  add('Mail',(globalThis.haosEN?"Mail and drafts":'Почта и черновики'),demo?(globalThis.haosEN?"In this browser":'Демо · В этом браузере'):mail.hint,(globalThis.haosEN?"email inbox draft mail mailbox":'почта письма черновик email почтовый ящик mail')+(mail.available?(globalThis.haosEN?" gmail incoming":' gmail входящие'):''),()=>visit(4,mail.gmail?'#gmailLink':null))
  add('PenLine',(globalThis.haosEN?"Compose email":'Написать письмо'),state.signature?(globalThis.haosEN?"New draft with your signature":'Новый черновик с вашей подписью'):(globalThis.haosEN?"Blank draft":'Пустой черновик'),(globalThis.haosEN?"Create a new letter to write draft email mail":'почта создать письмо новое написать составить draft email mail'),()=>{compose(-1,'');$('#to').focus()})
  if(mail.available)add('Link',(globalThis.haosEN?"Singular ID and Gmail":'Singular ID и Gmail'),mail.hint,(globalThis.haosEN?"connect sign in account link Google Gmail":'аккаунт войти вход подключить настроить профиль привязать google gmail почта код'),()=>visit(6,'#connections'))
  if(!demo&&typeof fixDesk!=='undefined'&&fixDesk.available())add('Keyboard',fixDesk.title(),t('Keyboard layout, line breaks and spaces','Раскладка, переносы строк и пробелы'),'wrong layout paste clean pdf keyboard текст раскладка исправить опечатки переносы пробелы клавиатура',()=>fixDesk.open())
  if(!demo&&typeof rosterEntry!=='undefined'&&rosterEntry.available())add('ListChecks',rosterEntry.title(),t('Missing entries, matches and repeats','Пропуски, совпадения и повторы'),'compare lists who replied names guests missing matches duplicate список списки сверить кого не хватает гости кто не ответил повторы',()=>rosterEntry.open())
  if(!demo&&typeof basketEntry!=='undefined'&&basketEntry.available())add('Scale',basketEntry.title(),t('Unit prices and the cheapest mix','Цена за единицу и минимум на кассе'),'pack compare prices grocery unit best value shopping weight сравнить цены дешевле покупки что выгоднее упаковки килограмм кг цена за единицу продукты',()=>basketEntry.open())
  if(!demo&&typeof showEntry!=='undefined'&&showEntry.available())add('ScanLine',showEntry.title(),t('Show a few words for 30 seconds','Показать одну фразу на 30 секунд'),t('large text sign meeting board screen','табло крупный текст большие буквы показать встречаю табличка'),()=>showEntry.open())
  if(!demo&&typeof helpDesk!=='undefined'&&helpDesk.available())add('LifeBuoy',helpDesk.title(),t('Prepare a support request locally','Составить сообщение в поддержку на устройстве'),t('help support request problem bug crash error report troubleshooting','сбой помощь поддержка ошибка баг техподдержка описать проблему сообщить о неполадке'),()=>helpDesk.open())
  if(!demo&&typeof meetDesk!=='undefined'&&meetDesk.available())add('Globe',meetDesk.title(),t('Compare time zones','Сравнить часовые пояса'),t('meeting planner call cities times world clocks','найти время встречи звонок созвон время часовые пояса города время созвона часы'),()=>meetDesk.open())
  if(!demo&&typeof reminderDesk!=='undefined'&&reminderDesk.available())add('Bell',t('Reminders','Напоминания'),t('On this PC','На этом ПК'),t('remind me later alarm clock time','напомни отложить время будильник колокольчик'),()=>reminderDesk.open())
  if(!demo&&typeof packet!=='undefined'){
   add('ListChecks',t('Before sending','Перед отправкой'),t('Check a set of files on this device','Сверить документы и вложения на ПК'),
    t('attachment checklist missing documents duplicates file names','проверить вложения чек лист список комплект документов дубликаты файлы'),()=>{packet.open();focus($('#pkPick'))})
   if(typeof mailDesk!=='undefined')add('Mail',mailDesk.title(),t('Choose which documents to add','Выбрать документы для сверки'),
    t('attachment list email request what should i attach','что нужно приложить из письма что забыли вложения'),()=>packet.fromMessage())
   if(typeof formDesk!=='undefined')add('ListChecks',formDesk.title(),t("Why won’t a site accept my file?","Почему сайт не принимает файл?"),
    t('file documents website upload requirements format extension size limits rejected','сайт не принимает загрузка документы форма условия ограничение размер лимит формат расширение файла'),()=>packet.requestRules())
   if(typeof maskEditor!=='undefined'&&maskEditor.available()){
    add('ShieldCheck',t('Hide details on a screenshot','Скрыть личное на снимке'),t('Cover private areas and save a new PNG','Закрыть данные и сохранить новую копию PNG'),
     t('redact cover mask picture private photo screenshots jpeg hide email','скриншот скриншоте фото замазать закрыть замаскировать спрятать личные данные снимок номер баланс jpeg'),()=>{packet.open();focus($('#pkMask'))})
   }
   if(typeof privateDesk!=='undefined'&&privateDesk.available()){
    add('EyeOff',privateDesk.title(),t('Mask contact details before sharing a message','Заменить контакты перед отправкой сообщения'),
     t('redact hide text message email privacy address number remove personal data','скрыть обезличить личные данные текст переписка сообщение почта телефон контакты отправка'),()=>privateDesk.open())
   }
  }
  if(!demo&&typeof changeDesk!=='undefined'&&changeDesk.available()){
   add('GitCompare',changeDesk.title(),t('See which prices, dates and words changed','Что изменилось в суммах, датах и словах'),
    t('compare text contract changes two versions difference numbers','сравнить два текста договор изменения правки что изменилось отличия разница сумма цифры'),()=>changeDesk.open())
  }
  if(!demo&&typeof draftShelf!=='undefined'&&draftShelf.available()){
   add('Bookmark',t('Saved request drafts','Черновики запросов'),t('Resume a prompt on this device','Продолжить отложенный запрос на ПК'),
    t('save restore resume idea bookmark unsent draft prompt','отложить мысль неотправленный запрос закладки черновик'),()=>{visit(0,'#ask');draftShelf.open()})
  }
  if(!prefDraft)settings()
  if(!demo&&platform.os==='Windows'&&platform.bridge?.login)add('Power',(globalThis.haosEN?"Start with Windows":'Автозапуск с Windows'),(globalThis.haosEN?"Windows sign-in · Settings":'При входе в Windows · Настройки'),(globalThis.haosEN?"start automatically autostart startup windows tray":'автоматический запуск автозагрузка автозапуск виндовс трей windows'),()=>visit(6,'#startupPref'))
  add('Layers',(globalThis.haosEN?"Projects":'Проекты'),(globalThis.haosEN?"On this device · ":'На этом устройстве · ')+(typeof projectNames==='function'?projectNames():state.projects).length,(globalThis.haosEN?"my draft projects list of projects":'мои проект проекты список projects'),()=>visit(2))
  add('Plus',(globalThis.haosEN?"New project":'Новый проект'),(globalThis.haosEN?"Enter name":'Указать название'),(globalThis.haosEN?"Create a project to add project":'создать проект добавить project'),newProject)
  add('Bot',(globalThis.haosEN?"Agents":'Агенты'),(globalThis.haosEN?"Assistant roles and tools":'Роли помощника и инструменты'),(globalThis.haosEN?"My assistant assistants and pick out an agent":'мои помощники ассистент ии выбрать агента agents'),()=>visit(3))
  if(!maker)openMaker()
  add('Store',(globalThis.haosEN?"Marketplace":'Маркетплейс'),(globalThis.haosEN?"Demo · Catalogue of tools":'Демо · Каталог инструментов'),(globalThis.haosEN?"Catalog Marketing toolbox agents of market store automation":'магазин каталог маркет инструменты агенты плагины автоматизации market store'),()=>shop(0))
  add('Library',(globalThis.haosEN?"My library":'Моя библиотека'),(globalThis.haosEN?"Demo · My tools":'Демо · Мои инструменты'),(globalThis.haosEN?"plugins agents purchases library tools":'агенты плагины купленные покупки библиотека инструменты library'),()=>shop(1))
  add('PanelsTopLeft',(globalThis.haosEN?"Creator studio":'Студия автора'),(globalThis.haosEN?"Demo · Sales and publications":'Демо · Продажи и публикации'),(globalThis.haosEN?"Marketplace sale of proceeds published by author":'маркетплейс продажа выручка опубликовать публикация автор'),()=>shop(2))
  add('Subscription',globalThis.haosEN?'Subscription':'Подписка','Singular AI','billing plan limits подписка оплата лимиты',()=>visit(7))
  if(!demo&&typeof studios!=='undefined'&&studios.ready()){
   const symbols=['Gamepad2','Images','Globe','Mail','FilePenLine','GraduationCap','Clapperboard']
   const words=['игра игры game','фотоальбом album','сайт website','почта письмо email','редактирование текст edit','учеба решение математика задача проверка study homework solve','блогер контент пост ролик фото видео аналитика blogger video content']
   studios.roles().forEach(([,name,desc],i)=>add(symbols[i],name,desc,words[i],()=>start(i)))
  }
  if(!demo&&typeof resumeDesk!=='undefined')add('History',t('Pick up where you left off','Продолжить работу'),t('Open tasks and saved drafts','Текущие дела и черновики'),
   t('resume unfinished tasks where did I leave off','где на чём чем я остановился остановилась отложенные незавершённые незавершенные дела задачи вернуться'),()=>resumeDesk.open())
  // These are destinations only. Diary contents stay inside the isolated vault.
  if(!demo&&typeof withApps!=='undefined'&&withApps){
   if(typeof openInner==='function'){
    const privatePage=(glyph,en,ru,tags,id)=>add(glyph,t(en,ru),t('Personal Journal · On this device','Личный дневник · На этом устройстве'),tags,()=>openInner(id))
    privatePage('BookOpen','Personal Journal','Личный дневник','singular inner иннер фраза дня записать journal private diary daily quote','journal')
    privatePage('Orbit','Birth chart','Натальная карта','astrology natal chart birth chart horoscope звездочет гороскоп карта рождения натальную карту рассчитать построить планеты асцендент','stars')
    privatePage('Quote','Aphorisms','Афоризмы','png cards quote aphorisms карточки фраз афоризмов картинки цитат','cards')
    privatePage('Moon','Moon this week','Луна на неделю','лунный календарь фазы луны луна сегодня неделя полнолуние новолуние moon phases lunar calendar week','moon')
    privatePage('Star','Favorite quotes','Избранные афоризмы','favorite quotes favourites starred quotes избранные цитаты фразы любимые афоризмы','favourites')
    privatePage('Bookmark','Quotes and entries','Цитаты и записи','quote archive entries дневник архив фраз заметок цитат','archive')
    privatePage('Book','My book','Моя книга','life book print selected phrases книга дневника напечатать печать','book')
    privatePage('MessagesSquare','Self-reflection','Беседа с собой','inner reflection chat diary поговорить мысли','talk')
   }
   if(typeof Today!=='undefined'){
    add('Sunrise',t('Today','Сегодня'),t('Priorities for the day','Что требует внимания'),'today сегодня сводка утро утренняя обзор daily briefing',()=>Today.open())
    add('Workflow',t('Automations','Автоматизации'),t('Review local rules','Правила на этом компьютере'),'automation automations rules правила автоматизация сценарии',()=>Today.open('rules'))
    add('Plane',t('Flights','Авиабилеты'),t('Compare travel dates','Выбрать дни поездки'),'travel flights tickets билеты перелеты перелёты рейсы путешествия',()=>Today.open('travel'))
   }
   if(typeof BusinessHub!=='undefined')add('Wallet',t('Money','Деньги'),t('Cash flow and bank statements','Выписки и движение денег'),'финансы счета расходы доходы деньги выписка cashflow bank money',()=>BusinessHub.open('bank'))
   if(typeof BusinessHub!=='undefined')add('BriefcaseBusiness','Singular Business',t('Companies and contracts','Организации и договоры'),'business организации договоры бизнес контракты реквизиты companies contracts',()=>BusinessHub.open())
   if(typeof Pulse!=='undefined')add('Newspaper','Singular Pulse',t('News by topic','Новости по темам'),'pulse news feed пульс новости лента источники',()=>Pulse.open())
   if(typeof singularPDF!=='undefined')add('FilePenLine','Singular PDF',t('Edit a document','Изменить документ'),'pdf editor edit sign text редактор пдф изменить текст подписать',()=>singularPDF.open())
   if(typeof pdfDesk!=='undefined')add('Files',t('PDF pages','Страницы PDF'),t('Merge or reorder pages','Объединить или изменить порядок'),'pdf pages merge combine порядок страниц склеить объединить пдф',()=>pdfDesk.open())
   if(typeof singularID!=='undefined')add('MonitorSmartphone','Singular ID',t('Your account and devices','Аккаунт и устройства'),'singular id account devices профиль вход аккаунт устройства синхронизация',()=>singularID.open())
   if(typeof continuity!=='undefined')add('Layers','Singular Continuity',t('Continue across devices','Продолжить на другом устройстве'),'continuity sync синхронизация передать проект история агентов',()=>continuity.open())
  }
  if(typeof prefFinder!=='undefined'){
   for(const r of prefFinder.rows()){
    if(['loginChoice','connections','fileHistory','schedule','help'].includes(r.id))continue
    if(r.id==='version'&&(typeof betaUpdates==='undefined'||!betaUpdates.settings()))continue
    items.push({...r,prefOnly:true,run:()=>prefFinder.visit(r)})
   }
  }
  return items
 }
 function fromFolder(source){
  return source.rows.map((entry,i)=>({
   title:entry.name,sub:entry.dir?(globalThis.haosEN?"Folder":'Папка'):fileSelection.has(entry)?(globalThis.haosEN?"Selected file":'Файл · Отмечен'):(globalThis.haosEN?"File":'Файл'),tags:'',glyph:entry.dir?'Folder':'File',
   run(){
    if(folder!==source||source.rows[i]!==entry)return toast((globalThis.haosEN?"The folder has changed. Repeat search.":'Папка изменилась. Повторите поиск.'))
    if(page!==1)go(1)
    $('aside').classList.remove('open')
    // Only the exact result, with a way back to the previous filter.
    showFileRow(i)
    focus($('#entries [data-entry="'+i+'"]')||$('#filter'))
   }
  }))
 }
 function fromPlan(plan,root){
  return plan.items.map((t,i)=>{
   const flag=t.protected?'keep':t.scopeReason?'out':selectedForSort(t)?'on':'off'
   const why=plan.stats?reviewDesk.reason(plan,t):t.manual?(globalThis.haosEN?"Manually":'Вручную'):t.reason||t.basis||''
   const sub=flag==='keep'?why:flag==='out'?(globalThis.haosEN?"Outside the plan · ":'Вне плана · ')+t.scopeReason:
    (flag==='on'?(globalThis.haosEN?"Selected":'Выбрано'):(globalThis.haosEN?"Unselected":'Без отметки'))+' → '+t.group+(why?' · '+why:'')
   return {
    flag,title:t.name,sub:sub+(flag!=='out'&&Number.isSafeInteger(t.size)?' · '+fileVolume.display(t.size,plan.scope):''),tags:flag==='out'?t.scopeReason:[t.group,why].join(' '),
    glyph:flag==='keep'?'ShieldCheck':flag==='out'?'FilterX':flag==='on'?'CheckSquare':'Square',
    run(){
     if(sorting||sortPlan!==plan||plan.items[i]!==t||root&&root!==planRoot())return toast((globalThis.haosEN?"The plan has changed.":'План изменился. Повторите поиск.'))
     if(!root)resumeDraft()
     const control=planBrowser.reveal(plan,i)
     if(!control)return toast((globalThis.haosEN?"Position no longer available.":'Позиция больше не доступна.'))
     const details=control.closest('details')
     if(details)details.open=true
     focus(control,control.closest('.sortItem')||control)
    }
   }
  })
 }
 const sections=[
  {id:'action',name:(globalThis.haosEN?"Actions":'Действия'),prefix:'',hint:(globalThis.haosEN?"Action or section":'Действие или раздел'),empty:(globalThis.haosEN?"Try “organize downloads”, “mail” or “undo”.":'Попробуйте «разобрать загрузки», «почта» или «откат».')},
  {id:'tabs',name:t('Tabs','Вкладки'),prefix:'>',hint:t('Site, profile or folder','Сайт, профиль или папка'),empty:t('Try a different site or profile name.','Попробуйте другое имя сайта или профиля.')},
  {id:'folder',name:(globalThis.haosEN?"In folder":'В папке'),prefix:'@',hint:(globalThis.haosEN?"File name, folder or extension":'Имя файла, папки или расширение'),empty:(globalThis.haosEN?"Search covers the open folder only.":'Поиск только в открытой папке, без подпапок.')},
  {id:'plan',name:(globalThis.haosEN?"In plan":'В плане'),prefix:'#',hint:(globalThis.haosEN?"Name, destination folder or reason":'Имя, папка назначения или причина'),empty:(globalThis.haosEN?"Try another name or part of the folder name.":'Попробуйте другое имя или часть названия папки.')}
 ]
 const flags=[['all',(globalThis.haosEN?"All":'Все')],['on',(globalThis.haosEN?"Selected":'Выбраны')],['off',(globalThis.haosEN?"Unselected":'Без отметки')],['out',(globalThis.haosEN?"Outside the plan":'Вне плана')],['keep',(globalThis.haosEN?"Keep here":'Оставить здесь')]]
 const safe=s=>esc(String(s).replace(/[\u202a-\u202e\u2066-\u2069]/g,'\ufffd'))
 // Cache static artwork only. Rows and search terms die with the dialog.
 const artwork=new Map()
 function picture(glyph){
  if(!artwork.has(glyph)){
   const data=lucide.icons[glyph]||lucide.icons.Circle
   artwork.set(glyph,lucide.createElement(data).outerHTML)
  }
  return artwork.get(glyph)
 }
 function fitKeyboard(){
  const vv=window.visualViewport
  if(!current||!vv)return
  const {box}=current
  // On phones a software keyboard can cover the layout viewport. Preserve pinch zoom.
  const covered=vv.scale===1&&innerHeight-vv.height>110
  box.style.maxHeight=covered?Math.max(90,Math.floor(vv.height)-16)+'px':''
  box.style.marginTop=covered?Math.round(vv.offsetTop+8)+'px':''
  box.classList.toggle('quickCovered',covered)
 }
 function open(){
  if(current){current.input.select();return}
  const root=planRoot()
  if(modal.open&&(!root||sorting||!pendingDraft()||!sortPlan.items.length))return
  globalThis.HaosSurface?.closeMenu?.()
  const source=folder,plan=!sorting&&pendingDraft()&&sortPlan.items.length?sortPlan:null
  const available=sections.filter(s=>s.id==='plan'?plan:!root&&(s.id==='tabs'?localApps():s.id==='action'||source))
  const active=document.activeElement||document.body
  const back={active,id:active.id,start:active.selectionStart,end:active.selectionEnd,direction:active.selectionDirection,
   x:scrollX,y:scrollY,top:active.scrollTop,left:active.scrollLeft}
  const box=document.createElement('dialog')
  box.id='actionPalette'
  box.setAttribute('aria-label',root?(globalThis.haosEN?"Search Plan":'Поиск в плане'):(globalThis.haosEN?"Quick Search":'Быстрый поиск'))
  box.innerHTML=`<div class="quickField"><span aria-hidden="true">${picture('Search')}${(globalThis.haosEN?"</span>\n   <input id=\"quickQuery\" type=\"text\" role=\"combobox\" aria-expanded=\"true\" aria-autocomplete=\"list\" aria-controls=\"quickResults\" aria-describedby=\"quickNote quickHint\" autocomplete=\"off\" spellcheck=\"false\" autocapitalize=\"off\" autocorrect=\"off\" inputmode=\"search\" enterkeyhint=\"go\" maxlength=\"260\" autofocus>\n   <button type=\"button\" class=\"quickExit\" aria-label=\"Close Search\" title=\"Close Search - Esc\">":"</span>\n   <input id=\"quickQuery\" type=\"text\" role=\"combobox\" aria-expanded=\"true\" aria-autocomplete=\"list\" aria-controls=\"quickResults\" aria-describedby=\"quickNote quickHint\" autocomplete=\"off\" spellcheck=\"false\" autocapitalize=\"off\" autocorrect=\"off\" inputmode=\"search\" enterkeyhint=\"go\" maxlength=\"260\" autofocus>\n   <button type=\"button\" class=\"quickExit\" aria-label=\"Закрыть поиск\" title=\"Закрыть поиск · Esc\">")}${picture('X')}${(globalThis.haosEN?"</button></div>\n   <div class=\"quickHead\">\n    <div class=\"quickTabs\" role=\"group\" aria-label=\"Where to look\">":"</button></div>\n   <div class=\"quickHead\">\n    <div class=\"quickTabs\" role=\"group\" aria-label=\"Где искать\">")}${available.map(s=>`<button type="button" data-scope="${s.id}" ${s.prefix&&!root?(globalThis.haosEN?"title=\"Start the row with ":'title="Начните строку с ')+s.prefix+'"':''}>${s.name}${s.prefix&&!root?'<kbd aria-hidden="true">'+s.prefix+'</kbd>':''}</button>`).join('')}${(globalThis.haosEN?"</div>\n    <div class=\"quickPages\"><button type=\"button\" id=\"quickPrev\" aria-label=\"Previous results\" title=\"Page Up\">":"</div>\n    <div class=\"quickPages\"><button type=\"button\" id=\"quickPrev\" aria-label=\"Предыдущие результаты\" title=\"Page Up\">")}${picture('ChevronLeft')}${(globalThis.haosEN?"</button>\n     <span role=\"status\" id=\"quickCount\" aria-atomic=\"true\"></span>\n     <button type=\"button\" id=\"quickNext\" aria-label=\"More results\" title=\"Page Down\">":"</button>\n     <span role=\"status\" id=\"quickCount\" aria-atomic=\"true\"></span>\n     <button type=\"button\" id=\"quickNext\" aria-label=\"Ещё результаты\" title=\"Page Down\">")}${picture('ChevronRight')}${(globalThis.haosEN?"</button></div>\n   </div>\n   <div id=\"quickFlags\" role=\"group\" aria-label=\"Choice in the plan\" hidden></div>\n   <div id=\"quickHint\" aria-live=\"polite\" hidden></div>\n   <div id=\"quickResults\" role=\"listbox\" aria-label=\"Results\"></div>\n   <div id=\"quickEmpty\" hidden><b>No matches</b><small role=\"status\"></small><div><button type=\"button\" id=\"quickToFiles\" hidden>To my files</button><button type=\"button\" id=\"quickReset\">Reset Search</button></div></div>\n   <div class=\"quickFoot\"><span id=\"quickNote\"></span><span class=\"quickKeys\"><kbd>↑</kbd><kbd>↓</kbd> Selection <kbd>↵</kbd> Go</span></div>":"</button></div>\n   </div>\n   <div id=\"quickFlags\" role=\"group\" aria-label=\"Выбор в плане\" hidden></div>\n   <div id=\"quickHint\" aria-live=\"polite\" hidden></div>\n   <div id=\"quickResults\" role=\"listbox\" aria-label=\"Результаты\"></div>\n   <div id=\"quickEmpty\" hidden><b>Совпадений нет</b><small role=\"status\"></small><div><button type=\"button\" id=\"quickToFiles\" hidden>К моим файлам</button><button type=\"button\" id=\"quickReset\">Сбросить поиск</button></div></div>\n   <div class=\"quickFoot\"><span id=\"quickNote\"></span><span class=\"quickKeys\"><kbd>↑</kbd><kbd>↓</kbd> Выбор <kbd>↵</kbd> Перейти</span></div>")}`
  const input=box.querySelector('input')
  const clear=document.createElement('button')
  clear.type='button';clear.id='quickClear'
  clear.title=globalThis.haosEN?'Clear query':'Очистить запрос'
  clear.setAttribute('aria-label',clear.title)
  clear.innerHTML=picture('Delete')
  clear.disabled=true
  input.after(clear)
  document.body.append(box)
  const data={root,source,plan,box,back,input,available,section:null,flag:'all',indexed:{},hits:[],at:-1,offset:0}
  current=data
  box.oncancel=e=>{e.preventDefault();dismiss()}
  box.onclose=()=>{if(current===data)dismiss()}
  box.onclick=e=>{
   if(e.target===box){
    const r=box.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss()
    return
   }
   const t=e.target.closest('button,[role="option"]')
   if(!t||t.hidden)return
   if(t.id==='quickClear'){
    input.value='';data.flag='all';refresh(data);input.focus({preventScroll:true})
   }
   else if(t.dataset.scope){
    if(t.dataset.scope===data.section.id)input.focus({preventScroll:true})
    else change(data,available.find(s=>s.id===t.dataset.scope))
   }
   else if(t.dataset.flag){data.flag=t.dataset.flag;refresh(data);input.focus()}
   else if(t.dataset.hit)pick(data,Number(t.dataset.hit))
   else if(t.id==='quickPrev'||t.id==='quickNext'){shift(data,t.id==='quickNext'?1:-1);input.focus()}
   else if(!data.root&&t.id==='quickToFiles'){dismiss(false);visit(1,'#pickFolderLink')}
   else if(t.id==='quickReset'){
    if(data.section.id==='tabs'&&data.tabsState==='error'){data.tabsState='';loadTabs(data);refresh(data);input.focus();return}
    if(data.section.id==='tabs'&&data.tabsState!=='ready'){if(data.tabsState!=='loading'){dismiss(false);appCentre.navigate(3)}return}
    input.value='';data.flag='all';refresh(data);input.focus()
   }
   else if(t.matches('.quickExit'))dismiss()
  }
  const update=()=>{
   if(current!==data)return
   const text=input.value.trimStart()
   const prefix=!root&&data.section.id==='action'&&available.find(s=>s.prefix&&text.startsWith(s.prefix))
   if(prefix){input.value=text.slice(1);change(data,prefix)}
   else refresh(data)
  }
  input.oninput=e=>{if(!e.isComposing)update()}
  input.oncompositionend=update
  input.onkeydown=e=>keys(data,e)
  box.showModal()
  change(data,available[0])
  window.visualViewport?.addEventListener('resize',fitKeyboard)
  window.visualViewport?.addEventListener('scroll',fitKeyboard)
  fitKeyboard()
 }
 async function loadTabs(d){
  if(d.tabsState)return
  const request=Symbol('tab-search')
  d.tabRequest=request
  const active=()=>current===d&&d.indexed&&d.section.id==='tabs'&&d.tabRequest===request
  d.tabsState='loading'
  try{
   const model=await browserShelf.shortcuts()
   if(!active())return
   d.tabsState=model.rows.length?'ready':model.unavailable?'unavailable':model.configured?'empty':'setup'
   d.indexed.tabs=actionSearch.index(model.rows,false)
  }catch{
   if(!active())return
   d.tabsState='error'
  }
  if(active())refresh(d)
 }
 function tabMessage(state){
  if(state==='loading')return t('Reading selected browser profiles…','Читаю выбранные профили браузера…')
  if(state==='error')return t('Could not load saved tabs.','Не удалось прочитать вкладки.')
  if(state==='unavailable')return t('Check your browser profiles in Tabs.','Проверьте доступность профилей во вкладках.')
  if(state==='setup')return t('Choose the browser profiles you want to search.','Выберите профили браузера для поиска.')
  return t('Save a bookmark or add a link in Tabs.','Сохраните закладку в браузере или добавьте ссылку во вкладках.')
 }
 function change(d,section){
  const {input,box}=d
  if(d.section?.id==='tabs'){
   // Do not reuse results after the user switches profiles, unlocks a
   // protected store or returns while an earlier request is still pending.
   d.tabRequest=null;d.tabsState='';delete d.indexed.tabs
   clearTimeout(d.iconDelay)
  }
  // Keep selection only for this palette's in-memory command/file lists.
  // Browser profiles are always fetched anew, never retained for return.
  if(!d.positions)d.positions=new Map()
  if(d.section && d.section.id!=='tabs'){
   d.positions.set(d.section.id,{query:d.renderedQuery,item:d.hits?.[d.at],flag:d.flag})
  }
  const saved=d.positions.get(section.id)
  const back=saved && saved.query===input.value ? saved : null
  d.section=section
  d.flag=back?.flag||'all'
  input.placeholder=section.hint
  input.setAttribute('aria-label',section.name+' · '+section.hint)
  for(const btn of box.querySelectorAll('[data-scope]'))btn.setAttribute('aria-pressed',String(btn.dataset.scope===section.id))
  if(!d.indexed[section.id]){
   const rows=section.id==='tabs'?[]:section.id==='action'?commands():section.id==='folder'?fromFolder(d.source):fromPlan(d.plan,d.root)
   d.indexed[section.id]=actionSearch.index(rows,section.id==='action')
  }
  if(section.id==='tabs')loadTabs(d)
  const note=$('#quickNote')
  const path=section.id==='folder'?d.source.path:section.id==='plan'?d.plan.root:''
  const explanation=section.id==='tabs'?t('Enter shows the card in HAOS','Enter покажет карточку в HAOS'):section.id==='folder'?(globalThis.haosEN?"Only names":'Только имена'):
   section.id==='plan'?(globalThis.haosEN?"Selections will be kept":'Отметки сохранятся'):platform.demo?(globalThis.haosEN?"Demo · Search on device":'Демо · Поиск на устройстве'):(globalThis.haosEN?"Local search · No AI requests":'Локально · Без отправки в ИИ')
  note.innerHTML=explanation+(path?' · <bdi>'+safe(endName(path))+'</bdi>':'')
  note.title=path
  refresh(d,back?.item)
  input.focus({preventScroll:true})
 }
 function refresh(d,restoreItem){
  d.renderedQuery=d.input.value
  d.box.querySelector('#quickClear').disabled=!d.input.value.length
  const id=d.section.id
  const matches=actionSearch.search(d.indexed[id],d.input.value,id==='action')
  const {corrected,unavailable,exclusion}=matches
  const items=id==='action'&&!d.input.value.trim()?matches.items.filter(row=>!row.prefOnly):matches.items
  const bar=$('#quickFlags')
  bar.hidden=id!=='plan'
  if(id==='plan'){
   const counts={all:items.length,on:0,off:0,out:0,keep:0}
   for(const item of items)counts[item.flag]++
   bar.innerHTML=flags.filter(([id])=>!['out','keep'].includes(id)||d.flag===id||counts[id]).map(([id,label])=>
    '<button type="button" data-flag="'+id+'" aria-pressed="'+(id===d.flag)+'">'+label+' · '+counts[id]+'</button>').join('')
  }
  d.hits=d.flag==='all'?items:items.filter(t=>t.flag===d.flag)
  // Interpret the whole phrase before dropping numeric terms. No filesystem access
  // until the user opens the suggestion and confirms the search scope.
  if(id==='action'&&!corrected&&!unavailable&&!exclusion&&typeof fileFinder!=='undefined'){
   const find=fileFinder.suggestion(d.input.value)
   if(find&&(!find.ambiguous||!d.hits.length))d.hits=[find,...d.hits.filter(item=>item.title!==(globalThis.haosEN?"Find files":'Найти файлы'))]
  }
  if(id==='action'&&!corrected&&!unavailable){
   // “Кто не ответил?” is a complete question. Only exact list requests can
   // match here. Do not offer general actions when a request has exclusions.
   const card=(typeof rosterEntry!=='undefined'&&rosterEntry.suggestion(d.input.value))||
    (!exclusion&&typeof basketEntry!=='undefined'&&basketEntry.suggestion(d.input.value))
   if(card)d.hits=[card,...d.hits.filter(item=>item.title!==card.title)]
  }
  if(id==='action'&&localApps()&&!corrected&&!unavailable&&!exclusion){
   const query=d.input.value.trim().match(/^(?:(?:find|show|open|найди|открой|покажи)\s+)?(?:tabs?|bookmarks?|вкладки|вкладку|закладки|закладку)\s+(.+)$/iu)?.[1]
   if(query)d.hits=[{glyph:'Bookmark',title:t('Search in tabs','Искать во вкладках'),sub:query,tabSearch:query},...d.hits]
  }
  const hint=$('#quickHint')
  hint.hidden=!corrected
  hint.textContent=corrected?(globalThis.haosEN?"Keyboard layout · ":'Другая раскладка · ')+corrected:''
  const empty=$('#quickEmpty')
  empty.hidden=!!d.hits.length
  if(!empty.hidden){
   $('#quickToFiles').hidden=!unavailable
   const special=id==='tabs'&&d.tabsState!=='ready'
   empty.querySelector('b').textContent=special?t('Saved tabs','Сохранённые вкладки'):t('No matches','Ничего не найдено')
   const reset=$('#quickReset')
   reset.hidden=special&&d.tabsState==='loading'
   reset.textContent=special?d.tabsState==='error'?t('Retry','Повторить'):t('Go to Tabs','К вкладкам'):t('Clear search','Сбросить поиск')
   const message=special?tabMessage(d.tabsState):id==='folder'&&!d.source.rows.length?(globalThis.haosEN?"There are no accessible elements in the open folder.":'В открытой папке нет доступных элементов.'):
    unavailable==='@'?(globalThis.haosEN?"Open a folder in My Files first.":'Сначала откройте папку в «Моих файлах».'):
    unavailable==='#'?(globalThis.haosEN?"Plan search is available during folder review or testing.":'Поиск по плану доступен во время разбора или проверки папки.'):
    exclusion?(globalThis.haosEN?"Enter a single action.":'Укажите только нужное действие. Например, «проверить папку».'):
    items.length?(globalThis.haosEN?"Select \"All\" to see the other matches.":'Выберите «Все», чтобы увидеть остальные совпадения.'):d.section.empty
   empty.querySelector('small').textContent=message
  }
  draw(d,restoreItem?Math.max(0,d.hits.indexOf(restoreItem)):0)
 }
 function draw(d,at){
  const count=d.hits.length
  d.box.classList.toggle('quickShort',count<=6)
  d.offset=Math.floor(at/pageSize)*pageSize
  const end=Math.min(d.offset+pageSize,count)
  const pages=count>pageSize
  $('#quickPrev').hidden=$('#quickNext').hidden=!pages
  $('#quickPrev').disabled=!d.offset
  $('#quickNext').disabled=end>=count
  const counter=$('#quickCount')
  counter.textContent=(pages?(d.offset+1)+'–'+end+' / ':(globalThis.haosEN?"Found · ":'Найдено · '))+count
  counter.setAttribute('aria-label',(globalThis.haosEN?"Found ":'Найдено ')+count+(pages?(globalThis.haosEN?", shown with ":', показаны с ')+(d.offset+1)+(globalThis.haosEN?" to ":' по ')+end:''))
  const list=$('#quickResults')
  list.innerHTML=d.hits.slice(d.offset,end).map((t,i)=>{
   const index=d.offset+i
   return `<div id="quickRow${index}" role="option" data-hit="${index}" aria-selected="false" aria-posinset="${index+1}" aria-setsize="${count}">
    <span class="quickGlyph" aria-hidden="true">${picture(t.glyph)}</span>
    <div class="grow"><bdi dir="auto">${safe(t.title)}</bdi><small><bdi dir="auto">${safe(t.sub)}</bdi></small></div>
    <span aria-hidden="true" class="quickArrow">${picture('CornerDownLeft')}</span></div>`
  }).join('')
  list.scrollTop=0
  d.at=-1
  d.input.removeAttribute('aria-activedescendant')
  if(count)select(d,at)
  clearTimeout(d.iconDelay)
  if(count&&d.section.id==='tabs'){
   const group=d.hits.slice(d.offset,end)
   const nodes=[...list.querySelectorAll('.quickGlyph')]
   d.iconDelay=setTimeout(()=>{
    if(current!==d||!nodes[0]?.isConnected)return
    browserShelf.shortcutIcons(group.filter(r=>r.glyph!=='TriangleAlert').map(r=>r.key)).then(found=>{
     if(current!==d||!nodes[0]?.isConnected)return
     group.forEach((row,i)=>{
      const src=found[row.key]
      if(!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(src||''))return
      const img=new Image();img.alt='';img.onload=()=>{if(nodes[i]?.isConnected)nodes[i].replaceChildren(img)};img.src=src
     })
    }).catch(()=>{})
   },140)
  }
 }
 function select(d,index){
  if(index<0||index>=d.hits.length||d.at===index)return
  const option=$('#quickRow'+index)
  if(!option)return draw(d,index)
  $('#quickRow'+d.at)?.setAttribute('aria-selected','false')
  d.at=index
  option.setAttribute('aria-selected','true')
  d.input.setAttribute('aria-activedescendant',option.id)
  option.scrollIntoView({block:'nearest'})
 }
 function shift(d,direction){
  const target=d.offset+pageSize*direction
  if(target>=0&&target<d.hits.length)select(d,target)
 }
 function keys(d,e){
  if(e.isComposing||e.keyCode===229||e.altKey||e.shiftKey)return
  const count=d.hits.length
  if(e.key==='Enter'){
   e.preventDefault()
   if(!e.repeat&&!e.ctrlKey&&!e.metaKey&&count){guardReturn=true;pick(d,d.at)}
   return
  }
  if(!d.root&&d.section.id!=='action'&&!d.input.value&&e.key==='Backspace'&&!e.repeat){
   e.preventDefault()
   change(d,sections[0])
   return
  }
  if(!count)return
  if(e.key==='ArrowDown')select(d,Math.min(count-1,d.at+1))
  else if(e.key==='ArrowUp')select(d,Math.max(0,d.at-1))
  else if(e.key==='PageDown')shift(d,1)
  else if(e.key==='PageUp')shift(d,-1)
  else if((e.ctrlKey||e.metaKey)&&e.key==='Home')select(d,0)
  else if((e.ctrlKey||e.metaKey)&&e.key==='End')select(d,count-1)
  else return
  e.preventDefault()
 }
 function pick(d,index){
  if(current!==d||!d.hits[index])return
  const item=d.hits[index]
  if(item.tabSearch){d.input.value=item.tabSearch;change(d,d.available.find(section=>section.id==='tabs'));return}
  if(d.section.id==='tabs'){dismiss(false);appCentre.navigate(3,item.key);return}
  dismiss(false)
  item.run()
 }
 function dismiss(restore=true){
  const d=current
  if(!d)return
  current=null
  clearTimeout(d.iconDelay)
  window.visualViewport?.removeEventListener('resize',fitKeyboard)
  window.visualViewport?.removeEventListener('scroll',fitKeyboard)
  d.input.value=''
  if(d.box.open)d.box.close()
  d.box.remove()
  d.box.replaceChildren()
  d.positions?.clear();d.renderedQuery=''
  d.indexed=null;d.hits=[]
  if(!restore)return
  const b=d.back
  const el=b.active.isConnected&&b.active!==document.body?b.active:
   b.id&&document.getElementById(b.id)||$('.quickLauncher')
  if(!el)return
  el.focus({preventScroll:true})
  const unchanged=el===b.active||el.id&&el.id===b.id&&el.value===b.active.value
  if(b.start!=null&&unchanged)el.setSelectionRange(b.start,b.end,b.direction)
  if(unchanged&&el!==document.body){el.scrollTop=b.top;el.scrollLeft=b.left}
  window.scrollTo(b.x,b.y)
 }
 function install(){
  if(installed)return
  installed=true
  window.addEventListener('keydown',e=>{
   if(e.isComposing||e.keyCode===229)return
   if(guardReturn&&e.key==='Enter'&&e.repeat){e.preventDefault();e.stopImmediatePropagation();return}
   if(current&&e.key==='Escape'){
    e.preventDefault();e.stopImmediatePropagation()
    dismiss()
    return
   }
   const inPlan=(e.code==='KeyF'||e.key.toLowerCase()==='f')&&planRoot()&&!sorting&&sortPlan?.items.length
   if(e.altKey||e.shiftKey||e.ctrlKey===e.metaKey||!inPlan&&e.code!=='KeyK'&&e.key.toLowerCase()!=='k')return
   const mac=shortcut().startsWith('⌘')
   if(mac ? !e.metaKey : !e.ctrlKey)return
   if(!current&&modal.open&&!planRoot())return
   e.preventDefault();e.stopImmediatePropagation()
   if(!e.repeat)open()
  },true)
  window.addEventListener('keyup',e=>{if(e.key==='Enter')guardReturn=false},true)
  // Keep the caret and selection when clicking the header from a draft.
  document.addEventListener('pointerdown',e=>{
   if(e.button===0&&e.pointerType==='mouse'&&e.target.closest('.quickLauncher')&&document.activeElement?.matches('textarea,input'))e.preventDefault()
  })
  document.addEventListener('visibilitychange',()=>{if(document.hidden)dismiss()})
  modal.addEventListener('close',()=>{if(current?.root&&!modal.open)dismiss(false)})
 }
 return {launcher,planButton,open,dismiss,install}
})()
