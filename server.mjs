import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {networkInterfaces} from 'node:os'
import {readFileSync,writeFileSync,mkdirSync,existsSync,renameSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import valid from './public/validate.js'

const root=fileURLToPath(new URL('.',import.meta.url))
const mime={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',svg:'image/svg+xml',webp:'image/webp',woff2:'font/woff2',txt:'text/plain'}
const assets=['index.html','app.js','style.css','icons.js','validate.js','mark.svg','display.woff2','planner.js','calendar.js','ui.woff2','font-license.txt']
export function handler(dir,token){
 const file=resolve(dir,'planner.json')
 return async (req,res)=>{
  const send=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
  try{
   const path=req.url.split('?')[0]
   if(path!=='/api/planner'){
    const asset=path==='/'?'index.html':path.slice(1)
    if(!assets.includes(asset))return send(404,{})
    const bytes=readFileSync(resolve(root,'public',asset))
    res.writeHead(200,{'Content-Type':mime[asset.split('.').pop()]});res.end(bytes);return
   }
   if(req.headers.authorization!=='Bearer '+token)return send(401,{})
   if(!['GET','PUT'].includes(req.method))return send(405,{})
   let body=''
   req.setEncoding('utf8')
   for await(const chunk of req){body+=chunk;if(body.length>5000000)return send(413,{})}
   const current=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{data:null,version:0}
   if(req.method==='GET')return send(200,current)
   let change
   try{change=JSON.parse(body)}catch{return send(400,{})}
   if(!valid(change?.data))return send(400,{})
   if(change.version!==current.version)return send(409,current)
   const record={version:current.version+1,data:change.data}
   writeFileSync(file+'.tmp',JSON.stringify(record),{mode:0o600})
   renameSync(file+'.tmp',file)
   send(200,record)
  }catch{send(500,{error:'Could not read or write planner data'})}
 }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const dir=resolve(root,'.data')
 mkdirSync(dir,{recursive:true,mode:0o700})
 const tokenFile=resolve(dir,'pair')
 if(!existsSync(tokenFile))writeFileSync(tokenFile,randomBytes(24).toString('hex'),{flag:'wx',mode:0o600})
 const token=readFileSync(tokenFile,'utf8')
 const port=Number(process.env.PORT||3198)
 const share=process.argv.includes('--lan')
 const server=createServer(handler(dir,token))
 server.on('error',e=>{console.error('Cannot start LifeOS.',e.message);process.exitCode=1})
 server.listen(port,share?'0.0.0.0':'127.0.0.1',()=>{
  console.log('Keep pairing links private. Open this link on your PC:')
  console.log('http://127.0.0.1:'+port+'/#pair='+token)
  if(share){
   console.log('On the same trusted Wi-Fi network, open the matching address on your phone:')
   for(const net of Object.values(networkInterfaces()).flat()){
    if(net.family!=='IPv4'||net.internal||! /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(net.address))continue
    const url='http://'+net.address+':'+port+'/#pair='+token
    console.log(url)
    const qr=spawnSync('qrencode',['-t','UTF8','-m','2'],{input:url,encoding:'utf8'})
    if(qr.status===0)console.log(qr.stdout)
   }
  }
 })
}
