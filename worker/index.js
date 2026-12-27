import {createRemoteJWKSet, jwtVerify} from 'jose'
import {game,check} from './game.js'

const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'))

async function identity(request,project) {
  const token=request.headers.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1]
  check(token,401,'Sign in to continue.')
  let claims
  try {
    claims=(await jwtVerify(token,keys,{
      algorithms:['RS256'], issuer:'https://securetoken.google.com/'+project,
      audience:project, requiredClaims:['iat','exp','sub','auth_time'],maxTokenAge:'1h'
    })).payload
  } catch {
    check(false,401,'Please sign in again.')
  }
  check(claims.sub.length<=128 && claims.sub.length>0 && claims.auth_time<=Date.now()/1000,401)
  check(['google.com','password'].includes(claims.firebase?.sign_in_provider),403)
  if (request.method==='DELETE') check(Date.now()/1000-claims.auth_time<300,403,'Sign out and back in before deleting your account.')
  return claims.sub
}

async function body(request) {
  check(request.headers.get('Content-Type')?.startsWith('application/json') && request.body)
  const limit=512*1024
  check(Number(request.headers.get('Content-Length'))<=limit,413,'Save exceeds 512 KB.')
  const reader=request.body.getReader()
  const decoder=new TextDecoder()
  let length=0, text=''
  for (;;) {
    const {done,value}=await reader.read()
    if (done) break
    length+=value.length
    check(length<=limit,413,'Save exceeds 512 KB.')
    text+=decoder.decode(value,{stream:true})
  }
  let result
  try { result=JSON.parse(text+decoder.decode()) } catch { check(false) }
  check(result && typeof result==='object' && !Array.isArray(result))
  return result
}

export default {
  async scheduled(event,env) {
    await env.DB.prepare('DELETE FROM rooms WHERE expires<=?').bind(Date.now()).run()
  },
  async fetch(request,env) {
    const headers={
      'Access-Control-Allow-Origin':env.SITE, 'Access-Control-Allow-Methods':'GET, PUT, POST, DELETE',
      'Access-Control-Allow-Headers':'Authorization, Content-Type', 'Access-Control-Max-Age':'86400',
      'Cache-Control':'no-store', 'Content-Type':'application/json'
    }
    try {
      const origin=request.headers.get('Origin')
      check(!origin || origin===env.SITE,403)
      const {method}=request
      const path=new URL(request.url).pathname
      if (method==='OPTIONS') return new Response(null,{status:204,headers})
      const {success}=await env.LIMIT.limit({key:request.headers.get('CF-Connecting-IP')||'local'})
      check(success,429,'Too many requests. Try again in a minute.')
      const project=env.FIREBASE_PROJECT
      const ready=!!(project && env.FIREBASE_API_KEY)
      if (method==='GET' && path==='/config') return Response.json(ready ? {
        projectId:project,authDomain:project+'.firebaseapp.com',apiKey:env.FIREBASE_API_KEY
      } : {},{headers})
      const publicRead=method==='GET' && path==='/leaderboard'
      check(publicRead || ready,503,'Cloud sign-in is awaiting configuration.')
      const uid=publicRead ? null : await identity(request,project)
      const data=['PUT','POST'].includes(method) ? await body(request) : {}
      return Response.json(await game(env.DB,uid,path,method,data),{headers})
    } catch(e) {
      if (e instanceof Response) return new Response(e.body,{status:e.status,headers})
      console.error('Game service failure',e.name)
      return Response.json({error:'Game service temporarily unavailable.'},{status:500,headers})
    }
  }
}
