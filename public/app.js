'use strict'
const $=q=>document.querySelector(q)
const modal=$('#modal'), main=$('#main')
const pad=n=>String(n).padStart(2,'0')
const key=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
const date=s=>new Date(s+'T12:00:00')
const today=()=>key(new Date())
function shift(s,n){let d=date(s);d.setDate(d.getDate()+n);return key(d)}
const fmt=(s,opts)=>date(s).toLocaleDateString('en-US',opts)
const full=s=>fmt(s,{weekday:'long',month:'long',day:'numeric',year:'numeric'})
const short=s=>fmt(s,{month:'short',day:'numeric'})
const week=s=>Array.from({length:7},(_,i)=>shift(s,i-(date(s).getDay()+6)%7))
const time=s=>(+s.slice(0,2)%12||12)+s.slice(2)+(+s.slice(0,2)<12?' AM':' PM')
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9)
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const categories=['Work','Personal','Health','Learning','Social']
const symbols=['case','sun','weights','book','coffee','drop','lotus','music','moon','video','habits']
const moods=['Awful','Bad','Okay','Good','Great']
let planYear=Math.max(2027,new Date().getFullYear()+(new Date().getMonth()===11?1:0))
const logFor=(s=day)=>db.logs[s]||{}
const onDay=(type,s=day)=>db[type].filter(x=>x.date===s)
const count=rows=>rows.filter(x=>x.done).length
const ring=(done,total)=>`<small>${done}/${total}</small>`
const btn=(action,content,cls='',title='')=>`<button type="button" data-action="${action}" class="${cls}" ${title?'title="'+esc(title)+'" aria-label="'+esc(title)+'"':''}>${content}</button>`
const ib=(action,name,title,sz=19)=>btn(action,icon(name,sz),'icon',title)
const add=type=>ib('new:'+type,'plus','Add '+type,21)
const empty=(label,action)=>btn(action,icon('plus',16)+label,'empty')
const tone=i=>'tone'+i
let day=today(),page='Overview',taskFilter='Day',viewDate=day
// Some private browsing modes and file viewers deny persistent storage.
let store,temporary=false
try{
 store=window.localStorage
 store.setItem('lifeos.probe','1');store.removeItem('lifeos.probe')
}catch{
 temporary=true
 const cache=new Map()
 store={getItem:k=>cache.get(k)??null,setItem:(k,v)=>cache.set(k,String(v)),removeItem:k=>cache.delete(k)}
}
const storage='lifeos.v1'
let db=JSON.parse(store.getItem(storage)||'null')||initial()
let notifyTimer
function notify(s,undo){
 const box=$('#notice');box.textContent=s;box.classList.add('show')
 if(undo){
  const action=document.createElement('button')
  action.textContent='Undo'
  action.onclick=undo
  box.append(action)
 }
 clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>{box.classList.remove('show');box.querySelector('button')?.remove()},undo?6000:3000)
}
function save(){
 let saved=false
 try{store.setItem(storage,JSON.stringify(db));saved=!temporary}
 catch{notify('Storage full. Export a backup before closing.')}
 queueSync()
 return saved
}
function title(name,symbol,actions='',extra=''){
 return `<div class="title"><h2>${icon(symbol,21)}${name}</h2>${extra}<div class="actions">${actions}</div></div>`
}
function taskRow(t,showDate=false){
 return `<div class="task ${t.done?'done':''}">
 ${btn('check:'+t.id,icon('check',15),'check',(t.done?'Reopen ':'Complete ')+t.title)}
 ${btn('edit:task:'+t.id,`<span>${esc(t.title)}${showDate?'<small>'+short(t.date)+'</small>':''}</span><em class="${tone(t.cat)}">${categories[t.cat]}</em>`,'taskText')}</div>`
}
function tasks(wide=false){
 const rows=wide&&taskFilter!=='Day'?db.tasks.filter(t=>taskFilter==='All'||(taskFilter==='Completed'?t.done:!t.done)).sort((a,b)=>a.date.localeCompare(b.date)):onDay('tasks')
 return `<section class="card taskCard">${title('Tasks','tasks',add('task'),ring(count(rows),rows.length))}
 ${wide?'<div class="tabs">'+['Day','Open','Completed','All'].map(x=>btn('filter:'+x,x,x===taskFilter?'chosen':'')).join('')+'</div>':''}
 <div class="rows">${rows.map(t=>taskRow(t,wide&&taskFilter!=='Day')).join('')||empty('Add a task','new:task')}</div></section>`
}
function streak(h){
 let n=0,d=day>today()?today():day
 if(!due(h,d)||d===today()&&!h.dates.includes(d))d=shift(d,-1)
 for(let j=0;j<7*(h.dates.length+1);j++,d=shift(d,-1)){
  if(!due(h,d))continue
  if(!h.dates.includes(d))break
  n++
 }
 return n
}
function habits(wide=false){
 const dates=week(day)
 return `<section class="card habits">${title('Habits','habits',add('habit'),ring(todaysHabits().filter(h=>h.dates.includes(day)).length,todaysHabits().length))}
 ${wide?'<div class="habitWeek"><b>Weekly log</b>'+dates.map(d=>btn('day:'+d,fmt(d,{weekday:'short'})+'<br>'+d.slice(-2),d===day?'current':'')).join('')+'</div>':''}
 <div class="rows">${db.habits.map(h=>`<div class="habit ${wide?'habitWeek':''}">
 ${btn('edit:habit:'+h.id,`<i class="tile ${tone(h.cat)}">${icon(symbols[h.symbol],18)}</i><span>${esc(h.title)}</span><small title="Day streak">${icon('flame',15)}${streak(h)}</small>`,'habitName')}
 ${(wide?dates:[day]).map(d=>`<div>${!due(h,d)?'–':btn('habit:'+h.id+':'+d,icon('check',15),'check '+(h.dates.includes(d)?'checked':''),h.title+' · '+full(d))}</div>`).join('')}</div>`).join('')||empty('Create a daily habit','new:habit')}</div></section>`
}
function face(i){
 const eyes=i===4?'M10 17q2-5 5 0m6 0q3-5 5 0':'M12 14v2m12-2v2'
 const mouth=['M12 26q6-9 12 0','M13 24q5-5 10 0','M13 23h10','M12 22q6 7 12 0','M11 21q7 12 14 0Z'][i]
 return `<svg class="face f${i}" viewBox="0 0 36 36" width="38" height="38" aria-hidden="true"><circle cx="18" cy="18" r="17" fill="var(--fill)"/><path d="${eyes} ${mouth}" stroke="currentColor" stroke-width="2.1" fill="${i===4?'currentColor':'none'}" stroke-linecap="round"/></svg>`
}
function journal(wide=false){
 const log=logFor()
 return `<section class="card journal">${title('Daily check-in','smile',ib('go:Journal','journal','Open journal'))}
 <p>How are you feeling${day===today()?' today':''}?</p>
 <div class="faces">${moods.map((m,i)=>btn('mood:'+i,face(i)+'<small>'+m+'</small>',log.mood===i?'selected':'',m)).join('')}</div>
 <label for="note">Daily note</label><textarea id="note" maxlength="12000" placeholder="Write what’s on your mind…" rows="${wide?7:3}">${esc(log.note)}</textarea><small id="saved"></small></section>`
}
function journalHistory(){
 const dates=Object.keys(db.logs).filter(d=>db.logs[d].note||db.logs[d].mood!=null||db.logs[d].focus||db.logs[d].energy).sort().reverse()
 return `<section class="card history">${title('Past entries','journal')}${dates.map(d=>{
 const l=logFor(d)
 return btn('day:'+d,`<b>${full(d)}</b><small>${l.mood!=null?moods[l.mood]+' · ':''}${l.energy?'Energy '+l.energy+'/5 · ':''}${l.focus||0} min focused</small><span>${esc(l.note)}</span>`,'entry')}).join('')||'<p>Saved check-ins will appear here.</p>'}</section>`
}
function calendar(){
 const d=date(day);d.setDate(1)
 const start=week(key(d))[0]
 const n=Math.ceil(((d.getDay()+6)%7+new Date(d.getFullYear(),d.getMonth()+1,0).getDate())/7)*7
 return `<section class="card month">${title(fmt(day,{month:'long',year:'numeric'}),'calendar',ib('month:-1','left','Previous month')+ib('month:1','right','Next month'))}
 <div class="cal">${week(day).map(s=>'<b>'+fmt(s,{weekday:'short'})+'</b>').join('')}${Array.from({length:n},(_,i)=>{
 const s=shift(start,i),items=[...eventsFor(s),...onDay('tasks',s).filter(t=>!t.start)]
 return `<div data-date="${s}" class="monthCell ${s===day?'picked':''} ${s===today()?'now':''} ${s.slice(0,7)!==day.slice(0,7)?'muted':''}">
 ${btn('openDay:'+s,'<strong>'+Number(s.slice(-2))+'</strong>','monthDate',full(s))}
 ${calendarItems(items)}</div>`
 }).join('')}</div></section>`
}
function toolbar(){
 return `<div class="bar"><h1>${page==='Journal'?'Notes':page}</h1><div class="row">${ib('step:-1','left','Previous day')}${btn('pick',short(day),'dateBtn')}${ib('step:1','right','Next day')}${btn('today','Today','light')}${btn(page==='Journal'?'journalNew':page==='Calendar'?'new:event':page==='Tasks'?'new:task':'new:habit',icon('plus',18)+'Add','primary')}</div></div>`
}
function render(motion=false){
 cancelCalendarDrag()
 header()
 const views={
 Overview:dashboard,Week:weekView,Year:yearView,Me:meView,
 Calendar:()=>toolbar()+calendar(),
 Tasks:()=>toolbar()+'<div class="split">'+tasks(true)+timerCard()+'</div>',
 Habits:()=>toolbar()+habits(true),
 Journal:()=>toolbar()+'<div class="split">'+journal(true)+journalHistory()+'</div>'
 }
 const scroll=$('.weekscroll')?.scrollLeft
 const gauges=['.overview .dial circle+circle','.move .dial circle+circle','.glass div','.reading .track i','.sleepchart button:last-child i','.wheel .shape']
 const previous=gauges.map(selector=>$(selector))
 main.innerHTML=views[page]()
 if(page==='Week'){
  $('.weekscroll').scrollLeft=scroll??Math.max(0,((date(day).getDay()+6)%7-1)*120)
  clockTime()
 }
 document.title='LifeOS · '+({Overview:'Today',Year:planYear,Journal:'Notes'}[page]||page)
 if(!motion&&main.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  gauges.forEach((selector,i)=>{
   const before=previous[i],after=$(selector)
   if(!before||!after)return
   if(i===5){
    if(before.getAttribute('points')!==after.getAttribute('points')){
     const anim=document.createElementNS('http://www.w3.org/2000/svg','animate')
     for(const [name,value] of Object.entries({attributeName:'points',from:before.getAttribute('points'),to:after.getAttribute('points'),dur:'.3s',begin:'indefinite'}))anim.setAttribute(name,value)
     after.append(anim);anim.beginElement?.()
    }
    return
   }
   const property=i<2?'strokeDasharray':i===3?'width':'height'
   const read=el=>i<2?el.getAttribute('stroke-dasharray'):el.style[property]
   if(read(before)!==read(after))after.animate([{[property]:read(before)},{[property]:read(after)}],{duration:380,easing:'cubic-bezier(.2,.8,.25,1)'})
  })
 }
 if(motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&main.animate)main.animate([{opacity:.4,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:260,easing:'ease-out'})
 tick()
}
let timer=JSON.parse(store.getItem('lifeos.timer')||'null')
function remaining(){return timer?.end?Math.max(0,Math.ceil((timer.end-Date.now())/1000)):timer?.seconds??db.minutes*60}
function saveTimer(){store.setItem('lifeos.timer',JSON.stringify(timer))}
function timerCard(big=false){
 const running=!!timer?.end
 return `<section class="card focus ${big?'expanded':''}">${title('Focus timer','timer',ib('duration','more','Timer duration')+(big?ib('close','close','Close'):ib('expand','expand','Expand timer',18)))}
 <div class="clock" role="timer"></div><div class="controls">${btn('play',icon(running?'pause':'play',14)+(running?'Pause':timer?'Resume':'Start focus'),'primary')}${ib('reset','reset','Reset timer',18)}</div></section>`
}
function tick(){
 const left=remaining(),clock=pad(Math.floor(left/60))+':'+pad(left%60)
 document.querySelectorAll('.clock').forEach(el=>el.textContent=clock)
 if(timer?.end){
  document.title=clock+' · LifeOS'
  if(left===0){
   const l=db.logs[today()]??={}
   l.focus=(l.focus||0)+timer.minutes
   timer=null;saveTimer();save();refreshTimer();notify('Focus session complete')
  }
 }
}
function refreshTimer(){
 const old=$('main .focus')
 if(old)old.outerHTML=timerCard()
 if($('.expanded'))modal.innerHTML=timerCard(true)
 if(page==='Journal'&&document.activeElement!==$('#note'))$('.history').outerHTML=journalHistory()
 document.title='LifeOS · '+({Overview:'Today',Year:planYear,Journal:'Notes'}[page]||page);tick()
}
function show(html,cls=''){
 modal.className=cls;modal.innerHTML=html
 if(!modal.open)modal.showModal()
 const focus=modal.querySelector('[autofocus]')
 if(focus)focus.focus()
}
function dialogTop(text){
 return `<div class="title"><h2 id="dialogTitle">${text}</h2><div class="actions">${ib('close','close','Close',22)}</div></div>`
}
function field(label,name,type,value,attrs=''){
 return `<label>${label}<input required type="${type}" name="${name}" value="${esc(value)}" ${attrs}></label>`
}
function form(body,submit='Save',remove=''){
 return `<form>${body}<div class="row footer">${remove}<button class="primary">${submit}</button></div></form>`
}
function editor(type,id,hour,selectedDay=day){
 const row=db[type+'s'].find(x=>x.id===id)||{}
 const fromPriorities=!!modal.querySelector('[data-action="newPriority"]')
 const label=type[0].toUpperCase()+type.slice(1)
 const options=categories.map((x,i)=>`<option value="${i}" ${row.cat===i?'selected':''}>${x}</option>`).join('')
 const symbolsHtml=symbols.map((x,i)=>`<label title="${x}"><input type="radio" name="symbol" aria-label="${x}" value="${i}" ${(row.symbol??0)===i?'checked':''}><span>${icon(x)}</span></label>`).join('')
 const tabs=['task','event','habit'].map(t=>btn('new:'+t,t,t===type?'chosen':'')).join('')
 show(dialogTop((id?'Edit ':'New ')+type)+(!id?'<div class="tabs">'+tabs+btn('journalNew','Note')+'</div>':'')+
 form(field(label+' name','title','text',row.title,'maxlength="100" placeholder="Give it a name" autofocus')+
 (type!=='habit'?field('Date','date','date',row.date||selectedDay,'min="1000-01-01" max="9999-12-31"'):'')+
 (type==='event'||type==='task'&&row.start?'<div class="row">'+field('From','start','time',row.start||(hour!=null?hhmm(hour*60):'09:00'))+field('To','end','time',row.end||(hour!=null?hhmm(Math.min(hour*60+60,1439)):'10:00'))+'</div>':'')+
 (type==='task'?'<label class="pinTask"><input type="checkbox" name="top" '+(row.top||fromPriorities?'checked':'')+'> Include in Top 3</label>':'')+
 (type==='habit'?habitDays(row):'')+
 (row.repeat?'<p>Changes apply to this repeating series.</p>':'')+
 '<label>Category<select name="cat">'+options+'</select></label>'+
 (type!=='task'?'<div class="symbols">'+symbolsHtml+'</div>':''),id?'Save changes':'Add '+type,id?btn('delete:'+type+':'+id,icon('trash',17)+'Delete','danger'):''))
 $('form').onsubmit=e=>{
  e.preventDefault()
  const v=Object.fromEntries(new FormData(e.target));v.title=v.title.trim()
  const fields=e.target.elements
  if(!v.title)return invalid(fields.title,'Enter a name')
  if(v.end&&v.end<=v.start)return invalid(fields.end,'Choose an end time after the start.')
  v.cat=Number(v.cat)
  if(type!=='task')v.symbol=Number(v.symbol)
  else{
   v.top=!!v.top
   if(v.top&&onDay('tasks',v.date).filter(x=>x.id!==id&&x.top).length>=3){
    modal.querySelector('h2').textContent='Top 3 is full for this date'
    return
   }
  }
  if(type==='habit'){
   v.days=new FormData(e.target).getAll('days').map(Number)
   if(!v.days.length){modal.querySelector('legend').textContent='Pick at least one day';return}
  }
  if(id)Object.assign(row,v,{sample:false})
  else db[type+'s'].unshift({...v,id:uid(),...(type==='habit'?{dates:[]}:type==='task'?{done:false}:{})})
  if(v.date&&!row.repeat)day=v.date
  if(type==='task')taskFilter='Day'
  modal.close();save();render();notify(label+(id?' updated':' added'))
 }
}
function invalid(input,message){
 input.setCustomValidity(message);input.reportValidity();input.oninput=()=>input.setCustomValidity('')
}
function confirmAction(title,body,action,label='Delete'){
 show(dialogTop(title)+'<p>'+body+'</p><div class="row footer">'+btn('close','Cancel','light')+btn(action,label,'primary red')+'</div>')
}
function settings(){
 show(dialogTop('Settings')+form(field('Your name','name','text',db.name,'maxlength="24"')+field('Focus duration in minutes','minutes','number',db.minutes,'min="1" max="180"'))+
 '<hr><div class="row">'+btn('export','Export backup','light')+btn('import','Restore backup','light')+'</div><input type="file" accept=".json" id="restore" hidden>'+
 '<p id="syncStatus">'+esc(syncMessage)+'</p>'+
 (['tasks','events','habits'].some(k=>db[k].some(x=>x.sample))||Object.values(db.logs).some(l=>l.sample)?btn('samples','Remove sample data','danger'):''))
 $('form').onsubmit=e=>{
  e.preventDefault()
  const f=e.target.elements
  if(!f.name.value.trim())return invalid(f.name,'Enter a name')
  db.name=f.name.value.trim()
  if(+f.minutes.value!==db.minutes){db.minutes=+f.minutes.value;timer=null;saveTimer()}
  modal.close();save();render()
 }
 $('#restore').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  try{
   const data=JSON.parse(await file.text())
   if(!valid(data))throw Error()
   pendingImport=data;confirmAction('Restore backup?','This will replace your current planner data.','restore','Restore')
  }catch{show(dialogTop('Invalid backup')+'<p>Select a LifeOS JSON backup.</p>')}
 }
}
let pendingImport
function search(){
 show(dialogTop('Search')+'<input id="query" type="search" autofocus placeholder="Find tasks, events, habits and notes"><div id="results"></div>')
 function update(){
  const term=$('#query').value.trim().toLowerCase()
  const rows=['task','event','habit'].flatMap(t=>db[t+'s'].map(x=>[x.title,t+(x.date?' · '+short(x.date):''),'edit:'+t+':'+x.id]))
  for(const [s,l] of Object.entries(db.logs))if(l.note)rows.push([l.note,'Journal · '+short(s),'note:'+s])
  $('#results').innerHTML=rows.filter(([t])=>t.toLowerCase().includes(term)).map(([t,d,a])=>btn(a,'<span>'+esc(t)+'</span><small>'+d+'</small>','entry')).join('')||'<p>No matches found.</p>'
 }
 $('#query').oninput=update;update()
}
function navigate(p){
 const prev=$('nav .active')?.getBoundingClientRect()
 modal.close();page=p;taskFilter='Day';window.scrollTo(0,0);render(true)
 const current=$('nav .active')
 if(prev&&current?.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const x=prev.left-current.getBoundingClientRect().left
  if(x)current.animate([{transform:'translateX('+x+'px)'},{transform:'translateX(0)'}],{duration:270,easing:'cubic-bezier(.2,.8,.2,1)'})
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]')
 if(!b)return
 const [act,a,id]=b.dataset.action.split(':')
 switch(act){
  case 'go':if(a==='Overview')day=today();return navigate(a)
  case 'close':return modal.close()
  case 'today':day=today();if(page==='Week')$('.weekscroll').scrollLeft=Math.max(0,((date(day).getDay()+6)%7-1)*120);break
  case 'day':day=a;break
  case 'step':day=shift(day,+a);break
  case 'month':{let d=date(day);d.setDate(1);d.setMonth(d.getMonth()+Number(a));day=key(d);break}
  case 'moreItems':return toggleCalendarItems(b)
  case 'pick':
   show(dialogTop('Choose date')+form(field('Date','date','date',day,'min="1000-01-01" max="9999-12-31"'),'View day'))
   $('form').onsubmit=e=>{e.preventDefault();day=e.target.elements.date.value;modal.close();render(true)};return
  case 'newPriority':return editor('task')
  case 'new':case 'edit':return editor(a,id)
  case 'delete':return confirmAction('Delete '+a+'?',a==='habit'?'This also removes its check-in history.':'This cannot be undone.','remove:'+a+':'+id)
  case 'remove':db[a+'s']=db[a+'s'].filter(x=>x.id!==id);modal.close();save();break
  case 'check':{const t=db.tasks.find(x=>x.id===a);t.done=!t.done;t.sample=false;save();break}
  case 'filter':taskFilter=a;break
  case 'habit':{
   if(id>today())return notify('Check in on or after '+short(id))
   const h=db.habits.find(x=>x.id===a);h.dates=h.dates.includes(id)?h.dates.filter(d=>d!==id):[...h.dates,id];h.sample=false;save();break
  }
  case 'mood':{const l=db.logs[day]??={};l.mood=l.mood===+a?null:+a;save();break}
  case 'note':day=a
  case 'journalNew':navigate('Journal');$('#note').focus();return
  case 'play':timer=timer?.end?{seconds:remaining(),minutes:timer.minutes}:{end:Date.now()+remaining()*1000,minutes:timer?.minutes??db.minutes};saveTimer();return refreshTimer()
  case 'reset':timer=null;saveTimer();return refreshTimer()
  case 'expand':show(timerCard(true),'fullTimer');tick();return
  case 'duration':
   show(dialogTop('Focus duration')+form(field('Minutes','minutes','number',db.minutes,'min="1" max="180" autofocus'),timer?'Reset timer':'Save'))
   $('form').onsubmit=e=>{e.preventDefault();db.minutes=+e.target.elements.minutes.value;timer=null;saveTimer();modal.close();save();render()};return
  case 'settings':return settings()
  case 'search':return search()
  case 'samples':return confirmAction('Clear sample data?','Only untouched examples will be removed. Your own records will stay.','clear','Clear examples')
  case 'clear':
   for(const l of Object.values(db.logs))if(l.sample){
    for(const k of ['water','sleep','pages','move'])if(!l.edited?.includes(k))delete l[k]
    delete l.sample;delete l.edited
   }
   for(const k of ['tasks','events','habits'])db[k]=db[k].filter(x=>!x.sample);modal.close();save();break
  case 'export':{
   const link=document.createElement('a')
   link.download='LifeOS-'+today()+'.json';link.href=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:'application/json'}))
   link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);return
  }
  case 'import':return $('#restore').click()
  case 'restore':db=pendingImport;timer=null;saveTimer();modal.close();save();break
  case 'useRemote':applyRemote(conflict);modal.close();sync();return
  case 'keepLocal':setRevision(conflict.version);modal.close();save();return
  default:return extraAction(act,a,id,b)
 }
 render(['today','day','step','month'].includes(act))
 const replacement=Array.from(main.querySelectorAll('[data-action]')).find(x=>x.dataset.action===b.dataset.action)
 if(replacement&&['check','habit','mood'].includes(act)){
  if(!e.detail)replacement.focus({preventScroll:true})
  if(replacement.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)replacement.animate([{transform:'scale(.8)'},{transform:'scale(1.13)'},{transform:'none'}],{duration:270})
 }
})
document.addEventListener('input',e=>{
 if(e.target.id==='note'){
  const l=db.logs[day]??={};l.note=e.target.value;$('#saved').textContent=save()?'Saved on this device':'Export a backup before closing.'
  if(page==='Journal')$('.history').outerHTML=journalHistory()
 }
})
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search()}
 if(!modal.open&&!e.target.matches('input,textarea,select')&&e.key==='n'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();editor('task')}
})
modal.addEventListener('click',e=>{if(e.target===modal){
 const r=modal.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()
}})

