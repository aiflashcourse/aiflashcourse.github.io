/* Island Wars - physics: fixed-step rigid bodies on the gameplay plane, materials, breakage, ammunition, levels */
const DT=1/60,G=12,WIND_K=.24,REACH=1.42;
const Vec=(x,y)=>new planck.Vec2(x,y);
const MAT={
  wood:{den:.55,hp:230,fr:.75,re:.12},stone:{den:1.55,hp:820,fr:.72,re:.04},white:{den:1.25,hp:620,fr:.72,re:.05},gold:{den:1.5,hp:760,fr:.7,re:.06},
  glass:{den:.8,hp:45,fr:.5,re:.1},metal:{den:2.7,hp:5200,fr:.55,re:.12},barrel:{den:.9,hp:70,fr:.6,re:.15}};
/* drag + wind: every ammo has its own ballistics, shared by preview, computer opponent and real shot */
const AMMO={
  gold:{name:'Golden Ball',uses:Infinity,r:.38,den:8,drag:.03,wk:1,re:.34,cap:1,life:2.4},
  triple:{name:'Triple Shot',uses:3,r:.36,den:6,drag:.05,wk:1.3,re:.3,cap:1,life:1.7,split:true},
  mini:{r:.28,den:8,drag:.05,wk:1.3,re:.3,cap:1,life:1.7},
  ice:{name:'Ice Bomb',uses:2,r:.42,den:3,drag:.06,wk:1.6,re:.1,cap:1},
  mega:{name:'Mega Bomb',uses:1,r:.58,den:6,drag:.02,wk:.55,re:.1,cap:1}};
const speedOf=p=>6+14.6*p;
/* one integration step of free flight; the real body uses exactly this velocity, then moves by v*DT */
function flyStep(v,a,wind){v.x+=(wind*WIND_K*a.wk-a.drag*v.x)*DT;v.y+=(-G-a.drag*v.y)*DT}
const splitNow=(t,v)=>(t>.3&&v.y<2.2)||t>.95;
const splitVel=(v,k)=>{const a=k*.115,s=1+k*.05,c=Math.cos(a),n=Math.sin(a);return{x:(v.x*c-v.y*n)*s,y:(v.x*n+v.y*c)*s}};

