'use strict'

function calendarItems(items){
 const rows=items.map(item=>{
  const timed=!!item.start,task=!timed||item.isTask
  const label=(timed?tinyTime(item.start)+' · ':'')+item.title
  const content=(timed?'<time>'+tinyTime(item.start)+'</time>':'')+esc(item.title)
  return btn('edit:'+(task?'task:':'event:')+item.id,content,'calendarItem'+(item.done?' done':''),label+' · Drag to reschedule')
 })
 if(rows.length>2){
  const extra=rows.length-2
  rows.push(`<button class="moreItems" data-action="moreItems:${extra}" aria-expanded="false">+${extra} more</button>`)
 }
 return rows.join('')
}
function toggleCalendarItems(button){
 const expanded=button.parentElement.classList.toggle('expanded')
 button.textContent=expanded?'Less':'+'+button.dataset.action.split(':')[1]+' more'
 button.setAttribute('aria-expanded',expanded)
}

// A date-only drop keeps the current time. Dropping into List clears a task's time.
function moveCalendarItem(data,type,item,from,to,start){
 const task=type==='task'
 if(!data[type+'s'].includes(item)||(task?item.date!==from:!occursOn(item,from)))return
 const next={...item,date:to,sample:false}
 if(start===null){
  if(!task)return
  delete next.start
  delete next.end
 }else if(start!==undefined){
  const duration=item.start?mins(item.end)-mins(item.start):60
  if(!Number.isInteger(start)||start<0||start+duration>1439)return
  next.start=hhmm(start)
  next.end=hhmm(start+duration)
 }
 if(to===from&&next.start===item.start)return
 if(task&&item.top&&data.tasks.filter(t=>t!==item&&t.date===to&&t.top).length>=3){
  return {error:'Top 3 is full on '+short(to)+'. Unpin a task first.'}
 }
 const list=data[type+'s'],index=list.indexOf(item)
 let source
 if(!task&&item.repeat){
  // A moved occurrence has its own completion state and never changes later dates.
  next.id=uid()
  next.done=!!item.checked?.includes(from)
  delete next.repeat
  delete next.checked
  delete next.excluded
  source={...item,excluded:[...item.excluded||[],from],checked:(item.checked||[]).filter(d=>d!==from)}
  list[index]=source
  list.push(next)
 }else list[index]=next
 const snapshot=JSON.stringify([source,next])
 return {next,undo(){
  if(list!==data[type+'s']||!list.includes(next)||source&&!list.includes(source)||snapshot!==JSON.stringify([source,next]))return false
  if(task&&item.top&&list.filter(t=>t!==next&&t.date===from&&t.top).length>=3)return false
  if(source)list.splice(list.indexOf(next),1)
  list[list.indexOf(source||next)]=item
  return true
 }}
}

function snapCalendarTime(minutes,first,last,item){
 const duration=item.start?mins(item.end)-mins(item.start):60
 const latest=Math.min(last,1439)-duration
 // Horizontal drags preserve hand-entered times such as 9:10.
 if(item.start&&Math.abs(minutes-mins(item.start))<7.5)return mins(item.start)
 return Math.max(first,Math.min(Math.floor(latest/15)*15,Math.round(minutes/15)*15))
}

let calendarDrag,swallowClick=false
function cancelCalendarDrag(){
 const drag=calendarDrag
 if(!drag)return
 calendarDrag=null
 if(drag.active){
  swallowClick=true
  cancelAnimationFrame(drag.frame)
  drag.source.classList.remove('dragSource')
  drag.target?.classList.remove('dropTarget')
  drag.label.remove()
  drag.preview.remove()
  document.body.classList.remove('dragging')
 }
 if(drag.source.hasPointerCapture?.(drag.pointer))drag.source.releasePointerCapture(drag.pointer)
}

function calendarTarget(drag){
 const {x,y,item,offset}=drag
 const cell=document.elementFromPoint(x,y)?.closest('.column,.dayTasks,.monthCell,.dayhead')
 if(!cell)return
 const date=cell.dataset.date||cell.dataset.action.split(':')[1]
 if(cell.matches('.dayTasks'))return {cell,date,start:drag.type==='task'?null:undefined}
 if(!cell.matches('.column'))return {cell,date}
 const hour=cell.querySelector('.hour').getBoundingClientRect()
 const first=Number(cell.dataset.start),last=first+cell.querySelectorAll('.hour').length*60
 const minutes=first+(y-hour.top-offset)*60/hour.height
 const start=snapCalendarTime(minutes,first,last,item)
 const duration=item.start?mins(item.end)-mins(item.start):60
 return {cell,date,start,top:(start-first)*hour.height/60,height:Math.max(21,duration*hour.height/60-2)}
}

