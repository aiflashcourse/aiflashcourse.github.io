/* Island Wars - game: match flow, robots, computer opponent, interface */
{
const fx=World3.fx,W3=World3,cam=W3.cam,$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
/* seen: how much of the flight the dotted line reveals; seen1: on the opening turn */
const SKILL={easy:{a:.13,p:.085,top:.35,seen:.62,seen1:1},normal:{a:.056,p:.041,top:.08,seen:.34,seen1:.5},hard:{a:.019,p:.014,top:.01,seen:.18,seen1:.26}};
const GD=IW.G={state:'boot',level:0,diff:store.get('diff','normal'),wind:2,round:0,turn:'P',paused:false,demo:true,ts:1,tsGoal:1,tsT:0,time:0,kind:'gold',ammo:{},stats:{},best:store.get('best',{}),medals:store.get('medals',{})};
let U={},group,acc=0,ai=null,aiT=0,settleT=0,quietT=0,dots,reticle,balloon=null,shotStats=null,charge=0,koT=0,introT=0,lastT=0,dragging=false,pending=null,hudKey='';

/* ---------- build a battle ---------- */
function build(i){
  GD.level=i;const L=LEVELS[i];if(group){W3.scene.remove(group);Art.free(group)}group=new THREE.Group();W3.scene.add(group);balloon=null;
  Phys.reset();W3.buildLevel(L);const I=L.isles;
  Phys.ground(-34,I[0].edge,I[0].top);Phys.ground(I[1].edge,34,I[1].top);Phys.fence(-(L.fence||10.1));Phys.fence(L.fence||10.1);I.forEach(s=>(s.stumps||[]).forEach(q=>Phys.ground(q.x-q.r,q.x+q.r,q.top)));
  for(const[k,s]of[['P',L.P],['E',L.E],['N',L.N||[]]])for(const b of s){const o=Phys.block(b,k,k==='N'?b.at:I[k==='P'?0:1].top);o.g=Art.block(o);group.add(o.g)}
  U={P:Phys.unit('P',L.unitP,I[0].top+L.topP),E:Phys.unit('E',L.unitE,I[1].top+L.unitTopE)};
  for(const u of Object.values(U)){u.g=new THREE.Group();u.R=Art.robot(u.team);u.C=Art.cannon(u.team);u.rh=new THREE.Group();u.rh.position.set(-.86*u.dir,-.95,.12);u.rh.add(u.R.root);u.rh.scale.setScalar(1.2);u.R.root.rotation.y=.72*u.dir;
    u.C.g.position.set(.72*u.dir,-.02,0);u.C.g.scale.x=u.dir;u.g.add(u.rh,u.C.g);group.add(u.g);Object.assign(u,{aim:u.team==='P'?.8:.62,shown:u.team==='P'?.8:.62,power:u.team==='P'?.72:.5,recoil:0,rv:0,mood:null,moodT:0,blink:rnd(1,3),open:1,lx:0,ly:0,hop:0,hopV:0,dance:0,ko:0,antA:0,antV:0,sq:0,sqV:0,look:null,misses:0,bias:[0,0]})}
  /* let the masonry take its load before anyone sees it, then freeze that as the start pose */
  for(let k=0;k<150;k++)Phys.step();for(const b of Phys.blocks){const p=b.body.getPosition();b.x0=p.x;b.y0=p.y;b.body.setAwake(false)}
  for(const u of Phys.units)u.body.setAwake(false);Phys.damageOn=true;
  GD.total=Phys.blocks.filter(b=>b.owner==='E').length;GD.ammo={P:{gold:Infinity,triple:3,ice:2,mega:1},E:{gold:Infinity,triple:3,ice:2,mega:1}};
  GD.stats={P:{shots:0,hits:0,broke:0},E:{shots:0,hits:0,broke:0}};GD.round=0;GD.turn='P';GD.wind=Phys.wind=L.wind[0];GD.ts=GD.tsGoal=1;GD.kind='gold';ai=null;pending=null;GD.newMedals=[];hudKey='';sync(1);hud()}

function start(i,demo){build(i);GD.demo=!!demo;GD.paused=false;GD.state='intro';introT=demo?.8:1.9;
  document.body.classList.toggle('demo',GD.demo);show(null);if(!demo){Object.assign(cam,{x:LEVELS[i].unitE-1.8,y:LEVELS[i].isles[1].top+4.5,z:.52/W3.S.sk});W3.home(1.25);cam.gz=1;toast('Island Wars',LEVELS[i].name,1.7)}else W3.home(2)}
function title(){start(0,true);show('title');renderTitle()}

/* ---------- turns ---------- */
function beginTurn(t){GD.turn=t;GD.round++;if(GD.round>1){const w=LEVELS[GD.level].wind;GD.wind=w[(GD.round-1)%w.length]+(GD.round>w.length?pick([-1,0,1]):0)}Phys.wind=GD.wind;if(GD.round>1&&GD.round%2)Phys.thaw();
  const u=U[t],a=Math.atan2(Math.sin(u.body.getAngle()),Math.cos(u.body.getAngle()));if(Math.abs(a)>.22)rightUp(u,a);
  dig(u);if(GD.round===15&&!GD.demo)toast('Overtime','Every hit counts double',1.8);
  if(GD.round>=4&&!balloon&&Math.random()<.45)addBalloon();if(balloon&&--balloon.turns<0)balloon.leave=true;
  W3.home(2.4);GD.locked=false;hudKey='';
  if(t==='P'&&!GD.demo){GD.state='aim';if(!GD.ammo.P[GD.kind])GD.kind='gold';if(GD.round>1){toast('Your turn','',.9);Snd.bot('go','P')}}
  else{GD.state='ai';aiT=0;ai={u,gen:solve(t),done:false,phase:0};mood(u,'think',9)}hud()}
/* flung onto the rival shore? spring back home */
function strayed(u){const s=LEVELS[GD.level].isles[u.team==='P'?0:1],x=u.body.getPosition().x;return u.alive&&!u.dead&&(x-s.edge)*s.side<-3.2}
function leapHome(u){const s=LEVELS[GD.level].isles[u.team==='P'?0:1],b=u.body,p=b.getPosition(),tx=s.edge+s.side*3,T=1.5,vy=(s.top+1.6-p.y+.5*G*T*T)/T;b.setAwake(true);b.setLinearDamping(0);b.setLinearVelocity(Vec((tx-p.x)/T,vy));b.setAngularVelocity(-u.dir*(TAU/T));for(let f=b.getFixtureList();f;f=f.getNext())f.setFilterMaskBits(0);u.leap=T*.93;fx.dust(p.x,p.y-.8,'white',14,1.4);Snd.bot('wow',u.team);callout('Boing!',p.x,p.y+3)}
function endLeap(u){u.leap=0;u.body.setLinearDamping(.05);u.body.setAngularVelocity(0);const p=u.body.getPosition();for(const b of Phys.blocks)if(!b.dead&&Math.abs(b.body.getPosition().x-p.x)<2.2&&Math.abs(b.body.getPosition().y-p.y)<2){count(b);const q=b.body.getPosition();fx.dust(q.x,q.y,b.m,8,1.2);Phys.kill(b)}u.body.setTransform(p,0);u.inv=1.2;for(let f=u.body.getFixtureList();f;f=f.getNext())f.setFilterMaskBits(0xffff)}
function tidy(){for(const b of Phys.blocks){if(b.dead||b.owner==='N')continue;const p=b.body.getPosition(),I=LEVELS[GD.level].isles[b.owner==='P'?1:0];if((p.x-I.edge)*I.side>-.6){count(b);fx.dust(p.x,p.y,b.m,8,1.1);Phys.kill(b)}}}
/* shove rubble off the muzzle so nobody ends up buried and helpless */
function dig(u){const p=Phys.pivot(u);for(const b of Phys.blocks){if(b.dead)continue;const q=b.body.getPosition();if(Math.hypot(q.x-b.x0,q.y-b.y0)<.7)continue;const l=b.body.getLocalPoint(Vec(p.x+u.dir*.7,p.y+.75)),d=Math.hypot(l.x-clamp(l.x,-b.w/2,b.w/2),l.y-clamp(l.y,-b.h/2,b.h/2));if(d<1.15){count(b);fx.dust(q.x,q.y,b.m,9,1.2);fx.chips(q.x,q.y,b.m,8);Snd.crack(b.m);Phys.kill(b)}}}
function rightUp(u,a){const b=u.body;b.setAwake(true);b.setLinearVelocity(Vec(0,4.2));b.setAngularVelocity(-a/.62);Snd.bot('hmm',u.team)}
function fire(){if(GD.state!=='aim'||GD.locked||GD.paused||GD.demo)return;GD.locked=true;Snd.init();shoot(U.P,GD.kind);const f=$('#fire');f.classList.remove('hit');void f.offsetWidth;f.classList.add('hit')}
function shoot(u,kind){pending={u,kind,t:0};GD.state='firing';u.sqV=-7;mood(u,'focus',1);hud()}
function launch(u,kind){const m=Phys.muzzle(u),sp=speedOf(u.power),big=kind==='mega',s=Phys.shot(kind,m.x,m.y,Math.cos(u.aim)*sp*u.dir,Math.sin(u.aim)*sp,u);if(kind!=='gold')GD.ammo[u.team][kind]--;
  addShot(s);GD.stats[u.team].shots++;shotStats={kind,by:u.team,broke:0,barrels:0,hurt:0,wet:0,t:0,last:0,max:0};for(const x of Phys.units)x.shotHurt=0;
  u.recoil=1;u.rv=0;u.sqV=9;u.antV+=14;fx.muzzle(m.x,m.y,u.dir>0?u.aim:Math.PI-u.aim,big);Snd.fire(kind);setTimeout(()=>Snd.whoosh(),90);W3.shake(big?.34:.18);u.body.setAwake(true);u.body.applyLinearImpulse(Vec(-u.dir*(big?1.8:.9),0),u.body.getPosition(),true);
  GD.state='fly';settleT=0;const foe=U[u.team==='P'?'E':'P'];mood(foe,'scared',1.6);mood(u,'wow',.5);hud()}
function endShot(){const s=shotStats;if(!s)return;const u=U[s.by],foe=U[s.by==='P'?'E':'P'];if(s.hurt){GD.stats[s.by].hits++;u.misses=Math.max(0,u.misses-1)}else if(s.broke>=2)GD.stats[s.by].hits++,u.misses+=.6;else u.misses++;
  /* the opponent corrects its own systematic error after watching the shot land */
  u.bias=u.bias.map(b=>b*(s.hurt?.35:.5));if(s.by==='P'&&!GD.demo){if(s.barrels>=2)medal('chain');if(s.broke>=9)medal('demo')}
  shotStats=null;if(!foe.alive||!u.alive)return;if(s.hurt)mood(u,'happy',1.6);beginTurn(s.by==='P'?'E':'P')}

function hurt(u,n,why){if(u.leap>0||(why==='crush'&&shotStats&&shotStats.by===u.team)||!u.alive||!GD.stats||GD.state==='intro')return;const over=GD.round>=15?1:0,cap=(shotStats?AMMO[shotStats.kind].cap:1)+over;n+=over;n=Math.min(n,cap-u.shotHurt);if(n<=0||u.inv>0)return;u.inv=.55;u.lastWhy=why;u.shotHurt+=n;u.hearts-=n;if(shotStats&&shotStats.by!==u.team)shotStats.hurt+=n;
  mood(u,'dizzy',1.7);u.sqV-=8;u.antV+=20;Snd.bot('ow',u.team);hud(u.team);const p=u.body.getPosition();for(let i=0;i<n;i++)heartPop(u,p.x-.8*u.dir,p.y+1.8);
  if(u.hearts<=0)knockout(u,why);else if(why!=='quiet')callout(why==='direct'?'Direct hit!':why==='fall'?'What a fall!':why==='crush'?'Crushed!':'Boom!',p.x,p.y+3)}
function knockout(u,why){if(!u.alive)return;u.alive=false;u.hearts=0;GD.state='ko';koT=0;GD.koBy=why;GD.loser=u;slow(why==='sea'?.4:.28,1.5);const p=u.body.getPosition();W3.focus(clamp(p.x,-7*W3.S.sk,7*W3.S.sk),Math.max(3.6,p.y),.5,3.4);mood(u,'dizzy',99);const w=U[u.team==='P'?'E':'P'];if(w.alive){mood(w,'win',99);w.dance=1}
  if(why!=='sea'){u.ko=.001;const q=u.body;q.setAwake(true);fx.boom(p.x-.8*u.dir,p.y+.3,1.1)}Snd.bot('zz',u.team);hud();callout(why==='sea'?'Man overboard!':'Knockout!',p.x,p.y+3.4,true)}
const slow=(s,t)=>{GD.tsGoal=s;GD.tsT=t};

/* ---------- physics events -> spectacle ---------- */
Object.assign(Phys.on,{
  impact(s,o,x,y,E,first,part){const shield=o.t==='unit'&&part==='cannon';const m=o.t==='block'?(o.frozen?'glass':o.m):o.t==='unit'?'metal':'stone';Snd.hit(m,E/500);if(shotStats){shotStats.hitT=shotStats.t;shotStats.x=x;shotStats.y=y}
    if(o.t==='unit'&&!shield&&!s.blocked&&(first||E>70))hurt(o,1,'direct');if(shield&&first&&s.kind!=='mega'){o.sqV-=5;o.rv+=6;mood(o,'wow',1);callout('Blocked!',x,y+2)}
    if(s.kind==='ice'){if(first){fx.ice(x,y,2.6);Snd.ice();Snd.hit('glass',1);const n=Phys.freeze(x,y,2.7);Phys.explode(x,y,1.5,3,30,'ice');if(n>1)callout('Frozen!',x,y+2);Phys.kill(s);W3.shake(.12);zoomHit(x,y,.72)}return}
    if(s.kind==='mega'){if(first){Phys.kill(s);slow(.22,.85);bigBoom(x,y,4.7);Phys.explode(x,y,4.7,30,2300,'mega')}return}
    fx.chips(x,y,m==='metal'&&o.t==='unit'?'gold':m,first?9:4,.8);fx.dust(x,y,m,first?6:2,.8);
    if(first){const g=s.kind==='gold';fx.boom(x,y,g?.95:.7);Phys.explode(x,y,g?1.35:1.05,g?4.5:3,g?120:80,shield?'shield':'small');W3.shake(g?.2:.12);zoomHit(x,y,.74)}},
  split(x,y){Snd.split();fx.ring(x,y,.3,.2,1.3,.35,0xffffff,.7);for(let i=0;i<6;i++)fx.puff(x,y,0,rnd(-2,2),rnd(-2,2),0,.2,.5,.4,0xffffff,.6);for(const s of Phys.shots)if(!s.g&&!s.dead)addShot(s)},
  blast(u,f,by){if(by==='ice'||by==='shield')return;if(by==='small'){if(f>.45)hurt(u,1,'blast')}else if(by==='mega')f>.22&&hurt(u,f>.72?2:1,'blast');else if(f>.38)hurt(u,1,'blast')},
  barrel(b,x,y){fx.boom(x,y,3.3);fx.chips(x,y,'barrel',14,1.2);Snd.boom(.9);W3.shake(.42);W3.scareGulls(x);W3.shakePalms(x,1);if(shotStats){shotStats.barrels++;count(b);if(shotStats.barrels>1)callout('Chain reaction x'+shotStats.barrels,x,y+2.4)}zoomHit(x,y,.64);slow(.45,.35)},
  broke(b,x,y){const p=b.g.position,v=b.body.getLinearVelocity(),m=b.frozen?'ice':b.m;fx.chips(p.x,p.y,m,b.m==='glass'?22:15,1.1,v.x,v.y);if(b.frozen)fx.chips(p.x,p.y,b.m,8);fx.dust(p.x,p.y,b.m,9,1.25);Snd.crack(b.frozen?'glass':b.m);W3.shake(.1);count(b);if(b.flag)dropFlag(b)},
  cracked(b){const m=b.g.userData.main;if(m&&!b.frozen)m.material=Art.M[b.m+'D'];const p=b.g.position;fx.dust(p.x,p.y,b.m,4,.7);fx.chips(p.x,p.y,b.m,5,.7);Snd.hit(b.m,.5)},
  frost(b,on){const m=b.g.userData.main;if(!m)return;m.material=on?(b.m==='glass'?Art.M.ice:Art.M.frost):Art.M[b.m+(b.cracked?'D':'')];if(on&&!b.ic){b.ic=new THREE.Group();for(let i=0;i<5;i++){const c=new THREE.Mesh(iceG,Art.M.ice),l=rnd(.25,.6);c.scale.set(1,l*3,1);c.position.set(rnd(-.42,.42)*b.w,-b.h/2-l*.35,(b.d||2.5)/2*rnd(.5,.95));c.rotation.x=Math.PI;b.ic.add(c)}b.g.add(b.ic)}else if(!on&&b.ic){b.g.remove(b.ic);b.ic=null}},
  debris(o){const s=new THREE.Shape(o.sh.map(k=>new THREE.Vector2(k[0],k[1]))),g=new THREE.ExtrudeGeometry(s,{depth:o.d,bevelEnabled:true,bevelSize:.035,bevelThickness:.035,bevelSegments:1,steps:1});g.translate(0,0,-o.d/2);Art.boxUV(g,Art.SC[o.m]||.4,Math.random(),Math.random());o.g=new THREE.Mesh(g,Art.M[o.m]);o.own=true;o.g.castShadow=o.g.receiveShadow=true;group.add(o.g)},
  knock(A,Bb,app,x,y){const b=A.t==='block'?A:Bb.t==='block'?Bb:null,g=clamp(app/9,0,1);if(A.t==='deb'||Bb.t==='deb'){if(app>4)Snd.hit((A.t==='deb'?A:Bb).m,g*.35);return}Snd.hit(b?b.m:'stone',g);if(app>3.5){fx.dust(x,y,b?b.m:'stone',Math.min(8,app|0),.8+g*.5);W3.shake(g*.12)}if(b&&shotStats&&app>4)shotStats.last=shotStats.t},
  crush(u,w){hurt(u,1,w)},
  splash(o,x,sp){const big=o.t==='unit'?1.9:o.t==='block'?1.35:o.t==='shot'?.95:.5;if(o.t!=='deb'||Math.random()<.5){fx.splash(x,rnd(-.3,.6),big);Snd.splash(big/1.6)}if(o.t==='block')count(o);if(o.t==='unit'){W3.shake(.3);if(o.alive)knockout(o,'sea');o.sea=1.1}},
  fade(s){const p=s.body.getPosition();for(let i=0;i<5;i++)fx.puff(p.x,p.y,.2,rnd(-1,1),rnd(0,1.4),0,.2,.55,.55,0xfff4d8,.5)},
  gone(o){if(o.g){group.remove(o.g);if(o.own)o.g.geometry.dispose()}}});
const iceG=new THREE.ConeGeometry(.09,.36,5);iceG.shared=true;
function bigBoom(x,y,r){fx.boom(x,y,r);fx.boom(x,y+.4,r*.55);Snd.boom(1.5);W3.shake(.55);W3.scareGulls();W3.shakePalms(x,1.6);W3.focus(clamp(x,-6.5*W3.S.sk,6.5*W3.S.sk),y+.8,.56,4)}
function zoomHit(x,y,z){if(GD.state==='ko')return;W3.focus(clamp(x*.8,-6*W3.S.sk,6*W3.S.sk),lerp(cam.baseY,y+1.1,.72),z,3.4)}
function count(b){if(b.counted)return;b.counted=true;if(shotStats){shotStats.broke++;if(b.owner===(shotStats.by==='P'?'E':'P'))GD.stats[shotStats.by].broke++;const n=shotStats.broke;if(n===5){callout('Tower down!',b.g.position.x,b.g.position.y+3,true);slow(.4,.7)}else if(n===10)callout('Total demolition!',0,cam.baseY+4,true)}}
function dropFlag(b){const f=b.g.userData.flag;if(!f)return;const p=b.g.position,g=f;g.position.set(p.x,p.y,-.5);group.add(g);falling.push({g,vx:rnd(-2,2),vy:5,w:rnd(-4,4)})}
let falling=[];
function addShot(s){s.g=Art.shot(s.kind);s.g.position.set(s.px,s.py,0);group.add(s.g)}
function addBalloon(){const g=Art.balloon();balloon={g,x:rnd(-1.8,1),y:rnd(11,14.5),t:rnd(9),turns:3,s:0};group.add(g)}
function popBalloon(by){const p=balloon.g.position;fx.confetti(p.x,p.y,36);fx.boom(p.x,p.y,.6);Snd.pop();group.remove(balloon.g);balloon=null;const u=U[by];let m;if(u.hearts<3&&u.alive){u.hearts++;m='+1 heart!';hud(by)}else{const k=pick(['triple','ice','mega']);GD.ammo[by][k]++;m='+1 '+AMMO[k].name}callout(m,p.x,p.y+1.6,true);if(by==='P'&&!GD.demo)medal('balloon');hudKey='';hud()}

/* ---------- computer opponent: simulates its own shots with the same ballistics ---------- */
function supports(foe){const o=new Map(),up=foe.body.getPosition();for(const b of Phys.blocks){const p=b.body.getPosition();let l=0;for(const c of Phys.blocks){if(c===b)continue;const q=c.body.getPosition();if(q.y>p.y+b.h*.4&&Math.abs(q.x-p.x)<b.w/2+c.w*.45)l+=c.body.getMass()}const under=p.y<up.y-.8&&Math.abs(p.x-up.x)<2.9;o.set(b,{load:l,under})}return o}
function*solve(t){const u=U[t],foe=U[t==='P'?'E':'P'],sup=supports(foe),fp=foe.body.getPosition(),fxp=fp.x-.8*foe.dir,fyp=fp.y,out=[],hard=GD.diff==='hard';let n=0;
  const score=(h,k)=>{const o=h.o;if(!o)return-40;const d=Math.hypot(h.x-fxp,h.y-fyp);if(o===foe&&h.part==='cannon'&&k!=='mega')return 24;if(o===foe)return 100+(k==='mega'?14:0)+(k==='gold'?6:0);if(o===u)return-120;if(Math.sign(h.x)===Math.sign(u.body.getPosition().x))return-60+Math.min(0,Math.abs(h.x-u.body.getPosition().x)-5)*5;let s=46-11*d;if(k==='mega')s=Math.max(s,78-13*d);
    if(o.t==='block'){const q=sup.get(o),hp=o.hp/(o.frozen?3.2:1),E=.5*AMMO[k==='triple'?'mini':k].den*Math.PI*AMMO[k==='triple'?'mini':k].r**2*h.v*h.v;if(q&&q.under){const brk=k==='mega'?1:clamp(E/hp,0,1.1);s=Math.max(s,(30+Math.min(34,q.load*1.3))*brk*(GD.diff==='easy'?.5:hard?1.12:.9))}if(o.m==='barrel'){const bd=Math.hypot(o.body.getPosition().x-fxp,o.body.getPosition().y-fyp);s=Math.max(s,bd<4.2?84-bd*4:40)}}return s};
  for(let a=-.35;a<1.46;a+=.05)for(let p=.12;p<1.001;p+=.055){const h=Phys.trace(u,a,p,'gold',GD.wind,null,5,3)[0];out.push({a,p,s:score(h,'gold'),k:'gold',h});if(++n%26===0)yield}
  out.sort((x,y)=>y.s-x.s);const am=GD.ammo[t],best=out[0].s,list=out.slice(0,Math.max(1,out.length*SKILL[GD.diff].top*.12|0)+2);let c=pick(list.filter(q=>q.s>best-(GD.diff==='easy'?40:hard?3:12)))||out[0];
  const alt=[];if(GD.diff==='easy'?Math.random()<.35:true)for(const k of['mega','triple','ice'])if(am[k]>0){let b=null;for(const q of out.slice(0,70)){for(const da of[-.03,0,.03]){const hs=Phys.trace(u,q.a+da,q.p,k,GD.wind,null,5,3);let s=hs.reduce((m,h)=>m+score(h,k),0)/hs.length;if(k==='triple')s=Math.max(s*1.05,Math.max(...hs.map(h=>score(h,'triple')))*.86);if(k==='ice')s*=GD.round>2&&best<80?.92:.5;if(!b||s>b.s)b={a:q.a+da,p:q.p,s,k}}if(++n%5===0)yield}if(b)alt.push(b)}
  for(const b of alt){const need=b.k==='mega'?(GD.round>2||foe.hearts<=2?-6:10):b.k==='triple'?-4:4;if(b.s>c.s+need&&Math.random()<(hard?.85:.6))c=b}
  if(GD.diff!=='easy'){let b=c,bs=c.s;for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){const a=c.a+i*.012,p=clamp(c.p+j*.013,.05,1);let s=0;for(const e of[-.012,0,.012])s+=score(Phys.trace(u,a+e,p,c.k,GD.wind,null,5,2)[0],c.k)/3;if(s>bs+.5){bs=s;b={a,p,k:c.k,s}}if(++n%16===0)yield}c=b}
  return c}
