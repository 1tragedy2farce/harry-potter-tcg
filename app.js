'use strict';
const cards = window.CATALOG;
const engine = window.HPTCG;
const byId = new Map(cards.map(card => [card.id, card]));
const card = id => byId.get(id);
const main = document.querySelector('#main');
const dialog = document.querySelector('#dialog');
const iconPaths = {
 wands:'<path d="m4 20 11-12m4 12L8 8m4 4 2 2m-7 1 2 2M17 3v4m-2-2h4M5 3l.7 2.3L8 6l-2.3.7L5 9l-.7-2.3L2 6l2.3-.7z"/>',
 cards:'<rect x="7" y="4" width="12" height="16" rx="2"/><path d="m5 7-2 1 2 13 10-1m-2-12 2 3-2 3-2-3z"/>',
 layers:'<path d="m3 8 9-5 9 5-9 5zm0 5 9 5 9-5M3 17l9 5 9-5"/>',
 book:'<path d="M3 4c4-1 6 0 9 2 3-2 5-3 9-2v14c-3-.8-6-.2-9 2-3-2-6-2.8-9-2zM12 6v14"/>',
 arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>', diagonal:'<path d="M6 18 18 6M7 6h11v11"/>',
 sparkle:'<path d="M12 2c.8 6.9 2.1 8.2 9 10-6.9 1.4-8.2 2.7-9 10-1.3-7.3-2.6-8.6-9-10 6.4-1.8 7.7-3.1 9-10Z"/>',
 knight:'<path d="m6 18 2-4 4-3-2 1-4-1 1-4 4-2 1-3 2 2 3-1c3 5 2 9 0 15M6 18h12l1 3H5z"/><path d="m10 7 .5-.3"/>',
 users:'<circle cx="9" cy="8" r="3"/><path d="M2 20v-2c0-3 3-5 7-5s7 2 7 5v2zM15 5c5-1 6 6 1 7m2 2c3 .6 4 2.7 4 5"/>',
 quill:'<path d="M5 20 15 9M6 16c-1-5 3-12 14-13 0 6-5 13-11 14l-4 3m7-7 5-1m-6 3 .3-4"/><path d="M3 22h14"/>',
 search:'<circle cx="10" cy="10" r="6.5"/><path d="m15 15 5 5"/>', plus:'<path d="M12 4v16M4 12h16"/>',
 play:'<path d="m8 4 12 8-12 8z"/>', back:'<path d="M20 12H5m6-6-6 6 6 6"/>',
 bulb:'<path d="M12 2v3m7 0-2 2M5 5l2 2m2 9c0-2-3-3-3-6a6 6 0 0 1 12 0c0 3-3 4-3 6zm0 3h6m-5 3h4"/>'
};
function icon(name){return '<i data-icon="'+name+'" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">'+(iconPaths[name]||'')+'</svg></i>'}
document.querySelectorAll('i[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
const esc = text => String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function localKey(key){return 'harry-potter-tcg-v1-'+key}
function read(key,initial){try{return JSON.parse(localStorage.getItem(localKey(key)))??initial}catch{return initial}}
let draft=null, editing=null, builderSearch='',builderType='';


const filters={search:'',set:'',type:'',owned:false};
const modes={
 bot:{title:'Bot Duel',description:'Face a computer-controlled opponent.',icon:'knight',player:'You',opponent:'Club opponent'},
 solo:{title:'Solo Practice',description:'Explore both hands at your own pace.',icon:'quill',player:'First wizard',opponent:'Second wizard'},
 multi:{title:'Local Multiplayer',description:'Duel a friend on the same device.',icon:'users',player:'Player one',opponent:'Player two'},
 online:{title:'Online Duel',description:'Invite a friend or join a private room.',icon:'wands'}
};
const themes={charms:'Charms & Creatures',creatures:'Magical Menagerie',potions:'Potions Laboratory',transfiguration:'Transfiguration Class',quidditch:'Quidditch Practice'};
const total = counts=>Object.values(counts).reduce((a,b)=>a+b,0);
const button=(label,action,cls='outline',extra='')=>'<button class="'+cls+'" data-action="'+action+'" '+extra+'>'+label+'</button>';
const route=()=>location.hash.slice(1)||'play';
function go(page){if(route()===page) render();else location.hash=page}
function toast(msg){const t=document.querySelector('#toast');t.textContent=msg;t.style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.style.display='none',3200)}
function modal(content){dialog.innerHTML=button('×','close','close','aria-label="Close dialog"')+content;if(!dialog.open)dialog.showModal();dialog.scrollTop=0;dialog.setAttribute('aria-label',dialog.querySelector('h2')?.textContent||'Game options')}
function closeModal(){if(dialog.open)dialog.close()}
dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal()});
function heading(title,tail=''){return '<div class="section-heading"><h2>'+title+'</h2><span class="rail"></span>'+tail+'</div>'}
function corners(){return ['tl','tr','bl','br'].map(c=>'<svg class="corner '+c+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M1 22V1h21M4 16V4h12M1 11l9-10m-6 6 3-3"/><path d="m8 8 3 1 1 3-3-1Z" fill="currentColor"/></svg>').join('')}
function img(id,attrs=''){const c=card(id);return c?'<img src="'+esc(c.image)+'" alt="'+esc(c.name)+'" '+attrs+'>':''}
function tile(c,count=false){return '<button class="tile" data-detail="'+c.id+'"><span class="mount">'+img(c.id,'loading="lazy"')+(count?'<span class="qty">× '+(owned[c.id]||0)+'</span>':'')+'</span><strong>'+esc(c.name)+'</strong><small>'+esc(c.lesson||c.type)+(c.lesson?' · '+esc(c.type):'')+'</small></button>'}
function home(){
 const featured=['bs-67','bs-22','bs-106','bs-44','bs-89','bs-92'];
 main.innerHTML='<section class="hero">'+corners()+'<div class="hero-in"><div class="eyebrow">'+icon('sparkle')+'Play hall</div><h1>The Duelling Club</h1><p>Ready your wand, choose your deck, and play the original Harry Potter Trading Card Game.</p>'+button(icon('wands')+(match&&match.state.winner===null?'Resume duel':'Start a duel')+icon('arrow'),match&&match.state.winner===null?'resume':'setup','btn','data-mode="bot"')+'</div><div class="hero-fan" aria-hidden="true">'+['bs-5','bs-74','bs-25'].map((id,i)=>'<img class="fan-'+i+'" alt="" src="'+card(id).image+'">').join('')+'</div></section>'+
 '<section class="section">'+heading('Game modes')+'<div class="modes">'+Object.entries(modes).map(([key,m])=>'<button class="mode '+key+'" data-action="setup" data-mode="'+key+'"><span class="seal">'+icon(m.icon)+'</span><span><h3>'+m.title+'</h3><p>'+m.description+'</p></span><span class="mode-arrow">'+icon('diagonal')+'</span></button>').join('')+'</div>'+resumeMenu()+'</section>'+
 '<section class="section spotlight">'+heading('Card spotlight','<a class="link" href="#collection">View collection '+icon('arrow')+'</a>')+'<div class="shelf">'+featured.map(id=>tile(card(id))).join('')+'</div></section>';
}
function changeCount(id, count) {
  if (!Number.isSafeInteger(count) || count < 0 || count > 1000000) return false;
  if (count) owned[id] = count;
  else delete owned[id];
  if ((current.premium[id]||0)>count) {current.premium[id]=count;save('premium',current.premium)}
  save('inventory', owned);
  return true;
}

function redrawCollection() {
  if (route() === 'collection') collection();
  if (route() === 'editor' && draft) { editorResults(); deckSummary(); }
}

function cardDetail(id){const c=card(id);if(!c)return;modal('<div class="card-detail '+(c.horizontal?'landscape':'upright')+'">'+img(id)+'<div><p class="letter">'+esc(c.type)+'</p><h2 class="modal-title">'+esc(c.name)+'</h2><p class="info">'+esc([c.lesson,c.cost?c.cost+' power':'',c.health?c.health+' health':'',c.damage?c.damage+' damage':''].filter(Boolean).join(' · '))+'</p><p class="card-text">'+esc(c.text|| (c.type==='Lesson'?'Provides one '+c.name+' power.':c.type==='Creature'?'Deals '+c.damage+' damage each turn.':''))+'</p><p class="detail-set">'+esc(c.set)+' · #'+esc(c.number)+'<br>Rarity · '+esc(c.rarity)+'<br>Illustrated by '+esc(c.artist)+'</p><p class="fine">'+(engine.supported(c)?'Available for automated duels.':'Collection card · outside the automated duel pool.')+'</p><div class="quantity"><span>Owned</span>'+button('−','qty','step','data-id="'+id+'" data-n="-1" aria-label="Remove one owned copy" '+((owned[id]||0)===0?'disabled':''))+'<input class="owned-count" aria-label="Owned copies" type="number" min="0" step="1" value="'+(owned[id]||0)+'" data-quantity="'+id+'">'+button('+','qty','step','data-id="'+id+'" data-n="1" aria-label="Add one owned copy"')+'</div><label class="field">Premium copies (included in owned)<input type="number" min="0" max="'+(owned[id]||0)+'" value="'+(current.premium[id]||0)+'" data-premium="'+id+'"></label></div></div>')}
function options(arr,current,first){return (first?'<option value="">'+esc(first)+'</option>':'')+arr.map(s=>'<option '+(s===current?'selected':'')+' value="'+esc(s)+'">'+esc(s)+'</option>').join('')}
function completionPanel(){
 const sets=new Map();
 for(const c of cards){
  if(!sets.has(c.set))sets.set(c.set,new Map());
  const numbers=sets.get(c.set),number=String(c.number).replace(/[ab]$/i,'');
  numbers.set(number,numbers.get(number)||Boolean(owned[c.id]));
 }
 const stats=[...sets].map(([name,numbers])=>({name,size:numbers.size,found:[...numbers.values()].filter(Boolean).length}));
 const size=stats.reduce((n,set)=>n+set.size,0),found=stats.reduce((n,set)=>n+set.found,0);
 const meter=(label,value,max)=>'<progress aria-label="'+esc(label)+' completion" value="'+value+'" max="'+max+'"></progress>';
 return '<section class="completion-panel" aria-label="Collection completion"><div class="overall"><div><h2>Catalog completion</h2><strong>'+Math.round(100*found/size)+'%</strong></div>'+meter('Whole catalog',found,size)+'<p>'+found+' of '+size+' numbered cards owned · '+(size-found)+' missing</p></div><div class="set-progress">'+stats.map(v=>'<div><div class="set-title"><span>'+esc(v.name)+'</span><b>'+Math.round(100*v.found/v.size)+'%</b></div>'+meter(v.name,v.found,v.size)+'<small>'+v.found+' / '+v.size+' owned</small></div>').join('')+'</div></section>';
}
function collection(){main.innerHTML='<div class="page-title"><div><h1>Card collection</h1><p>Browse the five original sets and track the copies you own.</p></div><div class="collection-stats">'+total(owned)+' owned · '+cards.length+' catalog entries</div></div>'+completionPanel()+'<div class="toolbar"><label class="search">'+icon('search')+'<input id="catalog-search" placeholder="Search cards" aria-label="Search cards" value="'+esc(filters.search)+'"></label><select id="catalog-set" aria-label="Filter by set">'+options([...new Set(cards.map(c=>c.set))],filters.set,'All sets')+'</select><select id="catalog-type" aria-label="Filter by type">'+options([...new Set(cards.map(c=>c.type))].sort(),filters.type,'All types')+'</select><label><input type="checkbox" id="owned-only" '+(filters.owned?'checked':'')+'> Owned only</label></div><div id="catalog-list"></div>';catalogResults()}
function catalogResults(){const result=cards.filter(c=>c.name.toLowerCase().includes(filters.search.toLowerCase())&&(!filters.set||c.set===filters.set)&&(!filters.type||c.type===filters.type)&&(!filters.owned||owned[c.id]>0));document.querySelector('#catalog-list').innerHTML='<p class="fine results-count">'+result.length+' matching cards</p>'+(result.length?'<div class="catalog-grid">'+result.map(c=>tile(c,true)).join('')+'</div>':'<div class="empty">No cards match these filters.</div>')}
function themeOptions(){return Object.entries(themes).map(([id,n])=>'<option value="'+id+'">'+n+'</option>').join('')}
function deckScreen(){
 main.innerHTML='<div class="page-title"><div><h1>Deck builder</h1><p>Build from your collection or start with a generated 60-card deck.</p></div><div class="actions">'+button('Build from collection','new-deck','outline')+button('Build from full catalog','catalog-deck','outline')+button(icon('wands')+'Generate deck','generate-dialog','btn')+'</div></div>'+heading('My decks')+(decks.length?decks.map((d,i)=>'<article class="deck-row">'+img(d.character)+'<div><h3>'+esc(d.name)+'</h3><p>'+esc(card(d.character)?.name)+' · '+total(d.cards)+' cards · '+(d.source==='owned'?'Collection':d.source==='catalog'?'Full catalog':'Generated')+'</p></div><div class="push actions">'+button('Edit','edit','outline','data-i="'+i+'"')+(engine.validateDeck(d,d.source==='owned'?owned:undefined).length?'<span class="fine">Tabletop deck</span>':button('Duel','setup','btn','data-mode="bot" data-deck="'+i+'"'))+'</div></article>').join(''):'<div class="empty"><h3 class="subheading">Your deck shelf is empty</h3><p>Generate a deck to play immediately, or add owned copies in your collection to build your own.</p></div>')+'<div class="section">'+heading('Generated decks')+'<div class="theme-grid">'+Object.entries(themes).map(([key,title])=>'<button class="theme-tile" data-action="generate" data-theme="'+key+'">'+img(({charms:'bs-25',creatures:'bs-106',potions:'bs-5',transfiguration:'bs-74',quidditch:cards.find(c=>c.name==='Fouled!').id})[key])+'<span><strong>'+title+'</strong><small>Generate deck '+icon('arrow')+'</small></span></button>').join('')+'</div></div>';
}
function draftStart(d,i=null){draft=structuredClone(d);editing=i;builderType='';builderSearch='';closeModal();go('editor')}
function issues(){return engine.validateDeck(draft,draft.source==='owned'?owned:undefined).filter(e=>!(draft.source==='catalog'&&(e.includes('outside the automated play pool')||(e.includes('starting Witch')&&eligibleStarter(card(draft.character))))))}
function eligibleStarter(c){return c?.type==='Character'&&c.subtypes.some(t=>['Witch','Wizard'].includes(t))}
function builder(){if(!draft){go('decks');return}const ownedOnly=draft.source==='owned';const starters=cards.filter(c=>(draft.source==='catalog'?eligibleStarter(c):engine.starter(c))&&(!ownedOnly||owned[c.id]>0));
 main.innerHTML='<div class="page-title"><div><a class="link" href="#decks">'+icon('back')+'My decks</a><h1>'+ (editing===null?'Build a deck':'Edit deck')+'</h1></div>'+button('Save deck','save-deck','btn')+'</div><div class="deck-layout"><section><div class="toolbar"><label class="search">'+icon('search')+'<input id="builder-search" aria-label="Search playable cards" placeholder="Search playable cards" value="'+esc(builderSearch)+'"></label><select id="builder-type" aria-label="Filter card type">'+options([...new Set(cards.map(c=>c.type))].sort(),builderType,'All types')+'</select></div><div id="editor-list"></div></section><aside class="panel editor-summary"><label class="field">Deck name<input id="deck-name" maxlength="60" value="'+esc(draft.name)+'"></label><label class="field">Starting witch or wizard<select id="character"><option value="">Choose character</option>'+starters.map(c=>'<option value="'+c.id+'" '+(draft.character===c.id?'selected':'')+'>'+esc(c.name)+' · '+esc(c.set)+'</option>').join('')+'</select></label><p class="fine">'+(ownedOnly?'Uses the copies recorded in your collection.':draft.source==='catalog'?'Full catalog. Decks with unautomated cards can be saved for tabletop play.':'Generated deck · all automated duel cards available.')+'</p><div id="deck-summary"></div></aside></div>';editorResults();deckSummary();
}
function deckSummary(){document.querySelector('#deck-summary').innerHTML='<h3 class="subheading">Draw deck · '+total(draft.cards)+'/60</h3>'+(Object.entries(draft.cards).filter(([,n])=>n>0).map(([id,n])=>'<div class="count-row"><span>'+esc(card(id).name)+'</span><span class="push">×'+n+'</span>'+button('−','deck-step','step','data-id="'+id+'" data-n="-1" aria-label="Remove one '+esc(card(id).name)+'"')+'</div>').join('')||'<p class="fine">Select cards to fill your draw deck.</p>')+ (issues().length?'<ul class="issues">'+issues().map(e=>'<li>'+esc(e)+'</li>').join('')+'</ul>':'<p class="fine">Ready to duel.</p>')}
function allowedCopies(c){const same=Object.entries(draft.cards).reduce((a,[id,n])=>a+(id!==c.id&&card(id).name===c.name?n:0),0);let perName=c.type==='Lesson'?60:4-same-Number(card(draft.character)?.name===c.name);return Math.min(perName,draft.source==='owned'?(owned[c.id]||0)-Number(draft.character===c.id):60)}
function editorResults(){const pool=cards.filter(c=>(draft.source==='catalog'||engine.supported(c))&&(!builderType||c.type===builderType)&&c.name.toLowerCase().includes(builderSearch.toLowerCase())&&(draft.source!=='owned'||owned[c.id]>0));document.querySelector('#editor-list').innerHTML=pool.length?'<div class="editor-cards">'+pool.map(c=>'<div class="edit-card">'+img(c.id,'loading="lazy"')+'<button class="name" data-detail="'+c.id+'">'+esc(c.name)+'<small class="fine"> · '+esc(c.type)+'</small></button><input class="deck-count" aria-label="Deck copies of '+esc(c.name)+'" type="number" min="0" step="1" data-deck-count="'+c.id+'" value="'+(draft.cards[c.id]||0)+'">'+button('−','deck-step','step','data-id="'+c.id+'" data-n="-1" aria-label="Remove '+esc(c.name)+'" '+(!draft.cards[c.id]?'disabled':''))+button('+','deck-step','step','data-id="'+c.id+'" data-n="1" aria-label="Add '+esc(c.name)+'" '+(total(draft.cards)>=60||(draft.cards[c.id]||0)>=allowedCopies(c)?'disabled':''))+'</div>').join('')+'</div>':'<div class="empty">No playable cards match. <a class="under" href="#collection">Manage collection</a></div>'}
function usableDecks(){return decks.map((d,i)=>({d,i})).filter(({d})=>!engine.validateDeck(d,d.source==='owned'?owned:undefined).length)}
function deckOptions(selected,defaultTheme){return '<optgroup label="Generated for this duel">'+Object.entries(themes).map(([id,title])=>'<option value="gen-'+id+'" '+(selected===undefined&&id===defaultTheme?'selected':'')+'>'+title+'</option>').join('')+'</optgroup><optgroup label="My decks">'+usableDecks().map(({d,i})=>'<option value="saved-'+i+'" '+(String(i)===selected?'selected':'')+'>'+esc(d.name)+'</option>').join('')+'</optgroup>'}
function setup(mode,selected){if(mode==='online'){go('online');return}const m=modes[mode];modal('<p class="letter">Duelling Club</p><h2 class="modal-title">'+m.title+'</h2><p class="modal-sub">'+m.description+'</p><label class="field">'+(mode==='bot'?'Your deck':'First player’s deck')+'<select id="deck-a">'+deckOptions(selected,'charms')+'</select></label><label class="field">'+(mode==='bot'?'Bot deck':'Second player’s deck')+'<select id="deck-b">'+deckOptions(undefined,'creatures')+'</select></label><label class="field">First turn<select id="first-turn"><option value="random">Random draw</option><option value="0">'+m.player+'</option><option value="1">'+m.opponent+'</option></select></label>'+ (current.games[mode]&&current.games[mode].state.winner===null?'<p class="fine">Starting a new duel replaces your saved duel in this mode.</p>':'')+'<div class="actions modal-foot">'+button('Begin duel '+icon('arrow'),'begin','btn','data-mode="'+mode+'"')+'</div>')}
function chosenDeck(value){return value.startsWith('saved-')?decks[Number(value.slice(6))]:engine.generateDeck(value.slice(4))}
function begin(mode){pilePositions.fill(1);const m=modes[mode],a=chosenDeck(document.querySelector('#deck-a').value),b=chosenDeck(document.querySelector('#deck-b').value);for(const d of [a,b]){const errors=engine.validateDeck(d,d.source==='owned'?owned:undefined);if(errors.length){toast(errors[0]);return}}
 const select=document.querySelector('#first-turn').value;match={mode,handoff:mode==='multi',state:engine.create(a,b,{names:[m.player,m.opponent],first:select==='random'?undefined:Number(select)})};save('match',match);closeModal();go('duel')}
let botTimer=0,floatingFace=null;
function opponentActivity(state,side){
 const name=state.players[side].name;
 const start=state.log.findLastIndex(line=>line.startsWith('Turn ')&&line.endsWith(' · '+name));
 const events=[];
 for(let i=start+1;start>=0 && i<state.log.length && !state.log[i].startsWith('Turn ');i++)events.push(state.log[i]);
 return '<section class="opponent-feed"><h3>Opponent actions</h3>'+(start<0?'<p>Waiting for the first opposing turn.</p>':'<small>'+esc(state.log[start])+'</small><ul>'+events.map(line=>'<li>'+esc(line)+'</li>').join('')+'</ul>')+'</section>';
}
const pilePositions=[1,1];
function pilePanel(side){
 const n=match.state.players[side].discard.length;
 return '<aside class="pile-side"><h4>Discard pile · '+n+'</h4>'+(n?'<div class="pile-view" data-pile="'+side+'"><button class="pile-face"><img alt=""></button><strong aria-live="polite"></strong><input aria-label="Position from top" type="range" min="1" max="'+n+'"><div class="pile-nav"><button class="step prev" aria-label="Previous discard">‹</button><label>Card <input aria-label="Discard card number" type="number" min="1" max="'+n+'"> / '+n+'</label><button class="step next" aria-label="Next discard">›</button></div></div>':'<p class="fine">Empty</p>')+'</aside>';
}
function bindPile(view){
 const side=Number(view.dataset.pile),pile=match.state.players[side].discard.slice().reverse();
 const range=view.querySelector('[type=range]'),number=view.querySelector('[type=number]');
 const prev=view.querySelector('.prev'),next=view.querySelector('.next');
 let position=1;
 function display(n){
  position=Math.max(1,Math.min(pile.length,Math.trunc(n)||1));
  const c=card(pile[position-1]),face=view.querySelector('img');
  pilePositions[side]=position;view.querySelector('.pile-face').dataset.detail=c.id;
  face.src=c.image;face.alt=c.name;view.querySelector('strong').textContent=c.name;
  range.value=number.value=position;prev.disabled=position===1;next.disabled=position===pile.length;
 }
 prev.onclick=()=>display(position-1);next.onclick=()=>display(position+1);
 range.oninput=()=>display(range.valueAsNumber);
 number.oninput=()=>{if(number.value&&number.validity.valid)display(number.valueAsNumber)};
 number.onchange=()=>display(number.valueAsNumber||position);
 number.onkeydown=e=>{if(e.key==='Enter')display(number.valueAsNumber||position)};
 display(pilePositions[side]);
}
const targetKinds={
 board:['damageTarget','creature','remove','bounce'],wizard:['damageTarget','rewardDraw'],
 hand:['discardOwn','lessons'],revealed:['opponentHand','search','heal','recover']
};
function targetMark(zone,value){
 const s=match?.state;
 if(!s?.pending||s.winner!==null||match.handoff||(match.mode==='bot'&&s.active===1))return '';
 const kind=s.pending.effect.kind;
 if(!targetKinds[zone].includes(kind))return '';
 const index=s.pending.options.findIndex(option=>option.value===String(value));
 if(index<0)return '';
 const harmful=['damageTarget','creature','remove','bounce','opponentHand','discardOwn'].includes(kind);
 const damage=kind==='damageTarget'||kind==='creature';
 let label=s.pending.options[index].label;
 if(damage&&match.mode==='bot'){
   const opponent=s.players[1];
   if(zone==='wizard'&&value==='opponent')label=card(opponent.character).name;
   else if(label.startsWith(opponent.name+' · '))label=label.slice(opponent.name.length+3);
 }
 const caption=damage?' data-damage-label="'+esc(label)+'" aria-label="'+esc(label)+'"':'';
 return caption+' data-halo="'+(harmful?'harm':'benefit')+'" data-choice-index="'+index+'"';
}
function visibleEffect(state){
 const effect=state.pending.effect;
 let ids=[];
 if(effect.kind==='opponentHand'||effect.kind==='inspectHand')ids=state.players[1-state.active].hand;
 if(effect.kind==='heal'||effect.kind==='recover')ids=state.pending.options.filter(o=>o.value!=='skip').map(o=>o.value);
 if(effect.kind==='search')ids=state.players[state.active].deck;
 if(effect.kind==='inspectTop')ids=[effect.id];
 if(!ids.length)return '';
 const counts=new Map();
 for(const id of ids)counts.set(id,(counts.get(id)||0)+1);
 return '<div class="revealed-cards">'+Array.from(counts).sort(([a],[b])=>card(a).name.localeCompare(card(b).name)).map(([id,n])=>'<button class="table-card"'+targetMark('revealed',effect.kind==='opponentHand'?ids.indexOf(id):id)+' data-detail="'+id+'" aria-label="Inspect '+esc(card(id).name)+'">'+img(id)+'<strong>'+esc(card(id).name)+(n>1?' ×'+n:'')+'</strong></button>').join('')+'</div>';
}
const playAreas=[
 ['Match','Matches','sparkle'],['Location','Locations','book'],['Adventure','Adventures','quill'],
 ['Character','Secondary characters','users'],['Lesson','Lessons','layers'],['Creature','Creatures','knight'],['Item','Items','wands']
];
function occupiedAreas(player){
 const zones=[];
 for(const [type,title,mark] of playAreas){
  const entries=player.board.filter(b=>card(b.id).type===type);
  if(!entries.length)continue;
  const stacks=[];
  for(const b of entries){
   const stack=type==='Lesson'&&!targetMark('board',b.uid)&&stacks.find(g=>g.id===b.id);
   if(stack)stack.count++;else stacks.push({...b,count:1});
  }
  const faces=stacks.map(b=>'<button class="table-card"'+targetMark('board',b.uid)+' data-detail="'+b.id+'">'+img(b.id)+'<strong>'+esc(card(b.id).name)+'</strong><small>'+(b.count>1?'×'+b.count:type==='Creature'?(card(b.id).health-b.damage)+' health':'')+'</small></button>').join('');
  zones.push('<section class="play-area area-'+type.toLowerCase()+'" aria-label="'+title+'"><h4>'+icon(mark)+title+' <span>'+entries.length+'</span></h4><div class="table-cards">'+faces+'</div></section>');
 }
 return '<div class="occupied-areas">'+zones.join('')+'</div>';
}
function boardZone(side,other=false,prompt=''){const p=match.state.players[side];
 const wizardMark=targetMark('wizard',side===match.state.active?'draw':'opponent');
 const healthHalo=other&&wizardMark&&match.state.pending.effect.kind==='damageTarget'?' data-halo="harm"':'';
 return '<section class="player-zone '+(other?'other':'')+'"><div class="player-head"><button'+wizardMark+' data-detail="'+p.character+'">'+img(p.character)+'</button><div class="board-info">'+ '<span class="deck-life"'+healthHalo+'>Deck '+p.deck.length+' / 60 <meter aria-label="Cards left in deck" min="0" low="12" high="26" optimum="60" max="60" value="'+p.deck.length+'"></meter></span>'+prompt+'<span class="letter">'+esc(p.name)+'</span><h3>'+esc(card(p.character).name)+'</h3><div class="statline">'+(other?'<span>Cards in Hand '+p.hand.length+'</span>':'')+'<span>Power '+engine.power(p)+'</span></div></div></div>'+(other?'<div class="facedown" role="img" aria-label="Opponent hand: '+p.hand.length+' face-down cards">'+p.hand.map(()=>'<img src="assets/card-back.webp" alt="">').join('')+'</div>':'')+'<div class="zone-field">'+occupiedAreas(p)+pilePanel(side)+'</div></section>'}
function turnGroups(lines){
 const groups=[];
 for(const line of lines){
  if(/^Turn [0-9]+ · /.test(line))groups.push({title:line,actions:[]});
  else{
   if(!groups.length)groups.push({title:'Setup',actions:[]});
   groups[groups.length-1].actions.push(line);
  }
 }
 return groups;
}
function historyMarkup(groups){
 return groups.map(g=>'<section><h3>'+esc(g.title)+'</h3><ol>'+g.actions.map(line=>'<li>'+esc(line)+'</li>').join('')+'</ol></section>').join('');
}
function duelLog(lines){
 return '<details class="battle-log"><summary>Duel log · '+lines.length+' entries</summary>'+button('Save review file','save-log','outline')+historyMarkup(turnGroups(lines))+'</details>';
}
function saveLog(){
 const groups=turnGroups(match.state.log);
 const page='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Duelling Club · Duel review</title><style>body{max-width:52rem;margin:auto;padding:2rem;background:#171e1a;color:#ece6d4;font:16px/1.6 system-ui}h1,h3{font-family:Georgia,serif;color:#e9cc93}button,input{accent-color:#b29257;font:inherit}button{margin-right:.6rem}li.current{background:#394b3b;outline:1px solid #bcaa79}nav{position:sticky;top:0;background:#171e1a;padding:1rem 0}output{display:block}</style><h1>Duel review</h1><nav><button id="prev">Previous action</button><button id="next">Next action</button><input id="step" aria-label="Action position" type="range" min="1" value="1"><output aria-live="polite"></output></nav>'+historyMarkup(groups)+
 '<script>const rows=Array.from(document.querySelectorAll("li")),slider=document.querySelector("#step"),prev=document.querySelector("#prev"),next=document.querySelector("#next"),out=document.querySelector("output");let index=0;function show(i,scroll){if(!rows.length){document.querySelector("nav").hidden=true;return}rows[index].classList.remove("current");index=Math.min(rows.length-1,Math.max(0,i));const row=rows[index];row.classList.add("current");slider.max=rows.length;slider.value=index+1;prev.disabled=index===0;next.disabled=index===rows.length-1;out.textContent=row.closest("section").querySelector("h3").textContent+" · Action "+(index+1)+" / "+rows.length+" — "+row.textContent;if(scroll)row.scrollIntoView({block:"center"})}prev.onclick=()=>show(index-1,true);next.onclick=()=>show(index+1,true);slider.oninput=()=>show(Number(slider.value)-1,true);show(0,false)</script></html>';
 const url=URL.createObjectURL(new Blob([page],{type:'text/html'})),link=document.createElement('a');
 link.href=url;link.download='Duelling Club - '+new Date().toISOString().replace(/[:.]/g,'-')+'.html';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function showResult(){
 const s=match.state,name=s.players[s.winner].name;
 modal('<div class="result"><span class="letter">Duel complete</span><h2>'+esc(name)+(name==='You'?' win!':' wins!')+'</h2><p>'+((s.log.at(-1)||'') .match(/conceded the duel|resigned/)?'The duel ended by concession.':'The opposing deck is empty.')+'</p><div class="actions">'+button('Review board','close','outline')+button('Play again','setup','btn','data-mode="'+match.mode+'"')+'</div></div>');
}
function fitDuel(){
 const board=main.querySelector('.board');
 if(!board)return;
 board.style.zoom='';
 if(!matchMedia('(min-width: 800px) and (min-height: 560px)').matches)return;
 const available=window.innerHeight-(board.getBoundingClientRect().top+window.scrollY)-40;
 const height=board.offsetHeight;
 if(height>available)board.style.zoom=Math.max(.72,available/height);
}
window.addEventListener('resize',fitDuel);
let fitFrame=0;
main.addEventListener('load',e=>{
 if(e.target.tagName==='IMG'&&e.target.closest('.board')){
  cancelAnimationFrame(fitFrame);fitFrame=requestAnimationFrame(fitDuel);
 }
},true);
function legalMoves(){return match.mode==='online'?match.moves:engine.moves(match.state)}
function duel(){hideHandPreview();if(!match){go('play');return}const s=match.state,bot=match.mode==='bot'&&s.active===1,side=match.mode==='online'?match.side:match.mode==='bot'?0:s.active,p=s.players[side];if(match.handoff&&s.winner===null){main.innerHTML='<div class="handoff panel">'+icon('users')+'<h1>Pass to '+esc(s.players[s.active].name)+'</h1><p>The next hand is ready.</p>'+button('Reveal my hand','reveal-hand','btn')+'</div>';return}
 const away=bot||(match.mode==='online'&&side!==s.active);
 const legal=legalMoves(),human=s.winner===null&&!away;
 const castingId=human&&s.pending&&(s.pending.sourceId||s.queue?.find(step=>step.kind==='discardSpell')?.id);
 const casting=castingId?'<button class="casting-card" data-casting data-detail="'+esc(castingId)+'">'+img(castingId)+'<span>Spell in play<strong>'+esc(card(castingId).name)+'</strong></span></button>':'';
 const damage=human&&['damageTarget','creature'].includes(s.pending?.effect.kind);
 const skip=damage?legal.findIndex(move=>move.value==='skip'):-1;
 const prompt=damage?'<div class="damage-prompt" data-casting><strong role="status">'+esc(s.pending.prompt)+'</strong>'+(skip>=0?button(esc(legal[skip].label),'move','soft','data-i="'+skip+'"'):'')+'</div>':'';
 const controls=(human&&!s.pending?legal.map((m,i)=>m.kind==='play'?'':button(esc(m.label),'move',m.kind==='end'?'btn':'outline','data-i="'+i+'"')).join(''):'');
 main.innerHTML='<div class="page-title"><div><a class="link" href="#play">'+icon('back')+'Play hall</a><h1>'+modes[match.mode].title+'</h1></div><span class="pill">Turn '+s.turn+'</span></div>'+ (s.winner!==null?button('Duel result','show-result','outline result-link'):'')+(match.mode==='online'&&s.winner===null?button('Resign','leave-room','link'):'')+'<div class="board"><div class="opponent-row">'+boardZone(1-side,true,prompt)+(casting?'<div class="casting-sidebar">'+opponentActivity(s,1-side)+casting+'</div>':opponentActivity(s,1-side))+'</div>'+boardZone(side)+'<section class="hand-tray"><div class="turn-banner"><h3 class="subheading">'+(s.winner!==null?'Final hand':away?'Opponent’s turn':esc(p.name)+(p.name==='You'?'r turn':'’s turn'))+'</h3><span class="chips">'+s.actions+' action'+(s.actions===1?'':'s')+' left</span></div>'+
 (human&&s.pending&&!damage?'<section class="panel choice"'+(casting?' data-casting':'')+'><h3>'+esc(s.pending.prompt)+'</h3>'+visibleEffect(s)+'<div class="actions">'+legal.map((m,i)=>button(esc(m.label),'move','outline','data-i="'+i+'"')).join('')+'</div></section>':'')+
 '<div class="board-controls">'+controls+'</div><section><h3 class="subheading">'+(match.mode==='bot'?'Your hand':esc(p.name)+'’s hand')+' <span class="hand-count">· '+p.hand.length+' '+(p.hand.length===1?'CARD':'CARDS')+'</span></h3><div class="hand">'+p.hand.map((id,j)=>{const i=legal.findIndex(m=>m.kind==='play'&&m.index===j);return '<div class="hand-card"><button'+(human?targetMark('hand',j):'')+' data-detail="'+id+'" class="image-btn">'+img(id)+'</button><strong>'+esc(card(id).name)+'</strong>'+button('Play','move','step','data-i="'+i+'" '+(human&&i>=0?'':'disabled'))+'</div>'}).join('')+'</div></section></section></div>'+duelLog(s.log);
 main.querySelectorAll('[data-pile]').forEach(bindPile);
 fitDuel();
 if(s.winner!==null&&!match.resultShown){match.resultShown=true;save('match',match);showResult()}
 if(bot&&s.winner===null){clearTimeout(botTimer);botTimer=setTimeout(()=>{if(route()==='duel'&&match?.state===s&&s.active===1&&s.winner===null)makeMove(engine.botMove(s))},440)}
}
function makeMove(m){if(!m)return;if(match.mode==='online')return changeRoom('move',match.moves.indexOf(m)).catch(authError);const before=match.state.active;engine.apply(match.state,m);if(match.mode==='multi'&&before!==match.state.active&&match.state.winner===null)match.handoff=true;save('match',match);duel()}
function rules(){modal('<h2 class="modal-title">The rulebook</h2><div class="rule-grid">'+[
 ['Set up your table','Start with a witch or wizard in play. Shuffle your 60-card deck, draw seven cards, and choose who goes first. A deck may contain up to four copies of a card by name, including the starting character. Lessons have no copy limit.'],
 ['Begin your turn','Draw one card. Each creature already on your side deals its printed damage to the opponent. The app resolves both steps before you choose an action.'],
 ['Take two actions','Play a lesson, play a card you can power, or draw a card. You may repeat an action or end your turn early. Playing an extra character normally costs two actions.'],
 ['Use lesson power','Meet the total power printed on the card, with at least one power of the matching lesson type. Power can be reused. Discard lessons only when a card specifically requires it.'],
 ['Resolve cards and damage','Spells resolve and go to the discard pile. Creatures stay in play and attack from your next turn. Damage counters stay on creatures until healed. Reaching their printed health discards them.'],
 ['Win the duel','Damage to a player discards that many cards from the top of their deck. A player whose deck becomes empty immediately loses.'],
 ['Playable cards','The collection includes all five original sets. The deck builder offers '+new Set(cards.filter(engine.supported).map(c=>c.name)).size+' cards with automated abilities, including Surly Hound and Illegibilus.']
 ].map(([t,p])=>'<section><h3>'+t+'</h3><p>'+p+'</p></section>').join('')+'</div>')}
function render(){clearTimeout(botTimer);closeModal();const r=route();clearTimeout(pollTimer);room=null;
 if(match?.mode==='online')match=Object.values(current.games).at(-1)||null;
 const tab=['online','duel'].includes(r)?'play':r==='editor'?'decks':r;document.querySelectorAll('[data-nav]').forEach(a=>{a.classList.toggle('active',a.dataset.nav===tab);if(a.dataset.nav===tab)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});({play:home,collection,decks:deckScreen,editor:builder,online,duel}[r]||home)()}
window.addEventListener('hashchange',()=>{window.scrollTo(0,0);render()});
document.addEventListener('input',e=>{const el=e.target;if(el.dataset.premium){
 const id=el.dataset.premium,n=Math.max(0,Math.min(owned[id]||0,Math.floor(Number(el.value)||0)));
 if(n) current.premium[id]=n;else delete current.premium[id];
 el.value=n;save('premium',current.premium);
 }if(el.dataset.quantity){const id=el.dataset.quantity,n=Number(el.value);if(!Number.isSafeInteger(n)||n<0||n>1000000){el.value=owned[id]||0;return}if(changeCount(id,n))redrawCollection();const premium=dialog.querySelector('[data-premium]');premium.max=n;premium.value=current.premium[id]||0;const minus=dialog.querySelector('[data-n="-1"]');if(minus)minus.disabled=n===0}if(el.dataset.deckCount){const id=el.dataset.deckCount,c=card(id),prior=draft.cards[id]||0;const limit=Math.min(allowedCopies(c),60-total(draft.cards)+prior);const n=Math.max(0,Math.min(limit,Math.floor(Number(el.value))||0));if(n!==Number(el.value))el.value=n;draft.cards[id]=n;if(!n)delete draft.cards[id];deckSummary();document.querySelectorAll('.edit-card [data-n]').forEach(step=>{const key=step.dataset.id,q=draft.cards[key]||0;step.disabled=step.dataset.n==='-1'?!q:(total(draft.cards)>=60||q>=allowedCopies(card(key)))})}if(el.id==='catalog-search'){filters.search=el.value;catalogResults()}if(el.id==='builder-search'){builderSearch=el.value;editorResults()}if(el.id==='deck-name')draft.name=el.value});
document.addEventListener('change',e=>{const el=e.target;if(['catalog-set','catalog-type','owned-only'].includes(el.id)){if(el.id==='owned-only')filters.owned=el.checked;else filters[el.id.split('-')[1]]=el.value;catalogResults()}if(el.id==='character'){draft.character=el.value;editorResults();deckSummary()}if(el.id==='builder-type'){builderType=el.value;editorResults()}});
document.addEventListener('click',e=>{const target=e.target.closest('[data-action],[data-detail]');if(!target||target.disabled)return;const d=target.dataset;if(d.damageLabel!==undefined){const move=legalMoves()[Number(d.choiceIndex)];if(move?.kind==='choice')makeMove(move);return}if(d.detail){cardDetail(d.detail);if(d.choiceIndex!==undefined){const index=Number(d.choiceIndex),entry=legalMoves()[index];if(entry?.kind==='choice')dialog.insertAdjacentHTML('beforeend','<div class="modal-foot">'+button('Select target · '+esc(entry.label),'confirm-target','btn','data-i="'+index+'"')+'</div>')}return}switch(d.action){
 case 'close':closeModal();break;
 case 'rules':rules();break;
 case 'credits':modal('<h2 class="modal-title">Card credits</h2><div class="rule-grid"><p>Harry Potter Trading Card Game was published by Wizards of the Coast. Harry Potter characters and imagery belong to their respective rights holders. Each card’s detail view credits its illustrator.</p><p>Card data and original scans are sourced from <a class="under" href="https://github.com/Tressley/hpjson" target="_blank" rel="noopener">HPJSON</a> and <a class="under" href="https://accio.cards/" target="_blank" rel="noopener">Accio</a>. The Play Hall woodland illustration is from the <a class="under" href="https://www.hogwartslegacy.com/en-us/media" target="_blank" rel="noopener">Hogwarts Legacy media gallery</a>.</p><p>This is an unofficial fan application. Guest saves stay on this device. Sign in to synchronize your collection, decks and games.</p></div>');break;
 case 'qty':if(changeCount(d.id,Math.max(0,(owned[d.id]||0)+Number(d.n)))){redrawCollection();cardDetail(d.id)}break;
 case 'resume-mode':match=current.games[d.mode];go('duel');break;
 case 'setup':setup(d.mode,d.deck);break;
 case 'begin':begin(d.mode);break;
 case 'confirm-target':closeModal();if(match?.state.pending)makeMove(legalMoves()[Number(d.i)]);break;
 case 'show-result':showResult();break;
 case 'save-log':saveLog();break;
 case 'resume':go('duel');break;
 case 'reveal-hand':match.handoff=false;save('match',match);duel();break;
 case 'move':if(match&&(!((match.mode==='bot'&&match.state.active===1)||match.handoff)))makeMove(legalMoves()[Number(d.i)]);break;
 case 'catalog-deck':draftStart({name:'My catalog deck',character:'',cards:{},source:'catalog'});break;
 case 'new-deck':draftStart({name:'My collection deck',character:cards.find(c=>owned[c.id]&&engine.starter(c))?.id||'',cards:{},source:'owned'});break;
 case 'edit':draftStart(decks[Number(d.i)],Number(d.i));break;
 case 'generate-dialog':modal('<h2 class="modal-title">Generate a deck</h2><label class="field">Lesson theme<select id="theme">'+themeOptions()+'</select></label>'+button('Generate deck','generate','btn'));break;
 case 'generate':draftStart({...engine.generateDeck(d.theme||document.querySelector('#theme').value),source:'generated'});break;
 case 'deck-step':{const n=Number(d.n),current=draft.cards[d.id]||0;if(n>0&&(total(draft.cards)>=60||current>=allowedCopies(card(d.id))))return;draft.cards[d.id]=Math.max(current+n,0);if(!draft.cards[d.id])delete draft.cards[d.id];editorResults();deckSummary();break}
 case 'save-deck':{const errors=issues();if(!draft.name.trim())errors.unshift('Give your deck a name.');if(errors.length){modal('<h2 class="modal-title">Deck needs editing</h2><ul class="issues">'+errors.map(err=>'<li>'+esc(err)+'</li>').join('')+'</ul>');break}draft.name=draft.name.trim();draft.id??=crypto.randomUUID();if(editing===null)decks.push(structuredClone(draft));else decks[editing]=structuredClone(draft);save('decks',decks);draft=null;go('decks');toast('Deck saved');break}
 default:cloudAction(d.action).catch(authError);
}});

function hideHandPreview(){floatingFace?.remove();floatingFace=null}
main.addEventListener('pointerover',e=>{
 const face=e.target.closest('.hand-card .image-btn img');
 if(!face||!matchMedia('(min-width:800px) and (hover:hover)').matches)return;
 hideHandPreview();
 const rect=face.getBoundingClientRect();
 floatingFace=face.cloneNode();floatingFace.alt='';floatingFace.className='floating-face';
 const width=Math.min(320,innerWidth*.28),height=Math.min(390,innerHeight*.55);
 Object.assign(floatingFace.style,{width:width+'px',height:height+'px',left:Math.max(4,Math.min(innerWidth-width-4,rect.left+rect.width/2-width/2))+'px',top:Math.max(3,rect.top-height-4)+'px'});
 document.body.append(floatingFace);
});
main.addEventListener('pointerout',hideHandPreview);
main.addEventListener('click',hideHandPreview);
window.addEventListener('scroll',hideHandPreview,true);