const Phys=(()=>{
  const P={world:null,blocks:[],debris:[],shots:[],units:[],barrelQ:[],events:[],t:0,on:{},damageOn:false,wind:0};
  const CAT={ground:1,block:2,unit:4,shot:8,deb:16};
  function reset(){P.world=new planck.World({gravity:Vec(0,-G),allowSleep:true});P.blocks=[];P.debris=[];P.shots=[];P.units=[];P.barrelQ=[];P.events=[];P.t=0;P.damageOn=false;
    P.world.on('begin-contact',begin);P.world.on('pre-solve',c=>{if(c.__off)c.setEnabled(false)})}
  const ud=f=>f.getBody().getUserData();
  function begin(c){c.__off=false;const A=ud(c.getFixtureA()),B=ud(c.getFixtureB());if(!A||!B||!P.damageOn)return;const m=c.getWorldManifold(null);if(!m||!m.points.length)return;
    const p=m.points[0],n=m.normal,ba=c.getFixtureA().getBody(),bb=c.getFixtureB().getBody(),va=ba.getLinearVelocityFromWorldPoint(p),vb=bb.getLinearVelocityFromWorldPoint(p);
    const part=A.t==='unit'?c.getFixtureA().getUserData():B.t==='unit'?c.getFixtureB().getUserData():null;const app=(va.x-vb.x)*n.x+(va.y-vb.y)*n.y;if(app<.9&&A.t!=='shot'&&B.t!=='shot')return;
    let E;const s=A.t==='shot'?A:B.t==='shot'?B:null;
    if(s){if(!s.free&&app<1.5)return;const o=s===A?B:A,v=s.body.getLinearVelocity(),sp=Math.hypot(v.x,v.y),e=Math.max(app,0)*.8+sp*.2;E=.5*s.body.getMass()*e*e;
      if(o.t==='block'&&(s.kind==='gold'||s.kind==='mini')&&dmgTo(o,E)>=o.hp){c.__off=true;s.plough=(s.plough||1)*.62}
      else if(o.t==='unit'&&s.free&&o!==s.owner){/* a hit staggers a robot instead of launching it */c.__off=true;/* the cannon is a shield: the ball bounces off it and is spent */s.plough=part==='cannon'?-.28:.3;if(part==='cannon')s.blocked=true;o.shove={x:v.x,y:v.y,m:s.body.getMass()}}}
    else{const ia=ba.isDynamic()?1/ba.getMass():0,ib=bb.isDynamic()?1/bb.getMass():0;E=.5*app*app/(ia+ib||1)}
    P.events.push({A,B,E,app,part,x:p.x,y:p.y})}
  const dmgTo=(b,E)=>E*(b.frozen?3.2:1);

  function ground(x0,x1,top,bot=-8){const b=P.world.createBody({type:'static',position:Vec((x0+x1)/2,(top+bot)/2)});b.createFixture({shape:new planck.Box((x1-x0)/2,(top-bot)/2),friction:.85,filterCategoryBits:CAT.ground});b.setUserData({t:'ground',body:b});return b}
  /* only robots feel these, so nobody is blasted out of view */
  function fence(x){const b=P.world.createBody({type:'static',position:Vec(x,20)});b.createFixture({shape:new planck.Box(.2,40),friction:.1,restitution:.3,filterCategoryBits:32,filterMaskBits:CAT.unit});b.setUserData({t:'fence',body:b})}
  function block(s,owner,top){const m=MAT[s.m],b=P.world.createBody({type:'dynamic',position:Vec(s.x,top+s.y+s.h/2),linearDamping:.02,angularDamping:.25});
    b.createFixture({shape:new planck.Box(s.w/2-.012,s.h/2-.004),density:m.den,friction:m.fr,restitution:m.re,filterCategoryBits:CAT.block});
    const hp=m.hp*clamp(s.w*s.h/2.2,.62,1.5)*(s.hp||1);const o=Object.assign({},s,{t:'block',body:b,owner,hp,hp0:hp,x0:s.x,y0:top+s.y+s.h/2,px:s.x,py:top+s.y+s.h/2,pa:0,frozen:0,variant:P.blocks.length%5});
    b.setUserData(o);P.blocks.push(o);return o}
  function unit(team,x,top){const dir=team==='P'?1:-1,b=P.world.createBody({type:'dynamic',position:Vec(x,top+.96),angularDamping:1.4,linearDamping:.05});
    const cx=-.8*dir,hw=.58,hh=.94;b.createFixture({shape:new planck.Polygon([Vec(cx-hw+.2,-hh),Vec(cx+hw-.2,-hh),Vec(cx+hw,-hh+.25),Vec(cx+hw,hh-.1),Vec(cx+hw-.3,hh+.35),Vec(cx-hw+.3,hh+.35),Vec(cx-hw,hh-.1),Vec(cx-hw,-hh+.25)]),density:1.45,friction:.95,restitution:.05,filterCategoryBits:CAT.unit});
    b.createFixture({shape:new planck.Box(.72,.5,Vec(.72*dir,-.44),0),density:1.7,friction:.95,restitution:.05,filterCategoryBits:CAT.unit}).setUserData('cannon');
    const u={t:'unit',team,dir,body:b,hearts:3,inv:0,shotHurt:0,alive:true,px:x,py:top+.96,pa:0,aim:.75,power:.62};b.setUserData(u);P.units.push(u);return u}
  const pivot=u=>u.body.getWorldPoint(Vec(.72*u.dir,-.02));
  const muzzle=(u,aim=u.aim)=>{const p=pivot(u);return{x:p.x+Math.cos(aim)*REACH*u.dir,y:p.y+Math.sin(aim)*REACH}};
  function shot(kind,x,y,vx,vy,owner,age=0){const a=AMMO[kind],b=P.world.createBody({type:'dynamic',position:Vec(x,y),bullet:true,gravityScale:0,linearVelocity:Vec(vx,vy),angularVelocity:-vx*.5,allowSleep:false});
    b.createFixture({shape:new planck.Circle(a.r),density:a.den,friction:.5,restitution:a.re,filterCategoryBits:CAT.shot,filterMaskBits:CAT.ground|CAT.block|CAT.unit|CAT.deb,filterGroupIndex:-5});
    const s={t:'shot',kind,a,body:b,owner,free:true,age,life:a.life||2,px:x,py:y,pa:0,v:{x:vx,y:vy}};b.setUserData(s);P.shots.push(s);return s}
  const kill=o=>{if(o.dead)return;o.dead=true;P.world.destroyBody(o.body)};

  /* break a block into jagged pieces that inherit its motion */
  function shatter(b,ix,iy,push){if(b.dead)return;const body=b.body,p=body.getPosition(),an=body.getAngle(),v=body.getLinearVelocity().clone?body.getLinearVelocity().clone():{...body.getLinearVelocity()},w=body.getAngularVelocity(),nx=b.w>1.5?3:2,ny=b.h>1.5?3:2,gx=[],m=b.m,c=Math.cos(an),s=Math.sin(an);
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)gx.push([(i/nx-.5)*b.w+(i&&i<nx?rnd(-.24,.24)*b.w/nx:0),(j/ny-.5)*b.h+(j&&j<ny?rnd(-.24,.24)*b.h/ny:0)]);kill(b);
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){if(P.debris.length>46)break;const q=[gx[j*(nx+1)+i],gx[j*(nx+1)+i+1],gx[(j+1)*(nx+1)+i+1],gx[(j+1)*(nx+1)+i]],mx=(q[0][0]+q[1][0]+q[2][0]+q[3][0])/4,my=(q[0][1]+q[1][1]+q[2][1]+q[3][1])/4,sh=q.map(k=>[(k[0]-mx)*.9,(k[1]-my)*.9]);
      const wx=p.x+mx*c-my*s,wy=p.y+mx*s+my*c,d=P.world.createBody({type:'dynamic',position:Vec(wx,wy),angle:an,angularVelocity:w+rnd(-4,4),linearDamping:.05,angularDamping:.4});
      d.createFixture({shape:new planck.Polygon(sh.map(k=>Vec(k[0],k[1]))),density:MAT[m].den*.7,friction:.7,restitution:.15,filterCategoryBits:CAT.deb});
      const dx=wx-ix,dy=wy-iy,l=Math.hypot(dx,dy)+.35;d.setLinearVelocity(Vec(v.x*.8+dx/l*push*rnd(.5,1.1),v.y*.8+dy/l*push*rnd(.5,1.1)+rnd(0,1.4)));
      const o={t:'deb',m:b.frozen?'ice':m,body:d,sh,d:(b.d||2.5)*rnd(.4,.75),z:rnd(-.4,.5),px:wx,py:wy,pa:an,life:rnd(2.6,4.4)};d.setUserData(o);P.debris.push(o);P.on.debris&&P.on.debris(o)}
    P.on.broke&&P.on.broke(b,ix,iy)}
  function hurtBlock(b,E,x,y,push=3){if(b.dead)return;b.hp-=dmgTo(b,E);if(b.hp<=0){if(b.m==='barrel'){if(!b.lit){b.lit=true;P.barrelQ.push({b,t:.06+Math.random()*.1})}}else shatter(b,x,y,push)}else if(b.hp<b.hp0*.66&&!b.cracked){b.cracked=true;P.on.cracked&&P.on.cracked(b)}}

  function explode(x,y,r,pw,dmg,by){/* radial shockwave: nearer and lighter bodies fly further */
    for(const o of[...P.blocks,...P.debris,...P.units,...P.shots]){if(o.dead||(o.t==='shot'&&o.free))continue;const b=o.body,p=b.getPosition(),ex=o.t==='block'?Math.min(o.w,o.h)*.5:o.t==='unit'?.7:.1;let c=p;if(o.t==='unit')c=b.getWorldPoint(Vec(-.8*o.dir,0));
      if(o.t==='block'){const l=b.getLocalPoint(Vec(x,y));c=b.getWorldPoint(Vec(clamp(l.x,-o.w/2,o.w/2),clamp(l.y,-o.h/2,o.h/2)))}
      const d=o.t==='unit'?Math.max(0,Math.hypot(c.x-x,c.y-y)-ex):Math.hypot(c.x-x,c.y-y);if(d>r)continue;const f=1-d/r;let dx=p.x-x,dy=p.y-y+.25;const l=Math.hypot(dx,dy)||1;const J=pw*f*Math.min(2.2,.35+b.getMass()*.4)*(o.frozen?1.3:1);
      b.setAwake(true);b.applyLinearImpulse(Vec(dx/l*J,dy/l*J),Vec(lerp(p.x,c.x,.5),lerp(p.y,c.y,.5)),true);
      if(o.t==='block')hurtBlock(o,dmg*f*f,x,y,3+r*1.4);else if(o.t==='unit'&&P.on.blast)P.on.blast(o,f,by,x,y)}}
  function freeze(x,y,r){let n=0;for(const b of P.blocks){if(b.dead)continue;const l=b.body.getLocalPoint(Vec(x,y)),c=Vec(clamp(l.x,-b.w/2,b.w/2),clamp(l.y,-b.h/2,b.h/2));if(Math.hypot(l.x-c.x,l.y-c.y)<r){b.frozen=4;b.body.getFixtureList().setFriction(.22);b.body.setAwake(true);n++;P.on.frost&&P.on.frost(b,true)}}return n}
  function thaw(){for(const b of P.blocks)if(!b.dead&&b.frozen&&--b.frozen<=0){b.frozen=0;b.body.getFixtureList().setFriction(MAT[b.m].fr);P.on.frost&&P.on.frost(b,false)}}

  function save(o){const p=o.body.getPosition();if(o.t==='unit')o.fall=-o.body.getLinearVelocity().y;o.px=p.x;o.py=p.y;o.pa=o.body.getAngle()}
  function step(){
    P.t+=DT;for(const L of[P.blocks,P.debris,P.shots,P.units])for(const o of L)if(!o.dead)save(o);
    for(const s of P.shots){if(s.dead)continue;s.age+=DT;if(s.free){flyStep(s.v,s.a,P.wind);s.body.setLinearVelocity(Vec(s.v.x,s.v.y));
        if(s.a.split&&splitNow(s.age,s.v)){const p=s.body.getPosition(),q={x:p.x,y:p.y};kill(s);for(const k of[-1,0,1]){const v=splitVel(s.v,k),n=shot('mini',q.x,q.y,v.x,v.y,s.owner,s.age);/* this step is still to be integrated */n.body.setLinearVelocity(Vec(v.x,v.y))}P.on.split&&P.on.split(q.x,q.y)}}
      else{s.life-=DT;if(s.life<=0){P.on.fade&&P.on.fade(s);kill(s)}}}
    /* self-righting: the robots balance on their own feet */
    for(const u of P.units)if(u.alive&&!u.dead&&!(u.leap>0)&&u.body.isAwake()){const a=Math.atan2(Math.sin(u.body.getAngle()),Math.cos(u.body.getAngle())),v=u.body.getLinearVelocity(),w=u.body.getAngularVelocity();if(Math.hypot(v.x,v.y)<3.5&&Math.abs(a)>.03)u.body.applyTorque(clamp(-a*26-w*5,-24,24)*u.body.getInertia(),false)}
    P.world.step(DT,10,8);
    const ev=P.events;P.events=[];for(const e of ev)resolve(e);
    for(const q of P.barrelQ)q.t-=DT;const due=P.barrelQ.filter(q=>q.t<=0);P.barrelQ=P.barrelQ.filter(q=>q.t>0);for(const q of due)if(!q.b.dead){const p=q.b.body.getPosition(),x=p.x,y=p.y;kill(q.b);P.on.barrel&&P.on.barrel(q.b,x,y);explode(x,y,3.7,11.5,1150,'barrel')}
    for(const s of P.shots)if(s.plough&&!s.dead){const v=s.body.getLinearVelocity();s.body.setLinearVelocity(Vec(v.x*s.plough,v.y*s.plough));s.plough=0}
    for(const d of P.debris){if(d.dead)continue;d.life-=DT;if(d.life<=0)kill(d)}
    for(const L of[P.blocks,P.debris,P.shots,P.units])for(const o of L){if(o.dead)continue;const p=o.body.getPosition();if(p.y<.1){if(!o.wet){o.wet=true;const v=o.body.getLinearVelocity();P.on.splash&&P.on.splash(o,p.x,Math.hypot(v.x,v.y))}
        const v=o.body.getLinearVelocity();o.body.setLinearVelocity(Vec(v.x*.92,Math.max(v.y*.93,-3)));if(p.y<-3.2||o.t==='shot'&&p.y<-1)kill(o)}else if(Math.abs(p.x)>38)kill(o)}
    for(const k of['blocks','debris','shots'])if(P[k].some(o=>o.dead)){for(const o of P[k])if(o.dead)P.on.gone&&P.on.gone(o);P[k]=P[k].filter(o=>!o.dead)}}
  function resolve(e){let{A,B,E,app,x,y,part}=e;if(A.dead||B.dead||A.t==='fence'||B.t==='fence')return;const s=A.t==='shot'?A:B.t==='shot'?B:null;
    if(s){const o=s===A?B:A;if(o.t==='shot')return;if(o===s.owner&&s.age<.3)return;const first=s.free;if(first){s.free=false;s.body.setGravityScale(1);s.body.setLinearDamping(.25);s.body.setAngularDamping(1)}
      if(o.shove){const h=o.shove,k=Math.min(.22*h.m,o.body.getMass()*.13);o.shove=null;o.body.setAwake(true);o.body.applyLinearImpulse(Vec(h.x*k,h.y*k*.5+k*2),o.body.getPosition(),true)}P.on.impact&&P.on.impact(s,o,x,y,E,first,part);if(o.t==='block'&&!o.dead&&s.kind!=='ice'&&s.kind!=='mega')hurtBlock(o,E,x,y,4);return}
    if(app>1.6)P.on.knock&&P.on.knock(A,B,app,x,y,E);
    for(const[o,q]of[[A,B],[B,A]]){if(o.t==='block'&&q.t!=='deb'&&E>30)hurtBlock(o,(E-30)*.6,x,y,2);if(o.t==='unit'){if(q.t==='block'&&q.body.getMass()>.7&&app>4.2&&E>13&&q.body.getPosition().y>o.body.getPosition().y-.2)P.on.crush&&P.on.crush(o,'crush');else if(app>8.8&&o.fall>8.4&&q.t!=='deb')P.on.crush&&P.on.crush(o,'fall')}}}
  function quiet(){for(const L of[P.blocks,P.units])for(const o of L){if(o.dead||!o.body.isAwake())continue;const v=o.body.getLinearVelocity();if(Math.hypot(v.x,v.y)>.16||Math.abs(o.body.getAngularVelocity())>.16)return false}return!P.barrelQ.length}

  /* trace a shot without firing it: used by the dotted line and by the computer opponent */
  function trace(u,aim,power,kind,wind,cb,maxT=6,stride=2,wide=false){const m=muzzle(u,aim),sp=speedOf(power);let v={x:Math.cos(aim)*sp*u.dir,y:Math.sin(aim)*sp},x=m.x,y=m.y,a=AMMO[kind],out=[];
    const run=(x,y,v,a,t,cb)=>{let lx=x,ly=y,n=0;while(t<maxT){t+=DT;flyStep(v,a,wind);if(a.split&&splitNow(t,v)){for(const k of[-1,0,1])run(x,y,splitVel(v,k),AMMO.mini,t,k===0?cb:null);return}
        x+=v.x*DT;y+=v.y*DT;if(++n%stride===0||y<0){let hit=null,best=2;const sx=x-lx,sy=y-ly,sl=Math.hypot(sx,sy)||1;/* side rays give the ball its real thickness */for(const q of wide||t<.32?[0,.86,-.86]:[0]){const ox=-sy/sl*a.r*q,oy=sx/sl*a.r*q;P.world.rayCast(Vec(lx+ox,ly+oy),Vec(x+ox,y+oy),(f,p,nn,fr)=>{const o=ud(f);if(!o||o.t==='shot'||o.t==='deb'||o.t==='fence'||(o===u&&t<.4))return-1;if(fr<best){best=fr;hit={o,part:f.getUserData(),x:lx+sx*fr,y:ly+sy*fr}}return fr})}
          if(hit){hit.t=t;hit.v=Math.hypot(v.x,v.y);hit.vx=v.x;out.push(hit);if(cb)cb(hit.x,hit.y,t,true);return}lx=x;ly=y}if(cb)cb(x,y,t);if(y<0||Math.abs(x)>32){out.push({o:null,x,y,t,v:0});return}}out.push({o:null,x,y,t,v:0})};
    run(x,y,v,a,0,cb);return out}
  return Object.assign(P,{reset,ground,fence,block,unit,pivot,muzzle,shot,kill,explode,freeze,thaw,step,quiet,trace,hurtBlock})})();