function aiStep(dt){aiT+=dt;const u=ai.u;if(!ai.done){const t0=performance.now();let r;do r=ai.gen.next();while(!r.done&&performance.now()-t0<6);if(r.done){ai.done=true;const c=r.value,S0=SKILL[GD.diff],far=LEVELS[GD.level].span?.62:1,S={a:S0.a*far,p:S0.p*far},f=1/(1+.4*u.misses);if(GD.round<=2)u.bias=[gauss()*S.a*.8,gauss()*S.p*.8+(GD.wind*u.dir)*S.p*.05];
      ai.shot={k:c.k,a:clamp(c.a+u.bias[0]+gauss()*S.a*f,-.4,1.48),p:clamp(c.p+u.bias[1]+gauss()*S.p*f,.05,1)};
      /* a sloppy shot is believable, shelling its own wall is not */for(const q of Phys.trace(u,ai.shot.a,ai.shot.p,c.k,GD.wind,null,5,2,true))if(q.o&&q.x*u.dir<-1.4&&q.t<.6)ai.shot={k:c.k,a:c.a,p:c.p}}}
  if(ai.phase===0){u.aim=clamp(u.aim+Math.sin(aiT*3.1)*.5*dt,-.3,1.4);if(ai.done&&aiT>1.05){ai.phase=1;ai.t=0;ai.a0=u.aim;mood(u,'evil',3);Snd.bot('hmm',u.team);u.hopV=2.6}}
  else if(ai.phase===1){ai.t+=dt;const k=smooth(0,.95,ai.t),o=1+Math.sin(k*Math.PI)*.12;u.aim=lerp(ai.a0,ai.shot.a*o,k);u.power=ai.shot.p;if(ai.t>1.2){u.aim=ai.shot.a;ai.phase=2;shoot(u,ai.shot.k)}}}

