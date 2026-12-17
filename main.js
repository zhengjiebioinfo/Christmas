const $ = s => document.querySelector(s)
const dialog=$('dialog'), form=$('form'), card=$('article'), sound=$('#sound')
const seeds=[
  ['雪夜邮局','你拆开了今晚的第一场雪。愿你回家的路上，有灯，有热汤，有人等。'],
  ['小镇面包师','偷偷往你的十二月里塞了一块姜饼。今天也要好好吃饭呀！'],
  ['守夜的星星','愿你一直有勇气许愿，也有运气实现。'],
  ['北风','从很远很远的地方，捎来一个毛茸茸的拥抱。'],
  ['圣诞树','把最亮的那颗星送给你。新的一年，去做你想做的事吧。']
].map(([name,body],id)=>({name,body,id:-id-1}))
let wishes=seeds,current,toastTimer
function toast(msg){
  const out=$('output')
  ;(dialog.open?dialog:document.body).append(out)
  out.textContent=msg
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>out.textContent='',3000)
}
function show(write){
  form.hidden=!write
  card.hidden=write
  if(!dialog.open) dialog.showModal()
}
function read(w){
  current=w
  $('blockquote').textContent=w.body
  $('article p').textContent='—— '+w.name
  show(false)
  chime([76,79,84])
}
function random(){
  const pool=wishes.filter(w=>w.id!==current?.id)
  return pool[Math.floor(Math.random()*pool.length)]
}
$('#next').onclick=$('#random').onclick=()=>read(random())
$('#write').onclick=()=>{show(true); $('textarea').focus()}
$('#close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog && !dialog.matches(':hover'))dialog.close()}
dialog.onclose=()=>{$('output').textContent=''}
const mobile=matchMedia('(max-aspect-ratio:1/1)')
const gifts=[]
function place(){
  const lanes=mobile.matches?[7,92,9,89]:[5,49,57,83,94]
  gifts.forEach((b,i)=>{
    b.hidden=i>=lanes.length
    b.style.left=lanes[i]+'%'
  })
}
for(let i=0;i<5;i++){
  const b=document.createElement('button')
  const [box,bow]=[['#c12430','#ffdb70'],['#138471','#ffdc88'],['#ffcc65','#cd3432'],['#bc2432','#ffdf84'],['#287e89','#ffe6a1']][i]
  b.innerHTML=`<svg viewBox="0 0 52 54" aria-hidden="true">
    <path fill="${box}" d="M7 22h38v27H7z"/>
    <path fill="#280b2355" d="M7 22h38v7H7zM36 28h9v21h-9z"/>
    <path fill="${box}" d="M4 16h44v10H4z"/>
    <path fill="${bow}" d="M22 16h8v33h-8z"/>
    <path fill="none" stroke="${bow}" stroke-width="4" d="M26 16C3 17 9-9 26 16 42-9 49 17 26 16Z"/>
    <path stroke="#fff8" stroke-width="2" d="M5 17h42M8 30v17"/>
    <path fill="#fff5b0" d="m44 1 1.5 5 5 1.5-5 1.5-1.5 5-1.5-5-5-1.5 5-1.5Z"/>
  </svg>`
  b.setAttribute('aria-label','拆开礼物 '+(i+1))
  const speed=21+i*2
  b.style.setProperty('--speed',speed+'s')
  b.style.setProperty('--delay',-speed*[.43,.22,.76,.37,.64][i]+'s')
  b.wish=seeds[i]
  b.onclick=()=>read(b.wish)
  b.onanimationiteration=()=>b.wish=random()
  $('section').append(b)
  gifts.push(b)
}
place()
mobile.onchange=place
let revision=0
async function refresh(){
  const before=revision
  try{
    const r=await fetch('/api/wishes')
    if(!r.ok) throw Error()
    const rows=await r.json()
    if(before!==revision||!rows.length||rows[0].id===wishes[0].id)return
    wishes=[...rows,...seeds]
    gifts.forEach((b,i)=>b.wish=wishes[i])
  }catch{toast('暂时收不到新祝福，稍后自动重试')}
}
refresh()
setInterval(()=>{if(!document.hidden)refresh()},12000)
form.onsubmit=async e=>{
  e.preventDefault()
  const body=$('textarea').value.trim(),name=$('input').value.trim()
  if(!body)return toast('先写几句祝福吧')
  const submit=$('form button')
  submit.disabled=true
  try{
    const r=await fetch('/api/wishes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({body,name})})
    if(r.status===429)return toast('邮局有点忙，请稍等一分钟')
    if(!r.ok)throw Error()
    const w=await r.json()
    revision++
    wishes=[w,...wishes.filter(x=>x.id!==w.id)]
    gifts[0].wish=w
    form.reset()
    dialog.close()
    setTimeout(()=>toast('祝福已寄出，正在雪中飘落'),100)
    chime([72,76,79,84])
  }catch{toast('寄送失败，请稍后再试')}
  finally{submit.disabled=false}
}
$('#share').onclick=async()=>{
  const url=location.href
  try{
    if(navigator.share)await navigator.share({title:document.title,url})
    else{await navigator.clipboard.writeText(url);toast('链接已复制，快分享给朋友吧')}
  }catch(e){if(e.name!=='AbortError')prompt('复制链接分享',url)}
}
let audio,timer
function chime(notes,step=.13){
  if(!audio||audio.state!=='running')return
  notes.forEach((n,i)=>{
    if(!n)return
    const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+i*step
    osc.frequency.value=440*2**((n-69)/12)
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(.09,t+.015)
    gain.gain.exponentialRampToValueAtTime(.0001,t+2)
    osc.connect(gain).connect(audio.destination)
    osc.start(t);osc.stop(t+2)
  })
}
sound.onclick=async()=>{
  if(audio){clearInterval(timer);audio.close();audio=null}
  else{
    audio=new AudioContext()
    await audio.resume()
    const play=()=>chime([76,76,76,0,76,76,76,0,76,79,72,74,76,0,0,0,77,77,77,77,77,76,76,76,76,74,74,76,74,0,79,0,76,76,76,0,76,76,76,0,76,79,72,74,76,0,0,0,77,77,77,77,77,76,76,76,79,79,77,74,72,0,0,0],.34)
    play();timer=setInterval(play,64*340)
  }
  sound.setAttribute('aria-pressed',String(!!audio))
}
const ctx=$('canvas').getContext('2d')
const reduced=matchMedia('(prefers-reduced-motion:reduce)')
let flakes=[],sparks=[]
function resize(){
  ctx.canvas.width=innerWidth;ctx.canvas.height=innerHeight
  flakes=Array.from({length:innerWidth/6},()=>({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:.4+Math.random()**3*2.6}))
}
resize()
addEventListener('resize',resize)
$('#star').onclick=()=>{
  const {x,y,width}= $('#star').getBoundingClientRect()
  if(!reduced.matches) for(let i=0;i<160;i++){
    const a=Math.random()*Math.PI*2,v=Math.random()*7
    sparks.push({x:x+width/2,y:y+width/2,dx:v*Math.cos(a),dy:v*Math.sin(a),life:1})
  }
  toast('✦ 你点亮了圣诞星，快许个愿吧 ✦')
  chime([72,76,79,84,88,91])
}
let last=0
function draw(now){
  requestAnimationFrame(draw)
  if(reduced.matches)return
  const dt=Math.min(2,(now-last)/16.67)
  last=now
  ctx.clearRect(0,0,innerWidth,innerHeight)
  ctx.fillStyle='#fff'
  for(const f of flakes){
    f.y=(f.y+dt*(.25+f.r*.36))%innerHeight
    f.x=(f.x+dt*(.17+.25*Math.sin(now/1500+f.y/90))+innerWidth)%innerWidth
    ctx.globalAlpha=.25+f.r*.2
    ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,7);ctx.fill()
  }
  ctx.fillStyle='#ffdf74'
  sparks=sparks.filter(p=>p.life>0)
  for(const p of sparks){
    ctx.globalAlpha=p.life
    p.x+=p.dx*dt;p.y+=p.dy*dt;p.dy+=.07*dt;p.life-=.009*dt
    ctx.fillRect(p.x,p.y,4,4)
  }
}
requestAnimationFrame(draw)