// Standalone files use browser storage, LAN uses a paired token, and the hosted
// build uses the Vercel session on the same origin.
const cloud=!!document.querySelector('meta[name="lifeos-cloud"]')
const tokenKey='lifeos.pair'
const firstPair=!store.getItem(tokenKey)&&store.getItem(storage)
if(!cloud&&/^#pair=[a-f0-9]{48}$/.test(location.hash)){
 store.setItem(tokenKey,location.hash.slice(6))
 window.history.replaceState(null,"",location.pathname)
}
const token=cloud?null:store.getItem(tokenKey)
const paired=cloud||!!token
let revision=Number(store.getItem('lifeos.version')||0)
let dirty=!!(token&&firstPair)||store.getItem('lifeos.pending')==='1',busy=false,conflict,debounce
let syncMessage=paired?'Connecting to your planner…':'Saved in this browser. Use a backup to move your planner.'
let lastCheck=0
const syncBar=document.createElement('button')
syncBar.className='warning syncAlert'
syncBar.hidden=true
syncBar.onclick=()=>location.reload()
document.querySelector('header').after(syncBar)
function statusText(message,warning=false){
 syncMessage=message
 if($('#syncStatus'))$('#syncStatus').textContent=message
 if($('#cloudStatus'))$('#cloudStatus').textContent=message
 syncBar.hidden=!warning
 if(warning)syncBar.textContent=message+' Tap to reconnect.'
}
function queueSync(){
 if(!paired)return
 dirty=true
 store.setItem('lifeos.pending','1')
 statusText('Saving changes…')
 clearTimeout(debounce);debounce=setTimeout(sync,550)
}
function setRevision(version){
 revision=version
 store.setItem('lifeos.version',revision)
}
function markSaved(){
 dirty=false
 store.removeItem('lifeos.pending')
}
function applyRemote(remote){
 db=remote.data
 store.setItem(storage,JSON.stringify(db))
 setRevision(remote.version);markSaved()
 render()
}
async function sync(){
 if(!paired||busy||modal.open||(document.hidden&&!dirty))return
 busy=true
 let resend=false
 const snapshot=dirty?JSON.stringify(db):null
 try{
  const headers=cloud?{'X-LifeOS-Client':'1','X-LifeOS-Version':String(revision)}:{Authorization:'Bearer '+token}
  headers['Content-Type']='application/json'
  const body=snapshot?JSON.stringify({version:revision,data:db}):undefined
  const r=await fetch('/api/planner',{
   method:snapshot?'PUT':'GET',headers,body,cache:'no-store',
   keepalive:!!body&&new Blob([body]).size<60000,
   signal:AbortSignal.timeout?.(15000)
  })
  lastCheck=Date.now()
  if(cloud&&(r.status===401||r.status===403||r.redirected)){
   statusText('Sign in to Vercel again to resume sync.',true)
   return
  }
  if(r.status===413){
   statusText('Planner too large to sync. Export a backup in Me.',true);return
  }
  if(!r.ok&&r.status!==409)throw Error()
  if(r.status!==204){
   const remote=await r.json()
   if(!Number.isSafeInteger(remote.version)||remote.version<0)throw Error()
   if(!remote.data){
    if(remote.version!==0||snapshot)throw Error()
    setRevision(0);queueSync();return
   }
   if(!valid(remote.data))throw Error()
   if(r.status===409){
    if(JSON.stringify(remote.data)===JSON.stringify(db))applyRemote(remote)
    else if(!modal.open){
     conflict=remote
     statusText('Resolve conflicting edits to resume sync.')
     show(dialogTop('Changes on both devices')+'<p>Choose which planner to keep. Save a copy of this device’s data first if you need both.</p><div class="row footer">'+btn('export','Export backup','light')+'</div><div class="row footer">'+btn('useRemote','Use server copy','light')+btn('keepLocal','Keep this device','primary')+'</div>')
     return
    }else return
   }else if(snapshot){
    setRevision(remote.version)
    if(snapshot===JSON.stringify(db))markSaved()
    else resend=true
   }else if(remote.version!==revision&&!dirty&&!calendarDrag&&!modal.open&&!document.activeElement.matches('input,textarea')){
    applyRemote(remote)
   }
  }
  if(!dirty)statusText(cloud?'Synced to private cloud storage.':'Connected to your LifeOS server.')
 }catch{
  statusText('Sync paused. Changes stay on this device until reconnection.',true)
 }finally{
  busy=false
  if(resend)queueSync()
 }
}
enableCalendarDrag()
let swipe
main.addEventListener('touchstart',e=>{
 swipe=e.target.closest('.datetext')&&e.touches.length===1?e.touches[0]:null
},{passive:true})
main.addEventListener('touchend',e=>{
 if(!swipe)return
 const dx=e.changedTouches[0].clientX-swipe.clientX,dy=e.changedTouches[0].clientY-swipe.clientY
 swipe=null
 if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5){
  day=shift(day,dx>0?-1:1);render(true)
 }
},{passive:true})
if(!store.getItem(storage))store.setItem(storage,JSON.stringify(db))
if(temporary){
 syncMessage='Temporary session. Export a backup before closing.'
 document.querySelector('header').insertAdjacentHTML('afterend','<p class="warning">'+syncMessage+'</p>')
}
applyLook(preferences());render();sync()
window.addEventListener('online',sync)
window.addEventListener('focus',()=>{if(paired&&Date.now()-lastCheck>2000)sync()})
window.addEventListener('pagehide',()=>{if(dirty)sync()})
setInterval(()=>{tick();clockTime()},1000)
setInterval(()=>{
 if(today()!==viewDate){
  if(day===viewDate&&document.activeElement!==$('#note')&&!modal.open){day=today();render()}
  viewDate=today()
 }
 if(!cloud||dirty||Date.now()-lastCheck>=45000)sync()
},5000)
window.addEventListener('storage',e=>{
 if(e.key===storage&&e.newValue&&!modal.open&&document.activeElement!==$('#note')){
  db=JSON.parse(e.newValue);render()
 }
 if(e.key==='lifeos.version'&&!dirty&&JSON.stringify(db)===store.getItem(storage))revision=Number(e.newValue)
 if(e.key==='lifeos.timer'){timer=JSON.parse(e.newValue);refreshTimer()}
})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick();sync()})
