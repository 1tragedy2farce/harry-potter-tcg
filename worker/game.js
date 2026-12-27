import '../catalog.js'
import '../engine.js'

const engine = globalThis.HPTCG
const cards = new Set(globalThis.CATALOG.map(c => c.id))
const lifetime = 48 * 3600 * 1000
const active = 'winner IS NULL AND (host=? OR guest=?) AND expires>?'
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const randomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => alphabet[b%32]).join('')

export function check(ok, status=400, message='Invalid request.') {
  if (!ok) throw new Response(JSON.stringify({error:message}), {status})
}
function object(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}
function counts(v, max) {
  return object(v) && Object.entries(v).every(([id,n]) =>
    cards.has(id) && Number.isSafeInteger(n) && n >= 0 && n <= max)
}
function validDeck(d) {
  return object(d) && cards.has(d.character) && counts(d.cards,60) &&
    Object.values(d.cards).reduce((a,b)=>a+b,0) === 60
}
function validateSave(v) {
  check(object(v) && counts(v.inventory,1e6) && counts(v.premium,1e6))
  check(Object.entries(v.premium).every(([id,n])=>n<=(v.inventory[id]||0)))
  check(object(v.decks) && object(v.games))
  for (const [key,d] of Object.entries(v.decks)) {
    check(/^[a-f0-9-]{36}$/.test(key) && d?.id === key && validDeck(d) &&
      typeof d.name === 'string' && d.name.length <= 200 &&
      ['catalog','owned','generated'].includes(d.source))
  }
  for (const [mode,g] of Object.entries(v.games)) {
    const s=g?.state
    check(['bot','solo','multi'].includes(mode) && mode===g?.mode &&
      [0,1].includes(s?.active) && [0,1,null].includes(s.winner) &&
      Array.isArray(s.log) && Array.isArray(s.queue) && Array.isArray(s.players) && s.players.length===2)
    for (const p of s.players) {
      check(cards.has(p?.character) && Array.isArray(p.board) && p.board.every(b=>cards.has(b?.id)))
      for (const pile of [p.deck,p.discard,p.hand]) check(Array.isArray(pile) && pile.every(id=>cards.has(id)))
    }
    check(!/[<>]/.test(JSON.stringify(g)))
  }
}
function checkDeck(d,restricted,player) {
  check(validDeck(d),400,'Choose a valid deck.')
  const errors=engine.validateDeck(d, restricted ? JSON.parse(player.content).inventory : undefined)
  check(!errors.length,400,errors[0])
  return {character:d.character,cards:d.cards}
}

// Only send legal moves for this seat. Searches may reveal contents but never draw order.
export function view(room,uid) {
  const side = room.host===uid ? 0 : 1
  check(!side || room.guest===uid,403,'Private room.')
  const base={code:room.code,side,revision:room.revision,expires:room.expires,restricted:!!room.restricted}
  if (!room.guest) return {...base,status:'waiting'}
  const s=JSON.parse(room.content)
  const turn=s.active===side && s.winner===null
  const effect=turn && s.pending?.effect.kind
  const players=s.players.map((p,i)=>({
    name:p.name, character:p.character, board:p.board, discard:p.discard,
    deck:i===side && effect==='search' ? [...p.deck].sort() : Array(p.deck.length).fill(null),
    hand:i===side || ['inspectHand','opponentHand'].includes(effect) ? p.hand : Array(p.hand.length).fill(null)
  }))
  return {...base,mode:'online',status:'playing',moves:turn ? engine.moves(s) : [],
    state:{players,active:s.active,actions:s.actions,turn:s.turn,winner:s.winner,log:s.log,pending:turn?s.pending:null}}
}

