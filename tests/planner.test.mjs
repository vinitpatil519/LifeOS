import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const source=readFileSync(new URL('../public/planner.js',import.meta.url),'utf8')
const helpers=readFileSync(new URL('../public/app.js',import.meta.url),'utf8')
const dateHelpers=helpers.slice(helpers.indexOf('const pad='),helpers.indexOf('const esc='))
const context={document:{addEventListener(){}}}
runInNewContext(dateHelpers+source,context)
const {parseLine,layoutEvents}=context

test('Week resolves natural dates, recurrence and durations',()=>{
 const e=parseLine('Dentist Tue 4pm','2026-12-20',true)
 assert.equal(e.date,'2026-12-15')
 assert.equal(e.start,'16:00')
 assert.equal(e.title,'Dentist')
 assert.equal(parseLine('Dentist Tue 4pm','2026-12-20',false).date,'2026-12-22')
 const gym=parseLine('gym every mon wed fri 7am for 45 min','2026-12-20',true)
 assert.equal(gym.start,'07:00')
 assert.equal(gym.end,'07:45')
 assert.deepEqual([...gym.repeat],[1,3,5])
 assert.equal(parseLine('team call tomorrow 13:15','2026-12-31',false).date,'2027-01-01')
 assert.equal(parseLine('buy flowers','2026-12-20',true).start,undefined)
 assert.throws(()=>parseLine('call 17pm','2026-12-20',true))
})

test('simultaneous events use adjacent columns and release them afterward',()=>{
 const blocks=layoutEvents([{start:'07:00',end:'08:00'},{start:'07:30',end:'08:15'},{start:'08:15',end:'08:45'}])
 assert.deepEqual(Array.from(blocks,b=>[b.width,b.lane]),[[2,0],[2,1],[1,0]])
})

test('habit streaks skip days off and stop at the first missed scheduled date',()=>{
 const streak=helpers.slice(helpers.indexOf('function streak('),helpers.indexOf('function habits('))
 const run=runInNewContext("const day='2026-12-20';"+streak+";streak",context)
 const dates=['2026-12-14','2026-12-16','2026-12-18']
 assert.equal(run({days:[1,3,5],dates}),3)
 assert.equal(run({days:[1,3,5],dates:[dates[0],dates[2]]}),1)
})