/* ---------- battle maps ---------- */
const B=(m,x,y,w,h,o)=>Object.assign({m,x,y,w,h},o||{});
const LEVELS=[
 {name:'Tropical Fortress',wind:[2,-1,3,-3,1,4,-2,-4,3],unitP:-6.0,topP:0,unitE:6.35,
  isles:[{side:-1,edge:-3.4,top:3.8,seed:4,palms:[[-9.9,-3.1,7.6,.9],[-13.5,-2,6.5,-1]]},{side:1,edge:2.1,top:5.7,seed:9,palms:[[10.6,-2.9,6.3,-.7],[14.2,-1.5,7.4,1]]}],
  P:[B('white',-8.55,0,1.9,1.9,{vis:'door',d:2.7}),B('gold',-8.55,1.9,2.0,.5,{vis:'slabs',seg:3,d:2.8}),B('white',-8.55,2.4,1.7,.95,{vis:'pair'}),B('gold',-8.55,3.35,2.0,.8,{vis:'crenel',d:2.7}),
     B('white',-10.7,0,2.1,2.3,{vis:'banner',d:2.7}),B('gold',-10.7,2.3,2.2,.6,{vis:'slabs',seg:3,d:2.8}),B('white',-10.7,2.9,1.8,1.5,{vis:'pair'}),B('gold',-10.7,4.4,2.2,.95,{vis:'crenel',d:2.7,flag:'P',flagX:.35})],
  E:[B('wood',4.05,0,.95,2.6,{vis:'post'}),B('wood',6.75,0,.95,2.6,{vis:'post'}),B('wood',8.75,0,.95,2.6,{vis:'post'}),B('stone',5.4,0,1.35,1.05,{vis:'pair',d:1.7}),
     B('wood',6.35,2.6,6.1,.75,{vis:'beam',d:2.7,hp:1.7}),
     B('stone',4.45,3.35,2.1,1.75,{vis:'pair'}),B('stone',8.2,3.35,2.3,1.75,{vis:'pair'}),B('stone',6.3,3.35,1.3,.95,{d:2}),
     B('stone',4.85,5.1,2.85,.72,{vis:'slabs',seg:2}),B('stone',7.8,5.1,2.9,.72,{vis:'slabs',seg:2}),
     B('stone',4.7,5.82,1.6,1.35,{vis:'pair'}),B('stone',8.0,5.82,1.7,1.35,{vis:'pair'}),
     B('stone',6.35,7.17,5.3,.75,{vis:'slabs',seg:5,d:2.7,hp:1.3}),B('stone',4.08,7.92,.6,.36,{d:2.5}),B('stone',8.55,7.92,.72,.95,{d:2.5,flag:'E'})]},
 {name:'The Bridge',wind:[-3,4,-5,5,3,-4,6,-2,5],unitP:-3.6,topP:4.35,unitE:3.9,
  isles:[{side:-1,edge:-5.6,top:3.2,seed:14,stumps:[{x:-3.3,r:.85,top:1.0}],palms:[[-9.6,-2.9,8.2,1.1],[-12.6,-1.6,6.4,-.6]]},{side:1,edge:5.9,top:4.4,seed:19,stumps:[{x:3.3,r:.85,top:1.2}],palms:[[10.4,-2.8,6.6,-.9],[8.8,-3.6,8.0,.7]]}],
  P:[B('wood',-3.3,-2.2,.95,3.1,{vis:'post',hp:2.5}),B('wood',-3.3,.9,.95,2.9,{vis:'post',hp:2.5}),B('wood',-6.4,0,.95,3.8,{vis:'post'}),B('wood',-9.2,0,.95,3.8,{vis:'post'}),B('white',-7.8,0,1.6,1.6,{vis:'pair',d:2}),
     B('wood',-4.0,3.8,4.7,.55,{vis:'beam',d:2.9,hp:4.5}),B('wood',-8.0,3.8,3.2,.55,{vis:'beam',d:2.9}),
     B('white',-7.3,4.35,1.5,1.5,{vis:'pair'}),B('gold',-7.3,5.85,1.7,.7,{vis:'crenel'}),B('white',-8.85,4.35,1.4,2.2,{vis:'banner'}),B('gold',-8.85,6.55,1.7,.8,{vis:'crenel',flag:'P'}),B('gold',-1.88,4.35,.45,.32,{d:2.6})],
  E:[B('wood',3.3,-3.2,.95,3.0,{vis:'post',hp:2.5}),B('wood',3.3,-.2,.95,2.8,{vis:'post',hp:2.5}),B('wood',6.7,0,.95,2.6,{vis:'post'}),B('wood',9.3,0,.95,2.6,{vis:'post'}),B('barrel',8.0,0,.95,1.2),
     B('wood',4.2,2.6,4.9,.55,{vis:'beam',d:2.9,hp:4.5}),B('wood',8.2,2.6,3.1,.55,{vis:'beam',d:2.9}),
     B('stone',7.4,3.15,1.4,1.7,{vis:'pair'}),B('stone',9.1,3.15,1.4,1.7,{vis:'pair'}),B('stone',8.25,4.85,3.3,.6,{vis:'slabs',seg:3}),B('glass',8.25,3.15,.24,1.6,{d:2}),B('stone',7.3,5.45,.9,1.1,{}),B('stone',9.1,5.45,1.2,1.6,{vis:'crenel',flag:'E'}),B('stone',2.05,3.15,.5,.32,{d:2.6})]},
 {name:'The Golden Castle',wind:[3,-2,4,-4,2,-5,5,-3,1],unitP:-6.3,topP:1.7,unitE:6.9,
  isles:[{side:-1,edge:-3.9,top:3.4,seed:24,palms:[[-10.4,-3.2,8.4,1],[-13.6,-2,6.4,-1]]},{side:1,edge:1.5,top:4.6,seed:29,palms:[[11.4,-3,7.6,-.6],[14.4,-1.5,8.4,.8]]}],
  P:[B('stone',-5.0,0,1.5,1.2,{vis:'pair'}),B('stone',-7.5,0,1.7,1.2,{vis:'pair'}),B('wood',-6.25,1.2,4.5,.5,{vis:'beam',d:2.7,hp:1.8}),B('stone',-6.25,0,.7,.9,{d:1.6}),B('gold',-4.2,1.7,.5,.32,{d:2.6}),
     B('white',-9.6,0,1.9,2.4,{vis:'door',d:2.7}),B('gold',-9.6,2.4,2.1,.55,{vis:'slabs',seg:3,d:2.8}),B('white',-9.6,2.95,1.7,1.5,{vis:'banner'}),B('gold',-9.6,4.45,2.1,.9,{vis:'crenel',flag:'P'})],
  E:[B('white',2.95,0,1.2,1.7,{vis:'pair'}),B('gold',2.95,1.7,1.4,.45,{vis:'slabs',seg:2,d:2.7}),B('white',2.95,2.15,1.1,1.3,{vis:'pair'}),B('gold',2.95,3.45,1.4,.75,{vis:'crenel',d:2.7}),B('barrel',4.15,0,.85,1.1),
     B('white',5.35,0,1.25,2.4,{vis:'pair'}),B('white',9.0,0,1.35,2.4,{vis:'banner'}),B('wood',7.15,0,.9,2.4,{vis:'post'}),B('barrel',6.34,0,.68,1.0),B('barrel',7.97,0,.68,1.0),
     B('gold',7.2,2.4,5.1,.6,{vis:'slabs',seg:5,d:2.8,hp:1.2}),
     B('white',5.45,3.0,1.2,1.8,{vis:'pair'}),B('white',8.95,3.0,1.3,1.8,{vis:'pair'}),B('glass',6.6,3.0,.26,1.8,{d:2.1}),B('glass',7.7,3.0,.26,1.8,{d:2.1}),B('barrel',7.15,3.0,.7,.95),
     B('metal',7.2,4.8,4.7,.4,{d:2.7}),
     B('gold',7.1,5.2,4.9,.7,{vis:'slabs',seg:5,d:2.8,hp:1.2}),B('gold',4.9,5.9,.5,.32,{d:2.7}),B('white',9.15,5.9,.8,1.5,{d:2.6}),B('gold',9.15,7.4,1.1,.65,{vis:'crenel',flag:'E'})]}];