/* ---------- main update ---------- */
function update(dt){/* dt = real seconds */
  if(GD.tsT>0){GD.tsT-=dt;if(GD.tsT<=0)GD.tsGoal=1}GD.ts=damp(GD.ts,GD.tsGoal,GD.tsGoal<1?16:4,dt);const sd=dt*GD.ts;GD.time+=dt;
  if(GD.state==='intro'){introT-=dt;if(introT<=0)beginTurn('P')}else if(GD.state==='ai')aiStep(dt);
  else if(GD.state==='firing'){pending.t+=dt;const u=pending.u;if(Math.abs(u.shown-u.aim)<.012&&pending.t>.16||pending.t>1){u.shown=u.aim;const q=pending;pending=null;launch(q.u,q.kind)}}
  acc=Math.min(acc+sd,DT*6);let live=GD.state!=='intro';while(acc>=DT){acc-=DT;if(live){Phys.step();if(shotStats)shotStats.t+=DT;for(const s of Phys.shots)if(!s.dead&&s.free){fx.trail(s.body.getPosition().x,s.body.getPosition().y,s.kind);if(balloon){const p=s.body.getPosition();if(Math.hypot(p.x-balloon.g.position.x,(p.y-balloon.g.position.y+.4)*.75)<1.15)popBalloon(s.owner.team)}}}for(const u of Phys.units)u.inv-=DT}
  const flying=Phys.shots.filter(s=>s.free&&!s.dead);
  if(GD.state==='fly'){if(flying.length){const s=flying[0],p=s.body.getPosition(),hi=Math.max(0,p.y-cam.baseY-8);W3.focus(clamp(p.x*.42,-4*W3.S.sk,4*W3.S.sk),cam.baseY+hi*.6+(p.y-cam.baseY)*.12,.93+hi*.012,2.6);shotStats.lastFly=shotStats.t}else if(!Phys.shots.length||shotStats.t-(shotStats.lastFly||0)>1.1){GD.state='settle';settleT=quietT=0}}
  else if(GD.state==='settle'){settleT+=sd;for(const u of Phys.units)if(u.leap>0){u.leap-=sd;settleT=Math.min(settleT,5);if(u.leap<=0)endLeap(u)}if(settleT>.35&&!shotStats.hurt&&shotStats.broke<3||settleT>1.4)W3.home(1.7);quietT=Phys.quiet()&&!Phys.shots.length?quietT+sd:0;if(quietT>.35&&settleT>.7||settleT>6.5){tidy();const st=Phys.units.filter(strayed);if(st.length&&!(shotStats.leaps>1)){shotStats.leaps=(shotStats.leaps||0)+1;st.forEach(leapHome);settleT=1;quietT=0}else endShot()}}
  else if(GD.state==='ko'){koT+=dt;const u=GD.loser;if(koT>2.5);else if(!u.dead&&u.sea===undefined){const p=u.body.getPosition();W3.focus(clamp(p.x,-7*W3.S.sk,7*W3.S.sk),Math.max(3.4,p.y+.4),.5,3)}else if(u.sea!==undefined)W3.focus(clamp(u.px,-7*W3.S.sk,7*W3.S.sk),2.6,.5,3);
    if(koT>2.5&&!GD.ended){GD.ended=true;const w=U[u.team==='P'?'E':'P'],p=w.dead?{x:0,y:8}:w.body.getPosition();W3.focus(clamp(p.x,-6.5*W3.S.sk,6.5*W3.S.sk),p.y+1,.52,2.2);if(w.alive&&!w.dead)fx.confetti(p.x,p.y+1,70)}
    if(koT>4.6&&GD.state==='ko'){GD.state='over';finish()}}
  if(GD.state!=='ko'&&GD.state!=='over')GD.ended=false;
  sync(acc/DT);robots(dt,sd);extras(dt,sd);W3.stepParticles(sd);W3.ambient(dt,GD.wind);W3.updateCam(dt);aimLine(dt);Snd.ambient(dt)}

