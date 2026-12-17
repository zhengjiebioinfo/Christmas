import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, chownSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'

const dir = process.env.DATA_DIR || './data'
mkdirSync(dir, {recursive:true})
if (process.getuid?.() === 0 && dir === '/data' && process.env.CONTAINER_USER === 'node') {
  chownSync(dir,1000,1000)
  process.setgroups([])
  process.setgid(1000)
  process.setuid(1000)
}
const db = new DatabaseSync(join(dir,'wishes.sqlite'))
db.exec(`CREATE TABLE IF NOT EXISTS wishes (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL
)`)
const insert = () => db.prepare('INSERT INTO wishes(name,body,created) VALUES(?,?,?) RETURNING *')
const recent = () => db.prepare('SELECT * FROM wishes ORDER BY id DESC LIMIT 100')
const dev = !process.argv.includes('--production') && await import('vite').then(v =>
  v.createServer({server:{middlewareMode:true,hmr:false,fs:{deny:['**/data/**','**/*.sqlite*','.env','.env.*','*.{crt,pem}','**/.git/**']}}}))
const mime = {'.txt':'text/plain','.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2','.svg':'image/svg+xml'}
const counts = new Map()
setInterval(()=>counts.clear(),60000).unref()

createServer(async (req,res)=>{
  const path = req.url.split('?')[0]
  const json = (status,data)=>res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(data))
  try {
    if(path==='/health') return json(200,{ok:true})
    if(path==='/api/wishes'){
      if(req.method==='GET') return json(200,recent().all())
      if(req.method!=='POST') return json(405,{})
      if(req.headers['content-type']?.split(';')[0]!=='application/json') return json(415,{})
      const ip=req.socket.remoteAddress
      const count=counts.get(ip)||0
      if(count>=60) return json(429,{})
      counts.set(ip,count+1)
      let raw=''
      req.setEncoding('utf8')
      for await(const part of req){
        raw+=part
        if(raw.length>4096) return json(413,{})
      }
      let input
      try { input=JSON.parse(raw) } catch { return json(400,{}) }
      if(typeof input?.body!=='string'||typeof input.name!=='string') return json(400,{})
      const body=input.body.trim(), name=input.name.trim()||'匿名朋友'
      if(!body||body.length>160||name.length>16) return json(400,{})
      return json(201,insert().get(name,body,Date.now()))
    }
    if(dev) return dev.middlewares(req,res)
    const file=path==='/'?'/index.html':path
    const type=mime[extname(file)]
    if(!type||!/^\/(assets\/)?[\w.-]+$/.test(file)) return json(404,{})
    const data=await readFile('dist'+file)
    res.writeHead(200,{'Content-Type':type}).end(data)
  } catch(e){
    if(e.code==='ENOENT') return json(404,{})
    console.error(e)
    json(500,{})
  }
}).listen(Number(process.env.PORT||3000),dev?'127.0.0.1':'0.0.0.0',function(){
  console.log('http://localhost:'+this.address().port)
})