/* long-range maps: a wider view (span), islands about 60% further apart, optional neutral rocks in between */
LEVELS.push(
 {name:'Far Horizon',span:27.5,fence:13.1,wind:[4,-5,6,-3,7,-6,5,-7,3],unitP:-9.2,topP:0,unitE:10.0,unitTopE:4.9,
  isles:[{side:-1,edge:-6.5,top:3.6,seed:34,palms:[[-13.2,-3.0,7.8,.9],[-16.5,-2,6.6,-.8]]},{side:1,edge:6.7,top:4.6,seed:39,palms:[[14.2,-2.9,7.2,-.8],[17.4,-1.6,7.8,.9]]}],
  P:[B('white',-11.8,0,1.9,1.9,{vis:'door',d:2.7}),B('gold',-11.8,1.9,2.0,.5,{vis:'slabs',seg:3,d:2.8}),B('white',-11.8,2.4,1.7,1.5,{vis:'banner'}),B('gold',-11.8,3.9,2.0,.85,{vis:'crenel',d:2.7,flag:'P'}),B('white',-13.9,0,1.9,2.6,{vis:'pair'}),B('gold',-13.9,2.6,2.1,.85,{vis:'crenel',d:2.7})],
  E:[B('stone',8.5,0,1.3,2.6,{vis:'pair'}),B('wood',10.05,0,.9,2.6,{vis:'post'}),B('stone',11.6,0,1.3,2.6,{vis:'pair'}),B('wood',10.05,2.6,4.7,.6,{vis:'beam',d:2.7,hp:1.7}),
     B('stone',8.5,3.2,1.2,1.1,{vis:'pair'}),B('barrel',10.05,3.2,.8,1.05),B('stone',11.6,3.2,1.2,1.1,{vis:'pair'}),B('stone',10.05,4.3,4.8,.6,{vis:'slabs',seg:5,d:2.7,hp:1.3}),B('stone',7.95,4.9,.5,.32,{d:2.5}),B('stone',12.05,4.9,.7,1.2,{d:2.5,flag:'E'})]},
 {name:'The Lighthouse',span:27.5,fence:13.1,wind:[-3,5,-4,3,-6,6,-2,4,-5],unitP:-9.3,topP:0,unitE:9.7,unitTopE:3.5,
  isles:[{side:-1,edge:-6.6,top:4.4,seed:44,stumps:[{x:0,r:2.0,top:2.0,grass:true}],palms:[[-12.9,-3.0,7.4,1],[-16.2,-2,6.4,-.7]]},{side:1,edge:6.5,top:4.2,seed:49,palms:[[13.9,-2.9,7.8,-.9],[17,-1.6,6.6,.8]]}],
  N:[B('stone',0,0,2.5,1.4,{vis:'pair',at:2.0}),B('white',0,1.4,2.0,1.7,{vis:'door',d:2.2,at:2.0}),B('gold',0,3.1,2.05,.5,{vis:'slabs',seg:2,d:2.3,at:2.0}),B('white',0,3.6,1.75,1.8,{vis:'pair',d:2,at:2.0}),B('gold',0,5.4,1.9,.5,{vis:'slabs',seg:2,d:2.2,at:2.0}),B('white',0,5.9,1.5,1.4,{vis:'pair',d:1.8,at:2.0}),B('wood',0,7.3,2.1,.32,{d:2.3,at:2.0}),B('glass',0,7.62,1.2,1.15,{vis:'lamp',d:1.4,at:2.0,hp:3}),B('gold',0,8.77,1.6,.95,{vis:'roof',d:1.8,at:2.0})],
  P:[B('white',-11.9,0,1.9,2.1,{vis:'door',d:2.7}),B('gold',-11.9,2.1,2.0,.5,{vis:'slabs',seg:3,d:2.8}),B('white',-11.9,2.6,1.7,1.2,{vis:'pair'}),B('gold',-11.9,3.8,2.0,.85,{vis:'crenel',d:2.7,flag:'P'})],
  E:[B('wood',7.9,0,.9,2.3,{vis:'post',hp:1.3}),B('wood',9.8,0,.9,2.3,{vis:'post'}),B('wood',11.7,0,.9,2.3,{vis:'post'}),B('barrel',10.75,0,.75,1.05),B('stone',8.85,0,.85,.9,{d:1.7}),B('wood',9.8,2.3,4.9,.6,{vis:'beam',d:2.7,hp:1.8}),B('stone',9.8,2.9,4.7,.6,{vis:'slabs',seg:4,d:2.6}),B('stone',7.7,3.5,.45,.32,{d:2.5}),B('stone',11.75,3.5,.75,1.7,{d:2.5}),B('stone',11.75,5.2,.95,.65,{vis:'crenel',flag:'E'})]},
 {name:'Archipelago',span:27.5,fence:13.1,wind:[3,-4,5,-6,2,6,-5,4,-3],unitP:-9.3,topP:1.5,unitE:9.2,unitTopE:2.45,
  isles:[{side:-1,edge:-6.7,top:3.0,seed:54,stumps:[{x:-3.1,r:1.15,top:1.1,grass:true},{x:1.9,r:1.35,top:2.3,grass:true}],palms:[[-13,-3.0,8.2,1],[-16.4,-2,6.4,-.7]]},{side:1,edge:6.1,top:7.4,seed:59,palms:[[13.6,-2.9,6.4,-.8],[16.8,-1.6,7,.8]]}],
  N:[B('stone',-3.1,0,1.5,.9,{vis:'pair',at:1.1,d:2}),B('barrel',-3.1,.9,.85,1.1,{at:1.1}),
     B('wood',1.3,0,.6,2.6,{vis:'post',at:2.3,d:2}),B('wood',2.5,0,.6,2.6,{vis:'post',at:2.3,d:2}),B('wood',1.9,2.6,2.2,.4,{d:2.2,at:2.3}),B('stone',1.9,3.0,1.6,1.3,{vis:'pair',d:2,at:2.3}),B('barrel',1.9,4.3,.85,1.1,{at:2.3})],
  P:[B('stone',-10.6,0,1.4,1.0,{vis:'pair'}),B('stone',-8.0,0,1.4,1.0,{vis:'pair'}),B('wood',-9.3,1.0,4.3,.5,{vis:'beam',d:2.7,hp:1.8}),B('white',-12.55,0,1.8,2.5,{vis:'door',d:2.7}),B('gold',-12.55,2.5,2.0,.5,{vis:'slabs',seg:3,d:2.8}),B('white',-12.55,3.0,1.6,1.3,{vis:'banner'}),B('gold',-12.55,4.3,2.0,.85,{vis:'crenel',flag:'P'})],
  E:[B('wood',7.4,0,.9,1.9,{vis:'post',hp:1.3}),B('wood',9.3,0,.9,1.9,{vis:'post'}),B('stone',11.2,0,1.1,1.9,{vis:'pair'}),B('barrel',10.2,0,.7,1.0),B('wood',9.3,1.9,4.9,.55,{vis:'beam',d:2.7,hp:1.8}),B('stone',7.15,2.45,.45,.32,{d:2.5}),B('stone',11.35,2.45,.9,1.5,{d:2.5}),B('stone',11.35,3.95,1.1,.65,{vis:'crenel',flag:'E'})]});
LEVELS[0].unitTopE=7.92;LEVELS[1].unitTopE=3.15;LEVELS[2].unitTopE=5.9;