function sync(a){for(const L of[Phys.blocks,Phys.debris,Phys.shots]){for(const o of L){if(!o.g||o.dead)continue;const p=o.body.getPosition();o.g.position.set(lerp(o.px,p.x,a),lerp(o.py,p.y,a),o.z||0);o.g.rotation.z=lerp(o.pa,o.body.getAngle(),a);if(o.t==='deb'&&o.life<.5)o.g.scale.setScalar(Math.max(.01,o.life*2));if(o.t==='shot'){o.g.rotation.x=o.g.rotation.z*.4;if(!o.free&&o.life<.25)o.g.scale.setScalar(Math.max(.01,o.life*4))}}}
  for(const u of Phys.units){if(u.dead)continue;const p=u.body.getPosition();u.g.position.set(lerp(u.px,p.x,a),lerp(u.py,p.y,a),0);u.g.rotation.z=lerp(u.pa,u.body.getAngle(),a)}}

const mood=(u,m,t)=>{if(u.alive||m==='dizzy'||m==='win'){u.mood=m;u.moodT=t}};
function robots(dt,sd){const T=GD.time,sh=Phys.shots.find(s=>s.free&&!s.dead);
  for(const u of Object.values(U)){const R=u.R,mine=GD.turn===u.team&&(GD.state==='aim'||GD.state==='ai');u.moodT-=dt;let m=u.moodT>0?u.mood:null;
    const ux=u.g.position.x-.8*u.dir,uy=u.g.position.y+1;let tx=u.dir*.35,ty=0;
    if(sh){const p=sh.g?sh.g.position:{x:0,y:0},dx=(p.x-ux)*u.dir,dy=p.y-uy;const d=Math.hypot(dx,dy);tx=clamp(dx/d,-.8,.9);ty=clamp(dy/d,-.7,.9);if(!m&&u.team!==sh.owner.team)m=d<6.5?'scared':'wow'}
    else if(mine){tx=.6;ty=clamp(Math.sin(u.shown)*.6,-.2,.6);if(!m)m=dragging?'focus':null}else if(!m||m==='idle'){tx=.35+Math.sin(T*.7+u.dir)*.45;ty=Math.sin(T*.43+u.dir*2)*.25}
    if(m==='think'){tx=.2+Math.sin(T*2.2)*.5;ty=.45}
    if(!u.alive)m='dizzy';u.lx=damp(u.lx,tx*u.dir,7,dt);u.ly=damp(u.ly,ty,7,dt);
    u.blink-=dt;if(u.blink<0)u.blink=rnd(1.6,4.4);u.open=u.blink<.14?Math.abs(u.blink-.07)/.07:1;
    /* squash, hop and antenna are little springs */
    u.sqV+=(-u.sq*190-u.sqV*13)*dt;u.sq=clamp(u.sq+u.sqV*dt,-.3,.3);if(u.hopV||u.hop>0){u.hopV-=11*dt;u.hop+=u.hopV*dt;if(u.hop<=0){u.hop=0;u.hopV=0;u.sqV-=3.5}}
    const v=u.dead?{x:0,y:0}:u.body.getLinearVelocity();u.antV+=(-u.antA*150-u.antV*5-(v.x*9))*dt;u.antA=clamp(u.antA+u.antV*dt,-.9,.9);R.ant.rotation.z=u.antA+Math.sin(T*2.4+u.dir)*.05;
    const br=Math.sin(T*2.6+u.dir)*.018;R.hips.scale.set(1-u.sq*.5-br*.4,1+u.sq+br,1-u.sq*.5);R.root.position.y=u.hop;const shiver=m==='scared'?Math.sin(T*55)*.018:0;R.root.position.x=shiver;
    let hy=u.lx*.5,hx=-u.ly*.38,hz=Math.sin(T*1.3+u.dir)*.03,bz=Math.sin(T*1.3)*.015,al=-1.0,ar=-1.0,az=.12,yaw=.72*u.dir;
    if(m==='think'){hz=Math.sin(T*2.2)*.14;ar=-2.1+Math.sin(T*9)*.12}
    if(m==='scared'){al=ar=-2.5+Math.sin(T*24)*.1;hx=-.1;az=.35}
    if(m==='wow'){al=ar=-1.7}
    if(m==='happy'){al=ar=-2.7+Math.sin(T*14)*.35;az=.5;if(!u.hop&&!u.hopV&&u.alive)u.hopV=2.4}
    if(u.dance&&u.alive){al=-2.8+Math.sin(T*9)*.6;ar=-2.8-Math.sin(T*9)*.6;az=.55;bz=Math.sin(T*9)*.2;hz=-Math.sin(T*9)*.2;yaw=Math.sin(T*4.5)*.55;if(!u.hop&&!u.hopV)u.hopV=3.1}
    if(m==='dizzy'){hz=Math.sin(T*6)*.22;hx=Math.cos(T*6)*.13;al=ar=-.3+Math.sin(T*6)*.3;az=.4}
    if(u.ko){u.ko=Math.min(1,u.ko+dt*.55);const k=u.ko;yaw=lerp(yaw,0,smooth(0,.4,k))+(k<.5?k*2*TAU*1:TAU);const f=smooth(.5,.72,k);R.root.rotation.x=f*-.0;bz=0;R.hips.position.y=-.26*f;R.legs.forEach((l,i)=>{l.rotation.x=-1.35*f;l.position.y=.34-.2*f});al=ar=lerp(-.6,.1,f);R.wf.visible=k>.78;R.wf.scale.setScalar(smooth(.78,.95,k)*1.25);R.wf.rotation.z=Math.sin(T*7)*.25-.15}
    if(u.sea!==undefined){u.sea-=dt;if(u.sea<0){if(!u.float){u.float=true;fx.splash(u.fx=clamp(u.px,-9,9),.4,.9);Snd.splash(.5);u.C.g.visible=false;R.ring.visible=true;R.legs.forEach(l=>l.visible=false);u.g.visible=true}u.g.position.set(u.fx-(-.86*u.dir),-.35+Math.sin(T*2.1)*.12+.95,1.2);u.g.rotation.z=Math.sin(T*1.7)*.12;yaw=Math.sin(T*.8)*.5;al=ar=-.2;az=1.1}else u.g.visible=!u.dead}
    R.body.rotation.z=damp(R.body.rotation.z,bz,14,dt);R.head.rotation.y=damp(R.head.rotation.y,hy,10,dt);R.head.rotation.x=damp(R.head.rotation.x,hx,10,dt);R.head.rotation.z=damp(R.head.rotation.z,hz,12,dt);R.root.rotation.y=u.ko&&u.ko<.55?yaw:damp(R.root.rotation.y,yaw,u.ko?20:8,dt);
    R.arms[0].rotation.x=damp(R.arms[0].rotation.x,al,14,dt);R.arms[1].rotation.x=damp(R.arms[1].rotation.x,ar,14,dt);R.arms[0].rotation.z=damp(R.arms[0].rotation.z,-az,12,dt);R.arms[1].rotation.z=damp(R.arms[1].rotation.z,az,12,dt);
    Art.drawFace(R,m||'idle',u.lx*.8-u.dir*.12,-u.ly,u.open,T);
    /* cannon follows the chosen angle smoothly, kicks back on firing */
    u.shown=damp(u.shown,u.aim,GD.state==='firing'?26:15,dt);if(Math.abs(u.shown-u.aim)<.004)u.shown=u.aim;u.rv+=(-u.recoil*70-u.rv*11)*dt;u.recoil+=u.rv*dt;const k=Math.max(-.3,u.recoil);u.C.barrel.rotation.z=u.shown-u.g.rotation.z*u.dir+k*.1;u.C.inner.position.x=-k*.4;u.C.g.position.x=(.72-k*.22)*u.dir;u.C.wheels.forEach(w=>w.rotation.z=k*.6)}}
