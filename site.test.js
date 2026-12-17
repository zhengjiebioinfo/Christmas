import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

test('Shared wishes survive restart', async t=>{
  const dir=mkdtempSync(join(tmpdir(),'snow-test-'))
  let child,url
  async function start(){
    child=spawn(process.execPath,['server.js','--production'],{
      env:{...process.env,PORT:'0',DATA_DIR:dir},stdio:['ignore','pipe','inherit']
    })
    url=String((await once(child.stdout,'data'))[0]).trim().replace('localhost','127.0.0.1')
  }
  async function stop(){
    const done=once(child,'exit')
    child.kill()
    await done
  }
  t.after(async()=>{if(child.exitCode===null&&!child.killed) await stop();rmSync(dir,{recursive:true,force:true})})
  await start()
  const endpoint=url+'/api/wishes'
  assert.equal((await fetch(url+'/health')).status,200)
  assert.equal((await fetch(url)).status,200)
  for(const body of [' ','a'.repeat(161)]){
    assert.equal((await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'',body})})).status,400)
  }
  const body='平安夜快乐 <b>✨</b>'
  if(process.env.BROWSER_TEST){
    const browser=await chromium.launch({channel:'msedge'})
    t.after(()=>browser.close())
    for(const [width,height] of [[1440,900],[390,844]]){
      const page=await browser.newPage({viewport:{width,height}})
      page.setDefaultTimeout(15000)
      page.on('pageerror',console.error)
      await page.goto(url); await page.waitForTimeout(600)
      await page.screenshot({path:'preview'+width+'.png'})
      if(width===1440){
        await page.click('#sound')
        await page.click('#star')
        await page.click('#write')
        await page.fill('textarea',body)
        await page.click('form button')
        await page.waitForSelector('dialog',{state:'hidden'})
      }else{
        await page.locator('section button').first().evaluate(b=>b.click())
        assert.equal(await page.textContent('blockquote'),body)
      }
    }
  }else{
    assert.equal((await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({body,name:''})})).status,201)
  }
  await stop()
  await start()
  const rows=await (await fetch(url+'/api/wishes')).json()
  assert.equal(rows.length,1)
  assert.equal(rows[0].body,body)
  assert.equal(rows[0].name,'匿名朋友')
})

