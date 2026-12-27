/* Rules for the original starter playmat and the implemented card pool.
   All game data and pending choices can be saved as JSON between actions. */
(() => {
  'use strict';
  const catalog = new Map(globalThis.CATALOG.map(c => [c.id, c]));
  const byName = new Map();
  for (const c of globalThis.CATALOG) if (!byName.has(c.name)) byName.set(c.name, c);
  const card = id => catalog.get(id);
  const care = 'Care of Magical Creatures';
  const rules = new Map();
  function define(names, rule = {}) {
    for (const name of names.split('|')) rules.set(name, rule);
  }
  define('Harry Potter|Hermione Granger|Dean Thomas|Professor Severus Snape|Draco Malfoy|Ron Weasley|Rubeus Hagrid');
  define('Borrowed Wand');
  define('Dragon Heart Wand', {needs:2});
  define('Phoenix Feather Wand', {needs:3});
  define('Silver Cauldron', {pay:2});
  define('Pewter Cauldron|Delivery Owl|Unicorn|Forest Troll|Giant Tarantula|Baby Dragon|Pet Rat', {pay:1});
  define('Norbert', {pay:2});
  define('Magical Mishap', {hit:3});
  define('Stupefy', {hit:5});
  define('Hawkshead Formation', {hit:6});
  define('Vermillious', {target:3});
  define('Bluebell Flames', {target:4});
  define('Foul Brew', {target:2});
  define('Erumpent Potion', {target:1});
  define('Baubillious', {target:1, draw:1});
  define('Toe Biter', {hit:2,optionalCreature:2});
  define('Noxious Poison', {target:5,pay:1});
  define('Malevolent Mixture', {target:10,pay:2});
  define('Dogbreath Potion', {target:8,pay:1});
  define('Draught of Living Death', {target:12,pay:2});
  define('Illegibilus', {opponentHand:true});
  define('Obliviate', {emptyHand:true});
  define('Out of the Woods', {discardType:'Creature'});
  define('Incarcifors', {remove:'Creature'});
  define('Squiggle Quill|Smash!', {remove:'Item'});
  define('Restricted Section', {remove:'Transfiguration'});
  define('Cauldron to Sieve', {remove:'Potions'});
  define('Avifors', {remove:care});
  define('Epoximise', {remove:'Charms'});
  define('Lost Notes', {remove:'Item/Lesson'});
  define('Potions Mistake', {remove:'Creature/Item',pay:3});
  define('Raven to Writing Desk', {remove:'Creature',minCreatures:2});
  define('Transfiguration Exam', {clear:true});
  define('Fluffy Falls Asleep', {bounce:true});
  define('Fumos', {area:2});
  define('Nurture', {cure:true});
  define('Incendio', {charmsHit:true});
  define('Steelclaw', {attack:true});
  define('Wingardium Leviosa!|Dungbomb', {shield:'creature'});
  define('Shrinking Potion|Defence!', {shield:'all'});
  define('Forgetfulness Potion', {lock:true,pay:1});
  define('Fouled!', {hit:4,penalty:1});
  define('Penalty Shot', {draw:3});
  define('Pulling Up', {hit:2,draw:2});
  define('Loop-the-Loops', {hit:4,draw:4});
  define('Hospital Wing', {heal:8,pay:1});
  define('Burning Bitterroot Balm', {heal:10,pay:1});
  define('Elixir of Life', {heal:16,pay:2});
  define('Boil Cure', {bottom:4});
  define("Pomfrey's Pick-Me-Up", {bottom:3,draw:1});
  define('Homework', {handLessons:2});
  define('Strategy Session', {quidLessons:3});
  define('Training Programme', {draw:2,quidLessons:2});
  define('Wizard Crackers', {reveal:true});
  define('Hagrid and the Stranger', {recover:'Creature'});
  define('Ollivanders', {recover:'Item'});
  define('Accio', {recover:'Lesson',upTo:2});
  define('Alchemy', {search:'Lesson',upTo:2});
  define('Mysterious Egg', {search:'Creature',upTo:1});
  define('Windy-Day Match|Great Hall|Hagrid Needs Help');
  const rule = c => rules.get(c.name) || {};
  function supported(id) {
    const c = typeof id === 'object' ? id : card(id);
    return Boolean(c && (rules.has(c.name) || c.type === 'Lesson' ||
      (c.type === 'Creature' && !c.text.trim() && c.health > 0)));
  }
  function starter(id) {
    const c = typeof id === 'object' ? id : card(id);
    return Boolean(supported(c) && c.type === 'Character' &&
      c.subtypes.some(t => t === 'Witch' || t === 'Wizard'));
  }
  const themes = {
    charms: ['Charms & Creatures','Harry Potter','Charms', ['Magical Mishap','Vermillious','Toe Biter','Stupefy','Baubillious','Borrowed Wand','Illegibilus','Bluebell Flames','Wizard Crackers','Great Hall']],
    creatures: ['Magical Menagerie','Hermione Granger',care, ['Baby Dragon','Giant Tarantula','Norbert','Boa Constrictor','Forest Troll','Vicious Wolf','Mysterious Egg','Steelclaw','Mountain Troll','Hagrid Needs Help']],
    potions: ['Potions Laboratory','Professor Severus Snape','Potions', ['Noxious Poison','Malevolent Mixture','Foul Brew','Dogbreath Potion','Boil Cure','Pewter Cauldron','Hospital Wing','Draught of Living Death','Burning Bitterroot Balm']],
    transfiguration: ['Transfiguration Class','Draco Malfoy','Transfiguration', ['Homework','Steelclaw','Incarcifors','Lost Notes','Alchemy','Raven to Writing Desk','Squiggle Quill','Restricted Section','Epoximise']],
    quidditch: ['Quidditch Practice','Dean Thomas','Quidditch',['Fouled!','Pulling Up','Penalty Shot','Hawkshead Formation','Strategy Session','Loop-the-Loops','Training Programme','Defence!','Smash!','Windy-Day Match']]
  };
  const beasts = ['Curious Raven','Surly Hound','Scottish Stag','Cunning Fox','Ravenclaw Eagle','Guard Dog','Giant Tarantula','Slytherin Serpent'];
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function generateDeck(theme = 'charms') {
    const [name, character, subject, list] = themes[theme] || themes.charms;
    const counts = {};
    function add(n, count) { counts[byName.get(n).id] = (counts[byName.get(n).id] || 0) + count; }
    add(subject,16);
    add(subject === care ? 'Transfiguration' : care,9);
    const foundation = theme === 'creatures' ? ['Surly Hound','Steelclaw'] : [list[0], 'Surly Hound'];
    const pool = [...new Set([...list, ...beasts])].filter(n => !foundation.includes(n));
    const choices = foundation.concat(shuffle(pool).slice(0,8));
    choices.forEach((n,i) => add(n,i < 5 ? 4 : 3));
    return {name,character:byName.get(character).id,cards:counts};
  }
  function validateDeck(deck, owned) {
    if (!deck || !deck.cards || typeof deck.cards !== 'object') return ['Choose a deck.'];
    const errors = [];
    const character = card(deck.character);
    if (!starter(character)) errors.push('Choose a playable starting Witch or Wizard.');
    const names = new Map(character ? [[character.name,1]] : []);
    let total = 0;
    for (const [id, n] of Object.entries(deck.cards)) {
      if (n === 0) continue;
      const c = card(id);
      if (!c || !Number.isSafeInteger(n) || n < 0) { errors.push('Invalid card count.'); continue; }
      total += n;
      if (!supported(c)) errors.push(c.name + ' is outside the automated play pool.');
      if (c.type !== 'Lesson') names.set(c.name,(names.get(c.name) || 0) + n);
      if (owned && n + Number(id === deck.character) > (owned[id] || 0)) errors.push('Too few copies of ' + c.name + ' in your collection.');
    }
    if (owned && character && !(owned[deck.character] >= 1)) errors.push('Your collection needs the starting character.');
    if (total !== 60) errors.push('The draw deck needs exactly 60 cards (' + total + '/60).');
    for (const [name,n] of names) if (n > 4) errors.push('At most four copies of ' + name + ' are allowed.');
    return errors;
  }
  const player = s => s.players[s.active];
  const opponent = s => s.players[1-s.active];
  const onBoard = (p,type) => p.board.filter(b => card(b.id).type === type);
  const has = (p,name) => card(p.character).name === name || p.board.some(b => card(b.id).name === name);
  function power(p, subject) {
    let result = 0;
    for (const id of [p.character, ...p.board.map(b => b.id)]) {
      for (const provided of card(id).provides) if (!subject || provided.lesson === subject) result += Number(provided.amount);
    }
    return result;
  }
  function note(s,msg) { s.log.push(msg); }
  function take(s,p,n,destination) {
    if (s.winner !== null) return;
    for (let i=0; i<n && p.deck.length; i++) destination.push(p.deck.pop());
    if (!p.deck.length) {
      s.winner = 1-s.players.indexOf(p);
      s.pending = null;
      s.queue = [];
      note(s,p.name + ' ran out of cards. ' + s.players[s.winner].name + ' wins.');
    }
  }
  function hit(s,p,n,source) {
    if (p.shieldUntil === s.turn && (p.shield === 'all' || p.shield === source)) {
      note(s,p.name + ' prevented the damage.'); return;
    }
    note(s,p.name + ' took ' + n + ' damage.');
    take(s,p,n,p.discard);
  }
  function remove(p,b,destination=p.discard) {
    const index = p.board.indexOf(b);
    if (index >= 0) destination.push(p.board.splice(index,1)[0].id);
  }
  function hurtCreature(s,p,b,amount) {
    b.damage += amount;
    if (b.damage >= card(b.id).health) {
      note(s,card(b.id).name + ' was discarded.');
      remove(p,b);
    }
  }
  function attack(s) {
    const p = player(s);
    const amount = onBoard(p,'Creature').reduce((n,b) => {
      const dmg = card(b.id).damage;
      return n + dmg + (dmg >= 3 && has(p,'Rubeus Hagrid') ? 2 : 0);
    },0);
    if (amount) hit(s,opponent(s),amount,'creature');
  }
  function enter(s,p,id) {
    const c=card(id);
    if(c.type==='Location')for(const side of s.players)for(const old of onBoard(side,'Location'))remove(side,old);
    if (c.subtypes.includes('Wand')) {
      for (const old of p.board.filter(b => card(b.id).subtypes.includes('Wand'))) remove(p,old);
    }
    p.board.push({id,uid:++s.nextUid,damage:0});
    if (c.name === 'Unicorn') s.actions++;
  }
  function begin(s) {
    const p=player(s);
    s.turn++;
    s.actions=Math.max(1,2+p.board.filter(b=>card(b.id).name==='Unicorn').length-(p.penalty||0)-Number(has(opponent(s),'Hagrid Needs Help')));
    p.penalty=0;
    note(s,'Turn '+s.turn+' · '+p.name);
    const owls=p.board.filter(b=>card(b.id).name==='Delivery Owl').length+Number(s.players.some(side=>has(side,'Great Hall')));
    const drawn=Math.min(p.deck.length,owls+1);
    note(s,p.name+' drew '+drawn+' card'+(drawn===1?'':'s')+' to begin the turn.');
    take(s,p,owls+1,p.hand);
    if (s.winner===null) attack(s);
  }
  function create(a,b,options={}) {
    const players=[a,b].map((deck,i) => {
      const errors=validateDeck(deck);
      if(errors.length) throw new Error(errors.join(' '));
      const ids=Object.entries(deck.cards).flatMap(([id,n])=>Array(n).fill(id));
      shuffle(ids);
      return {name:options.names?.[i] || 'Player '+(i+1),character:deck.character,deck:ids,hand:ids.splice(-7),discard:[],board:[],used:[]};
    });
    const s={players,active:options.first===0||options.first===1?options.first:Math.floor(Math.random()*2),turn:0,actions:0,winner:null,log:[],queue:[],pending:null,nextUid:0};
    begin(s);
    return s;
  }
  function actionCost(p,c) { return c.type==='Adventure'||(c.type==='Character'&&!has(p,'Ron Weasley'))?2:1; }
  function payable(s,c) {
    const p=player(s),r=rule(c);
    if (!supported(c)||p.lockUntil===s.turn||s.actions<actionCost(p,c)) return false;
    if(c.type==='Adventure'&&onBoard(p,'Adventure').length)return false;
    if(c.type==='Match'&&s.players.some(side=>onBoard(side,'Match').length))return false;
    if (c.cost && (power(p)<c.cost || !power(p,c.lesson))) return false;
    if (r.needs && power(p,c.lesson)<r.needs) return false;
    if (r.pay && onBoard(p,'Lesson').filter(b=>card(b.id).name===c.lesson).length<r.pay) return false;
    if (c.subtypes.includes('Unique') && s.players.some(other=>has(other,c.name))) return false;
    return true;
  }
  function boardOptions(s,filter) {
    return s.players.flatMap((p,i)=>p.board.filter(b=>filter(card(b.id),i)).map(b=>({
      value:String(b.uid),label:p.name+' · '+card(b.id).name+(card(b.id).type==='Creature'?' ('+(card(b.id).health-b.damage)+' health)':'')
    })));
  }
  const choice=(value,label)=>({value:String(value),label});
  const stage=(s,kind,props={})=>s.queue.push({kind,...props});
  function optionsFor(s,e) {
    const p=player(s),o=opponent(s);
    switch(e.kind) {
      case 'damageTarget': return [choice('opponent',o.name),...boardOptions(s,c=>c.type==='Creature')];
      case 'creature': case 'bounce': return boardOptions(s,c=>c.type==='Creature');
      case 'remove': return boardOptions(s,(c,i)=>i!==s.active && (e.types.split('/').includes(c.type) || (c.type==='Lesson'&&c.name===e.types)));
      case 'rewardDraw':return [choice('draw','Draw 3 cards')];
      case 'inspectHand':case 'inspectTop':return [choice('continue','Continue')];
      case 'opponentHand':return o.hand.map((id,i)=>choice(i,card(id).name));
      case 'discardOwn':return p.hand.map((id,i)=>choice(i,card(id).name));
      case 'lessons':return p.hand.flatMap((id,i)=>card(id).type==='Lesson'&&(!e.subject||card(id).name===e.subject)?[choice(i,card(id).name)]:[]);
      case 'heal':case 'recover':case 'search': {
        const zone=e.kind==='search'?p.deck:p.discard;
        const seen=new Set();
        return zone.flatMap(id=>{
          const c=card(id);
          if (seen.has(id) || (e.kind==='heal' ? c.subtypes.includes('Healing') : c.type!==e.type)) return [];
          seen.add(id); return [choice(id,c.name)];
        });
      }
      default:return [];
    }
  }
  function useChoice(s,e,value) {
    if (value==='skip') return;
    const p=player(s),o=opponent(s);
    const owner=s.players.find(side=>side.board.some(b=>String(b.uid)===value));
    const b=owner?.board.find(b=>String(b.uid)===value);
    switch(e.kind) {
      case 'damageTarget':case 'creature':
        if (value==='opponent') hit(s,o,e.amount,'spell');
        else hurtCreature(s,owner,b,e.amount);
        break;
      case 'bounce':remove(owner,b,owner.hand);break;
      case 'remove':remove(owner,b);break;
      case 'rewardDraw':take(s,p,3,p.hand);break;
      case 'inspectHand':
        for(let i=o.hand.length-1;i>=0;i--)if(card(o.hand[i]).type===e.type)o.discard.push(o.hand.splice(i,1)[0]);
        break;
      case 'opponentHand':o.discard.push(o.hand.splice(Number(value),1)[0]);break;
      case 'discardOwn':p.discard.push(p.hand.splice(Number(value),1)[0]);break;
      case 'lessons':enter(s,p,p.hand.splice(Number(value),1)[0]);break;
      case 'heal':case 'recover':case 'search':{
        const zone=e.kind==='search'?p.deck:p.discard;
        const id=zone.splice(zone.indexOf(value),1)[0];
        if (e.kind==='heal') p.deck.unshift(id);
        else p.hand.push(id);
        if (e.kind==='search' && p.deck.length===0) take(s,p,0,p.hand);
        break;
      }
    }
    if (s.winner===null && e.remaining>1) s.queue.unshift({...e,remaining:e.remaining-1});
  }
  function resolve(s) {
    while (s.winner===null && s.queue.length) {
      const e=s.queue.shift(),p=player(s);
      if (e.kind==='draw') {take(s,p,e.amount,p.hand);continue;}
      if (e.kind==='shuffle') {shuffle(p.deck);continue;}
      if (e.kind==='discardSpell') {p.discard.push(e.id);continue;}
      const available=optionsFor(s,e);
      if (!available.length && !(e.kind==='search'&&e.optional)) continue;
      if(e.optional) available.push(choice('skip','Finish selection'));
      const sourceId=s.queue.find(step=>step.kind==='discardSpell')?.id;
      s.pending={effect:e,prompt:e.prompt,options:available,...(sourceId?{sourceId}:{})};
      return;
    }
  }
  function spell(s,c) {
    const r=rule(c),p=player(s),o=opponent(s);
    if(r.hit) hit(s,o,r.hit,'spell');
    if(s.winner!==null) return;
    if(r.target) stage(s,'damageTarget',{amount:r.target,prompt:'Choose a damage target'});
    if(r.optionalCreature) stage(s,'creature',{amount:r.optionalCreature,optional:true,prompt:'Choose a creature for additional damage'});
    if(r.charmsHit) stage(s,'creature',{amount:onBoard(p,'Lesson').filter(b=>card(b.id).name==='Charms').length,prompt:'Choose a creature to damage'});
    if(r.opponentHand) stage(s,'opponentHand',{prompt:'Choose a card from your opponent’s hand to discard'});
    if(r.emptyHand) o.discard.push(...o.hand.splice(0));
    if(r.discardType&&o.hand.length)stage(s,'inspectHand',{type:r.discardType,prompt:'View the opposing hand before discarding its creatures'});
    if(r.remove && onBoard(o,'Creature').length >= (r.minCreatures||0)) stage(s,'remove',{types:r.remove,prompt:'Choose an opposing card to discard'});
    if(r.bounce) stage(s,'bounce',{prompt:'Choose a creature to return to its owner’s hand'});
    if(r.area||r.clear) for(const side of s.players) for(const b of onBoard(side,'Creature')) {
      if(r.clear) remove(side,b); else hurtCreature(s,side,b,r.area);
    }
    if(r.cure) for(const b of onBoard(p,'Creature')) b.damage=0;
    if(r.attack) attack(s);
    if(r.shield){p.shield=r.shield==='all'||(p.shieldUntil===s.turn+1&&p.shield==='all')?'all':'creature';p.shieldUntil=s.turn+1;}
    if(r.lock) o.lockUntil=s.turn+1;
    if(r.penalty) o.penalty=(o.penalty||0)+r.penalty;
    if(r.heal||r.bottom){
      stage(s,'heal',{remaining:r.heal||r.bottom,optional:true,prompt:r.bottom?'Choose a card for the bottom of your deck (first choice goes above later choices)':'Choose a non-Healing card to shuffle back'});
      if(r.heal) stage(s,'shuffle');
    }
    if(r.reveal) {
      const id=p.deck.pop(); stage(s,'inspectTop',{id,prompt:'View the revealed top card'}); note(s,p.name+' revealed '+card(id).name+'.');
      if (card(id).type==='Lesson') enter(s,p,id);else p.hand.push(id);
      if(!p.deck.length) take(s,p,0,p.hand);
    }
    if(r.draw) stage(s,'draw',{amount:r.draw});
    if(r.handLessons||r.quidLessons) stage(s,'lessons',{subject:r.quidLessons?'Quidditch':null,remaining:r.handLessons||r.quidLessons,optional:true,prompt:'Choose a lesson to put into play'});
    if(r.recover||r.search) {
      stage(s,r.search?'search':'recover',{type:r.search||r.recover,remaining:r.upTo||1,optional:!!r.upTo,prompt:r.search?'Search your deck for a '+r.search:'Choose a '+r.recover+' from your discard pile'});
      if(r.search) stage(s,'shuffle');
    }
  }
  function play(s,index) {
    const p=player(s),id=p.hand.splice(index,1)[0],c=card(id),r=rule(c);
    s.actions-=actionCost(p,c);
    note(s,p.name+' played '+c.name+'.');
    for(let i=0;i<(r.pay||0);i++) remove(p,onBoard(p,'Lesson').find(b=>card(b.id).name===c.lesson));
    if(c.type==='Spell'){
      const owner=s.players.find(side=>has(side,'Windy-Day Match'));
      if(owner){
        const contest=onBoard(owner,'Match')[0];
        contest.spells??=[0,0];
        if(++contest.spells[s.active]===2){
          remove(owner,contest);
          note(s,p.name+' won Windy-Day Match.');
          hit(s,opponent(s),6,'match');
        }
      }
      if(s.winner!==null){p.discard.push(id);return}
      spell(s,c);
      if(s.winner!==null) p.discard.push(id);else stage(s,'discardSpell',{id});
    } else {
      const doubleLesson=c.type==='Lesson'&&has(p,'Hermione Granger')&&onBoard(p,'Lesson').length>=2;
      enter(s,p,id);
      if(doubleLesson) stage(s,'lessons',{optional:true,prompt:'Hermione may play a second lesson'});
    }
    resolve(s);
  }
  function moves(s) {
    if(s.winner!==null) return [];
    if(s.pending) return s.pending.options.map(o=>({kind:'choice',...o}));
    const p=player(s),moves=[];
    if(s.actions>0) {
      moves.push({kind:'draw',label:'Draw a card'});
      if(has(p,'Harry Potter')) moves.push({kind:'draw',amount:2,label:'Draw two with Harry'});
      p.hand.forEach((id,index)=>{if(payable(s,card(id))) moves.push({kind:'play',index,label:'Play '+card(id).name});});
      if(has(p,'Draco Malfoy')&&p.hand.length) moves.push({kind:'ability',name:'Draco Malfoy',label:'Use Draco’s hand discard'});
    }
    for(const name of ['Dean Thomas','Professor Severus Snape']) if(has(p,name)&&!p.used.includes(name)) moves.push({kind:'ability',name,label:name==='Dean Thomas'?'Dean · draw three':'Snape · restore up to seven'});
    if(has(opponent(s),'Hagrid Needs Help'))moves.push({kind:'solve',label:'Solve Hagrid Needs Help · take 8 damage'});
    moves.push({kind:'end',label:'End turn'});
    return moves;
  }
  function apply(s,input) {
    const m=moves(s).find(m=>m.kind===input.kind&&m.index===input.index&&m.value===input.value&&m.name===input.name&&m.amount===input.amount);
    if(!m) throw new Error('That action is unavailable.');
    const p=player(s);
    if(m.kind==='solve'){
      const owner=opponent(s);
      remove(owner,onBoard(owner,'Adventure')[0]);
      note(s,p.name+' solved Hagrid Needs Help.');
      hit(s,p,8,'adventure');
      if(s.winner===null){stage(s,'rewardDraw',{prompt:'Draw 3 cards as your reward?',optional:true});resolve(s)}
      return s;
    }
    if(m.kind==='end') {note(s,p.name+' ended the turn.');s.active=1-s.active;begin(s);return s;}
    if(m.kind==='play') {play(s,m.index);return s;}
    if(m.kind==='choice') {const e=s.pending.effect;note(s,p.name+' · '+e.prompt+' → '+m.label);s.pending=null;useChoice(s,e,m.value);resolve(s);return s;}
    if(m.kind==='draw') {s.actions--;take(s,p,m.amount||1,p.hand);note(s,p.name+' used an action to draw '+(m.amount||1)+'.');return s;}
    note(s,p.name+' used '+m.name+'’s ability.');
    if(m.name==='Draco Malfoy'){
      s.actions--;
      stage(s,'discardOwn',{prompt:'Discard a card to use Draco’s ability'});
      stage(s,'opponentHand',{optional:true,prompt:'Choose an opposing card to discard'});
    } else {
      p.used.push(m.name);
      if(m.name==='Dean Thomas') stage(s,'draw',{amount:3});
      else {stage(s,'heal',{remaining:7,optional:true,prompt:'Choose a non-Healing card for Snape to restore'});stage(s,'shuffle');}
    }
    resolve(s);return s;
  }
  function botMove(s) {
    const list=moves(s),p=player(s),o=opponent(s);
    if(!list.length) return null;
    function score(m) {
      if(m.kind==='choice'){
        const e=s.pending.effect;
        if(m.value==='skip') return -10;
        if(e.kind==='damageTarget'||e.kind==='creature'||e.kind==='bounce'||e.kind==='remove'){
          if(m.value==='opponent') return o.deck.length<=e.amount?100:3;
          const b=o.board.find(b=>String(b.uid)===m.value);
          if(!b)return -20;
          const c=card(b.id);
          return 2+(c.damage||0)+(c.health-b.damage<=e.amount?3:0);
        }
        if(e.kind==='opponentHand'||e.kind==='discardOwn') {
          const id=(e.kind==='opponentHand'?o:p).hand[+m.value];
          return (card(id).cost||1)*(e.kind==='opponentHand'?1:-1);
        }
        return 1;
      }
      if(m.kind==='solve')return p.deck.length>20?15:-2;
      if(m.kind==='end')return 0;
      if(m.kind==='draw') return s.actions===0?-1:2+(m.amount||1)*0.3;
      if(m.kind==='ability'){
        if(m.name==='Dean Thomas') return p.hand.length<=4&&p.deck.length>4?12:-1;
        if(m.name==='Professor Severus Snape')return p.discard.length>=7||p.deck.length<=8&&p.discard.length?14:-1;
        return o.hand.length>3 && p.hand.length>4 ? 4 : -1;
      }
      const c=card(p.hand[m.index]),r=rule(c),strength=power(p);
      if(c.type==='Lesson')return !power(p,c.name)?14:strength<4?10:strength<7?6:1;
      if(c.type==='Creature')return 6+c.damage*0.8-(r.pay||0)*0.3;
      if(c.type==='Item')return strength<7?8:1;
      if(c.type==='Character')return 6;
      if(r.hit||r.target)return (r.hit||r.target)>=o.deck.length?99:5+Math.min(5,(r.hit||r.target)/2);
      if(r.attack)return onBoard(p,'Creature').length>=2?12:1;
      if(r.heal||r.bottom)return p.deck.length<14&&p.discard.length>3?12:1;
      if(r.remove||r.bounce||r.area||r.clear||r.charmsHit)return onBoard(o,'Creature').length>1?7:1;
      if(r.handLessons||r.quidLessons)return p.hand.filter(id=>card(id).type==='Lesson').length>=2?9:1;
      return 3.5;
    }
    return list.map(m=>({m,score:score(m)+Math.random()*.2})).sort((a,b)=>b.score-a.score)[0].m;
  }
  globalThis.HPTCG={supported,starter,generateDeck,validateDeck,create,moves,apply,botMove,power};
})();