function drawCalendarDrag(drag){
 const drop=calendarTarget(drag)
 if(drag.target!==drop?.cell){
  drag.target?.classList.remove('dropTarget')
  drag.target=drop?.cell
  drag.target?.classList.add('dropTarget')
 }
 const {preview,label,item,x,y}=drag
 if(drop?.top!==undefined){
  if(preview.parentNode!==drop.cell)drop.cell.append(preview)
  preview.style.top=drop.top+'px'
  preview.style.height=drop.height+'px'
 }else preview.remove()
 const timeValue=drop?.start===undefined?item.start:drop.start===null?null:hhmm(drop.start)
 const when=timeValue?tinyTime(timeValue):'List'
 const message=drop?[short(drop.date),when,item.title].filter(Boolean).join(' · '):'Release to cancel'
 if(label.textContent!==message)label.textContent=message
 label.style.left=Math.max(8,Math.min(innerWidth-label.offsetWidth-8,x-label.offsetWidth/2))+'px'
 label.style.top=(y<75?y+24:y-60)+'px'
 return drop
}

function scrollCalendar(drag){
 if(calendarDrag!==drag)return
 const {scroll,x,y}=drag
 const edge=(p,a,b)=>p<a+34?-8:p>b-34?8:0
 if(scroll){
  const rect=scroll.getBoundingClientRect()
  if(y>=rect.top&&y<=rect.bottom)scroll.scrollLeft+=edge(x,rect.left+36,rect.right)
 }
 const dy=edge(y,0,innerHeight-(matchMedia('(max-width:760px)').matches?80:0))
 if(dy)window.scrollBy(0,dy)
 drawCalendarDrag(drag)
 drag.frame=requestAnimationFrame(()=>scrollCalendar(drag))
}

function finishCalendarDrag(drag){
 const drop=drawCalendarDrag(drag)
 cancelCalendarDrag()
 if(!drop)return
 const data=db
 const move=moveCalendarItem(data,drag.type,drag.item,drag.from,drop.date,drop.start)
 if(!move)return
 if(move.error)return notify(move.error)
 const saved=save()
 renderCalendarMove()
 if(!saved)return
 const {next}=move
 notify('Moved to '+short(next.date)+(next.start?' · '+tinyTime(next.start):''),()=>{
  if(db!==data||!move.undo())return notify('This item has changed since the move.')
  const saved=save()
  renderCalendarMove()
  if(saved)notify('Move undone')
 })
}

function renderCalendarMove(){
 const draft=$('.week #quick')?.value
 const expanded=Array.from(main.querySelectorAll('.expanded[data-date]'),el=>el.dataset.date)
 render()
 if(draft)$('#quick').value=draft
 for(const button of main.querySelectorAll('.moreItems')){
  if(expanded.includes(button.parentElement.dataset.date))toggleCalendarItems(button)
 }
}

function enableCalendarDrag(){
 document.addEventListener('pointerdown',e=>{
  if(e.isPrimary===false||e.button!==0||calendarDrag)return
  swallowClick=false
  const source=e.target.closest('.calendarItem')
  if(!source)return
  const [,type,id]=source.dataset.action.split(':')
  const item=db[type+'s'].find(t=>t.id===id)
  if(!item)return
  const from=source.closest('[data-date]').dataset.date
  const offset=source.matches('.block')?e.clientY-source.getBoundingClientRect().top:0
  calendarDrag={source,type,item,from,offset,pointer:e.pointerId,x:e.clientX,y:e.clientY,scroll:source.closest('.weekscroll')}
  source.setPointerCapture?.(e.pointerId)
 })
 document.addEventListener('pointermove',e=>{
  const drag=calendarDrag
  if(!drag||drag.pointer!==e.pointerId)return
  if(!drag.active){
   if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<(e.pointerType==='touch'?9:5))return
   drag.active=true
   drag.label=document.createElement('div')
   drag.label.className='dragLabel'
   drag.preview=document.createElement('div')
   drag.preview.className='dropPreview'
   drag.source.classList.add('dragSource')
   document.body.classList.add('dragging')
   document.body.append(drag.label)
   drag.frame=requestAnimationFrame(()=>scrollCalendar(drag))
  }
  drag.x=e.clientX
  drag.y=e.clientY
 })
 document.addEventListener('pointerup',e=>{
  const drag=calendarDrag
  if(!drag||drag.pointer!==e.pointerId)return
  if(!drag.active){
   cancelCalendarDrag()
   // Touch browsers may suppress the next native click immediately after a drag.
   if(e.pointerType==='touch'&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<9){
    swallowClick=true
    drag.source.click()
   }
   return
  }
  drag.x=e.clientX
  drag.y=e.clientY
  finishCalendarDrag(drag)
 })
 for(const name of ['pointercancel','lostpointercapture']){
  document.addEventListener(name,e=>{if(calendarDrag?.pointer===e.pointerId)cancelCalendarDrag()})
 }
 document.addEventListener('click',e=>{
  if(swallowClick&&e.detail){swallowClick=false;e.preventDefault();e.stopImmediatePropagation()}
 },true)
 document.addEventListener('keydown',e=>{if(e.key==='Escape')cancelCalendarDrag()})
 window.addEventListener('blur',cancelCalendarDrag)
}
