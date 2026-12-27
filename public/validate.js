function valid(data){
 const isDate=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
 const isTime=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t)
 const timed=x=>isTime(x.start)&&isTime(x.end)&&x.start<x.end
 const range=(n,max,min=0)=>Number.isInteger(n)&&n>=min&&n<=max
 const text=(s,max=100)=>typeof s==='string'&&s.trim().length>0&&s.length<=max
 const list=(array,fn)=>Array.isArray(array)&&array.every(fn)
 const optional=(x,fn)=>x===undefined||fn(x)
 const weekdays=days=>list(days,n=>range(n,6))&&days.length>0&&days.length<=7
 const log=l=>l&&typeof l==='object'&&!Array.isArray(l)&&
  optional(l.note,n=>typeof n==='string'&&n.length<=12000)&&
  (l.mood==null||range(l.mood,4))&&optional(l.energy,n=>range(n,5,1))&&
  optional(l.focus,n=>range(n,1e7))&&optional(l.sleep,n=>typeof n==='number'&&range(n*2,48))&&
  optional(l.water,n=>range(n,99))&&optional(l.move,n=>range(n,1440))&&
  optional(l.edited,arr=>list(arr,k=>['water','sleep','move','pages'].includes(k)))&&optional(l.moves,arr=>list(arr,n=>range(n,1440)))&&optional(l.pages,n=>range(n,9999))
 if(!data||!text(data.name,24)||!range(data.minutes,180,1))return false
 if(!data.logs||typeof data.logs!=='object'||Array.isArray(data.logs))return false
 if(!Object.entries(data.logs).every(([s,l])=>isDate(s)&&log(l)))return false
 if(!optional(data.book,b=>text(b,80))||!optional(data.waterGoal,n=>range(n,16,1))||
  !optional(data.stepGoal,n=>range(n,100000,1))||!optional(data.moveGoal,n=>range(n,1440,1))||!optional(data.pageGoal,n=>range(n,999,1)))return false
 if(!optional(data.quits,qs=>list(qs,q=>q&&text(q.title,80)&&isDate(q.date))))return false
 if(data.years!==undefined){
  if(!data.years||typeof data.years!=='object'||Array.isArray(data.years))return false
  for(const [y,p] of Object.entries(data.years)){
   if(!/^\d{4}$/.test(y)||!p||!text(p.word,22)||!text(p.motto,140))return false
   if(!list(p.scores,n=>range(n,10,1))||p.scores.length!==8)return false
   if(!list(p.goals,g=>g&&text(g.title)&&list(g.steps,s=>s&&text(s.title,3000)&&typeof s.done==='boolean')))return false
  }
 }
 const ids=new Set()
 return ['events','tasks','habits'].every(k=>list(data[k],x=>{
  if(!x||typeof x.id!=='string'||!/^[a-z0-9]{1,40}$/.test(x.id)||ids.has(x.id)||!text(x.title)||!range(x.cat,4))return false
  ids.add(x.id)
  if(k==='tasks')return isDate(x.date)&&typeof x.done==='boolean'&&(x.start===undefined&&x.end===undefined||timed(x))
  if(!range(x.symbol,10))return false
  if(k==='habits')return list(x.dates,isDate)&&optional(x.days,weekdays)
  return isDate(x.date)&&timed(x)&&optional(x.repeat,weekdays)&&optional(x.checked,ds=>list(ds,isDate))&&optional(x.excluded,ds=>list(ds,isDate))
 }))
}
if(typeof module!=='undefined')module.exports=valid
