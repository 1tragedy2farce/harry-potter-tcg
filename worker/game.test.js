import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import api from './index.js'
import {game} from './game.js'

function context(){
  const db=new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('./migrations/0001_game.sql',import.meta.url),'utf8'))
  const store={prepare(sql){
    const stmt=db.prepare(sql)
    return {bind:(...args)=>({first:()=>stmt.get(...args),run:()=>stmt.run(...args)}),all:()=>({results:stmt.all()})}
  }}
  return (...args)=>game(store,...args)
}
const deck=()=>globalThis.HPTCG.generateDeck('charms')
const status=n=>e=>e.status===n
test('private seats, legal moves, replay protection, atomic scoring',async()=>{
  const call=context()
  for(const user of ['alice','bob','eve']) await call(user,'/account','GET')
  const a=await call('alice','/rooms','POST',{deck:deck(),restricted:false})
  const path='/rooms/'+a.code
  await assert.rejects(call('alice',path+'/join','POST',{deck:deck()}),status(409))
  const b=await call('bob',path+'/join','POST',{deck:deck()})
  await assert.rejects(call('eve',path,'GET'),status(403))
  await assert.rejects(call('eve',path+'/join','POST',{deck:deck()}),status(409))
  assert.ok(b.state.players[0].hand.every(x=>x===null))
  assert.ok(b.state.players.every(p=>p.deck.every(x=>x===null)))
  assert.equal(b.state.players[1].hand.filter(Boolean).length>=7,true)
  const [current,other]=b.state.active?['bob','alice']:['alice','bob']
  const data={revision:b.revision,index:0}
  await assert.rejects(call(other,path+'/move','POST',data),status(403))
  await assert.rejects(call(current,path+'/move','POST',{...data,index:999}),status(400))
  const c=await call(current,path+'/move','POST',data)
  await assert.rejects(call(current,path+'/move','POST',data),status(409))
  await call('bob',path+'/leave','POST',{revision:c.revision})
  await assert.rejects(call('bob',path+'/leave','POST',{revision:c.revision}),status(409))
  const score=await call(null,'/leaderboard','GET')
  assert.deepEqual(Object.keys(score[0]),['alias','wins','losses'])
  assert.equal(score[0].wins,1)
  assert.equal((await call('bob','/account','GET')).losses,1)
})
test('all local game types, private collections, stale saves, ownership and expiry',async()=>{
  const call=context()
  const {save}=await call('a','/account','GET')
  await call('b','/account','GET')
  const d=deck()
  const data={deck:d,restricted:true}
  await assert.rejects(call('a','/rooms','POST',data),status(400))
  for(const mode of ['bot','multi','solo']) save.games[mode]={mode,state:HPTCG.create(d,deck())}
  save.inventory={...d.cards,[d.character]:(d.cards[d.character]||0)+1}
  save.premium[d.character]=1
  const id=crypto.randomUUID()
  save.decks[id]={...d,id,source:'owned',name:'Test'}
  await call('a','/account','PUT',{save,revision:0})
  assert.deepEqual((await call('a','/account','GET')).save,save)
  await assert.rejects(call('a','/account','PUT',{save,revision:0}),status(409))
  assert.deepEqual((await call('b','/account','GET')).save.inventory,{})
  const room=await call('a','/rooms','POST',data,1)
  const path='/rooms/'+room.code
  await assert.rejects(call('b',path+'/join','POST',data,2),status(400))
  assert.equal((await call('a','/account','GET',{},3)).room,room.code)
  await assert.rejects(call('a',path,'GET',{},48*3600000+1),status(404))
})
test('no token, forged token and wrong origin rejected',async()=>{
  const env={SITE:'https://example.org',FIREBASE_PROJECT:'test',FIREBASE_API_KEY:'example',LIMIT:{limit:()=>({success:true})}}
  for(const [headers,code] of [[{},401],[{Authorization:'Bearer invalid'},401],[{Origin:'https://other.org'},403]]){
    assert.equal((await api.fetch(new Request('https://api.example/account',{headers}),env)).status,code)
  }
})

test('a full private duel completes from each seat’s public move list',async()=>{
  const call=context()
  for(const uid of ['p1','p2']) await call(uid,'/account','GET')
  const room=await call('p1','/rooms','POST',{deck:deck(),restricted:false})
  const path='/rooms/'+room.code
  let state=await call('p2',path+'/join','POST',{deck:deck()})
  let moves=0
  while(state.state.winner===null && moves++<250) {
    const user=state.state.active===0?'p1':'p2'
    const seat=await call(user,path,'GET')
    assert.ok(seat.moves.length)
    const draw=seat.moves.findIndex(m=>m.kind==='draw')
    state=await call(user,path+'/move','POST',{index:draw<0?0:draw,revision:seat.revision})
  }
  assert.notEqual(state.state.winner,null)
  assert.equal((await call(null,'/leaderboard','GET'))[0].wins,1)
})