function extras(dt,sd){if(balloon){const b=balloon;b.t+=dt;b.s=damp(b.s,1,3,dt);b.x+=GD.wind*.02*dt;if(b.leave){b.y+=dt*3;if(b.y>26){group.remove(b.g);balloon=null;return}}b.g.scale.setScalar(b.s);b.g.position.set(b.x+Math.sin(b.t*.6)*.5,b.y+Math.sin(b.t*.9)*.45,0);b.g.rotation.z=Math.sin(b.t*.8)*.06;b.g.rotation.y=b.t*.25}
  for(const f of falling){f.vy-=14*sd;f.g.position.x+=f.vx*sd;f.g.position.y+=f.vy*sd;f.g.rotation.z+=f.w*sd}falling=falling.filter(f=>{if(f.g.position.y>-4)return true;group.remove(f.g);return false});
  if(Math.random()<dt*5)for(const b of Phys.blocks)if(b.frozen&&Math.random()<.3)fx.frostBreath(b.g.position.x,b.g.position.y,b.w,b.h)}

/* ---------- dotted trajectory: runs the real ballistics ---------- */
function makeAim(){dots=new THREE.InstancedMesh(new THREE.SphereGeometry(.17,12,9),new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:.5,roughness:.5}),110);dots.frustumCulled=false;dots.castShadow=false;dots.renderOrder=7;W3.scene.add(dots);
  const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');const ring=(r,w,s)=>{x.beginPath();x.arc(64,64,r,0,TAU);x.lineWidth=w;x.strokeStyle=s;x.stroke()};ring(45,24,'rgba(60,40,0,.55)');ring(45,17,'#ffcf1f');x.beginPath();x.arc(64,64,15,0,TAU);x.fillStyle='#ffcf1f';x.fill();x.lineWidth=4;x.strokeStyle='rgba(60,40,0,.55)';x.stroke();
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;reticle=new THREE.Mesh(new THREE.PlaneGeometry(1.15,1.15),new THREE.MeshBasicMaterial({map:t,transparent:true,depthTest:false,toneMapped:false}));reticle.renderOrder=20;W3.scene.add(reticle)}
const m4=new THREE.Matrix4();let aimA=0;
function aimLine(dt){const on=GD.state==='aim'&&!GD.demo;aimA=damp(aimA,on?1:0,on?8:20,dt);if(aimA<.03||(!on&&GD.state!=='firing')){dots.visible=reticle.visible=false;return}dots.visible=true;
  const u=U.P,seen=GD.round===1?SKILL[GD.diff].seen1:SKILL[GD.diff].seen,pts=[];let hitP=null;
  let acc0=0,lx,ly,cur=null;const sp=.66,off=(GD.time*1.1)%1*sp;/* dots march toward the target */
  const main=Phys.trace(u,u.aim,u.power,GD.kind,GD.wind,null,6,1,true);const tEnd=Math.min(...main.map(h=>h.t));const full=Math.max(...main.map(h=>h.t));let last=null,dist=off;
  /* gather every branch through a private walk so triple shot shows three arcs */
  const M=Phys.muzzle(u),v0=speedOf(u.power),a=AMMO[GD.kind];const walk=(x,y,v,a,t,lim,d)=>{while(t<lim*seen&&pts.length<110){t+=DT;flyStep(v,a,GD.wind);if(a.split&&splitNow(t,v)){[-1,0,1].forEach((k,i)=>walk(x,y,splitVel(v,k),AMMO.mini,t,main[i].t,d));return}const ox=x,oy=y;x+=v.x*DT;y+=v.y*DT;d+=Math.hypot(x-ox,y-oy);if(d>=sp){d-=sp;pts.push([x,y,t/lim])}}};
  walk(M.x,M.y,{x:Math.cos(u.aim)*v0,y:Math.sin(u.aim)*v0},a,0,full,dist);
  let i=0;for(const p of pts){const s=aimA*(1-p[2]*.28)*Math.min(1,.3+p[2]*8);m4.makeScale(s,s,s);m4.setPosition(p[0],p[1],0);dots.setMatrixAt(i++,m4)}dots.count=i;dots.instanceMatrix.needsUpdate=true;
  const h=main[main.length>1?1:0];reticle.visible=seen===1&&!!h&&h.y>0;if(reticle.visible){reticle.position.set(h.x,h.y,1.7);reticle.scale.setScalar(aimA*(1+Math.sin(GD.time*5)*.07))}}

