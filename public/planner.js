'use strict'
const themes={Orange:'#ff570e',Grey:'#a8adb7',Blue:'#4587ff','Light blue':'#75ceff',White:'#f0f0f0',Mint:'#35d8a3',Violet:'#ad81ff',Rose:'#ff6284'}
const areas=['Body','Mind','Work','Money','Love','Family','Fun','Growth']
const examples=['pilates every mon wed 8am','team call thu 11am for 45 min','date night sat 7:30pm',"mom’s birthday jan 20"]
const weekdays=['sun','mon','tue','wed','thu','fri','sat']
const months='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
const mins=t=>+t.slice(0,2)*60+ +t.slice(-2)
const hhmm=n=>pad(Math.floor(n/60))+':'+pad(n%60)
const tinyTime=t=>time(t).replace(':00','').replace(' ','').toLowerCase()
const line=(label,mark,side='')=>`<div class="cap"><h2><i>${icon(mark,14)}</i>${label}</h2><div class="meta">${side}</div></div>`
const bar=value=>`<div class="track"><i style="width:${Math.min(100,value)}%"></i></div>`
const pct=(v,n)=>n?Math.round(v/n*100):0
const check=(action,done,title)=>btn(action,icon('check',14),'check'+(done?' checked':''),(done?'Undo ':'Complete ')+title)
const number=(n,unit='')=>`<div class="number">${n}<small>${unit}</small></div>`
function initial(){
 const tasks=[['Finish the proposal',0,true],['30 minute walk',2],['Call the bank',1],['Book dentist appointment',2],['Send project update',0],['Buy groceries',1],['Read 20 pages',3]]
 const habits=[['Move for 30 minutes',2,1],['Read before bed',3,5],['Phone down by 10',8,4],['Plan tomorrow',0,5]]
 const events=[['Morning pages','07:30','08:00',true],['Deep work','09:00','11:00',true],['Team call','11:30','12:15',true],['Lunch with Sam','13:00','14:00'],['Pick up the dry cleaning','16:30','17:30'],['Walk','18:00','18:30']]
 const logs={}
 ;[7,7.5,8,6.5,7.5,8,7.5].forEach((sleep,i)=>logs[shift(day,i-6)]={sleep,sample:true})
 Object.assign(logs[day],{water:5,move:20,pages:10})
 const sampleEvents=events.map(([title,start,end,done],i)=>({title,start,end,done:!!done,cat:0,symbol:0,id:uid(),sample:true,date:day,routine:[0,1,5].includes(i)}))
 for(const [i,d] of week(day).entries()){
  if(d===day)continue
  const blocks=[['Morning pages','07:30','08:00'],['Walk','18:00','18:30']]
  if(i<5)blocks.push(['Deep work','09:00','11:00'])
  if([0,2,4].includes(i))blocks.push(['Gym','07:00','08:00'])
  if(i===3)blocks.push(['Dinner with friends','19:30','21:00'])
  if(i===4)blocks.push(['Dentist','15:00','16:00'])
  if(i===5)blocks.push(['Call Mom','10:00','10:30'])
  for(const [title,start,end] of blocks)sampleEvents.push({title,start,end,date:d,done:d<day,routine:['Gym','Deep work','Walk','Morning pages'].includes(title),sample:true,cat:0,symbol:0,id:uid()})
 }
 return {name:'Vinit',events:sampleEvents,tasks:tasks.map(([title,cat,done],i)=>({date:day,top:i<3,title,cat,done:!!done,id:uid(),sample:true})),
 habits:habits.map(([title,symbol,n],i)=>({title,cat:1,symbol,sample:true,id:uid(),dates:Array.from({length:n},(_,j)=>shift(day,-j-(i?1:0)))})),logs,minutes:25}
}
function header(){
 const pages=[['Overview','sun','Today'],['Week','calendar','Week'],['Year','target',planYear],['Journal','note','Notes'],['Me','user','Me']]
 $('#top').innerHTML=btn('go:Overview','<i>'+icon('spark',26)+'</i>LifeOS','brand')+
 '<nav>'+pages.map(([p,g,name])=>btn('go:'+p,icon(g,15)+'<span>'+name+'</span>',page===p||p==='Week'&&page==='Calendar'?'active':'')).join('')+'</nav>'+
 '<div class="tools">'+btn('pick','<b id="time"></b>'+fmt(day,{weekday:'short',month:'short',day:'numeric'}).replace(',',''),'timestamp','Choose a date')+ib('palette','palette','Colour theme',17)+'</div>'
 clockTime()
}
function clockTime(){
 const now=new Date()
 $('#time').textContent=time(hhmm(now.getHours()*60+now.getMinutes())).toLowerCase().replace(' ','')
 const marker=$('.nowline')
 if(marker){
  const offset=(now.getHours()*60+now.getMinutes()-Number(marker.dataset.start))/60*44
  marker.hidden=offset<0||offset>=marker.parentElement.querySelectorAll('.hour').length*44
  marker.style.top=offset+'px'
 }
}
function dial(value,max,center,caption,cls=''){
 const p=Math.min(100,pct(value,max))
 return `<div class="dial ${cls}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/><circle cx="50" cy="50" r="44" pathLength="100" stroke-dasharray="${p} 100"/></svg><div><b>${center}</b><small>${caption}</small></div></div>`
}
function occursOn(e,d){
 return (e.date===d||e.date<d&&e.repeat?.includes(date(d).getDay()))&&!e.excluded?.includes(d)
}
function eventsFor(d){
 const events=db.events.filter(e=>occursOn(e,d)).map(e=>({...e,isTask:false,done:e.repeat?!!e.checked?.includes(d):e.done}))
 const tasks=onDay('tasks',d).filter(t=>t.start).map(t=>({...t,isTask:true}))
 return [...events,...tasks].sort((a,b)=>a.start.localeCompare(b.start))
}
const topTasks=()=>onDay('tasks').filter(t=>t.top).slice(0,3)
function overview(events){
 const d=date(day),yr=d.getFullYear(),hr=new Date().getHours()
 const left=Math.round((date((yr+1)+'-01-01')-d)/86400000)
 const priorities=topTasks().filter(t=>!t.start)
 const complete=count(events)+count(priorities)+todaysHabits().filter(h=>h.dates.includes(day)).length
 const score=pct(complete,events.length+priorities.length+todaysHabits().length)
 const next=events.find(e=>!e.done)
 const greeting=hr<12?'Good morning':hr<17?'Good afternoon':'Good evening'
 return `<section class="card overview">
 <div class="row spread"><div class="datetext"><small>${fmt(day,{weekday:'long'})}</small>${btn('pick',fmt(day,{month:'short'})+' <span>'+d.getDate()+'</span>','display','Choose date')}</div>
 ${dial(score,100,score+'<em>%</em>',day===today()?'today':'done')}</div>
 <h3>${day===today()?greeting+', '+esc(db.name)+'.':btn('today','Back to today')}</h3>
 <p class="next">${next?'Next up: '+esc(next.title)+' at '+tinyTime(next.start)+'.':events.length?'All planned events complete.':'Your schedule is clear.'}</p>
 <div class="row spread monthinfo"><small>${left} days to ${yr+1}</small><small>${fmt(day,{month:'long',year:'numeric'})}</small></div>
 ${bar(100*d.getDate()/new Date(yr,d.getMonth()+1,0).getDate())}</section>`
}
function capture(){
 return `<section class="card capture">${line('Clear your head','spark','one thought per line')}
 <textarea id="inbox" aria-label="Clear your head" maxlength="3500" placeholder="dentist tue 4pm&#10;gym every mon wed fri 7am&#10;buy flowers">${esc(store.getItem('lifeos.draft'))}</textarea>
 <div class="row">${ib('mic','mic','Dictate thoughts',15)}${['call Mom sat 10am','walk every day 6pm'].map((s,i)=>btn('hint:'+i,s,'chip')).join('')}${btn('sort','Sort it '+icon('spark',13),'primary')}</div></section>`
}
function topThree(){
 const tasks=topTasks()
 return `<section class="card topThree">${line('Top 3','target',btn('priorities',count(tasks)+'/3','subtle','Choose priorities'))}
 ${tasks.map(t=>`<div class="item ${t.done?'done':''}">${check('check:'+t.id,t.done,t.title)}${btn('edit:task:'+t.id,esc(t.title),'name')}</div>`).join('')}
 ${tasks.length<3?empty('Choose priority','priorities'):''}</section>`
}
function plan(events){
 const groups=[['Morning',0,12],['Afternoon',12,18],['Evening',18,24]]
 return `<section class="card plan">${line(day===today()?'Today’s plan':short(day)+' plan','clock',btn('new:event',count(events)+' of '+events.length,'subtle','Add event'))}
 <div class="agenda">${groups.map(([label,start,end])=>{
 const rows=events.filter(e=>mins(e.start)>=start*60&&mins(e.start)<end*60)
 return rows.length?'<h4>'+label+'</h4>'+rows.map(e=>{
 const duration=mins(e.end)-mins(e.start)
 return `<div class="event ${e.done?'done':''}"><time>${tinyTime(e.start)}</time><i></i>${btn((e.isTask?'edit:task:':'edit:event:')+e.id,`<span>${esc(e.title)}</span><small>${duration%60?duration+' min':duration/60+'h'}${e.repeat?' · repeats':''}</small>`,'name')}${check((e.isTask?'check:':'event:')+e.id,e.done,e.title)}</div>`
 }).join(''):''
 }).join('')||empty('Add an event','new:event')}</div>
 <input id="quick" enterkeyhint="done" maxlength="150" aria-label="Add to plan" placeholder="Add to today: lunch with Sam 1pm"></section>`
}
function adjust(k,step=1){
 return `<div class="row adjust">${ib('adjust:'+k+':-'+step,'minus','Decrease '+k,14)}${ib('adjust:'+k+':'+step,'plus','Increase '+k,14)}</div>`
}
function trackers(){
 const {water=0,sleep=0,move=0,pages=0}=logFor()
 const days=Array.from({length:7},(_,i)=>shift(day,i-6))
 const nights=days.map(s=>logFor(s).sleep).filter(x=>x!=null)
 const avg=nights.length?(nights.reduce((a,b)=>a+b,0)/nights.length).toFixed(1):'–'
 const glasses=db.waterGoal||8,goal=db.pageGoal||20,active=db.moveGoal||30
 return `<section class="card water">${line('Water','drop')}
 <div class="waterbody"><button class="glass" data-action="adjust:water:1" aria-label="Drink one glass"><div style="height:${Math.min(water/glasses*100,100)}%"></div></button>
 <div>${number(water,'/'+glasses)}<div class="dots">${Array.from({length:glasses},(_,i)=>'<i class="'+(i<water?'lit':'')+'"></i>').join('')}</div>${adjust('water')}</div></div></section>
 <section class="card sleep">${line('Sleep','moon','7 night avg '+avg+'h')}
 <div class="row spread">${number(sleep,'h')}${adjust('sleep',.5)}</div>
 <div class="sleepchart">${days.map(s=>btn('openDay:'+s,`<i style="height:${Math.min(100,(logFor(s).sleep||0)*9+3)}%"></i>${fmt(s,{weekday:'short'})[0]}`,'',short(s)+' · '+(logFor(s).sleep||0)+' hours')).join('')}</div></section>
 <section class="card move">${line('Move','move',btn('targets','goal '+active+' min','subtle','Change goals'))}
 <div class="movebody">${dial(move,active,move,'min')}<div>${btn('adjust:move:10','+ 10','primary')+btn('adjust:move:5','+ 5','light')+btn('undo','Undo','undo')}</div></div></section>
 <section class="card reading">${line('Reading','book',ib('targets','edit','Edit book and goals',14))}
 ${btn('targets',esc(db.book??'Atomic Habits'),'bookTitle')}
 ${number(pages,'/ '+goal+' pages')}${bar(pct(pages,goal))}
 <div class="row">${adjust('pages')+btn('adjust:pages:5','+5','light')+btn('adjust:pages:10','+10','light')}</div></section>`
}
function habitCard(){
 const dates=Array.from({length:7},(_,i)=>shift(day,i-6))
 const n=todaysHabits().filter(h=>h.dates.includes(day)).length
 return `<section class="card dailyHabits">${line('Habits','habits',btn('go:Habits',n+'/'+todaysHabits().length+' today','subtle','View habits')+ib('new:habit','plus','Add habit',14))}
 ${todaysHabits().map(h=>`<div class="item">${check('habit:'+h.id+':'+day,h.dates.includes(day),h.title)}
 ${btn('edit:habit:'+h.id,esc(h.title),'name')}
 ${btn('go:Habits',dates.map(d=>'<i class="'+(h.dates.includes(d)?'lit':'')+'"></i>').join(''),'dots','Weekly history')}
 <small>${streak(h)}d</small></div>`).join('')||empty('Add a habit','new:habit')}</section>`
}
function dashboard(){
 const events=eventsFor(day)
 const list=db.tasks.filter(t=>!t.top||t.date!==day).filter(t=>!t.done).sort((a,b)=>a.date.localeCompare(b.date))
 return `<div class="board">${overview(events)}${capture()}${topThree()}${plan(events)}${trackers()}${habitCard()}
 <section class="card backlog">${line('The list','list',btn('go:Tasks',list.length+' open','subtle','All tasks'))}
 ${list.slice(0,5).map(t=>taskRow(t,t.date!==day)).join('')}${empty('Add task','new:task')}</section>
 ${quitCard()}
 <section class="card dailyNote">${line('One line a day','edit',ib('go:Journal','note','Open notes',15))}
 ${checkin()}<textarea id="note" maxlength="12000" aria-label="Daily note" placeholder="What’s worth remembering today?">${esc(logFor().note)}</textarea><small id="saved"></small></section>
 </div>`
}

