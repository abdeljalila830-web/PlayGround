(() => {
  'use strict';
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const canvas = $('#world'), ctx = canvas.getContext('2d');
  let viewW=0, viewH=0, lastFrame=0, stepTimer=0;
  const people = [
    {id:'rowan',name:'Captain Rowan',role:'Garrison commander',x:21,y:8,icon:'⚔',color:'#b9664f',bond:0,met:false,desc:'A hard commander with a steady eye.'},
    {id:'mira',name:'Mira Vale',role:'Apothecary',x:15,y:17,icon:'✿',color:'#d0a878',bond:0,met:false,desc:'A healer who knows every road and remedy.'},
    {id:'tomas',name:'Tomas Reed',role:'Innkeeper',x:23,y:17,icon:'⌂',color:'#c39c66',bond:0,met:false,desc:'Keeper of the Emberfall Hearth.'},
    {id:'elise',name:'Elise Fen',role:'Caravan master',x:10,y:12,icon:'⚖',color:'#b7a16c',bond:0,met:false,desc:'A resourceful trader with a keen eye.'},
    {id:'edric',name:'Edric Holt',role:'Blacksmith',x:25,y:12,icon:'⚒',color:'#9a8772',bond:0,met:false,desc:'A quiet smith, proud of his craft.'},
    {id:'lysa',name:'Lysa',role:'Shepherd',x:6,y:21,icon:'♧',color:'#a6b47a',bond:0,met:false,desc:'A shepherd from the hills.'},
    {id:'alda',name:'Alda',role:'Village elder',x:17,y:10,icon:'✦',color:'#baa9a0',bond:0,met:false,desc:'The oldest voice in Emberfall.'},
    {id:'bren',name:'Bren',role:'Courier',x:19,y:23,icon:'➤',color:'#9caa8a',bond:0,met:false,desc:'A swift courier who carries news.'}
  ];
  const structures = [
    {id:'stonewatch',name:'Stonewatch',x:21,y:8,w:2.1,h:1.7,color:'#817967',kind:'keep'},
    {id:'market',name:'Market',x:10,y:12,w:1.8,h:1.2,color:'#9b7650',kind:'stall'},
    {id:'tavern',name:'Emberfall Hearth',x:23,y:17,w:1.8,h:1.4,color:'#8a6045',kind:'house'},
    {id:'apothecary',name:'Apothecary',x:15,y:17,w:1.4,h:1.2,color:'#71805a',kind:'house'},
    {id:'smithy',name:'Smithy',x:25,y:12,w:1.7,h:1.3,color:'#696d68',kind:'house'},
    {id:'farm',name:'Fen Farm',x:6,y:21,w:1.8,h:1.3,color:'#9b8252',kind:'farm'}
  ];
  const defaults = {name:'Wanderer',origin:'Wanderer',role:'Unproven soul',skin:'#bc7957',started:false,x:15,y:25,gold:20,health:100,maxHealth:100,xp:0,level:1,renown:0,path:'',quest:0,events:[],items:[],met:{},bonds:{},partner:null,children:0,year:1,zoom:1,goal:null,travel:0,married:false,crowned:false};
  let state={...defaults};
  function distance(x,y,a,b){return Math.hypot(x-a,y-b)}
  function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
  function save(){try{localStorage.setItem('ashen-crown-save',JSON.stringify(state));toast('Story saved on this device.')}catch(e){toast('This browser could not save your story.')}}
  function load(){try{const raw=localStorage.getItem('ashen-crown-save');if(raw){const saved=JSON.parse(raw);state={...defaults,...saved,met:{...defaults.met,...saved.met},bonds:{...defaults.bonds,...saved.bonds}}}}catch(e){localStorage.removeItem('ashen-crown-save')}}
  function toast(text){const el=$('#toast');el.textContent=text;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2400)}
  function log(text){state.events.unshift({text,year:state.year});state.events=state.events.slice(0,12);renderEvents();saveQuiet()}
  function saveQuiet(){try{localStorage.setItem('ashen-crown-save',JSON.stringify(state))}catch(e){}}
  function renderEvents(){$('#eventList').innerHTML=state.events.length?state.events.map(e=>`<div class="event-entry"><span class="event-dot">✦</span><span>${escapeHtml(e.text)}</span></div>`).join(''):'<div class="empty-events">Your story begins here.</div>'}
  function updateUI(){
    $('#heroName').textContent=state.name;$('#heroRole').textContent=state.role;$('#avatarFace').style.color=state.skin;$('#level').textContent=state.level;$('#xpText').textContent=state.xp;$('#nextXp').textContent=state.level*100;$('#xpBar').style.width=Math.min(100,state.xp/(state.level*100)*100)+'%';$('#healthText').textContent=`${state.health} / ${state.maxHealth}`;$('#healthBar').style.width=Math.max(0,state.health/state.maxHealth*100)+'%';$('#gold').textContent=state.gold;$('#renown').textContent=state.renown;$('#year').textContent=state.year;$('#dynastyName').textContent=state.children||state.married?`${state.name} House`:'Not yet begun';$('#heirCount').textContent=state.children?`${state.children} heir${state.children>1?'s':''}`:state.married?'No heirs yet':'No heirs';$('#dynastyIcon').textContent=state.children?'✦':'◇';$('#itemCount').textContent=state.items.length;$('#peopleCount').textContent=`${people.length} souls nearby`;
    const paths={soldier:'Soldier',trader:'Trader',mercenary:'Mercenary'};$$('.path-card').forEach(b=>b.classList.toggle('selected',b.dataset.path===state.path));
    const quests=[['A Kingdom in Ashes','War has come to the marches. Find Captain Rowan at Stonewatch and decide what kind of life you will lead.','Speak with Captain Rowan'],['The First Trial','The garrison needs proof that you can be trusted. Visit the battlefield and recover a dispatch.','Recover the dispatch at the battlefield'],['A Welcome in Emberfall','Bring the dispatch to Elise at the market and help the village prepare for the coming conflict.','Deliver the dispatch at the market'],['A Crown in Waiting','The realm needs a leader. Earn renown, build alliances, and prove your claim.','Reach level 3 and 100 renown'],['The Ashen Crown','The Marches have chosen you. Secure your family’s future and rule with care.','Your dynasty is established']];
    const q=quests[Math.min(state.quest,quests.length-1)];$('#questTitle').textContent=q[0];$('#questDesc').textContent=q[1];$('#objectiveText').textContent=q[2];$('#questStatus').textContent=state.quest>=4?'COMPLETE':'ONGOING';$('#questMarker').querySelector('small').textContent=state.quest===0?'Ride to Stonewatch':state.quest===1?'Visit the battlefield':state.quest===2?'Deliver at the market':'Build your renown';$('#questMarker').querySelector('b').textContent=state.quest>=4?'A DYNASTY BEGINS':'YOUR NEXT CHANCE';renderPeople();
  }
  function renderPeople(){const el=$('#peopleList');el.innerHTML=people.map(p=>{const bond=state.bonds[p.id]||0,met=state.met[p.id];const status=state.partner===p.id?'Beloved':bond>=3?'Close friend':met?'Acquaintance':'Unmet';return `<button class="person-card" data-person="${p.id}"><span class="person-avatar" style="--person-color:${p.color}">${p.icon}</span><span class="person-copy"><b>${escapeHtml(p.name)}</b><small>${escapeHtml(p.role)}</small></span><span class="person-status">${status}</span></button>`}).join('');$$('[data-person]').forEach(b=>b.onclick=()=>{const p=people.find(x=>x.id===b.dataset.person);setGoal(p.x,p.y,p.id);toast(`Travel to ${p.name} and press E to speak.`)})}
  function addXP(amount){state.xp+=amount;while(state.xp>=state.level*100){state.xp-=state.level*100;state.level++;state.maxHealth+=5;state.health=state.maxHealth;state.renown+=5;log(`You reached level ${state.level}. Your deeds are being noticed.`)}updateUI()}
  function setQuest(n){state.quest=Math.max(state.quest,n);updateUI();saveQuiet()}
  function showInfo(title,html,eyebrow='ASHEN CROWN'){$('#infoTitle').textContent=title;$('#infoContent').innerHTML=html;$('#infoEyebrow').textContent=eyebrow;$('#infoModal').classList.remove('hidden')}
  function eventDialog(eyebrow,title,text,choices,icon='✦'){$('#eventEyebrow').textContent=eyebrow;$('#eventTitle').textContent=title;$('#eventText').textContent=text;$('#eventIcon').textContent=icon;$('#eventChoices').innerHTML=choices.map((c,i)=>`<button class="choice-button" data-choice="${i}"><span><b>${escapeHtml(c[0])}</b><small>${escapeHtml(c[1])}</small></span><i>→</i></button>`).join('');$('#eventModal').classList.remove('hidden');$$('[data-choice]').forEach(b=>b.onclick=()=>{const choice=choices[+b.dataset.choice];$('#eventModal').classList.add('hidden');choice[3]()})}
  function startStory(){const n=$('#nameInput').value.trim()||['Alden','Mara','Rowan','Elara'][Math.floor(Math.random()*4)];state.name=n;state.origin=$('.origin.selected').dataset.origin;state.role=$('.origin.selected').dataset.role;state.skin=$('.swatch.selected').dataset.color;state.started=true;if(state.origin==='Veteran'){state.gold+=12;state.maxHealth=115;state.health=115;state.items.push('Old service medal')}if(state.origin==='Farmhand'){state.maxHealth=110;state.health=110;state.items.push('Family keepsake')}$('#createModal').classList.add('hidden');updateUI();setQuest(0);log(`${state.name}, ${state.origin.toLowerCase()} of the western marches, arrived in Emberfall.`);drawWorld();saveQuiet()}
  function setGoal(x,y,id=null){state.goal={x,y,id};state.travel=0;toast(id?`Making for ${destinationName(id)}.`:'You set off across the Marches.');saveQuiet()}
  function destinationName(id){return people.find(p=>p.id===id)?.name||structures.find(s=>s.id===id)?.name||id}
  function doMove(dx,dy){const nx=Math.max(0,Math.min(29,state.x+dx)),ny=Math.max(0,Math.min(29,state.y+dy));if(tileType(nx,ny)==='water'){toast('The river is too deep to cross.');return}state.x=nx;state.y=ny;state.goal=null;state.travel++;updateLocation();drawWorld();if(state.travel%7===0){state.year+=.1;state.year=Math.round(state.year*10)/10;updateUI();saveQuiet()}checkArrival()}
  function updateLocation(){const near=structures.map(s=>({s,d:distance(state.x,state.y,s.x,s.y)})).sort((a,b)=>a.d-b.d)[0];$('#locationLabel').textContent=near&&near.d<4?near.s.name.toUpperCase():'THE WESTERN MARCHES'}
  function checkArrival(){if(!state.goal)return;const d=distance(state.x,state.y,state.goal.x,state.goal.y);if(d<1.3){const id=state.goal.id;state.goal=null;if(id){if(people.some(p=>p.id===id))meetPerson(id);else openPOI(id)}else toast('You have arrived. Press E to look around.')}}
  function tileType(x,y){if(x>=13&&x<=14&&y>2&&y<28)return 'water';return 'land'}
  function project(x,y){const tw=46*state.zoom,th=23*state.zoom;return {x:viewW/2+(x-y)*tw/2,y:viewH/2+(x+y-30)*th/2}}
  function resize(){const r=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);viewW=r.width;viewH=r.height;canvas.width=Math.max(1,Math.floor(r.width*dpr));canvas.height=Math.max(1,Math.floor(r.height*dpr));ctx.setTransform(dpr,0,0,dpr,0,0);drawWorld()}
  function drawWorld(){if(!viewW||!viewH)return;ctx.clearRect(0,0,viewW,viewH);const tw=46*state.zoom,th=23*state.zoom;for(let y=0;y<30;y++)for(let x=0;x<30;x++){const p=project(x,y);if(p.x< -tw||p.x>viewW+tw||p.y< -th||p.y>viewH+th)continue;const water=tileType(x,y)==='water';ctx.beginPath();ctx.moveTo(p.x,p.y-th/2);ctx.lineTo(p.x+tw/2,p.y);ctx.lineTo(p.x,p.y+th/2);ctx.lineTo(p.x-tw/2,p.y);ctx.closePath();ctx.fillStyle=water?((x+y)%2?'#38565a':'#3d5d60'):((x*7+y*11)%5===0?'#66734f':(x+y)%3===0?'#748257':'#6d7d53');ctx.fill();ctx.strokeStyle=water?'#557277':'#829064';ctx.globalAlpha=.2;ctx.stroke();ctx.globalAlpha=1;if(!water&&(x*13+y*9)%31===0){ctx.fillStyle='#bdaf78';ctx.fillRect(p.x-1,p.y-1,2,2)}}
    drawRoad();structures.forEach(drawStructure);people.forEach(drawPerson);drawHero();if(state.goal){const p=project(state.goal.x,state.goal.y);ctx.strokeStyle='#ead08b';ctx.lineWidth=2;ctx.beginPath();ctx.arc(p.x,p.y,10+Math.sin(Date.now()/180)*2,0,Math.PI*2);ctx.stroke()} }
  function drawRoad(){const pts=[[15,25],[17,22],[18,19],[20,17],[19,14],[21,10],[21,8],[19,12],[15,14],[10,12],[7,16],[6,21]];ctx.beginPath();pts.forEach(([x,y],i)=>{const p=project(x,y);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)});ctx.strokeStyle='#b09a70';ctx.globalAlpha=.7;ctx.lineWidth=5*state.zoom;ctx.stroke();ctx.globalAlpha=1}
  function drawStructure(s){const p=project(s.x,s.y),z=state.zoom,w=s.w*12*z,h=s.h*10*z;ctx.fillStyle='#4a4639';ctx.beginPath();ctx.ellipse(p.x,p.y+5*z,w*1.15,h*.55,0,0,Math.PI*2);ctx.fill();if(s.kind==='keep'){ctx.fillStyle=s.color;ctx.fillRect(p.x-w/2,p.y-h,w,h);ctx.fillStyle='#594b3b';ctx.beginPath();ctx.moveTo(p.x-w/2-4*z,p.y-h);ctx.lineTo(p.x,p.y-h-15*z);ctx.lineTo(p.x+w/2+4*z,p.y-h);ctx.fill();ctx.fillRect(p.x-w/2,p.y-h-5*z,5*z,7*z);ctx.fillRect(p.x+w/2-5*z,p.y-h-5*z,5*z,7*z)}else{ctx.fillStyle=s.color;ctx.fillRect(p.x-w/2,p.y-h*.7,w,h*.7);ctx.fillStyle='#594737';ctx.beginPath();ctx.moveTo(p.x-w*.65,p.y-h*.7);ctx.lineTo(p.x,p.y-h*1.35);ctx.lineTo(p.x+w*.65,p.y-h*.7);ctx.fill();ctx.fillStyle='#c7b58c';ctx.fillRect(p.x-3*z,p.y-h*.43,6*z,h*.43)}ctx.font=`${8*z}px sans-serif`;ctx.textAlign='center';ctx.fillStyle='#f1e6c8';ctx.fillText(s.name,p.x,p.y+h*.55+12*z)}
  function drawPerson(p){const q=project(p.x,p.y),z=state.zoom;ctx.fillStyle='rgba(30,28,22,.45)';ctx.beginPath();ctx.ellipse(q.x,q.y+4*z,7*z,4*z,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(q.x,q.y-3*z,5*z,0,Math.PI*2);ctx.fill();ctx.fillStyle='#292820';ctx.fillRect(q.x-4*z,q.y+1*z,8*z,8*z);ctx.font=`${8*z}px sans-serif`;ctx.textAlign='center';ctx.fillStyle='#fff1d0';ctx.fillText(p.name.split(' ')[0],q.x,q.y+17*z)}
  function drawHero(){const p=project(state.x,state.y),z=state.zoom;ctx.fillStyle='rgba(0,0,0,.35)';ctx.beginPath();ctx.ellipse(p.x,p.y+5*z,8*z,4*z,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d9bd73';ctx.beginPath();ctx.arc(p.x,p.y-5*z,6*z,0,Math.PI*2);ctx.fill();ctx.fillStyle=state.skin;ctx.beginPath();ctx.arc(p.x,p.y-7*z,3*z,0,Math.PI*2);ctx.fill();ctx.fillStyle='#2f3026';ctx.fillRect(p.x-5*z,p.y,10*z,9*z);ctx.strokeStyle='#f3da91';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(p.x,p.y-2*z,12*z,0,Math.PI*2);ctx.stroke()}
  function choosePath(){if(state.path)return;eventDialog('A LIFE TO CHOOSE','What will you serve?','Captain Rowan offers three ways to make yourself useful. Choose your first step; your choices need not define the rest of your life.',[
    ['Take the oath','Join the garrison. A steady wage and a cause worth the risk.','Soldier',()=>{state.path='soldier';state.role='Oath-sworn soldier';state.gold+=12;state.renown+=5;joinPath('You swore an oath to Captain Rowan and joined the garrison.') }],
    ['Offer your services','Fight for coin, not a crown. Steel is always in demand.','Mercenary',()=>{state.path='mercenary';state.role='Free company blade';state.gold+=18;state.renown+=3;joinPath('You offered your blade to the free companies.') }],
    ['Speak of trade','Armies march on their stomachs. Become their quartermaster.','Trader',()=>{state.path='trader';state.role='Marches quartermaster';state.gold+=10;state.renown+=3;state.items.push('Supply ledger');joinPath('You secured a place supplying the garrison.') }]
  ],'⚔')}
  function joinPath(text){state.met.rowan=true;addXP(35);log(text);setQuest(1);toast(`${state.path[0].toUpperCase()+state.path.slice(1)} path begun.`);updateUI()}
  function meetPerson(id){const p=people.find(x=>x.id===id);if(!p)return;if(id==='rowan'&&!state.path){choosePath();return}state.met[id]=true;const bond=state.bonds[id]||0;
    if(id==='rowan'){eventDialog('STONEWATCH GARRISON',p.name,'The captain sizes you up, then nods toward the smoke on the horizon. “The road ahead will test you. Bring me a dispatch from the battlefield.”', [['Ask about the Marches','Learn what is at stake.','Listen',()=>{state.bonds.rowan=(state.bonds.rowan||0)+1;log('Captain Rowan told you the old kingdom is splintering.');toast('Rowan: the realm needs steady hands.')}],['Ask for a task','You are ready to prove yourself.','Quest',()=>{setQuest(1);toast('The battlefield lies west, beyond the river road.')}]],'⚔');return}
    const text=id==='mira'?'You have come far. A kind deed is worth more than a pouch of coin.':id==='elise'?'Dispatch received. The village will stand ready. There is always honest work for a reliable friend.':`${p.desc} “A stranger in Emberfall? Tell me what brings you here.”`;
    const choices=[['Share a story','Spend a moment getting to know one another.','Talk',()=>{state.bonds[id]=(state.bonds[id]||0)+1;state.met[id]=true;addXP(10);log(`You spent time with ${p.name}. Your bond deepened.`);updateUI();relationshipOffer(p)}],['Offer help','Do a small kindness around the village.','Help',()=>{state.bonds[id]=(state.bonds[id]||0)+1;state.gold+=id==='elise'?8:2;state.renown+=2;addXP(15);log(`You helped ${p.name}; the village remembers.`);updateUI();relationshipOffer(p)}]];
    if(state.partner===id)choices.unshift(['Visit your spouse','Share the day together.','Family',()=>{if(state.children<3){state.children++;state.year++;state.renown+=5;state.items.push(`Heir ${state.children}: ${state.name} bloodline`);log(`A child was born into the House of ${state.name}.`);toast('A new heir joins your family.');updateUI()}else toast('Your family is already thriving.')}]);
    eventDialog('FACES OF EMBERFALL',p.name,text,choices,p.icon)
  }
  function relationshipOffer(p){
    if(state.partner)return;
    if((state.bonds[p.id]||0)>=3){
      eventDialog('A GROWING BOND',p.name,`Your friendship with ${p.name} has become something more. Would you build a life together?`,[
        ['Ask for their hand','Make a promise before the village.','Marry',()=>{
          state.partner=p.id;
          state.married=true;
          state.bonds[p.id]+=1;
          state.renown+=8;
          state.year++;
          log(`You and ${p.name} were married in Emberfall.`);
          toast('A marriage, and a house begins.');
          updateUI();
        }],
        ['Not yet','Let the bond grow in its own time.','Wait',()=>toast('There will be another day.')]
      ],'♡');
    }
  }
  function openPOI(id){if(id==='stonewatch'){meetPerson('rowan');return}if(id==='market'){marketDialog();return}if(id==='tavern'){openTavern();return}if(id==='apothecary'){meetPerson('mira');return}if(id==='smithy'){smithDialog();return}if(id==='farm'){farmDialog();return}if(id==='battlefield'||id==='crossing'){worldEvent(id);return}showInfo(destinationName(id),'A landmark on the Marches.','WESTERN MARCHES')}
  function worldEvent(id){
    if(id==='battlefield'){
      if(state.quest>=1&&state.quest<2){
        eventDialog('THE OLD BATTLEFIELD','A dispatch in the mud','Amid broken spears and rain-soaked banners, you spot a sealed message. A wounded soldier needs help.',[
          ['Recover the dispatch','Take the message back to Emberfall.','Dispatch',()=>{state.items.push('Sealed battlefield dispatch');state.renown+=12;state.gold+=8;addXP(55);setQuest(2);log('You recovered the dispatch from the old battlefield.');toast('Dispatch recovered. Deliver it to Elise at the market.') }],
          ['Help the wounded first','Spend a healing draught and take the slower road.','Aid',()=>{state.health=Math.min(state.maxHealth,state.health+25);state.items.push('Sealed battlefield dispatch');state.renown+=15;addXP(65);setQuest(2);log('You aided a wounded soldier and recovered the dispatch.');toast('The soldier will live. Dispatch recovered.') }]
        ],'⚔');
      }else{
        eventDialog('THE OLD BATTLEFIELD','A hard-won peace','There is little left but memory. You search the field and find a few useful supplies.',[
          ['Search the field','Scavenge what remains.','Search',()=>{state.gold+=5;state.items.push('Salvaged arrowheads');addXP(10);log('You searched the battlefield for useful salvage.');toast('+5 G · arrowheads salvaged') }],
          ['Pay your respects','Remember those who fell.','Honor',()=>{state.renown+=2;log('You paid your respects at the old battlefield.');toast('The fallen are remembered.') }]
        ],'⚔');
      }
      return;
    }
    eventDialog('THE RIVER CROSSING','A broken cart','A merchant’s cart is stranded in the shallows. The river runs fast, and a storm is gathering.',[
      ['Help haul the cart','Use your strength to pull it free.','Help',()=>{state.gold+=10;state.renown+=3;addXP(20);log('You helped a merchant free their cart at the crossing.');toast('The grateful merchant paid 10 G.') }],
      ['Take the ford','Risk the crossing and save time.','Cross',()=>{state.health=Math.max(1,state.health-8);state.x=Math.max(0,state.x-1);toast('The cold river costs you 8 vitality.');updateUI() }]
    ],'≈');
  }
  function marketDialog(){
    if(state.quest===2){
      eventDialog('EMBERFALL MARKET','News from the front','Elise reads the dispatch twice. “This changes everything. You have my word—and the village has yours.”',[
        ['Deliver the dispatch','Put the village on alert.','Deliver',()=>{state.items=state.items.filter(i=>i!=='Sealed battlefield dispatch');state.gold+=20;state.renown+=18;addXP(70);setQuest(3);log('You delivered the dispatch and rallied Emberfall.');toast('The village is ready. +20 G, renown earned.') }],
        ['Ask what comes next','The realm is still in danger.','Ask',()=>{state.bonds.elise=(state.bonds.elise||0)+1;toast('Elise asks you to earn allies and renown.') }]
      ],'⚖');
      return;
    }
    eventDialog('EMBERFALL MARKET','Trade and provisions','Elise’s stalls offer honest goods and small jobs. Coin can buy a meal or a little goodwill.',[
      ['Run a supply errand (5 G)','Earn a little coin and renown.','Work',()=>{state.gold+=12;state.renown+=5;addXP(30);log('You completed a supply errand for the market.');toast('Errand done. +12 G, +5 renown.') }],
      ['Buy travel rations (8 G)','A small pack for the road.','Buy',()=>{if(state.gold<8){toast('You need 8 G for rations.');return}state.gold-=8;state.items.push('Travel rations');state.health=Math.min(state.maxHealth,state.health+10);updateUI();toast('Rations purchased. +10 vitality.') }],
      ['Sell salvage','Trade your extra arrowheads.','Sell',()=>{if(!state.items.includes('Salvaged arrowheads')){toast('You have no salvage to sell.');return}state.items=state.items.filter(i=>i!=='Salvaged arrowheads');state.gold+=9;updateUI();toast('Salvage sold for 9 G.') }]
    ],'⚖');
  }
  function openTavern(){eventDialog('EMBERFALL HEARTH','A warm fire and a meal','The innkeeper sets out a bowl of stew. The room is full of rumors, songs, and people worth knowing.',[['Rest for the night (5 G)','Restore all vitality and advance the year.','Rest',()=>{if(state.gold<5){toast('You need 5 G to rest.');return}state.gold-=5;state.health=state.maxHealth;state.year++;addXP(5);log('You rested at the Emberfall Hearth.');toast('You feel restored.')}],['Listen for rumors','Learn about work and opportunities.','Rumors',()=>{state.renown+=1;log('You heard rumors of a contested crown and divided lords.');toast('The Marches are watching your deeds.')}]],'☾')}
  function smithDialog(){eventDialog('EMBERFALL SMITHY','Steel and service','Edric offers to sharpen your weapon or pay for help unloading iron.',[['Unload iron','Earn a wage and a little respect.','Work',()=>{state.gold+=9;state.renown+=2;addXP(18);log('You helped Edric at the smithy.');toast('+9 G · +2 renown')}],['Buy a field dressing (10 G)','A small kit to restore your vitality.','Buy',()=>{if(state.gold<10){toast('You need 10 G.');return}state.gold-=10;state.health=Math.min(state.maxHealth,state.health+35);state.items.push('Field dressing');updateUI();toast('Field dressing applied.')}]],'⚒')}
  function farmDialog(){eventDialog('FEN FARM','A day’s honest work','The farm is short-handed. Lysa offers supper and a few coins if you help before dusk.',[['Help with the harvest','Work hard, and share in the harvest.','Work',()=>{state.gold+=7;state.health=Math.min(state.maxHealth,state.health+8);state.renown+=2;addXP(20);log('You helped bring in the harvest at Fen Farm.');toast('+7 G · the village appreciates you.')}],['Ask about village life','Hear the stories of Emberfall.','Listen',()=>{state.bonds.lysa=(state.bonds.lysa||0)+1;toast('Lysa tells you who can be trusted in the village.')} ]],'♧')}
  function questAction(){if(state.quest===0){setGoal(21,8,'rowan');toast('Follow the road north to Stonewatch.')}else if(state.quest===1)setGoal(5,25,'battlefield');else if(state.quest===2)setGoal(10,12,'market');else if(state.quest===3){if(state.level>=3&&state.renown>=100){eventDialog('THE ASHEN CROWN','A realm reborn','The lords gather beneath the banner of Emberfall. Your deeds have earned their trust. Will you accept the crown?',[['Accept the crown','Lead the Marches into a hard-won peace.','Rule',()=>{state.crowned=true;setQuest(4);state.renown+=10;log(`${state.name} was crowned ruler of the Western Marches.`);toast('Long live the ruler of the Marches!');updateUI()}],['Not yet','There is more to do before you rule.','Wait',()=>toast('The crown will wait until you are ready.')]],'♛')}else showInfo('A crown in waiting',`<p>Earn renown by helping people, working, and completing quests. You need <b>level 3</b> and <b>100 renown</b> to claim the crown.</p><p>Current: level ${state.level}, ${state.renown} renown.</p><p>Build a family with someone you trust to establish your dynasty.</p>`,'YOUR NEXT CHAPTER')}else showInfo('The Marches remember',`<p>You have been crowned ruler of the Western Marches. Keep earning the trust of the people, build your family, and leave the realm stronger than you found it.</p><p>${state.married?`Your house is bound to ${escapeHtml(people.find(p=>p.id===state.partner)?.name||'your spouse')}.`: 'A dynasty begins with the bonds you build.'} ${state.children?`${state.children} heir${state.children===1?'':'s'} carry the house forward.`:''}</p>`,'THE ASHEN CROWN')}
  function worldMapDialog(){showInfo('The Western Marches',`<p><b>Emberfall</b> sits at the heart of the Marches, between the river and the old battlefield.</p><p>Stonewatch lies to the north. The market and village hearth are east of the river, while the Fen Farm is southwest.</p><p>Click the map to travel, or use WASD / the touch pad. Press E near people and landmarks to interact.</p>`,'WORLD MAP')}
  function canvasPoint(e){const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
  canvas.addEventListener('click',e=>{const q=canvasPoint(e);for(const s of structures){const p=project(s.x,s.y);if(Math.abs(q.x-p.x)<s.w*12*state.zoom&&Math.abs(q.y-(p.y-8*state.zoom))<24*state.zoom){setGoal(s.x,s.y,s.id);return}}for(const p of people){const p2=project(p.x,p.y);if(Math.hypot(q.x-p2.x,q.y-p2.y)<16*state.zoom){setGoal(p.x,p.y,p.id);return}}const tw=46*state.zoom,th=23*state.zoom,a=(q.x-viewW/2)/(tw/2),b=(q.y-viewH/2)/(th/2),x=Math.round((a+b+30)/2),y=Math.round((b-a+30)/2);if(x<0||y<0||x>29||y>29){toast('The Marches end beyond this map.');return}if(tileType(x,y)==='water'){toast('The river is too deep to cross.');return}setGoal(x,y)});
  function moveTowardGoal(){
    if(!state.goal)return;
    const dx=state.goal.x-state.x,dy=state.goal.y-state.y;
    if(Math.hypot(dx,dy)<1.3){checkArrival();return}
    const sx=Math.abs(dx)>Math.abs(dy)?Math.sign(dx):0;
    const sy=Math.abs(dy)>=Math.abs(dx)?Math.sign(dy):0;
    for(const [mx,my] of [[sx,sy],[sx,0],[0,sy],[Math.sign(dx),Math.sign(dy)]]){
      if(!mx&&!my)continue;
      const nx=state.x+mx,ny=state.y+my;
      if(nx>=0&&ny>=0&&nx<30&&ny<30&&tileType(nx,ny)!=='water'){doMove(mx,my);return}
    }
    state.goal=null;
    toast('The river blocks that route. Find a crossing.');
  }

  $('#beginBtn').addEventListener('click',startStory);
  $('#saveBtn').addEventListener('click',save);
  $('#profileBtn').addEventListener('click',()=>showInfo('Your character',`<p><b>${escapeHtml(state.name)}</b> · ${escapeHtml(state.origin)}</p><p>${escapeHtml(state.role)} · Level ${state.level}</p><p>Health ${state.health}/${state.maxHealth} · ${state.renown} renown · ${state.gold} G</p>`,'YOUR STORY'));
  $('#howBtn').addEventListener('click',()=>showInfo('How to play','<p>Click places or use WASD / the touch pad to travel. Press <b>E</b> near people and landmarks to interact.</p><p>Complete quests, earn renown, build friendships, marry, and raise heirs. Reach level 3 with 100 renown to claim the Ashen Crown.</p>'));
  $('#questButton').addEventListener('click',questAction);
  $('#questMarker').addEventListener('click',questAction);
  $('#mapBtn').addEventListener('click',worldMapDialog);
  $('#restBtn').addEventListener('click',openTavern);
  $('#inventoryBtn').addEventListener('click',()=>showInfo('Inventory',state.items.length?`<ul>${state.items.map(i=>`<li>${escapeHtml(i)}</li>`).join('')}</ul>`:'<p>Your pack is empty.</p>','PACK & POSSESSIONS'));
  $('#clearLog').addEventListener('click',()=>{state.events=[];renderEvents();saveQuiet()});
  $('#menuBtn').addEventListener('click',()=>showInfo('Game menu','<button class="primary-button" id="resetFromMenu">RESET SAVE</button>','ASHEN CROWN'));
  $('#infoModal').addEventListener('click',e=>{if(e.target.dataset.close!==undefined||e.target===e.currentTarget)e.currentTarget.classList.add('hidden')});
  $('#eventModal').addEventListener('click',e=>{if(e.target.dataset.close!==undefined)e.currentTarget.classList.add('hidden')});
  $$('.origin').forEach(b=>b.addEventListener('click',()=>{$$('.origin').forEach(x=>x.classList.remove('selected'));b.classList.add('selected') }));
  $$('.swatch').forEach(b=>b.addEventListener('click',()=>{$$('.swatch').forEach(x=>x.classList.remove('selected'));b.classList.add('selected') }));
  $$('.path-card').forEach(b=>b.addEventListener('click',()=>setGoal(...(b.dataset.path==='soldier'?[21,8,'rowan']:b.dataset.path==='trader'?[10,12,'market']:[25,12,'smithy']))));
  $$('.tab').forEach(b=>b.addEventListener('click',()=>{$$('.tab').forEach(x=>x.classList.remove('active'));b.classList.add('active');$('#journalPane').classList.toggle('hidden',b.dataset.tab!=='journal');$('#peoplePane').classList.toggle('hidden',b.dataset.tab!=='people')}));
  $$('.touch-pad button').forEach(b=>b.addEventListener('pointerdown',e=>{e.preventDefault();const m=b.dataset.move;if(m==='up')doMove(0,-1);if(m==='down')doMove(0,1);if(m==='left')doMove(-1,0);if(m==='right')doMove(1,0)}));
  window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(k==='w'||k==='arrowup')doMove(0,-1);if(k==='s'||k==='arrowdown')doMove(0,1);if(k==='a'||k==='arrowleft')doMove(-1,0);if(k==='d'||k==='arrowright')doMove(1,0);if(k==='e'){if(state.goal){checkArrival();return}for(const p of people){if(distance(state.x,state.y,p.x,p.y)<2){meetPerson(p.id);return}}for(const s of structures){if(distance(state.x,state.y,s.x,s.y)<2){openPOI(s.id);return}}toast('Nothing is close enough to interact with.')}});
  $('#zoomIn').addEventListener('click',()=>{state.zoom=Math.min(1.6,state.zoom+.1);$('#zoomLabel').textContent=Math.round(state.zoom*100)+'%';drawWorld();saveQuiet()});
  $('#zoomOut').addEventListener('click',()=>{state.zoom=Math.max(.7,state.zoom-.1);$('#zoomLabel').textContent=Math.round(state.zoom*100)+'%';drawWorld();saveQuiet()});

  load();
  updateUI();
  if(!state.started)$('#createModal').classList.remove('hidden');
  window.addEventListener('resize',resize);
  resize();
  function animate(){const now=performance.now();if(now-lastFrame>16){moveTowardGoal();drawWorld();lastFrame=now}requestAnimationFrame(animate)}
  animate();
})();