/* ---------- interface ---------- */
const heart=f=>`<svg viewBox="0 0 24 22" class="${f?'on':'off'}"><path d="M12 21C5 15.6 1 11.900 1 7.200 1 3.700 3.700 1 7 1c2 0 3.900 1 5 2.700C13.100 2 15 1 17 1c3.300 0 6 2.700 6 6.200 0 4.700-4 8.400-11 13.800z" fill="${f?'url(#hg)':'#d9cfbd'}"/>${f?'<path d="M4.300 7.600C4.400 5.500 5.700 4 7.500 3.900" stroke="#fff" stroke-opacity=".75" stroke-width="1.700" stroke-linecap="round" fill="none"/>':''}</svg>`;
function hud(hit){if(!U.P)return;for(const t of['P','E']){const u=U[t],e=$('#h'+t);const h=[0,1,2].map(i=>heart(i<u.hearts)).join('');if(e.dataset.n!==''+u.hearts){e.innerHTML=h;e.dataset.n=u.hearts}if(hit===t){const c=$('#c'+t);c.classList.remove('ouch');void c.offsetWidth;c.classList.add('ouch')}$('#c'+t).classList.toggle('turn',GD.turn===t&&!['intro','ko','over'].includes(GD.state))}
  const w=GD.wind;$('#wa').style.transform=`scaleX(${w<0?-1:1})`;$('#wa').style.opacity=w?1:.25;$('#wv').textContent=Math.abs(w)+' m/s';
  const my=GD.state==='aim'&&!GD.demo;$('#dock').classList.toggle('wait',!my);$('#fire span').textContent=my?'FIRE':GD.state==='ai'||(GD.turn==='E'&&GD.state!=='aim')?'WAIT':'FIRE';
  for(const b of $$('.ammo')){const k=b.dataset.k,n=GD.ammo.P[k];b.classList.toggle('sel',GD.kind===k);b.classList.toggle('empty',n<=0);b.setAttribute('aria-pressed',GD.kind===k);b.setAttribute('aria-label',`${AMMO[k].name}, ${n===Infinity?'unlimited':n+' left'}`);b.querySelector('i').textContent=n===Infinity?'∞':n}power()}
