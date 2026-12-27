'use strict';
const apiRoot='https://harry-potter-tcg.noemisea7.workers.dev';
let firebase, auth, cloudStatus='Connecting…', loginEpoch=0;
const label=document.querySelector('#profile-label');

async function api(path,method='GET',data,user=session?.user) {
  const headers={};
  if (user) headers.Authorization='Bearer '+await user.getIdToken();
  if (data) headers['Content-Type']='application/json';
  const res=await fetch(apiRoot+path,{method,headers,body:JSON.stringify(data),signal:AbortSignal.timeout(15000)});
  const result=await res.json();
  if (!res.ok) throw Object.assign(new Error(result.error||'Service unavailable.'),{status:res.status});
  return result;
}

function updateLabel() {
  label.textContent=session ? (session.conflict?'Review saves':session.status||session.alias) : 'Sign in';
}
function cache(s) {
  storeLocal('account-'+s.user.uid,{revision:s.revision,base:s.base,save:current});
}
function queueSync() {
  const s=session;
  cache(s);
  if (s.conflict) return;
  s.status='Saving…';
  updateLabel();
  clearTimeout(s.timer);
  s.timer=setTimeout(()=>syncAccount().catch(()=>{}),450);
}
async function syncAccount() {
  const s=session;
  if (!s) return;
  if (s.conflict) throw new Error('Resolve the save conflict from your profile first.');
  if (s.sending) return s.sending;
  s.sending=(async()=>{
    while (s===session && !same(s.base,current)) {
      const snapshot=structuredClone(current);
      try {
        const result=await api('/account','PUT',{revision:s.revision,save:snapshot});
        if (session!==s) return;
        s.revision=result.revision;
        s.base=snapshot;
        cache(s);
      } catch(e) {
        if (e.status!==409) throw e;
        const remote=await api('/account');
        if (s!==session) return;
        if (!integrate(s,remote)) throw new Error('Review conflicting saves in your profile.');
      }
    }
    s.status='';
  })().catch(e=>{
    s.status='Sync pending';
    if (session===s) toast(e.message);
    throw e;
  }).finally(()=>{s.sending=null;updateLabel()});
  return s.sending;
}
function integrate(s,remote,choice) {
  const result=mergeSaves(s.base,current,remote.save,choice);
  if (result.conflicts.length && !choice) {
    s.conflict={remote,items:result.conflicts};
    updateLabel();
    return false;
  }
  s.conflict=null;
  s.base=remote.save;
  s.revision=remote.revision;
  if (route()!=='online' || !room) s.room=remote.room;
  s.wins=remote.wins;
  s.losses=remote.losses;
  const changed=!same(current,result.save);
  if (changed) {
    const editingId=decks[editing]?.id;
    useSave(result.save);
    if (editingId) editing=decks.findIndex(d=>d.id===editingId);
    if (!dialog.open && route()!=='editor' && route()!=='online') render();
  }
  cache(s);
  updateLabel();
  return true;
}
async function refreshAccount() {
  const s=session;
  if (!s || s.conflict || s.refreshing) return;
  s.refreshing=true;
  try {
    await syncAccount();
    const rev=s.revision;
    const remote=await api('/account');
    if (s!==session || route()==='editor' || s.sending || rev!==s.revision || s.conflict) return;
    if (integrate(s,remote)) await syncAccount();
  } finally {s.refreshing=false}
}
async function signedIn(user) {
  const epoch=++loginEpoch;
  if (session) {
    clearTimeout(session.timer);
    session=null;
    match=null;
    draft=null;
    useSave(guestData());
    updateLabel();
    if (['editor','duel'].includes(route())) go('play'); else render();
  }
  if (!user) return;
  const remote=await api('/account','GET',undefined,user);
  if (epoch!==loginEpoch) return;
  const cached=read('account-'+user.uid,null);
  session={user,alias:remote.alias,revision:remote.revision,base:cached?.base||remote.save};
  draft=null;
  match=null;
  useSave(cached?.save||structuredClone(remote.save));
  integrate(session,remote);
  if (['editor','duel'].includes(route())) go('play'); else render();
  if (session.conflict) return profile();
  if (!same(session.base,current)) queueSync();
  const guest=guestData();
  if (!read('imported-'+user.uid,false) && !same(guest,emptySave()) && route()!=='online') importDialog();
}
async function connect() {
  try {
    const config=await api('/config');
    if (!config.projectId) {
      cloudStatus='Cloud sign-in is awaiting Firebase setup. Guest play and local saves are available.';
      return;
    }
    const sdk='https://www.gstatic.com/firebasejs/12.4.0/';
    const [app,identity]=await Promise.all([import(sdk+'firebase-app.js'),import(sdk+'firebase-auth.js')]);
    firebase=identity;
    auth=identity.getAuth(app.initializeApp(config));
    await identity.setPersistence(auth,identity.browserSessionPersistence);
    identity.onAuthStateChanged(auth,user=>signedIn(user).catch(e=>{
      authError(e);
      if(user && !session) identity.signOut(auth);
    }));
  } catch {
    cloudStatus='Account service unavailable. Your guest games are still playable.';
  } finally {
    if (dialog.querySelector('#connecting')) profile();
  }
}

