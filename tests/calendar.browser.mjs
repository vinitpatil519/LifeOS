// Optional browser regression checks. Run from the project root with the two
// test-only packages listed in README. No network access or user data required.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import binary from '@sparticuz/chromium'

const sat='2026-12-19',sun='2026-12-20'
const fixture={name:'Test',minutes:25,habits:[],logs:{},
 tasks:[{date:sat,id:'t',title:'Read',cat:0,top:true,done:false}],
 events:[{date:sat,id:'a',title:'Lunch',cat:2,symbol:2,start:'09:00',end:'10:30',done:true},
 {date:sun,id:'b',title:'Gym',cat:2,symbol:1,start:'10:00',end:'11:00',done:false}]}

binary.setGraphicsMode=false
for(const touch of [false,true]){
 const browser=await chromium.launch({args:[...binary.args,'--disable-gpu'],executablePath:await binary.executablePath()})
 try{
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1366,height:950},isMobile:touch,hasTouch:touch,timezoneId:'UTC',reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(15000)
  await page.clock.setFixedTime(new Date('2026-12-20T09:00:00Z'))
  await page.goto(pathToFileURL(resolve('public/index.html')).href)
  await page.evaluate(data=>localStorage.setItem('lifeos.v1',JSON.stringify(data)),fixture)
  await page.reload()
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('lifeos.v1')))
  const act=async name=>{
   await page.locator('[data-action="'+name+'"]').click()
   console.log('Opened',name,touch?'touch':'mouse')
  }
  const rect=selector=>page.locator(selector).boundingBox()
  const item=id=>'[data-action="edit:'+id+'"]'
  const slot=(date,hour)=>'[data-action="slot:'+date+':'+hour+'"]'
  const cdp=await page.context().newCDPSession(page)
  const finger=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x,y}]})
  async function drag(selector,target,dy=0,cancel=false){
   const a=await rect(selector),b=await rect(target)
   const x=a.x+a.width/2,y=a.y+8,tx=b.x+b.width/2,ty=b.y+dy
   if(touch){
    await finger('touchStart',x,y)
    await finger('touchMove',tx,ty)
   }else{
    await page.mouse.move(x,y)
    await page.mouse.down()
    await page.mouse.move(tx,ty,{steps:6})
   }
   await page.waitForSelector('.dragLabel')
   if(touch)await finger(cancel?'touchCancel':'touchEnd')
   else{
    if(cancel)await page.keyboard.press('Escape')
    await page.mouse.up()
   }
   assert.equal(await page.locator('dialog[open],.dragLabel,.dropPreview,.dragSource').count(),0)
  }
  await act('go:Week')
  await page.locator('#quick').fill('Bank appointment')
  await drag(item('event:a'),slot(sun,10),19,true)
  assert.deepEqual(await read(),fixture)
  await drag(item('event:a'),slot(sun,10),19)
  let data=await read()
  assert.deepEqual(data.events[0],{...fixture.events[0],date:sun,start:'10:15',end:'11:45',sample:false})
  assert.equal(await page.locator('.column[data-date="'+sun+'"] .block').count(),2)
  assert.ok((await rect(item('event:a'))).width<(await rect(slot(sun,10))).width*.55)
  assert.equal(await page.locator('#quick').inputValue(),'Bank appointment')
  await page.locator('#notice button').click()
  assert.deepEqual(await read(),fixture)
  await drag(item('task:t'),slot(sun,11),11)
  data=await read()
  assert.deepEqual(data.tasks[0],{...fixture.tasks[0],date:sun,start:'11:15',end:'12:15',sample:false})
  await drag(item('task:t'),'.dayTasks[data-date="'+sat+'"]',12)
  assert.deepEqual((await read()).tasks[0],{...fixture.tasks[0],sample:false})
  if(touch){
   const a=await rect(item('event:a')),scroll=await rect('.weekscroll')
   const y=a.y+8
   await finger('touchStart',a.x+a.width/2,y)
   await finger('touchMove',scroll.x+53,y)
   await page.waitForFunction(()=>document.querySelector('.weekscroll').scrollLeft<1)
   const monday=await rect(slot('2026-12-14',9))
   await finger('touchMove',monday.x+monday.width/2,y)
   await finger('touchEnd')
   assert.equal((await read()).events[0].date,'2026-12-14')
   assert.equal((await read()).events[0].start,'09:00')
   await page.locator('#notice button').click()
   console.log('LifeOS touch edge scrolling PASS')
  }
  await act('go:Calendar')
  await drag(item('event:a'),'.monthCell[data-date="'+sun+'"]',15)
  assert.deepEqual((await read()).events[0],{...fixture.events[0],date:sun,sample:false})
  const edit=page.locator(item('event:a'))
  if(touch)await edit.tap()
  else await edit.click()
  assert.equal(await page.locator('dialog input[name=date]').inputValue(),sun)
  await page.reload()
  assert.equal((await read()).events[0].date,sun)
  await act('go:Week')
  await page.locator('#quick').fill('Journal every day 9am')
  await page.locator('#quick').press('Enter')
  await page.locator('.weekscroll').evaluate(el=>el.scrollLeft=el.scrollWidth)
  const series=(await read()).events.at(-1)
  await drag('.column[data-date="'+sat+'"] '+item('event:'+series.id),slot(sun,11),8)
  data=await read()
  assert.deepEqual(data.events.find(e=>e.id===series.id).excluded,[sat])
  assert.equal(data.events.at(-1).start,'11:00')
  assert.equal(data.events.at(-1).repeat,undefined)
  assert.equal(await page.locator(item('event:'+series.id)).count(),6)
  assert.deepEqual(errors,[])
  console.log('LifeOS browser PASS',touch?'390x844 touch':'1366x950 mouse','cancel, drag, overlap, undo, schedule, unschedule, month, edit and reload')
 }finally{await browser.close()}
}