function power(){const p=Math.round(U.P.power*100);$('#pf').style.width=p+'%';$('#pv').textContent=p+'%';$('#pw').setAttribute('aria-valuenow',p)}
function setPower(p){if(GD.state!=='aim'||GD.demo)return;p=clamp(p,.05,1);if(Math.round(p*100)!==Math.round(U.P.power*100))Snd.tick(p);U.P.power=p;power()}
function setAim(a){if(GD.state!=='aim'||GD.demo)return;a=clamp(a,-.26,1.5);if(Math.abs(a-U.P.aim)>.02)Snd.tick(a/2);U.P.aim=a}
function toast(a,b,t=1.2){const e=$('#toast');$('#toast b').textContent=a;$('#toast small').textContent=b||'';e.classList.remove('on');void e.offsetWidth;e.style.setProperty('--t',t+'s');e.classList.add('on')}
let calls=0;function callout(s,x,y,big){if(calls>2)return;const p=W3.toScreen(x,y,1),e=document.createElement('div');e.className='call'+(big?' big':'');e.textContent=s;e.style.left=clamp(p[0],W3.S.W*.26,W3.S.W*.74)+'px';e.style.top=clamp(p[1]+calls*34,W3.S.H*.2,W3.S.H*.66)+'px';$('#fx').append(e);calls++;setTimeout(()=>{e.remove();calls--},1500)}
function heartPop(u,x,y){const p=W3.toScreen(x,y,1),e=document.createElement('div');e.className='hp';e.innerHTML=heart(true);e.style.left=p[0]+'px';e.style.top=p[1]+'px';$('#fx').append(e);setTimeout(()=>e.remove(),1100)}
function show(id){for(const o of $$('.sheet'))o.classList.toggle('on',o.id===id);document.body.classList.toggle('menu',!!id&&id!=='pause')}
const MED={sea:['Man Overboard','Knock the rival into the sea'],flawless:['Untouchable','Win with all three hearts'],sharp:['Sharpshooter','Win without a wasted shot'],chain:['Chain Reaction','Two barrels in one shot'],demo:['Demolition Crew','Nine blocks in one shot'],balloon:['Balloon Hunter','Pop the supply balloon'],hard:['Island Legend','Win a battle on Hard']};
function medal(k){if(GD.medals[k]||GD.demo)return;GD.medals[k]=1;store.set('medals',GD.medals);GD.newMedals.push(k);toast('Medal: '+MED[k][0],MED[k][1],1.9);Snd.star(2)}
const star=f=>`<svg viewBox="0 0 24 24"><path d="M12 1.800l3.100 6.500 7.100.900-5.200 4.900 1.300 7.100L12 17.700l-6.300 3.500L7 14.100 1.800 9.200l7.100-.900z" fill="${f?'url(#sg)':'#ddd2be'}" stroke="${f?'#c98500':'#c9bda6'}" stroke-width="1" stroke-linejoin="round"/></svg>`;
function finish(){if(GD.demo){start((GD.level+1)%LEVELS.length,true);show('title');return}const win=U.P.alive,s=GD.stats.P,acc=s.shots?s.hits/s.shots:0,des=clamp(s.broke/GD.total,0,1);
  if(win){if(GD.koBy==='sea')medal('sea');if(U.P.hearts===3)medal('flawless');if(acc===1)medal('sharp');if(GD.diff==='hard')medal('hard')}
  const pts=win?Math.round(U.P.hearts/3*40+acc*25+clamp((9-s.shots)/7,0,1)*20+des*15):0,st=win?(pts>=72?3:pts>=46?2:1):0,key=GD.level+GD.diff,old=GD.best[key]||{pts:0,st:0},rec=pts>old.pts;if(rec){GD.best[key]={pts,st,shots:s.shots};store.set('best',GD.best)}
  $('#over').classList.toggle('lost',!win);$('#ot').textContent=win?'Victory!':'Defeat';$('#os').textContent=win?(GD.koBy==='sea'?'The rival is off for a swim.':'The island is yours.'):(GD.koBy==='sea'?'Splash! Mind the edge next time.':'So close. Dust off and fire again.');
  $('#stars').innerHTML=[0,1,2].map(i=>`<span style="--i:${i}">${star(i<st)}</span>`).join('');
  $('#st').innerHTML=[['Shots',s.shots],['Accuracy',Math.round(acc*100)+'%'],['Destruction',Math.round(des*100)+'%'],[rec&&win?'New best':'Best',win||old.pts?Math.max(pts,old.pts):'None']].map(([a,b])=>`<div><b>${b}</b><span>${a}</span></div>`).join('');
  $('#om').textContent=GD.newMedals.length?'New medal: '+GD.newMedals.map(k=>MED[k][0]).join(', '):'';$('#next').hidden=!win||GD.level===LEVELS.length-1;$('#oimg').src=IW.icons[win?'winP':'loseP'];
  show('over');win?Snd.win():Snd.lose();if(win)for(let i=0;i<st;i++)setTimeout(()=>Snd.star(i),500+i*260)}
function renderTitle(){const lv=$('#levels');lv.innerHTML=LEVELS.map((l,i)=>{const b=GD.best[i+GD.diff];return`<button class="lvl${i===GD.pickL?' sel':''}" data-i="${i}" aria-pressed="${i===GD.pickL}"><img src="${IW.icons['lv'+i]}" alt=""><strong>${l.name}</strong><span class="ls">${[0,1,2].map(k=>star(b&&k<b.st)).join('')}</span></button>`}).join('');
  $$('#diff button').forEach(b=>{b.classList.toggle('sel',b.dataset.d===GD.diff);b.setAttribute('aria-pressed',b.dataset.d===GD.diff)});const n=Object.keys(GD.medals).length;$('#md').textContent=n?`${n} of ${Object.keys(MED).length} medals`:''}