function weekView(){
 const dates=week(day),all=dates.map(eventsFor)
 const taskDays=dates.map(d=>onDay('tasks',d).filter(t=>!t.start))
 const start=Math.min(7,...all.flat().map(e=>Math.floor(mins(e.start)/60)))
 const end=Math.max(22,...all.flat().map(e=>Math.ceil(mins(e.end)/60)))
 const hours=Array.from({length:end-start},(_,i)=>i+start)
 const range=short(dates[0])+' – '+(dates[0].slice(5,7)===dates[6].slice(5,7)?+dates[6].slice(-2):short(dates[6]))
 return `<section class="card week">
 <div class="weekbar"><h1 class="display">${range}</h1>${ib('step:-7','left','Previous week',14)}${btn('today','This week','light')}${ib('step:7','right','Next week',14)}
 ${ib('go:Calendar','calendar','Month view',16)}
 <input id="quick" enterkeyhint="done" maxlength="150" placeholder="Type it like you would say it: dentist tue 4pm" aria-label="Add to week"></div>
 <div class="suggestions">${examples.map((s,i)=>btn('example:'+i,s,'chip')).join('')}</div>
 <div class="weekscroll"><div class="weekgrid"><div></div>${dates.map(d=>btn('openDay:'+d,`<small>${fmt(d,{weekday:'short'})}</small><b class="display">${+d.slice(-2)}</b>`,'dayhead '+(d===today()?'accent':''))).join('')}
 ${taskDays.some(ts=>ts.length)||all.some(rows=>rows.some(e=>e.isTask))?'<div class="allDay">List</div>'+taskDays.map((ts,i)=>'<div class="dayTasks" data-date="'+dates[i]+'">'+calendarItems(ts)+'</div>').join(''):''}
 <div class="axis">${hours.map(h=>'<small>'+tinyTime(hhmm(h*60))+'</small>').join('')}</div>
 ${dates.map((d,i)=>`<div class="column ${d===today()?'current':''}" data-date="${d}" data-start="${start*60}">${hours.map(h=>btn('slot:'+d+':'+h,'','hour','Add event at '+tinyTime(hhmm(h*60))+' '+short(d))).join('')}
 ${layoutEvents(all[i]).map(({event:e,lane,width})=>`<button class="calendarItem block ${e.routine||e.repeat?'routine':''} ${e.done?'done':''}" data-action="edit:${e.isTask?'task':'event'}:${e.id}" style="top:${(mins(e.start)-start*60)*44/60}px;height:${Math.max(21,(mins(e.end)-mins(e.start))*44/60-2)}px;left:calc(${lane*100/width}% + 2px);width:calc(${100/width}% - 4px)" title="${esc(e.title)} · ${tinyTime(e.start)} · Drag to reschedule"><span>${esc(e.title)}</span><small>${tinyTime(e.start)}</small></button>`).join('')}
 ${d===today()?'<div class="nowline" data-start="'+start*60+'"></div>':''}</div>`).join('')}
 </div></div></section>`
}
function layoutEvents(events){
 let group=[],ends=[],limit=0
 const blocks=[]
 for(const event of events){
  const t=mins(event.start)
  if(t>=limit){group=[];ends=[]}
  let lane=ends.findIndex(e=>e<=t)
  if(lane<0)lane=ends.length
  ends[lane]=mins(event.end)
  limit=Math.max(limit,ends[lane])
  const entry={event,lane}
  blocks.push(entry);group.push(entry)
  for(const block of group)block.width=ends.length
 }
 return blocks
}
function parseLine(text,base,inWeek){
 let dayKey=base,repeat,clock,duration=60
 let title=text.trim()
 title=title.replace(/\bfor\s+(\d+)\s*(hours?|hrs?|h|minutes?|mins?|m)\b/i,(_,n,u)=>{duration=+n*(u[0].toLowerCase()==='h'?60:1);return ''})
 title=title.replace(/\b(?:at\s+)?(\d{1,2})(?::(\d\d))?\s*(am|pm)\b/i,(_,h,m,ampm)=>{
  if(+h>12||+h<1||+m>59)throw Error('Use a time like 4pm or 16:00.')
  clock=(+h%12+(ampm.toLowerCase()==='pm'?12:0))*60+Number(m||0);return ''
 })
 if(clock==null)title=title.replace(/\b(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)\b/,(_,h,m)=>{clock=+h*60+ +m;return ''})
 const days=[]
 title=title.replace(/\b(?:on\s+)?(mon(?:day)?|tue(?:sday|s)?|wed(?:nesday)?|thu(?:rsday|rs)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/gi,(_,d)=>{days.push(weekdays.indexOf(d.toLowerCase().slice(0,3)));return ''})
 const every=/\bevery\b/i.test(title)
 if(/\b(every day|daily)\b/i.test(title))repeat=[0,1,2,3,4,5,6]
 if(/\bweekdays\b/i.test(title))repeat=[1,2,3,4,5]
 if(every&&days.length)repeat=[...new Set(days)]
 if(days.length&&!repeat){
  dayKey=week(base)[(days[0]+6)%7]
  if(!inWeek&&dayKey<base)dayKey=shift(dayKey,7)
 }
 if(repeat){
  dayKey=inWeek?week(base)[0]:base
  while(!repeat.includes(date(dayKey).getDay()))dayKey=shift(dayKey,1)
 }
 title=title.replace(/\b(today|tomorrow|tmr|daily|every day|every weekday[s]?|weekdays)\b/gi,s=>{if(/^(tomorrow|tmr)$/i.test(s))dayKey=shift(base,1);return ''})
 if(repeat)title=title.replace(/\bevery\b/i,'')
 title=title.replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})\b/i,(_,m,d)=>{
  let year=date(base).getFullYear()
  const md='-'+pad(months.indexOf(m.toLowerCase())+1)+'-'+pad(+d)
  if(year+md<base)year++
  dayKey=year+md
  if(key(date(dayKey))!==dayKey)throw Error('Check the calendar date.')
  return ''
 })
 title=title.replace(/\s+/g,' ').trim().replace(/^[, ]+|[, ]+$/g,'')
 if(!title||title.length>100)throw Error('Give each item a name of 1–100 characters.')
 const item={title:title[0].toUpperCase()+title.slice(1),id:uid(),date:dayKey,cat:1,done:false}
 if(clock==null&&!repeat)return item
 clock??=540
 if(duration<1||duration>1440||clock>=1439)throw Error('Choose a shorter duration or an earlier start.')
 return {...item,start:hhmm(clock),end:hhmm(Math.min(clock+duration,1439)),symbol:0,...(repeat?{repeat}:{})}
}
function sortItems(input){
 const lines=input.value.split('\n').map(s=>s.trim()).filter(Boolean)
 if(!lines.length){input.focus();return notify('Add a thought first.')}
 let items
 try{items=lines.map(s=>parseLine(s,day,page==='Week'))}catch(e){return notify(e.message)}
 const scheduled=items.filter(x=>x.start),tasks=items.filter(x=>!x.start)
 db.events.push(...scheduled);db.tasks.unshift(...tasks)
 if(input.id==='inbox')store.removeItem('lifeos.draft')
 if(page==='Week'){day=items[0].date;$('.weekscroll').scrollLeft=Math.max(0,((date(day).getDay()+6)%7-1)*120)}
 save();render()
 notify([scheduled.length?scheduled.length+' scheduled':'',tasks.length?tasks.length+' added to your list':''].filter(Boolean).join(' · '))
}
function dictate(){
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
 if(!Speech){$('#inbox').focus();return notify('Use your keyboard’s microphone to dictate here.')}
 const speech=new Speech()
 speech.lang=navigator.language||'en-US'
 speech.onresult=e=>{
  const box=$('#inbox')
  const words=e.results[0][0].transcript.replace(/\s*new line\s*/gi,'\n')
  const draft=box?.value??store.getItem('lifeos.draft')??''
  const combined=(draft?draft+'\n':'')+words
  if(box)box.value=combined
  store.setItem('lifeos.draft',combined)
 }
 speech.onerror=()=>notify('Voice input unavailable. Try keyboard dictation.')
 speech.onend=()=>$('.capture .icon')?.classList.remove('listening')
 try{speech.start();$('.capture .icon').classList.add('listening')}catch{speech.onerror()}
}
function annual(){
 return db.years?.[planYear]||{word:'Steady',motto:'Small things, done every day.',scores:[6,7,8,6,8,7,4,7],goals:[]}
}
function editYear(){
 db.years??={}
 return db.years[planYear]??=annual()
}
function wheel(scores){
 const point=(i,r)=>[200+Math.sin(i*Math.PI/4)*r,154-Math.cos(i*Math.PI/4)*r]
 const poly=rs=>rs.map((r,i)=>point(i,r).join(',')).join(' ')
 return `<svg class="wheel" viewBox="0 0 400 310" role="img" aria-label="Life wheel">
 ${[27,54,81,108].map(r=>'<polygon points="'+poly(areas.map(()=>r))+'"/>').join('')}
 ${areas.map((area,i)=>{
 const [x,y]=point(i,108),[tx,ty]=point(i,132)
 return `<path d="M200 154L${x} ${y}"/><text x="${tx}" y="${ty+3}" text-anchor="middle">${area}</text>`
 }).join('')}
 <polygon class="shape" points="${poly(scores.map(x=>x*10.8))}"/>
 ${scores.map((s,i)=>{const [x,y]=point(i,s*10.8);return `<circle cx="${x}" cy="${y}" r="3.6"/>`}).join('')}</svg>`
}
function heatmap(y){
 const first=y+'-01-01',offset=(date(first).getDay()+6)%7
 const days=Array.from({length:new Date(y,1,29).getDate()===29?366:365},(_,i)=>shift(first,i))
 let logged=0
 const counts={}
 for(const t of [...db.tasks,...db.events]){
  for(const d of t.repeat?t.checked||[]:t.done?[t.date]:[])counts[d]=(counts[d]||0)+1
 }
 for(const h of db.habits)for(const d of h.dates)counts[d]=(counts[d]||0)+1
 const squares=days.map(d=>{
  const l=logFor(d)
  const n=(counts[d]||0)+['pages','water','sleep','move','mood','energy','note','focus'].filter(k=>l[k]!==undefined&&l[k]!==null&&l[k]!=='').length
  if(n)logged++
  return `<button class="square ${d===today()?'current':''}" data-action="openDay:${d}" style="--level:${n?Math.min(.22+n*.095,1):0}" aria-label="${full(d)}" title="${short(d)} · ${n} logged"></button>`
 }).join('')
 return `<section class="card yearDays">${line(y+' in days','calendar',logged+' logged')}
 <div class="heat" style="--weeks:${Math.ceil((offset+days.length)/7)}">${'<i></i>'.repeat(offset)}${squares}</div></section>`
}
function yearView(){
 const {word,motto,scores,goals}=annual()
 const low=areas[scores.indexOf(Math.min(...scores))]
 return `<div class="annual">
 <section class="card word">${line('My word for '+planYear,'compass',ib('year:-1','left','Previous year',14)+ib('year:1','right','Next year',14))}
 ${btn('word',esc(word),'display','Edit annual word and motto')}<p>${esc(motto)}</p>
 <div class="row">${btn('copy',icon('copy',14)+'Plan '+planYear+' with Claude','primary')}<small>Copy your word, wheel and goals into a planning prompt.</small></div></section>
 <section class="card rates">${line('Rate each area, 1 to 10','pulse','tap a bar')}<div class="ratings">${areas.map((a,i)=>`<div><div class="row spread">${a}<b class="display">${scores[i]}</b></div><div class="rate">${Array.from({length:10},(_,n)=>btn('rate:'+i+':'+(n+1),'',n<scores[i]?'lit':'',a+' '+(n+1)+'/10')).join('')}</div></div>`).join('')}</div></section>
 <section class="card lifeWheel">${line('Life wheel','target','avg '+(scores.reduce((a,b)=>a+b)/8).toFixed(1))}
 ${wheel(scores)}<p>Lowest right now: <b>${low}</b>. Start there.</p></section>
 ${heatmap(Math.min(planYear,new Date().getFullYear()))}
 <section class="card goals">${line('Goals for '+planYear,'target',ib('goal','plus','Add goal'))}
 <div class="goalgrid">${goals.map((g,i)=>`<div>${btn('goal:'+i,esc(g.title)+icon('edit',15),'goalTitle')}
 ${bar(pct(count(g.steps),g.steps.length))}
 ${g.steps.map((s,j)=>`<div class="item ${s.done?'done':''}">${check('goalStep:'+i+':'+j,s.done,s.title)}<span class="name">${esc(s.title)}</span></div>`).join('')}</div>`).join('')||empty('Add a goal and its steps','goal')}</div></section></div>`
}
function copyPrompt(){
 const {word,motto,scores,goals}=annual()
 const prompt=`Help me plan ${planYear}. My word is ${word}. ${motto}
My life wheel out of 10: ${areas.map((a,i)=>a+' '+scores[i]).join(', ')}.
Goals and steps: ${goals.map(g=>g.title+': '+g.steps.map(s=>(s.done?'[x] ':'[ ] ')+s.title).join(', ')).join('\n')||'undecided'}.
Ask me one question at a time, then help me make a realistic weekly plan.`
 const fallback=()=>{show(dialogTop('Copy planning prompt')+'<textarea rows="10" readonly>'+esc(prompt)+'</textarea>');modal.querySelector('textarea').select()}
 if(!navigator.clipboard?.writeText)return fallback()
 navigator.clipboard.writeText(prompt).then(()=>notify('Prompt copied. Paste it into Claude.')).catch(fallback)
}

