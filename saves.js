'use strict';

const emptySave = () => ({inventory:{},premium:{},decks:{},games:{}});
const same = (a,b) => JSON.stringify(a)===JSON.stringify(b);

// Three-way merge by card, deck ID and game mode. Ask before replacing a concurrent edit.
function mergeSaves(base,local,remote,choose) {
  const save=emptySave(), conflicts=[];
  for (const group of Object.keys(save)) {
    const keys=new Set([...Object.keys(base[group]),...Object.keys(local[group]),...Object.keys(remote[group])]);
    for (const key of keys) {
      const before=base[group][key], here=local[group][key], there=remote[group][key];
      let value=here;
      if (same(here,before)) value=there;
      else if (!same(there,before) && !same(here,there)) {
        conflicts.push({group,key,here,there});
        if (choose==='remote') value=there;
      }
      if (value!==undefined) save[group][key]=value;
    }
  }
  for (const [id,n] of Object.entries(save.premium)) {
    if (n>(save.inventory[id]||0)) save.premium[id]=save.inventory[id]||0;
  }
  return {save,conflicts};
}

function guestData() {
  const latest=read('match',null);
  const games=read('games',{});
  if (latest && !games[latest.mode]) games[latest.mode]=latest;
  const existing=read('decks',[]);
  const decks={};
  for (const d of existing) {
    if (!d.id) d.id=crypto.randomUUID();
    decks[d.id]=d;
  }
  if (existing.length) storeLocal('decks',existing);
  return {inventory:read('inventory',{}),premium:read('premium',{}),decks,games};
}
function storeLocal(key,value) {
  try {localStorage.setItem(localKey(key),JSON.stringify(value));return true}
  catch {toast('Browser storage is full. Export a backup before leaving.');return false}
}

let session=null, current=guestData();
let owned=current.inventory, decks=Object.values(current.decks);
let match=current.games[read('match',null)?.mode] || Object.values(current.games).at(-1) || null;

function useSave(data) {
  const mode=match?.mode;
  current=data;
  owned=data.inventory;
  decks=Object.values(data.decks);
  if (mode!=='online') match=data.games[mode] || Object.values(data.games).at(-1) || null;
}
function save(key,value) {
  if (key==='match') {
    if (value.mode==='online') return;
    current.games[value.mode]=value;
    if (!session) storeLocal('games',current.games);
  }
  if (key==='decks') current.decks=Object.fromEntries(value.map(d=>[d.id,d]));
  if (!session) return storeLocal(key,value);
  queueSync();
}
function resumeMenu() {
  const buttons=Object.entries(current.games).filter(([,g])=>g.state.winner===null)
    .map(([mode,g])=>button('Resume '+esc(modes[mode].title)+' · Turn '+g.state.turn,'resume-mode','outline','data-mode="'+mode+'"'));
  if (session?.room) buttons.push(button('Resume online duel','open-room','btn'));
  buttons.push(button('Public leaderboard','ranking','outline'));
  return '<div class="actions save-actions">'+buttons.join('')+'</div>';
}