function pause(on){if(GD.demo||GD.state==='over'||GD.state==='boot')return;GD.paused=on;show(on?'pause':null);Snd.suspend(on)}
function muteUi(){for(const b of $$('.mute')){b.classList.toggle('off',Snd.muted);b.setAttribute('aria-label',Snd.muted?'Turn sound on':'Turn sound off')}}
function ui(){GD.pickL=clamp(store.get('level',0)|0,0,LEVELS.length-1);
  const cv=W3.renderer.domElement;let pid=null;
  const aimAt=e=>{const r=cv.getBoundingClientRect(),w=W3.toWorld(e.clientX-r.left,e.clientY-r.top);if(!w)return;const p=Phys.pivot(U.P),dx=w.x-p.x,dy=w.y-p.y;if(Math.hypot(dx,dy)<1.1)return;setAim(dx<.05?(dy>0?1.5:-.26):Math.atan2(dy,dx))};
  cv.addEventListener('pointerdown',e=>{if(pid!==null||GD.state!=='aim')return;pid=e.pointerId;dragging=true;try{cv.setPointerCapture(pid)}catch(_){}Snd.init();aimAt(e)});cv.addEventListener('pointermove',e=>{if(e.pointerId===pid)aimAt(e)});const up=e=>{if(e.pointerId===pid){pid=null;dragging=false}};for(const n of['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(n,up);
  cv.addEventListener('wheel',e=>{e.preventDefault();setPower(U.P.power-Math.sign(e.deltaY)*.01)},{passive:false});
  const pw=$('#pw');let pp=null;const pset=e=>{const r=pw.getBoundingClientRect();setPower((e.clientX-r.left)/r.width)};pw.addEventListener('pointerdown',e=>{if(pp!==null)return;pp=e.pointerId;try{pw.setPointerCapture(pp)}catch(_){}pset(e)});pw.addEventListener('pointermove',e=>{if(e.pointerId===pp)pset(e)});for(const n of['pointerup','pointercancel','lostpointercapture'])pw.addEventListener(n,e=>{if(e.pointerId===pp)pp=null});
  $('#fire').addEventListener('click',fire);$$('.ammo').forEach(b=>b.addEventListener('click',()=>{if(GD.state!=='aim'||GD.demo)return;if(GD.ammo.P[b.dataset.k]<=0){b.classList.remove('no');void b.offsetWidth;b.classList.add('no');return}GD.kind=b.dataset.k;Snd.click();$('#an').textContent=AMMO[GD.kind].name;const n=$('#an');n.classList.remove('on');void n.offsetWidth;n.classList.add('on');hud()}));
  addEventListener('keydown',e=>{if(e.code==='Escape'||e.key==='p'){pause(!GD.paused);return}if(GD.state!=='aim'||GD.paused)return;const s=e.shiftKey?.004:.016;if(e.target.closest&&e.target.closest('button')&&e.code==='Space')return;
    if(e.key==='ArrowUp')setAim(U.P.aim+s);else if(e.key==='ArrowDown')setAim(U.P.aim-s);else if(e.key==='ArrowRight')setPower(U.P.power+.01);else if(e.key==='ArrowLeft')setPower(U.P.power-.01);else if(e.code==='Space'||e.key==='Enter')fire();else if('1234'.includes(e.key))$$('.ammo')[e.key-1].click();else return;e.preventDefault()});
  document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;Snd.init();const a=b.dataset.a;if(b.classList.contains('lvl')){GD.pickL=+b.dataset.i;store.set('level',GD.pickL);Snd.click();renderTitle();return}if(b.dataset.d){GD.diff=b.dataset.d;store.set('diff',GD.diff);Snd.click();renderTitle();return}if(!a)return;Snd.click();
    if(a==='play')start(GD.pickL);else if(a==='pause')pause(true);else if(a==='resume')pause(false);else if(a==='restart'){Snd.suspend(false);start(GD.level)}else if(a==='home'){Snd.suspend(false);title()}else if(a==='next'){GD.pickL=GD.level+1;start(GD.pickL)}else if(a==='mute'){Snd.toggle();muteUi()}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){if(['aim','ai','fly','settle','firing','intro','ko'].includes(GD.state)&&!GD.demo&&!GD.paused)pause(true)}else lastT=0});muteUi()}

function bakeIcons(){const I=IW.icons={},ice=Art.M.ice;ice.transparent=false;const bot=(t,m,y)=>{const R=Art.robot(t);Art.drawFace(R,m,0,0,1);const g=new THREE.Group();R.root.position.y=-1.86;g.add(R.root);g.rotation.y=y;return g};
  I.P=W3.icon(bot('P','idle',.42),192,{d:4.6,y:.12});I.E=W3.icon(bot('E','idle',-.42),192,{d:4.6,y:.12});const full=(m)=>{const g=bot('P',m,.25);g.children[0].position.y=-1.25;const R=g.children[0];R.traverse(o=>0);return g};I.winP=W3.icon(full('win'),320,{d:7});I.loseP=W3.icon(full('sad'),320,{d:7});
  for(const[k,d]of[['gold',2.35],['triple',3.7],['ice',3.3],['mega',4.4]]){const o=Art.shot(k);if(k==='mega')o.position.y=-.16;o.rotation.y=.4;I[k]=W3.icon(o,200,{d,env:.5})}
  ice.transparent=true;$('#cP img').src=I.P;$('#cE img').src=I.E;$$('.ammo').forEach(b=>b.querySelector('img').src=I[b.dataset.k])}
function bakeLevels(){/* postcards of each battle, photographed from the real scene */
  const c=document.createElement('canvas');c.width=240;c.height=168;const x=c.getContext('2d'),r=W3.renderer;W3.resize(480,336);for(let i=LEVELS.length-1;i>=0;i--){build(i);dots.visible=reticle.visible=false;const p=LEVELS[i].isles[1].top,vw=LEVELS[i].N?{x:LEVELS[i].unitE*.45,y:p+2.6,z:.8}:{x:LEVELS[i].unitE-2,y:p+3.2,z:.62/W3.S.sk};Object.assign(cam,vw,{gx:vw.x,gy:vw.y,gz:vw.z});robots(.016,.016);W3.ambient(.016,2);W3.updateCam(.016);W3.render();x.drawImage(r.domElement,0,0,240,168);IW.icons['lv'+i]=c.toDataURL('image/jpeg',.85)}}

/* ---------- frame loop with adaptive resolution ---------- */
let slowN=0,fastN=0,ft=16,qT=0;
function frame(t){if(!IW.manual)requestAnimationFrame(frame);if(!lastT)lastT=t;let dt=(t-lastT)/1000;lastT=t;if(dt>1.5)dt=.016;ft=lerp(ft,dt*1000,.06);dt=Math.min(dt,.05);
  if(!GD.paused){update(dt);W3.render();qT+=dt;if(qT>1.6){qT=0;const mx=Math.min(devicePixelRatio||1,2),d=W3.S.dpr;if(ft>23&&d>.75){slowN++;W3.setDpr(Math.max(.75,d-.25));if(slowN===3)W3.lowTier()}else if(ft<17.6&&d<mx&&slowN<4&&++fastN>4){fastN=0;W3.setDpr(Math.min(mx,d+.25));slowN+=.5}}}}
const fit=()=>W3.resize(innerWidth,innerHeight);
function boot(){try{W3.init($('#c'))}catch(e){$('#load').innerHTML='<p>This game needs 3D graphics, which are switched off in this browser. Try opening it in Chrome or Safari.</p>';return}
  bakeIcons();makeAim();bakeLevels();W3.S.dpr=Math.min(devicePixelRatio||1,2);fit();addEventListener('resize',fit);ui();title();W3.updateCam(1);$('#load').classList.add('gone');if(!IW.manual)requestAnimationFrame(frame)}
Object.assign(IW,{boot,start,title,update,fire,shoot,beginTurn,solve,launch,hurt,knockout,setAim,setPower,build,frame,fit,addBalloon,render:()=>W3.render()});
Object.defineProperties(IW,{U:{get:()=>U},balloon:{get:()=>balloon},shotInfo:{get:()=>shotStats}});
requestAnimationFrame(()=>setTimeout(boot,30));
}
