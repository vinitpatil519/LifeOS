import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import valid from '../public/validate.js'

const read=name=>readFileSync(new URL('../public/'+name+'.js',import.meta.url),'utf8')
const app=read('app')
function planner(){
 const db={name:'Test',minutes:25,events:[],tasks:[],habits:[],logs:{}}
 const env={db,document:{addEventListener(){}}}
 runInNewContext(app.slice(app.indexOf('const pad='),app.indexOf('const esc='))+
  app.slice(app.indexOf('const onDay='),app.indexOf('const count='))+
  read('planner')+'\n'+read('calendar'),env)
 return env
}
const mon='2026-12-14',wed='2026-12-16',fri='2026-12-18'
const task={id:'a',date:mon,title:'Pack',done:true,cat:1,top:true}
const event={id:'b',date:mon,title:'Run',done:true,cat:2,symbol:1,start:'09:10',end:'09:55',sample:true}

test('weekday and month moves keep duration, identity, completion and category',()=>{
 const {db,moveCalendarItem:move,eventsFor}=planner()
 db.events.push(event)
 const changed=move(db,'event',event,mon,wed,825)
 assert.equal(eventsFor(mon).length,0)
 assert.deepEqual({...changed.next},{...event,date:wed,start:'13:45',end:'14:30',sample:false})
 const monthly=move(db,'event',changed.next,wed,fri)
 assert.deepEqual({...monthly.next},{...changed.next,date:fri})
 assert.ok(valid(db))
 assert.ok(monthly.undo())
 assert.ok(changed.undo())
 assert.deepEqual(db.events,[event])
})

test('a recurring occurrence can move independently, including the first one',()=>{
 for(const from of [mon,wed]){
  const {db,moveCalendarItem:move,eventsFor}=planner()
  const series={...event,repeat:[1,3,5],checked:[from,fri]}
  db.events.push(series)
  const moved=move(db,'event',series,from,fri,540)
  assert.equal(eventsFor(from).length,0)
  assert.equal(eventsFor(fri).length,2)
  assert.equal(eventsFor('2026-12-21')[0].start,'09:10')
  assert.equal(eventsFor('2026-12-21')[0].done,false)
  assert.equal(moved.next.done,true)
  assert.notEqual(moved.next.id,event.id)
  assert.equal(moved.next.repeat,undefined)
  assert.deepEqual([...db.events[0].checked],[fri])
  assert.equal(move(db,'event',db.events[0],from,wed,600),undefined)
  assert.ok(valid(db))
  assert.ok(moved.undo())
  assert.deepEqual(db.events,[series])
  assert.equal(eventsFor(from)[0].done,true)
  series.excluded=['2026-02-31']
  assert.equal(valid(db),false)
 }
})

test('a task can move from List to a time and back without becoming a duplicate',()=>{
 const {db,moveCalendarItem:move,eventsFor}=planner()
 db.tasks.push(task)
 const {next}=move(db,'task',task,mon,wed,570)
 assert.deepEqual({...next},{...task,date:wed,sample:false,start:'09:30',end:'10:30'})
 assert.ok(valid(db))
 assert.equal(eventsFor(wed)[0].isTask,true)
 assert.equal(db.events.length,0)
 const untimed=move(db,'task',next,wed,fri,null)
 assert.deepEqual({...untimed.next},{...task,date:fri,sample:false})
 assert.equal(db.tasks.length,1)
 assert.equal(eventsFor(fri).length,0)
 assert.ok(valid(db))
 untimed.next.done=false
 assert.equal(untimed.undo(),false)
 untimed.next.start='24:00'
 assert.equal(valid(db),false)
})

test('a full Top 3, unchanged position or invalid time never modifies the planner',()=>{
 const {db,moveCalendarItem:move}=planner()
 db.events.push(event)
 db.tasks.push(task,...[1,2,3].map(id=>({...task,id:String(id),date:wed})))
 const before=JSON.stringify(db)
 assert.match(move(db,'task',task,mon,wed,600).error,/Top 3/)
 assert.equal(move(db,'event',event,mon,mon,550),undefined)
 assert.equal(move(db,'event',event,mon,wed,1410),undefined)
 assert.equal(move(db,'event',event,mon,wed,null),undefined)
 assert.equal(JSON.stringify(db),before)
})

test('quarter-hour snapping respects grid edges, midnight and horizontal moves',()=>{
 const {snapCalendarTime:snap}=planner()
 assert.equal(snap(694,420,1320,event),690)
 assert.equal(snap(553,420,1320,event),550)
 assert.equal(snap(400,420,1320,task),420)
 assert.equal(snap(1319,420,1320,task),1260)
 assert.equal(snap(1439,420,1440,event),1380)
})
