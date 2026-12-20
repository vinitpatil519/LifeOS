import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Readable} from 'node:stream'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {handler} from '../server.mjs'
import valid from '../public/validate.js'

const data={name:'Vinit',minutes:25,tasks:[{date:'2026-12-20',cat:1,title:'Plan week',id:'1',done:false}],events:[],habits:[],logs:{}}
test('backup validation checks dates, event ranges and ids',()=>{
 assert.ok(valid(data))
 for(const edit of [{date:'2026-02-29'},{title:' '},{cat:7},{id:'" onload="'}])
  assert.ok(!valid({...data,tasks:[{...data.tasks[0],...edit}]}))
 assert.ok(!valid({...data,events:[{...data.tasks[0],id:'2',symbol:1,start:'09:00',end:'08:00'}]}))
 assert.ok(!valid({...data,logs:{'2026-12-20':{mood:7}}}))
})
test('paired devices share changes and an outdated write cannot replace newer data',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'lifeos-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 async function request(method='GET',body,token='test',url='/api/planner'){
  const req=Object.assign(Readable.from(body?[JSON.stringify(body)]:[]),{method,url,headers:{authorization:'Bearer '+token}})
  let status,result
  await handler(dir,'test')(req,{setHeader(){},writeHead(code){status=code},end(raw){result=JSON.parse(raw)}})
  return {status,result}
 }
 assert.equal((await request('GET',null,'wrong')).status,401)
 assert.equal((await request('GET',null,'test','/.data/pair')).status,404)
 assert.equal((await request()).result.version,0)
 assert.equal((await request('PUT',{data,version:0})).status,200)
 const pc=(await request()).result
 const phone=(await request()).result
 assert.deepEqual(pc.data,data)
 phone.data.tasks[0].done=true
 assert.equal((await request('PUT',phone)).result.version,2)
 assert.equal((await request('PUT',pc)).status,409)
 assert.equal((await request('PUT',{version:2,data:{}})).status,400)
 assert.equal((await request()).result.data.tasks[0].done,true)
})

test('dashboard records validate alongside older backups',()=>{
 const planner={...data,
  logs:{'2026-12-20':{water:5,sleep:7.5,move:30,pages:15,energy:4,mood:2,moves:[5,15]}},
  quits:[{title:'Smoking',date:'2026-12-19'}],
  habits:[{title:'Gym',id:'gym',cat:2,symbol:2,dates:[],days:[1,3,5]}],
  years:{2027:{word:'Steady',motto:'One day at a time.',scores:[6,7,8,6,8,7,4,7],goals:[{title:'Read',steps:[{title:'Choose a book',done:false}]}]}}
 }
 assert.ok(valid(data))
 assert.ok(valid(planner))
 for(const edit of [{waterGoal:0},{moveGoal:-1},{logs:{'2026-12-20':{water:'six'}}},{habits:[{...planner.habits[0],days:[]}]},{years:{2027:{...planner.years[2027],scores:[8]}}}])
  assert.equal(valid({...planner,...edit}),false)
})
