'use strict';
let room=null, pollTimer, pollDelay=1200, sendingMove=false;
function inviteCode() {
  const code=new URL(location.href).searchParams.get('room')?.toUpperCase();
  return /^[A-Z2-9]{8}$/.test(code)?code:'';
}
function online() {
  if (!session) {
    main.innerHTML='<div class="empty"><h1>Private online duel</h1><p>Sign in to host a room or join a friend.</p>'+button('Sign in','profile','btn')+'</div>';
    return;
  }
  if (session.room) return pollRoom();
  main.innerHTML=`<div class="page-title"><div><h1>Private online duel</h1>
    <p>Invite a friend. Rooms close after 48 hours without a move. Online wins and losses are public under ${esc(session.alias)}.</p></div></div>
    <div class="panel room-panel">
    <label class="field">Your deck<select id="room-deck">${deckOptions(undefined,'charms')}</select></label>
    <label class="field">Host rules<select id="room-rule"><option value="any">Unlimited · all playable cards</option><option value="owned">Collection · reported copies only</option></select></label>
    ${button('Create private room','create-room','btn')}
    <label class="field">Invitation code<input id="room-code" autocomplete="off" maxlength="8" placeholder="8 characters" value="${inviteCode()}"></label>
    <p class="fine">Joining uses your host’s rules. Collection rooms require enough copies of every card, including the starting character.</p>
    ${button('Join room','join-room','outline')}</div>`;
}
function showRoom(next) {
  const s=session;
  room=next;
  s.room=next.closed || next.state?.winner!=null ? null : next.code;
  if (route()!=='online') return;
  if (next.closed) return go('play');
  if (next.status==='waiting') {
    const link=new URL(location.href);
    link.searchParams.set('room',next.code);
    main.innerHTML=`<section class="panel room-panel"><h1>Waiting for a friend</h1>
      <p>${next.restricted?'Collection only':'Unlimited cards'} · Expires ${esc(new Date(next.expires).toLocaleString())}</p>
      <h2>${next.code}</h2><label class="field">Invitation link<input readonly id="invite" value="${esc(link.href)}"></label>
      <div class="actions">${button('Copy invitation','copy-room','btn')}${button('Cancel room','leave-room')}</div></section>`;
  } else {
    match=next;
    duel();
    if (!s.room) refreshAccount().catch(authError);
  }
  schedulePoll();
}
function schedulePoll() {
  clearTimeout(pollTimer);
  if (!session?.room || document.hidden || route()!=='online') return;
  const myTurn=room?.state && room.side===room.state.active;
  pollTimer=setTimeout(pollRoom,myTurn?15000:pollDelay);
}
async function pollRoom() {
  const s=session;
  if (!s?.room || route()!=='online' || document.hidden || sendingMove) return;
  const code=s.room;
  clearTimeout(pollTimer);
  if (!room) main.innerHTML='<p role="status">Opening your room…</p>';
  try {
    const next=await api('/rooms/'+code);
    if (session!==s || s.room!==code || route()!=='online' || sendingMove) return;
    if (!room || room.code!==code || next.revision>room.revision) {
      pollDelay=1200;
      closeModal();
      showRoom(next);
    } else {
      pollDelay=Math.min(5000,pollDelay+750);
      schedulePoll();
    }
  } catch(e) {
    if (s!==session || s.room!==code || route()!=='online') return;
    if ([403,404].includes(e.status)) {
      s.room=null;room=null;toast(e.message);return online();
    }
    pollDelay=Math.min(30000,pollDelay*2);
    toast('Reconnecting to room…');schedulePoll();
  }
}
async function changeRoom(action,index) {
  if (sendingMove) return;
  const s=session;
  sendingMove=true;
  clearTimeout(pollTimer);
  try {
    let path='/rooms', data;
    if (action==='create' || action==='join') {
      const deck=chosenDeck(document.querySelector('#room-deck').value);
      data={deck,restricted:document.querySelector('#room-rule').value==='owned'};
      if (action==='join') {
        const code=document.querySelector('#room-code').value.trim().toUpperCase();
        if (!/^[A-Z2-9]{8}$/.test(code)) throw new Error('Enter the eight-character invitation code.');
        path+='/'+code+'/join';
      }
      await syncAccount();
    } else {
      path+='/'+room.code+'/'+action;
      data={index,revision:room.revision};
    }
    if (session!==s) return;
    const next=await api(path,'POST',data);
    if (session!==s) return;
    pollDelay=1200;
    closeModal();
    showRoom(next);
  } catch(e) {
    if (session!==s) return;
    if (e.status===409 && room) room=null;
    toast(e.message);
    if (!s.room) {
      await refreshAccount();
      if (s.room && route()==='online') render();
    }
  } finally {
    sendingMove=false;
    if (session===s && s.room && route()==='online') {
      if (!room || room.revision===undefined) pollRoom(); else schedulePoll();
    }
  }
}
async function roomAction(action) {
  switch(action) {
    case 'open-room':return go('online');
    case 'create-room':return changeRoom('create');
    case 'join-room':return changeRoom('join');
    case 'copy-room':
      await navigator.clipboard.writeText(document.querySelector('#invite').value);
      return toast('Invitation copied.');
    case 'leave-room':
      if (room.status==='waiting') return changeRoom('leave');
      return modal('<h2>Resign this duel?</h2><p>Your opponent will win. To resume later, return to the Play Hall instead.</p>'+button('Resign duel','resign','btn'));
    case 'resign':return changeRoom('leave');
    case 'ranking':{
      const rows=await api('/leaderboard','GET',undefined,null);
      return modal(`<h2 class="modal-title">Public leaderboard</h2><p class="modal-sub">Top 50 by online wins. Fewer losses break ties. Expired games do not count.</p>`+
        (rows.length?'<table class="rankings"><thead><tr><th>Rank</th><th>Player</th><th>Wins</th><th>Losses</th></tr></thead><tbody>'+
        rows.map((p,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(p.alias)+'</td><td>'+p.wins+'</td><td>'+p.losses+'</td></tr>').join('')+'</tbody></table>':'<p>No completed duels yet.</p>'));
    }
  }
}
render();
connect();