function profile() {
  if (!session) {
    if (!auth) return modal('<h2 class="modal-title">Guest play</h2><p class="modal-sub" id="connecting">'+esc(cloudStatus)+'</p>'+button('Continue as guest','close','btn'));
    return modal(`<h2 class="modal-title">Join the club</h2>
      <p class="modal-sub">Sync decks, collections and games across devices. Online results appear publicly under a generated wizard alias.</p>
      <form id="login-form">
        <label class="field">Email<input id="login-email" type="email" required autocomplete="email"></label>
        <label class="field">Password<input id="login-pass" type="password" required minlength="6" autocomplete="current-password"></label>
        <div class="actions modal-foot"><button class="btn" value="login">Sign in</button><button class="outline" value="create">Create account</button></div>
      </form>
      <div class="actions modal-foot">${button('Sign in with Google','google','outline')}${button('Reset password','reset-pass','link')}${button('Continue as guest','guest','link')}</div>
      <p role="alert" id="login-error"></p>`);
  }
  const s=session;
  modal(`<h2 class="modal-title">${esc(s.alias)}</h2>
    <p class="modal-sub">${esc(s.user.email)} · ${esc(s.status||'Synced')}<br>Public record · ${s.wins} wins · ${s.losses} losses</p>
    ${s.conflict ? '<p>Both devices changed these items. Choose which edits to keep for the conflicts. Other changes merge automatically.</p>'+
      s.conflict.items.map(({group,key,here,there})=>'<p>'+esc(card(key)?.name||here?.name||there?.name||key)+' · '+esc(group)+' · Here '+esc(summary(here))+' · Cloud '+esc(summary(there))+'</p>').join('')+
      '<div class="actions">'+button('Keep this device','keep-local','btn')+button('Keep cloud','keep-remote','outline')+'</div>' : ''}
    <div class="actions modal-foot">${button('Sync now','sync')}${button('Import guest saves','import')}${button('Export backup','export')}${button('Sign out','logout','btn')}</div>
    <div class="modal-foot">${button('Delete account','delete-prompt','link')}</div>`);
}
function summary(value) {
  return value?.state?'turn '+value.state.turn:value?.name||value||0;
}
function backup(data) {
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  a.download='duelling-club-backup.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function importDialog() {
  const guest=guestData();
  modal(`<h2 class="modal-title">Import guest saves?</h2><p class="modal-sub">${total(guest.inventory)} copies · ${Object.keys(guest.decks).length} decks · ${Object.keys(guest.games).length} games on this device.</p>
    <p>Keep the higher quantity of each card and add missing decks and games. Existing account decks and game slots take priority. The guest copy stays here.</p>
    <div class="actions modal-foot">${button('Merge saves','merge','btn')}${button('Keep separate','separate')}${button('Download guest backup','guest-export')}</div>`);
}
function authError(e) {
  const message=e.code?.startsWith('auth/')?e.code.slice(5).replaceAll('-',' '):e.message;
  const el=dialog.querySelector('#login-error');
  if (el) el.textContent=message; else toast(message);
}
document.addEventListener('submit',async e=>{
  if (e.target.id!=='login-form') return;
  e.preventDefault();
  const method=e.submitter?.value==='create'?'createUserWithEmailAndPassword':'signInWithEmailAndPassword';
  try {await firebase[method](auth,document.querySelector('#login-email').value.trim(),document.querySelector('#login-pass').value)}
  catch(err){authError(err)}
});
async function cloudAction(action) {
  const s=session;
  switch(action) {
    case 'profile':return profile();
    case 'google':return firebase.signInWithPopup(auth,new firebase.GoogleAuthProvider());
    case 'reset-pass':
      await firebase.sendPasswordResetEmail(auth,document.querySelector('#login-email').value.trim());
      return toast('Check your email for a reset link.');
    case 'guest':await firebase.signOut(auth);closeModal();return go('play');
    case 'logout':await syncAccount();localStorage.removeItem(localKey('account-'+s.user.uid));return firebase.signOut(auth);
    case 'sync':await refreshAccount();render();return profile();
    case 'export':return backup(s.conflict?{local:current,cloud:s.conflict.remote.save}:current);
    case 'guest-export':return backup(guestData());
    case 'import':return importDialog();
    case 'keep-local':case 'keep-remote':
      integrate(s,s.conflict.remote,action.slice(5));
      queueSync();return render();
    case 'merge':case 'separate':
      if (action==='merge') {
        const g=guestData();
        for (const group of ['inventory','premium']) {
          for (const [id,n] of Object.entries(g[group])) current[group][id]=Math.max(current[group][id]||0,n);
        }
        useSave({...current,decks:{...g.decks,...current.decks},games:{...g.games,...current.games}});
        queueSync();
      }
      storeLocal('imported-'+s.user.uid,true);return render();
    case 'delete-prompt':
      return modal('<h2>Delete account?</h2><p>This permanently removes your account, leaderboard entry and cloud saves. Guest saves stay on this browser. Sign in again first if needed.</p>'+button('Delete permanently','delete-confirm','outline'));
    case 'delete-confirm':
      await syncAccount();
      await api('/account','DELETE');
      localStorage.removeItem(localKey('account-'+s.user.uid));
      await firebase.deleteUser(s.user);
      return;
    default:return roomAction(action);
  }
}
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) {if(session) syncAccount().catch(()=>{});return}
  if (route()==='online') pollRoom();
  else refreshAccount().catch(authError);
});
window.addEventListener('online',()=>refreshAccount().catch(authError));
setInterval(()=>{
  if (session && !document.hidden && !dialog.open && ['play','decks','collection'].includes(route())) refreshAccount().catch(authError);
},60000);