export async function game(db, uid, path, method, data, now=Date.now()) {
  const first=(sql,...args)=>db.prepare(sql).bind(...args).first()
  const expires=now+lifetime
  const get=method==='GET'
  if (get && path==='/leaderboard') {
    const rows=await db.prepare('SELECT alias,wins,losses FROM players WHERE wins>0 OR losses>0 ORDER BY wins DESC, losses, alias LIMIT 50').all()
    return rows.results
  }
  check(uid,401,'Sign in to continue.')
  const player=()=>first('SELECT * FROM players WHERE uid=?',uid)
  if (path==='/account') {
    if (get) {
      const p=await player() || await first('INSERT INTO players(uid,alias) VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET uid=excluded.uid RETURNING *',uid,'Wizard '+randomCode())
      const room=await first('SELECT code FROM rooms WHERE '+active,uid,uid,now)
      return {alias:p.alias,wins:p.wins,losses:p.losses,revision:p.revision,save:JSON.parse(p.content),room:room?.code}
    }
    if (method==='DELETE') {
      check(!await first('SELECT code FROM rooms WHERE '+active,uid,uid,now),409,'Close or resign your room first.')
      await db.prepare('DELETE FROM players WHERE uid=?').bind(uid).run()
      return {}
    }
    check(method==='PUT' && Number.isSafeInteger(data.revision))
    validateSave(data.save)
    const updated=await first('UPDATE players SET content=?,revision=revision+1 WHERE uid=? AND revision=? RETURNING revision',
      JSON.stringify(data.save),uid,data.revision)
    check(updated,409,'Your saves changed on another device.')
    return updated
  }

  const post=method==='POST'
  if (path==='/rooms' && post) {
    const p=await player()
    check(p && typeof data.restricted==='boolean')
    const deck=checkDeck(data.deck,data.restricted,p)
    const row=await first(`INSERT INTO rooms(code,host,restricted,expires,content)
      SELECT ?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM rooms WHERE ${active}) RETURNING *`,
      randomCode(),uid,Number(data.restricted),expires,JSON.stringify(deck),uid,uid,now)
    check(row,409,'Resume your current room first.')
    return view(row,uid)
  }
  const match=/^\/rooms\/([A-Z2-9]{8})(?:\/(join|move|leave))?$/.exec(path)
  check(match,404,'Invalid invitation code.')
  const [,code,action]=match
  const room=await first('SELECT * FROM rooms WHERE code=? AND expires>?',code,now)
  check(room,404,'Room expired or unavailable.')
  if (action==='join' && post) {
    check(!room.guest && room.host!==uid,409,'This seat is unavailable.')
    const p=await player()
    check(p)
    const guest=checkDeck(data.deck,room.restricted,p)
    const host=await first('SELECT alias FROM players WHERE uid=?',room.host)
    const state=engine.create(JSON.parse(room.content),guest,{names:[host.alias,p.alias]})
    const row=await first(`UPDATE rooms SET guest=?,content=?,expires=?,revision=revision+1
      WHERE code=? AND guest IS NULL AND NOT EXISTS(SELECT 1 FROM rooms WHERE ${active}) RETURNING *`,
      uid,JSON.stringify(state),expires,code,uid,uid,now)
    check(row,409,'Room full or already in another room.')
    return view(row,uid)
  }
  check(room.host===uid || room.guest===uid,403,'Private room.')
  if (get && !action) return view(room,uid)
  check(post && ['move','leave'].includes(action))
  check(room.winner===null && room.revision===data.revision,409,'Room changed. Refreshing…')
  if (action==='leave' && !room.guest) {
    check(await first('DELETE FROM rooms WHERE code=? AND revision=? RETURNING code',code,room.revision),409)
    return {closed:true}
  }
  check(room.guest)
  const s=JSON.parse(room.content)
  const side=room.host===uid ? 0 : 1
  if (action==='leave') {
    s.winner=1-side
    s.log.push(s.players[side].name+' resigned.')
  } else {
    check(s.active===side,403,'Wait for your turn.')
    const move=engine.moves(s)[data.index]
    check(Number.isSafeInteger(data.index) && move,400,'Illegal move.')
    engine.apply(s,move)
  }
  const row=await first(`UPDATE rooms SET revision=revision+1,expires=?,content=?,winner=?
    WHERE code=? AND revision=? AND winner IS NULL RETURNING *`,expires,JSON.stringify(s),s.winner,code,room.revision)
  check(row,409,'Room changed. Refreshing…')
  return view(row,uid)
}