const due=(h,d)=>!h.days||h.days.includes(date(d).getDay())
const todaysHabits=()=>db.habits.filter(h=>due(h,day))
function quitCard(){
 const list=db.quits||[]
 return `<section class="card streaks">${line('Streaks','flame',ib('quit','plus','Add quit streak'))}
 ${list.map((q,i)=>{
 const n=Math.max(0,Math.round((date(today())-date(q.date))/86400000))
 return btn('quit:'+i,`<span>${esc(q.title)}<small>Since ${short(q.date)}, ${q.date.slice(0,4)}</small></span><b>${n}d</b>`,'item')
 }).join('')||empty('Track days since quitting','quit')}</section>`
}
function checkin(){
 const l=logFor()
 return `<div class="level"><span>Mood</span>${moods.map((m,i)=>btn('mood:'+i,face(i),l.mood===i?'picked':'',m)).join('')}</div>
 <div class="level"><span>Energy</span>${Array.from({length:5},(_,i)=>btn('energy:'+(i+1),String(i+1),l.energy===i+1?'picked':'','Energy '+(i+1)+' of 5')).join('')}</div>`
}
function runForm(name,content,action,del=''){
 show(dialogTop(name)+form(content,'Save',del?btn(del,icon('trash',16)+'Delete','danger'):''))
 modal.querySelector('form').onsubmit=e=>{
  e.preventDefault()
  const v=Object.fromEntries(new FormData(e.target))
  for(const k of Object.keys(v)){
   v[k]=v[k].trim()
   if(!v[k])return invalid(e.target.elements[k],'Enter a value.')
  }
  if(action(v,e.target)===false)return
  modal.close();save();render()
 }
}
function targets(){
 runForm('Daily goals',field('Currently reading','book','text',db.book??'Atomic Habits','maxlength="80"')+field('Pages a day','pages','number',db.pageGoal||20,'min="1" max="999"')+field('Minutes of movement','move','number',db.moveGoal||30,'min="1" max="1440"')+field('Glasses of water','water','number',db.waterGoal||8,'min="1" max="16"'),v=>{
  db.book=v.book;db.pageGoal=+v.pages;db.moveGoal=+v.move;db.waterGoal=+v.water
 })
}
function priorities(){
 const tasks=onDay('tasks')
 show(dialogTop('Choose your top 3')+tasks.map(t=>btn('pin:'+t.id,icon(t.top?'check':'plus',16)+esc(t.title),'entry '+(t.top?'accent':''))).join('')+btn('newPriority',icon('plus',16)+'New task','light')+btn('close','Done','primary'))
}
function goalForm(i){
 const g=annual().goals[i]
 runForm(g?'Edit goal':'New goal',field('Goal','title','text',g?.title,'maxlength="100" autofocus')+'<label>Steps, one per line<textarea name="steps" required maxlength="3000" rows="6">'+esc(g?.steps.map(s=>s.title).join('\n'))+'</textarea></label>',(v,f)=>{
  const steps=v.steps.split('\n').map(s=>s.trim()).filter(Boolean).map((title,j)=>({title,done:g?.steps[j]?.title===title&&!!g.steps[j].done}))
  if(!steps.length||!v.title){invalid(f.elements.steps,'Add a goal and at least one step.');return false}
  const list=editYear().goals
  list[i??list.length]={title:v.title,steps}
 },g?'discard:goal:'+i:'')
}
function habitDays(h){
 return '<fieldset><legend>Count this habit on</legend><div class="days">'+week(day).map(d=>`<label><input type="checkbox" name="days" value="${date(d).getDay()}" ${due(h,d)?'checked':''}><span>${fmt(d,{weekday:'short'})}</span></label>`).join('')+'</div></fieldset>'
}
function preferences(){
 return {accent:themes.Orange,background:'#070606',panel:'#1c1b1b',text:'#fcf9f6',muted:'#a39d9b',border:'#ffffff',active:'#ffffff',opacity:62,blur:18,radius:20,...JSON.parse(store.getItem('lifeos.look')||'{}')}
}
function applyLook(p){
 const root=document.documentElement
 for(const k of ['accent','background','panel','text','muted','border','active']){
  const hex=p[k],rgb=hex.slice(1).match(/../g).map(s=>parseInt(s,16))
  root.style.setProperty('--'+k,hex)
  root.style.setProperty('--'+k+'RGB',rgb.join(','))
  if(k==='accent'||k==='active'){
   const brightness=rgb[0]*.299+rgb[1]*.587+rgb[2]*.114
   root.style.setProperty('--'+k+'Ink',brightness>153?'#111':'#fff')
  }
 }
 root.style.setProperty('--opacity',p.opacity/100)
 root.style.setProperty('--radius',p.radius+'px')
 root.style.setProperty('--blur',p.blur+'px')
 store.setItem('lifeos.look',JSON.stringify(p))
}
function appearance(){
 const p=preferences()
 const colors={accent:'Accent',background:'Background',panel:'Glass tint',text:'Text',muted:'Secondary text',border:'Borders',active:'Selected tab'}
 const ranges=[['opacity','Glass opacity',20,100,'%'],['blur','Glass blur',0,42,'px'],['radius','Corners',0,36,'px']]
 show(dialogTop('Appearance')+'<div class="swatches">'+Object.keys(themes).map(name=>btn('theme:'+name,`<i style="background:${themes[name]}"></i>${name}${p.accent===themes[name]?icon('check',14):''}`)).join('')+'</div><div class="colors">'+Object.entries(colors).map(([k,title])=>`<label><input type="color" data-look="${k}" value="${p[k]}">${title}</label>`).join('')+'</div>'+
 ranges.map(([k,title,min,max,unit])=>`<label class="range">${title}<input type="range" min="${min}" max="${max}" data-look="${k}" value="${p[k]}"><output>${p[k]}${unit}</output></label>`).join('')+
 '<div class="row spread">'+btn('defaults','Reset appearance','light')+btn('close','Done','primary')+'</div>','appearance')
}
document.addEventListener('input',e=>{
 const input=e.target,k=input.dataset.look
 if(input.id==='inbox')store.setItem('lifeos.draft',input.value)
 if(!k)return
 const p=preferences()
 if(input.type==='range'){
  p[k]=+input.value;input.nextElementSibling.textContent=input.value+(k==='opacity'?'%':'px')
 }else{
  const max=k==='background'?35:k==='panel'?76:255
  const rgb=input.value.slice(1).match(/../g).map(n=>parseInt(n,16))
  const scale=max/Math.max(max,...rgb)
  p[k]='#'+rgb.map(n=>Math.round(n*scale).toString(16).padStart(2,'0')).join('')
 }
 applyLook(p)
})
document.addEventListener('keydown',e=>{
 if(e.key!=='Enter'||e.isComposing)return
 if(e.target.id==='quick'||e.target.id==='inbox'&&(e.metaKey||e.ctrlKey)){
  e.preventDefault();sortItems(e.target)
 }
})
function extraAction(act,a,id,b){
 const log=()=>db.logs[day]??={}
 switch(act){
  case 'palette':return appearance()
  case 'defaults':store.removeItem('lifeos.look');applyLook(preferences());return appearance()
  case 'theme':applyLook({...preferences(),accent:themes[a]});return appearance()
  case 'targets':return targets()
  case 'priorities':return priorities()
  case 'pin':{
   const t=db.tasks.find(x=>x.id===a)
   if(!t.top&&topTasks().length>=3){modal.querySelector('h2').textContent='Uncheck a priority first';return}
   t.top=!t.top;t.sample=false;save();render();return priorities()
  }
  case 'adjust':{
   const l=log()
   if(a==='move')l.moves=[...l.moves||[],l.move||0].slice(-40)
   l[a]=Math.max(0,Math.min(({sleep:24,move:1440,water:99,pages:9999})[a],(l[a]||0)+Number(id)))
   if(l.sample){l.edited=[...new Set([...(l.edited||[]),a])]}break
  }
  case 'undo':if(!logFor().moves?.length)return notify('No movement to undo.');log().move=log().moves.pop();break
  case 'energy':log().energy=+a;break
  case 'quit':{
   const q=db.quits?.[a]
   return runForm(q?'Edit streak':'Quit streak',field('What did you quit?','title','text',q?.title,'maxlength="80" placeholder="e.g. Smoking" autofocus')+field('Quit date','date','date',q?.date||today(),'max="'+today()+'"'),v=>{
    const list=db.quits??=[];list[a??list.length]=v
   },q?'discard:quit:'+a:'')
  }
  case 'discard':return confirmAction('Delete '+a+'?','This cannot be undone.','confirmed:'+a+':'+id)
  case 'confirmed':(a==='quit'?db.quits:editYear().goals).splice(+id,1);modal.close();break
  case 'event':{
   const e=db.events.find(x=>x.id===a)
   if(e.repeat)e.checked=e.checked?.includes(day)?e.checked.filter(d=>d!==day):[...e.checked||[],day]
   else e.done=!e.done
   e.sample=false;break
  }
  case 'mic':return dictate()
  case 'sort':return sortItems($('#inbox'))
  case 'example':$('#quick').value=examples[a];$('#quick').focus();return
  case 'hint':{
   const el=$('#inbox')
   el.value+=(el.value?'\n':'')+b.textContent;store.setItem('lifeos.draft',el.value);el.focus();return
  }
  case 'slot':return editor('event',null,+id,a)
  case 'openDay':day=a;return navigate('Overview')
  case 'year':planYear=Math.max(1000,Math.min(9999,planYear+Number(a)));return render(true)
  case 'rate':editYear().scores[+a]=+id;break
  case 'word':return runForm('My word for '+planYear,field('Word','word','text',annual().word,'maxlength="22" autofocus')+field('Motto','motto','text',annual().motto,'maxlength="140"'),v=>Object.assign(editYear(),v))
  case 'goal':return goalForm(a)
  case 'goalStep':{const s=editYear().goals[a].steps[id];s.done=!s.done;break}
  case 'copy':return copyPrompt()
  default:return
 }
 save();render()
}
function meView(){
 return `<div class="split"><section class="card profile">${line('Me','user',ib('settings','settings','Settings'))}
 <h1 class="display">${esc(db.name)}</h1><p id="cloudStatus">${esc(syncMessage)}</p><div class="links">${[['settings','settings','Profile & backups'],['palette','palette','Appearance'],['go:Habits','habits','Habits'],['go:Tasks','tasks','Tasks'],['go:Calendar','calendar','Calendar'],['targets','target','Daily goals'],['search','search','Search']].map(([action,g,label])=>btn(action,icon(g,18)+label+icon('right',15))).join('')}</div></section><div class="stack">${timerCard()}${quitCard()}</div></div>`
}
