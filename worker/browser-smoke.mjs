import {chromium} from 'playwright-core'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {game} from './game.js'
import assert from 'node:assert/strict'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('migrations/0001_game.sql','utf8'))
const store={prepare(sql){
  const stmt=db.prepare(sql)
  return {bind:(...args)=>({first:()=>stmt.get(...args),run:()=>stmt.run(...args)}),all:()=>({results:stmt.all()})}
}}
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
async function player(uid){
  const p=await browser.newPage()
  p.setDefaultTimeout(3200)
  p.on('pageerror',e=>{console.log(e);errors.push(e)})
  await p.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url())
    if(url.hostname==='localhost'){
      const file=url.pathname.slice(1)||'index.html'
      return route.fulfill({path:'../'+file})
    }
    try {
      const result=url.pathname==='/config'?{}:await game(store,uid,url.pathname,req.method(),req.postDataJSON())
      await route.fulfill({json:result,headers:{'Access-Control-Allow-Origin':'*'}})
    } catch (e){if(e instanceof Response) return route.fulfill({json:await e.json(),status:e.status,headers:{'Access-Control-Allow-Origin':'*'}});throw e}
  })
  await p.goto('http://localhost/')
  await p.locator('h1').waitFor()
  return p
}
const click=(p,a)=>p.locator('[data-action="'+a+'"]').first().click()
const login=p=>p.evaluate(()=>signedIn({uid:'user',email:'test@example.org',getIdToken:async()=>'test'}))
try {
  const a=await player('a')
  for(const mode of ['bot','solo','multi']){
    await a.locator('.mode.'+mode).click()
    await click(a,'begin')
    await a.waitForURL('**/#duel')
    if(mode==='multi') await click(a,'reveal-hand')
    await a.locator('.board').waitFor()
    await a.locator('[data-nav=play]').click()
  }
  await a.reload()
  await a.locator('.mode').first().waitFor()
  assert.equal(await a.locator('[data-action=resume-mode]').count(),3)
  await a.locator('[data-nav=collection]').click()
  await a.locator('[data-detail]').first().click()
  await a.locator('[data-quantity]').fill('3')
  await a.locator('[data-premium]').fill('1')
  await click(a,'close')
  await a.locator('[data-nav=decks]').click()
  await a.locator('[data-action=generate]').first().click()
  await click(a,'save-deck')
  await a.locator('[data-nav=play]').click()
  await login(a)
  await click(a,'merge')
  await a.evaluate(()=>syncAccount())
  const {save}=await game(store,'a','/account','GET')
  assert.equal(Object.keys(save.games).length,3)
  assert.equal(Object.keys(save.decks).length,1)
  assert.equal(Object.values(save.inventory)[0],3)
  const other=await player('a')
  await login(other)
  await other.evaluate(async()=>{changeCount('bs-20',2);await syncAccount()})
  await a.evaluate(async()=>{changeCount('bs-21',4);await syncAccount()})
  assert.equal(await a.evaluate(()=>owned['bs-20']),2)
  await other.evaluate(async()=>{changeCount('bs-21',3);await syncAccount().catch(()=>{})})
  assert.ok(await other.evaluate(()=>session.conflict))
  await click(other,'profile')
  await click(other,'keep-remote')
  assert.equal(await other.evaluate(()=>owned['bs-21']),4)
  console.log('guest, import, account save and concurrent changes OK')
  const b=await player('b')
  await login(b)
  for(const p of [a,b]) await p.locator('.mode.online').click()
  await click(a,'create-room')
  const url=await a.locator('#invite').inputValue()
  await b.locator('#room-code').fill(new URL(url).searchParams.get('room'))
  await click(b,'join-room')
  for(const p of [a,b]) await p.locator('.board').waitFor()
  const turn=await a.evaluate(()=>match.state.active)
  const p=[a,b][turn]
  await p.locator('.board-controls button').first().click()
  await p.waitForFunction(()=>room.revision>2)
  await click(p,'leave-room')
  await click(p,'resign')
  await p.locator('.result').waitFor()
  await click(p,'close')
  await p.locator('[data-nav=play]').click()
  await click(p,'ranking')
  await p.locator('.rankings').waitFor()
  console.log('private room, move, result and ranking OK')
  assert.equal(errors.length,0)
} finally {await browser.close()}
