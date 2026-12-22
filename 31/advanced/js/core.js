/* Island Wars - core: math, noise, storage, sound */
const {THREE,RoundedBoxGeometry,mergeGeometries,mergeVertices,planck}=LIB;
const IW={};
const TAU=Math.PI*2, clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
const pick=a=>a[Math.floor(Math.random()*a.length)];
const gauss=()=>{let s=0;for(let i=0;i<6;i++)s+=Math.random();return (s-3)/0.707};
const damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));
function seeded(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const hash2=(x,y,s=0)=>{let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(s|0,1274126177);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
/* periodic value noise / fbm / voronoi, so every texture tiles */
const mod=(a,n)=>((a%n)+n)%n;
function vnoise(x,y,per,s=0){const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
  const x0=mod(xi,per),x1=mod(xi+1,per),y0=mod(yi,per),y1=mod(yi+1,per);
  return lerp(lerp(hash2(x0,y0,s),hash2(x1,y0,s),u),lerp(hash2(x0,y1,s),hash2(x1,y1,s),u),v)}
function fbm(x,y,per,oct=4,s=0){let a=.5,r=0,n=0;for(let i=0;i<oct;i++){r+=a*vnoise(x,y,per,s+i*17);n+=a;x*=2;y*=2;per*=2;a*=.5}return r/n}
function voro(x,y,per,s=0){const xi=Math.floor(x),yi=Math.floor(y);let f1=9,f2=9,id=0;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const cx=mod(xi+i,per),cy=mod(yi+j,per);
    const px=xi+i+.15+.7*hash2(cx,cy,s),py=yi+j+.15+.7*hash2(cx,cy,s+5),d=Math.hypot(px-x,py-y);
    if(d<f1){f2=f1;f1=d;id=hash2(cx,cy,s+9)}else if(d<f2)f2=d}
  return[f1,f2,id]}
const store={get(k,d){try{const v=localStorage.getItem('islandwars.'+k);return v===null?d:JSON.parse(v)}catch(e){return d}},
  set(k,v){try{localStorage.setItem('islandwars.'+k,JSON.stringify(v))}catch(e){}}};

/* ---------- procedural sound ---------- */
const Snd=(()=>{
  let ac=null,master,sfx,amb,noiseBuf,muted=store.get('muted',false),last={},gullT=0;
  function init(){
    if(ac){if(ac.state==='suspended')ac.resume().catch(()=>{});return}
    try{ac=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}
    master=ac.createGain();master.gain.value=muted?0:.85;
    const comp=ac.createDynamicsCompressor();comp.threshold.value=-16;comp.ratio.value=5;master.connect(comp);comp.connect(ac.destination);
    sfx=ac.createGain();sfx.gain.value=.8;sfx.connect(master);amb=ac.createGain();amb.gain.value=.0;amb.connect(master);
    const n=ac.sampleRate*2;noiseBuf=ac.createBuffer(1,n,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
    /* surf: two slow swells of filtered noise */
    for(const[f,r,g]of[[420,.09,.09],[900,.063,.035]]){const s=ac.createBufferSource();s.buffer=noiseBuf;s.loop=true;const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=f;
      const gg=ac.createGain();gg.gain.value=g;const l=ac.createOscillator(),lg=ac.createGain();l.frequency.value=r;lg.gain.value=g*.7;l.connect(lg);lg.connect(gg.gain);l.start();s.connect(lp);lp.connect(gg);gg.connect(amb);s.start()}
    amb.gain.linearRampToValueAtTime(1,ac.currentTime+3)}
  const ok=(k,gap)=>{if(!ac||muted||ac.state!=='running')return false;const t=ac.currentTime;if(last[k]&&t-last[k]<gap)return false;last[k]=t;return true};
  function noise(t,dur,type,f0,f1,g,q=1,a=.003){const s=ac.createBufferSource();s.buffer=noiseBuf;s.loop=true;const f=ac.createBiquadFilter();f.type=type;f.Q.value=q;
    f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(Math.max(30,f1),t+dur);const e=ac.createGain();
    e.gain.setValueAtTime(.0001,t);e.gain.linearRampToValueAtTime(g,t+a);e.gain.exponentialRampToValueAtTime(.0001,t+dur);
    s.connect(f);f.connect(e);e.connect(sfx);s.start(t,Math.random());s.stop(t+dur+.05)}
  function tone(t,dur,type,f0,f1,g,a=.004){const o=ac.createOscillator(),e=ac.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
    e.gain.setValueAtTime(.0001,t);e.gain.linearRampToValueAtTime(g,t+a);e.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(e);e.connect(sfx);o.start(t);o.stop(t+dur+.05)}
  const mar=(t,f,g=.22)=>{tone(t,.5,'sine',f,f,g);tone(t,.12,'sine',f*4,f*4,g*.3)};
  const now=()=>ac.currentTime+.001;
  return{init,get muted(){return muted},
    toggle(){muted=!muted;store.set('muted',muted);if(ac)master.gain.setTargetAtTime(muted?0:.85,ac.currentTime,.03);return muted},
    suspend(on){if(ac)(on?ac.suspend():ac.resume()).catch(()=>{})},
    click(){if(ok('c',.03)){const t=now();tone(t,.07,'sine',900,620,.18);noise(t,.02,'highpass',3000,3000,.05)}},
    tick(p){if(ok('t',.045)){tone(now(),.04,'triangle',500+p*700,480+p*700,.06)}},
    fire(k){if(!ok('f',.05))return;const t=now(),b=k==='mega'?1.25:1;tone(t,.42*b,'sine',190/b,38,.95);noise(t,.3*b,'lowpass',2600,160,.75);noise(t,.07,'highpass',1800,900,.3);tone(t+.02,.5,'triangle',330,300,.05)},
    whoosh(){if(ok('w',.1))noise(now(),.9,'bandpass',500,1500,.13,2.5,.3)},
    split(){if(ok('sp',.05)){const t=now();[700,900,1150].forEach((f,i)=>tone(t+i*.035,.12,'triangle',f,f*1.2,.14))}},
    hit(m,v=1){const g=clamp(v,.12,1);if(!ok('h'+m,.05))return;const t=now();
      if(m==='wood'){tone(t,.13,'triangle',rnd(230,290),130,.42*g);noise(t,.07,'bandpass',900,500,.3*g,3)}
      else if(m==='glass'){for(let i=0;i<3;i++)tone(t+i*.012,.22,'sine',rnd(2200,4200),rnd(2000,3800),.06*g)}
      else if(m==='metal'){for(const f of[412,655,1130])tone(t,.55,'sine',f,f*.99,.12*g)}
      else{tone(t,.16,'sine',rnd(120,160),60,.5*g);noise(t,.1,'lowpass',1100,260,.38*g)}},
    crack(m){if(!ok('k'+m,.06))return;const t=now();
      if(m==='wood'){for(let i=0;i<4;i++)noise(t+i*rnd(.018,.035),.05,'bandpass',rnd(900,2200),500,.5,4);tone(t,.16,'square',180,70,.09)}
      else if(m==='glass'){noise(t,.25,'highpass',5200,3200,.28);for(let i=0;i<8;i++)tone(t+rnd(.22),.2,'sine',rnd(2400,6400),rnd(2200,6000),.05)}
      else{noise(t,.35,'lowpass',1600,180,.6);for(let i=0;i<4;i++)noise(t+rnd(.25),.07,'bandpass',rnd(300,800),240,.4,2)}},
    boom(s){if(!ok('b',.06))return;const t=now();tone(t,.5+s*.7,'sine',130,26,.9);noise(t,.45+s*.9,'lowpass',2200+s*900,70,.85);noise(t+.05,.9*s+.1,'bandpass',420,90,.3,.8)},
    ice(){if(ok('i',.1)){const t=now();noise(t,.8,'highpass',3500,7000,.16);for(let i=0;i<9;i++)tone(t+i*.045,.4,'sine',1500+i*280+rnd(120),1500+i*280,.055)}},
    splash(s=1){if(ok('s',.09)){const t=now();noise(t,.55+.4*s,'bandpass',1700,340,.5*clamp(s,.25,1),.7);noise(t+.12,.6,'highpass',2600,1400,.12*s);tone(t,.2,'sine',300,90,.22*s)}},
    bot(k,team){if(!ok('r'+k+team,.15))return;const t=now(),b=team==='P'?1:.72;const n={wow:[600,1300],ow:[900,320],yay:[620,820,1240],hmm:[420,390,470],no:[620,500,380,250],go:[520,780],zz:[1200,800,1100,600]}[k]||[600];
      n.forEach((f,i)=>tone(t+i*.09,.13,'square',f*b,f*b*1.08,.045))},
    pop(){if(ok('p',.05)){const t=now();tone(t,.1,'sine',500,1500,.3);[1050,1320,1580].forEach((f,i)=>mar(t+.08+i*.07,f,.14))}},
    win(){if(!ok('win',1))return;const t=now();[523,659,784,1047,784,1047,1319].forEach((f,i)=>{mar(t+i*.13,f,.26);if(i%2===0)mar(t+i*.13,f/2,.18)});[1047,1319,1568].forEach(f=>mar(t+1.05,f,.18))},
    lose(){if(!ok('lose',1))return;const t=now();[523,466,415,349].forEach((f,i)=>{mar(t+i*.24,f,.26);mar(t+i*.24,f*.6,.12)})},
    star(i){if(ok('st',.05))mar(now(),[784,988,1319][i]||784,.3)},
    ambient(dt){if(!ac||muted)return;gullT-=dt;if(gullT<0){gullT=rnd(7,16);if(ac.state==='running'){const t=now();for(let i=0;i<3;i++)tone(t+i*.24,.2,'sine',1500+rnd(200),1050,.014)}}}};
})();
