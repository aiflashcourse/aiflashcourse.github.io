/* Island Wars - art: procedural textures, materials and models */
const Art=(()=>{
  const C=h=>new THREE.Color(h);
  const mixc=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
  /* fn(u,v) -> [r,g,b,height] ; builds colour + normal map */
  function tex(N,strength,fn){
    const H=new Float32Array(N*N),cv=document.createElement('canvas');cv.width=cv.height=N;const cx=cv.getContext('2d'),im=cx.createImageData(N,N);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const c=fn(x/N,y/N),i=y*N+x;H[i]=c[3];im.data[i*4]=c[0];im.data[i*4+1]=c[1];im.data[i*4+2]=c[2];im.data[i*4+3]=255}
    cx.putImageData(im,0,0);
    const nv=document.createElement('canvas');nv.width=nv.height=N;const nx=nv.getContext('2d'),nm=nx.createImageData(N,N);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x,dx=(H[y*N+(x+1)%N]-H[y*N+(x+N-1)%N])*strength,dy=(H[((y+1)%N)*N+x]-H[((y+N-1)%N)*N+x])*strength,l=1/Math.hypot(dx,dy,1);
      nm.data[i*4]=(-dx*l*.5+.5)*255;nm.data[i*4+1]=(dy*l*.5+.5)*255;nm.data[i*4+2]=(l*.5+.5)*255;nm.data[i*4+3]=255}
    nx.putImageData(nm,0,0);
    const mk=(c,srgb)=>{const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t};
    return{map:mk(cv,true),normalMap:mk(nv,false)}}

  const stoneFn=(dmg)=>(u,v)=>{
    const wx=u*4+(fbm(u*6,v*6,6,3,3)-.5)*.9,wy=v*4+(fbm(u*6,v*6,6,3,8)-.5)*.9;
    const a=voro(wx,wy,4,dmg?41:2),e=a[1]-a[0],mask=smooth(.36,.5,fbm(u*5,v*5,5,2,21))+(dmg?1:0);
    let crack=(1-smooth(.0,dmg?.085:.05,e))*clamp(mask,0,1);
    if(dmg){const b=voro(wx*2,wy*2,8,77);crack=Math.max(crack,(1-smooth(0,.07,b[1]-b[0]))*.75)}
    const n=fbm(u*8,v*8,8,4,4),f=vnoise(u*64,v*64,64,6),pit=smooth(.74,.8,vnoise(u*26,v*26,26,9))*.35;
    let c=mixc([226,206,172],[250,238,214],n);c=mixc(c,[214,190,152],smooth(.62,.8,fbm(u*4,v*4,4,3,31))*.5);
    c=mixc(c,[134,104,72],crack*.85);const k=.96+f*.06-pit*.25;return[c[0]*k,c[1]*k,c[2]*k,n*.35+a[2]*.12-crack*.6-pit*.25+f*.04]};
  const woodFn=(dmg)=>(u,v)=>{
    const w=(fbm(u*4,v*2,4,3,1)-.5)*.35,s=fbm((u+w*.12)*22,v*2,22,3,2),g=vnoise((u+w*.1)*70,v*5,70,7);
    const kx=mod(u-.32,1)-.5,ky=mod(v-.4,1)-.5,k=Math.exp(-(kx*kx*260+ky*ky*90));
    let c=mixc([122,64,28],[186,112,54],s);c=mixc(c,[96,48,22],smooth(.66,.8,g)*.55+k*.7);
    let gap=0;if(dmg){const e=voro(u*9+(fbm(u*8,v*8,8,2,5)-.5),v*3,9,5);gap=1-smooth(0,.16,e[1]-e[0]);c=mixc(c,[58,28,12],gap*.85)}
    return[c[0],c[1],c[2],s*.5-g*.18-k*.2-gap*.7]};
  /* running-bond blocks: used by white and golden masonry */
  const brickFn=(lo,hi,mort,dmg)=>(u,v)=>{
    const R=4,CO=2,ry=v*R,row=Math.floor(ry),ux=u*CO+(row%2)*.5,co=Math.floor(ux),fx=ux-co,fy=ry-row;
    const dx=Math.min(fx,1-fx)/CO,dy=Math.min(fy,1-fy)/R,d=Math.min(dx,dy)*24+(fbm(u*10,v*10,10,2,3)-.5)*.3,m=smooth(.05,.75,d);
    const id=hash2(mod(co,CO),row,11),n=fbm(u*8,v*8,8,4,4);let c=mixc(lo,hi,clamp(n*.6+id*.5,0,1));c=mixc(mort,c,smooth(.02,.5,d));
    let k=0;if(dmg){const e=voro(u*5+(fbm(u*6,v*6,6,3,3)-.5),v*5,5,8);k=1-smooth(0,.08,e[1]-e[0]);c=mixc(c,mort.map(x=>x*.6),k*.8)}
    return[c[0],c[1],c[2],m*.9+n*.12-k*.5]};
  const rockFn=(u,v)=>{
    const wx=u*3+(fbm(u*5,v*5,5,3,3)-.5)*.8,wy=v*5+(fbm(u*5,v*5,5,3,8)-.5)*.8,a=voro(wx,wy,15,12),e=a[1]-a[0];
    const b=voro(wx*3,wy*2,30,18),crack=(1-smooth(0,.09,e)),fine=(1-smooth(0,.05,b[1]-b[0]))*smooth(.45,.6,fbm(u*6,v*6,6,2,40));
    const n=fbm(u*8,v*8,8,5,4),st=fbm(u*2,v*24,24,2,14);
    let c=mixc([196,164,120],[244,226,192],clamp(n*.75+a[2]*.4-.05,0,1));c=mixc(c,[176,140,98],smooth(.58,.75,st)*.4);c=mixc(c,[104,82,60],crack*.8+fine*.35);
    return[c[0],c[1],c[2],a[2]*.5+n*.45-crack*.75-fine*.3]};
  const grassFn=(u,v)=>{const n=fbm(u*8,v*8,8,4,2),b=vnoise(u*60,v*60,60,4);let c=mixc([62,128,30],[142,200,62],n*.8+b*.25);return[c[0],c[1],c[2],b*.5+n*.4]};
  const frostFn=(u,v)=>{const a=voro(u*5+(fbm(u*6,v*6,6,3,3)-.5)*1.2,v*5,5,3),e=a[1]-a[0],n=fbm(u*10,v*10,10,4,5);const l=1-smooth(0,.1,e);
    const c=mixc(mixc([120,196,238],[206,240,255],n),[255,255,255],l*.8);return[c[0],c[1],c[2],n*.4+l*.5]};
  const metalFn=(u,v)=>{const n=fbm(u*4,v*40,40,3,2),px=Math.min(mod(u*2,1),1-mod(u*2,1)),py=Math.min(mod(v*2,1),1-mod(v*2,1)),seam=1-smooth(.0,.04,Math.min(px,py));
    const rx=mod(u*2,1),ry=mod(v*2,1),q=(a)=>Math.min(Math.abs(a-.13),Math.abs(a-.87)),r=1-smooth(.03,.055,Math.hypot(q(rx),q(ry)));const k=.85+n*.25;return[104*k*(1-seam*.5)+r*30,112*k*(1-seam*.5)+r*30,124*k*(1-seam*.5)+r*30,r*.9-seam*.6+n*.08]};

  let M={},T={};
  function initMaterials(){
    const S=(t,o)=>new THREE.MeshStandardMaterial(Object.assign({map:t&&t.map,normalMap:t&&t.normalMap,roughness:.85,metalness:0},o));
    T.stone=tex(256,3.2,stoneFn(false));T.stoneD=tex(256,3.6,stoneFn(true));T.wood=tex(256,2.6,woodFn(false));T.woodD=tex(256,3,woodFn(true));
    const W=[[236,226,208],[255,250,240],[196,176,146]],G=[[232,150,12],[255,200,44],[176,104,8]];
    T.white=tex(256,2.4,brickFn(...W,false));T.whiteD=tex(256,3,brickFn(...W,true));T.gold=tex(256,2.4,brickFn(...G,false));T.goldD=tex(256,3,brickFn(...G,true));
    T.rock=tex(512,4.2,rockFn);T.grass=tex(128,2,grassFn);T.frost=tex(256,2.2,frostFn);T.metal=tex(256,2.4,metalFn);
    M.stone=S(T.stone);M.stoneD=S(T.stoneD);M.wood=S(T.wood,{roughness:.72});M.woodD=S(T.woodD,{roughness:.8});
    M.white=S(T.white,{roughness:.6});M.whiteD=S(T.whiteD,{roughness:.7});M.gold=S(T.gold,{roughness:.42,metalness:.12});M.goldD=S(T.goldD,{roughness:.5,metalness:.1});
    M.metal=S(T.metal,{roughness:.38,metalness:.75});M.metalD=S(T.metal,{roughness:.5,metalness:.6,color:0xb0a89c});
    M.glass=new THREE.MeshPhysicalMaterial({color:0x9fe6f5,roughness:.06,metalness:0,transparent:true,opacity:.42,clearcoat:1,envMapIntensity:1.6,side:THREE.DoubleSide});M.glassD=M.glass;
    M.frost=S(T.frost,{roughness:.18,metalness:.05,emissive:0x2a7fae,emissiveIntensity:.18});
    M.ice=new THREE.MeshPhysicalMaterial({color:0x7fd6ff,roughness:.08,transparent:true,opacity:.8,clearcoat:1,emissive:0x3fb4e6,emissiveIntensity:.22,flatShading:true});
    M.rock=S(T.rock,{vertexColors:true,roughness:.92});M.grass=S(T.grass,{vertexColors:true,roughness:.95});
    M.vc=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8});M.vc2=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62,side:THREE.DoubleSide});
    M.brass=S(null,{color:0xf2b23a,metalness:.72,roughness:.24});M.brassD=S(null,{color:0x9c6a1c,metalness:.85,roughness:.35});
    M.iron=S(null,{color:0x4a4a52,metalness:.8,roughness:.36});M.ironD=S(null,{color:0x2a2a30,metalness:.8,roughness:.4});
    M.cart=S(T.wood,{color:0xd8a878,roughness:.7});M.cartD=S(T.wood,{color:0x7c6256,roughness:.75});
    M.hole=new THREE.MeshBasicMaterial({color:0x0c0a08});M.bolt=S(null,{color:0xffbe2a,metalness:.7,roughness:.28});
    M.door=S(T.wood,{color:0x9a6a44});M.white0=S(null,{color:0xffffff,roughness:.6});
    M.barrel=S(null,{color:0xe0452e,roughness:.4,metalness:.15});M.barrelB=S(null,{color:0x3a3438,roughness:.35,metalness:.7});
    M.ballGold=S(T.stone,{map:null,color:0xffb524,metalness:.8,roughness:.22,emissive:0x8a5200,emissiveIntensity:.25});M.ballGold.normalScale=new THREE.Vector2(.18,.18);
    M.ballIron=S(null,{color:0x3b3b42,metalness:.75,roughness:.3});M.mega=S(null,{color:0x26262b,metalness:.5,roughness:.26});M.megaBand=M.bolt;
    M.fuse=S(null,{color:0xffd27a,emissive:0xff8a1c,emissiveIntensity:1.4});
    return M}

  /* world-scaled box projection so texture density is constant on any block */
  function boxUV(g,s,ox=0,oy=0,swap=false){const p=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(p.count*2);
    for(let i=0;i<p.count;i++){const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i));let a,b;
      if(az>=ax&&az>=ay){a=p.getX(i);b=p.getY(i)}else if(ax>=ay){a=p.getZ(i);b=p.getY(i)}else{a=p.getX(i);b=p.getZ(i)}
      if(swap){const t=a;a=b;b=t}uv[i*2]=a*s+ox;uv[i*2+1]=b*s+oy}
    g.setAttribute('uv',new THREE.BufferAttribute(uv,2));return g}
  const cache=new Map();
  const SC={stone:.3,wood:.42,white:.42,gold:.42,metal:.5,glass:.4};
  function rbox(w,h,d,mat,variant=0,r){const k=[w,h,d,mat,variant,r].map(x=>typeof x==='number'?x.toFixed(2):x).join('|');let g=cache.get(k);if(g)return g;
    const rr=r===undefined?Math.min(w,h,d)*(mat==='wood'?.09:mat==='glass'?.06:.13):r;g=new RoundedBoxGeometry(w,h,d,2,Math.min(rr,.17));
    boxUV(g,SC[mat]||.35,hash2(variant,3)*.9,hash2(variant,7)*.9,mat==='wood'&&w>h);g.shared=true;cache.set(k,g);return g}
  const at=(g,x,y,z)=>{g=g.clone();g.translate(x,y,z);return g};
  /* join parts that move together and share a material: far fewer draw calls */
  function compact(root){const gs=[];root.traverse(o=>gs.push(o));for(const g of gs){const by=new Map();for(const c of g.children)if(c.isMesh&&!c.isInstancedMesh&&!c.children.length&&!c.userData.solo){const k=c.material.uuid+c.castShadow;(by.get(k)||by.set(k,[]).get(k)).push(c)}
      for(const L of by.values()){if(L.length<2)continue;const m=L[0].material,need=['position','normal'].concat(m.map?['uv']:[],m.vertexColors?['color']:[]);const parts=L.map(c=>{c.updateMatrix();let q=c.geometry.index?c.geometry.toNonIndexed():c.geometry.clone();for(const a of Object.keys(q.attributes))if(!need.includes(a))q.deleteAttribute(a);q.applyMatrix4(c.matrix);return q});if(parts.some(q=>need.some(a=>!q.attributes[a])))continue;
        const o=new THREE.Mesh(mergeGeometries(parts),m);o.castShadow=L[0].castShadow;o.receiveShadow=true;parts.forEach(q=>q.dispose());L.forEach(c=>{g.remove(c);if(!c.geometry.shared)c.geometry.dispose()});g.add(o)}}return root}
  /* free everything a finished battle owned; shared geometry and materials stay */
  function free(root){root.traverse(o=>{if(o.geometry&&!o.geometry.shared)o.geometry.dispose();if(o.isInstancedMesh)o.dispose();const m=o.material;if(m&&!keepMat.has(m)&&m.userData.own){for(const k of['map','emissiveMap'])if(m[k])m[k].dispose();m.dispose()}});root.clear()}
  const keepMat=new Set();
  const mesh=(g,m,sh=true)=>{const o=new THREE.Mesh(g,m);o.castShadow=sh;o.receiveShadow=true;return o};
  function merged(k,f){let g=cache.get(k);if(!g){g=mergeGeometries(f().map(x=>{x=x.index?x.toNonIndexed():x;for(const a of Object.keys(x.attributes))if(!['position','normal','uv'].includes(a))x.deleteAttribute(a);return x}));g.shared=true;cache.set(k,g)}return g}

  /* visual for a structural block; physics stays a simple box */
  function block(b){
    const g=new THREE.Group(),{w,h,m}=b,d=b.d||2.5,v=b.variant,key=m+w.toFixed(2)+h.toFixed(2)+d.toFixed(2)+(b.vis||'')+v;let main;
    if(m==='barrel'){
      main=mesh(merged('barrel'+w+h,()=>{const pts=[];for(let i=0;i<=12;i++){const t=i/12;pts.push(new THREE.Vector2(w*.5*(.84+.16*Math.sin(t*Math.PI)),(t-.5)*h))}
        return[new THREE.LatheGeometry(pts,20),at(new THREE.CylinderGeometry(w*.42,w*.42,.03,20),0,h/2,0)]}),M.barrel);
      const ring=mesh(merged('barrelR'+w+h,()=>[-.3,.3].map(y=>{const t=new THREE.TorusGeometry(w*.49,.045,8,24);t.rotateX(Math.PI/2);t.translate(0,y*h,0);return t}).concat([at(new THREE.CylinderGeometry(.09,.09,.14,8),0,h/2+.05,0)])),M.barrelB);
      const mark=mesh(merged('barrelM',()=>{const t=new THREE.ConeGeometry(.17,.3,3);t.rotateY(Math.PI);t.scale(1,1,.25);t.translate(0,0,w*.5);return[t]}),M.bolt,false);
      const twin=[main,ring,mark];twin.forEach(x=>x.position.z=.55);g.add(...twin);twin.forEach(x=>{const c=x.clone();c.position.z=-.6;g.add(c)});g.userData.main=null;return g}
    if(b.vis==='post'){const pd=Math.min(.95,w);main=mesh(merged(key,()=>[-1,1].map(s=>at(rbox(w,h,pd,m,v+s),0,0,s*(d/2-pd/2)))),M[m]);
      g.add(mesh(merged(key+'cap',()=>[-1,1].map(s=>at(rbox(w*1.16,.22,pd*1.16,'stone',v),0,-h/2+.11,s*(d/2-pd/2)))),M.stone))}
    else if(b.vis==='crenel'){const n=Math.max(2,Math.round(w/1.05)),cw=w/n;main=mesh(merged(key,()=>{const a=[];const bh=h*.58;
        for(let i=0;i<n;i++)for(const z of[-1,1])a.push(at(rbox(cw*.985,bh,d/2*.985,m,v+i*3+z),-w/2+cw*(i+.5),-h/2+bh/2,z*d/4));
        for(let i=0;i<n;i++)if(b.mer?b.mer.includes(i):true)for(const z of[-1,1])a.push(at(rbox(cw*.62,h*.62,d*.24,m,v+i+9),-w/2+cw*(i+.5),h/2-h*.25,z*d*.38));return a}),M[m])}
    else if(b.vis==='slabs'){const n=b.seg||3,cw=w/n;main=mesh(merged(key,()=>{const a=[];for(let i=0;i<n;i++)for(const z of[-1,1])a.push(at(rbox(cw*.985,h*.99,d/2*.985,m,v+i*3+z),-w/2+cw*(i+.5),0,z*d/4));return a}),M[m])}
    else if(b.vis==='roof'){main=mesh(merged(key,()=>{const c=new THREE.ConeGeometry(w*.62,h,24);boxUV(c,.42);return[c]}),M[m]);const k=mesh(new THREE.SphereGeometry(.13,14,10),M.bolt);k.position.y=h/2+.05;g.add(k)}
    else if(b.vis==='pair'){main=mesh(merged(key,()=>[-1,1].map(z=>at(rbox(w*.985,h*.985,d/2*.985,m,v+z),0,0,z*d/4))),M[m])}
    else main=mesh(rbox(w*.988,h*.988,d*.988,m,v),M[m]);
    g.add(main);g.userData.main=main;g.userData.base=m;
    if(b.vis==='beam')g.add(mesh(merged(key+'b',()=>[-.42,0,.42].map(x=>{const s=new THREE.SphereGeometry(.15,12,8);s.scale(1,1,.6);s.translate(x*w,0,d/2);return s})),M.bolt,false));
    if(b.vis==='door'){const D=(b.d||2.5)/2;const arch=mesh(merged(key+'d',()=>{const a=[];for(let i=0;i<=8;i++){const t=i/8*Math.PI;const s=rbox(.26,.24,.24,'gold',i,.05).clone();s.rotateZ(t);s.translate(Math.cos(t)*.5,.12+Math.sin(t)*.5,D);a.push(s)}
        for(const x of[-.5,.5])for(let i=0;i<3;i++)a.push(at(rbox(.26,.32,.24,'gold',i+4,.05),x,-.1-i*.33,D));return a}),M.gold,false);
      const dr=mesh(merged(key+'dd',()=>{const c=new THREE.CylinderGeometry(.42,.42,.12,20,1,false,Math.PI/2,Math.PI);c.rotateX(-Math.PI/2);c.rotateZ(0);c.translate(0,.12,D);return[boxUV(c,.6),at(rbox(.84,1.02,.12,'wood',2,.02),0,-.36,D)]}),M.door,false);g.add(dr,arch)}
    if(b.vis==='lamp'){const l=mesh(new THREE.SphereGeometry(.3,18,14),M.fuse,false);g.add(l,mesh(merged(key+'lp',()=>[[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,z])=>at(rbox(.14,h,.14,'gold',1,.03),x*(w/2-.07),0,z*(d/2-.07)))),M.gold))}
    if(b.vis==='banner'){const s=new THREE.Shape();s.moveTo(-.34,.7);s.lineTo(.34,.7);s.lineTo(.34,-.55);s.lineTo(0,-.3);s.lineTo(-.34,-.55);const bg=new THREE.ShapeGeometry(s);bg.translate(0,0,(b.d||2.5)/2+.03);g.add(mesh(bg,bannerMat(b.team||'P'),false))}
    if(b.flag){const f=flag(b.flag);f.position.set(b.flagX||0,h/2,-.5);g.add(f);g.userData.flag=f}
    return g}
  const bm={};const bannerMat=t=>bm[t]||(bm[t]=new THREE.MeshStandardMaterial({color:t==='P'?0xffb51e:0x35343c,roughness:.8,side:THREE.DoubleSide}));

  /* cloth flag: vertex wave driven by the wind uniform */
  const windU={value:0},timeU={value:0};
  function flagMat(t){const m=new THREE.MeshStandardMaterial({color:t==='P'?0xffc022:0x34333c,roughness:.75,side:THREE.DoubleSide});
    m.onBeforeCompile=s=>{s.uniforms.uT=timeU;s.uniforms.uW=windU;s.vertexShader='uniform float uT;uniform float uW;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;float k=position.x;float sp=3.+abs(uW)*.9;float a=.06+.03*abs(uW)*.35;
      transformed.z+=sin(k*3.2-uT*sp)*a*k*1.6;transformed.y+=sin(k*2.3-uT*sp*.8)*a*k*.7-k*k*.05*max(0.,1.-abs(uW)*.3);
      transformed.x=k*(uW<0.?-1.:1.);`)};return m}
  const fm={};
  function flag(t){const g=new THREE.Group();const pole=mesh(new THREE.CylinderGeometry(.075,.09,2.5,10),M.cart);pole.position.y=1.25;const k=mesh(new THREE.SphereGeometry(.15,14,10),t==='P'?M.bolt:M.iron);k.position.y=2.55;
    const s=new THREE.Shape();s.moveTo(0,.45);s.lineTo(1.9,.4);s.lineTo(1.5,0);s.lineTo(1.9,-.42);s.lineTo(0,-.45);let pg=new THREE.PlaneGeometry(1.9,.92,16,4);
    const p=pg.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i)+.95,y=p.getY(i);p.setX(i,x-(x>1.4?(x-1.4)*(1-Math.abs(y)/.46)*.8:0))}
    const c=mesh(pg,fm[t]||(fm[t]=flagMat(t)));c.position.set(.05,1.95,0);g.add(pole,k,c);return g}

  /* ---------- robots ---------- */
  function robot(team){
    const P=team==='P',root=new THREE.Group(),phys=(c,o)=>new THREE.MeshPhysicalMaterial(Object.assign({color:c,metalness:.25,roughness:.3,clearcoat:.9,clearcoatRoughness:.12},o));
    const shell=phys(P?0xffc90f:0x454550,{metalness:.12,emissive:P?0xff9c00:0x000000,emissiveIntensity:.09}),shell2=phys(P?0xf5a300:0x2f2f38,{metalness:.15}),dark=phys(0x26252a,{metalness:.6,roughness:.35}),trim=phys(P?0xffd35a:0x5d5e6c,{metalness:.5}),glow=new THREE.MeshStandardMaterial({color:P?0xfff0b0:0x9ff4ff,emissive:P?0xffc93a:0x3fdcf2,emissiveIntensity:P?.7:1});
    const add=(par,g,m,x=0,y=0,z=0,sx=1,sy=1,sz=1)=>{const o=mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);par.add(o);return o};
    const hips=new THREE.Group();root.add(hips);
    /* legs */const legs=[-1,1].map(s=>{const l=new THREE.Group();l.position.set(s*.25,.34,0);add(l,new THREE.SphereGeometry(.12,14,10),dark);add(l,new THREE.CylinderGeometry(.09,.1,.2,12),dark,0,-.12,0);add(l,new RoundedBoxGeometry(.3,.18,.44,4,.085),shell2,0,-.25,.06);root.add(l);return l});
    /* body */const body=new THREE.Group();body.position.y=.72;hips.add(body);add(body,new THREE.SphereGeometry(.47,28,20),shell,0,0,0,1,1,.88);
    const belt=add(body,new THREE.TorusGeometry(.455,.045,10,36),trim,0,-.08,0,1,.88,1);belt.rotation.x=Math.PI/2;
    add(body,new THREE.CylinderGeometry(.15,.15,.06,20),dark,0,.1,.4).rotation.x=Math.PI/2-.1;add(body,new THREE.CylinderGeometry(.09,.09,.07,20),glow,0,.1,.415).rotation.x=Math.PI/2-.1;
    /* arms */const arms=[-1,1].map(s=>{const a=new THREE.Group();a.position.set(s*.45,.14,0);add(a,new THREE.SphereGeometry(.14,16,12),trim);add(a,new THREE.CapsuleGeometry(.075,.2,4,10),dark,s*.03,-.19,0);
      const f=new THREE.Group();f.position.set(s*.05,-.33,0);add(f,new THREE.SphereGeometry(.09,12,10),dark);add(f,new THREE.CapsuleGeometry(.095,.12,4,12),shell,0,-.13,0);add(f,new THREE.SphereGeometry(.125,14,10),dark,0,-.27,0);a.add(f);a.userData.f=f;body.add(a);return a});
    /* head */const neck=add(body,new THREE.CylinderGeometry(.2,.24,.18,18),dark,0,.46,0);const head=new THREE.Group();head.position.y=1.0;body.add(head);
    const sk=new THREE.Group();sk.scale.set(1.1,.93,.98);head.add(sk);add(sk,new THREE.SphereGeometry(.72,40,28),shell);
    const seam=add(sk,new THREE.TorusGeometry(.722,.014,6,48),shell2);seam.rotation.y=Math.PI/2;
    const cv=document.createElement('canvas');cv.width=288;cv.height=208;const ft=new THREE.CanvasTexture(cv);ft.colorSpace=THREE.SRGBColorSpace;ft.anisotropy=4;
    const a=1.02,t0=1.0,t1=2.02;
    const fm=new THREE.MeshPhysicalMaterial({map:ft,emissiveMap:ft,emissive:0xffffff,emissiveIntensity:.85,transparent:true,roughness:.12,clearcoat:1,clearcoatRoughness:.04});
    const scr=new THREE.Mesh(new THREE.SphereGeometry(.745,36,24,Math.PI/2-a,2*a,t0,t1-t0),fm);scr.rotation.y=0;sk.add(scr);
    for(const s of[-1,1]){const e=new THREE.Group();e.position.x=s*.76;e.rotation.z=Math.PI/2;add(e,new THREE.CylinderGeometry(.27,.31,.16,26),shell2);add(e,new THREE.CylinderGeometry(.21,.21,.22,26),trim);const r=add(e,new THREE.TorusGeometry(.2,.035,8,28),P?dark:glow,0,-s*.11,0);r.rotation.x=Math.PI/2;add(e,new THREE.CylinderGeometry(.11,.11,.26,20),dark);head.add(e)}
    const ant=new THREE.Group();ant.position.set(-.12,.64,0);head.add(ant);add(ant,new THREE.CylinderGeometry(.09,.13,.09,14),dark);add(ant,new THREE.CylinderGeometry(.03,.035,.34,8),dark,0,.2,0);add(ant,new THREE.SphereGeometry(.105,18,14),P?shell:shell2,0,.42,0);
    /* white flag for the comic defeat, swim ring for the comic splash */
    const wf=new THREE.Group();add(wf,new THREE.CylinderGeometry(.02,.02,.7,6),M.cart,0,.35,0);const c=add(wf,new THREE.PlaneGeometry(.5,.34,6,1),new THREE.MeshStandardMaterial({color:0xffffff,side:THREE.DoubleSide}),.26,.56,0);wf.position.set(.2,.6,0);wf.visible=false;head.add(wf);
    const ring=new THREE.Group();const seg=12;for(let i=0;i<seg;i++){const t=new THREE.TorusGeometry(.72,.24,14,6,TAU/seg);const o=mesh(t,new THREE.MeshStandardMaterial({color:i%2?0xffffff:(P?0xff7a4a:0x20c9d8),roughness:.35}));o.rotation.x=Math.PI/2;o.rotation.z=i/seg*TAU;ring.add(o)}ring.position.y=.62;ring.visible=false;root.add(ring);
    const R={team,root,hips,body,head,arms,legs,ant,wf,ring,cv,cx:cv.getContext('2d'),ft,key:''};compact(root);root.traverse(o=>{if(o.material&&!Object.values(M).includes(o.material))o.material.userData.own=true});drawFace(R,'idle',0,0,1);return R}
  function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
  function drawFace(R,mood,lx,ly,open,ph=0){
    lx=Math.round(lx*8)/8;ly=Math.round(ly*8)/8;open=Math.round(open*8)/8;ph=Math.floor(ph*8);const k=mood+lx+'|'+ly+'|'+open+(mood==='dizzy'||mood==='think'||mood==='scared'?ph:'');if(k===R.key)return;R.key=k;
    const c=R.cx,W=288,H=208,P=R.team==='P',col=P?'#ffe9a0':'#a6f6ff',gl=P?'#ffb21a':'#1fd3f0';c.clearRect(0,0,W,H);
    rr(c,4,4,W-8,H-8,72);c.fillStyle=P?'#d98a00':'#5b5c69';c.fill();rr(c,15,15,W-30,H-30,62);const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#1d1c22');g.addColorStop(1,'#08080b');c.fillStyle=g;c.fill();
    c.save();c.shadowColor=gl;c.shadowBlur=22;c.fillStyle=col;c.strokeStyle=col;c.lineCap='round';c.lineWidth=13;
    const ex=[92+lx*17,196+lx*17],ey=100+ly*14;
    ex.forEach((x,i)=>{const s=i?1:-1;c.beginPath();
      if(mood==='happy'||mood==='win'){c.arc(x,ey+14,23,Math.PI*1.08,Math.PI*1.92);c.stroke()}
      else if(mood==='dizzy'){for(let a=0;a<15;a+=.25){const r=a*1.9;c.lineTo(x+Math.cos(a+s*ph)*r,ey+Math.sin(a+s*ph)*r)}c.lineWidth=7;c.stroke()}
      else if(mood==='wow'){c.arc(x,ey-4,30,0,TAU);c.fill();c.shadowBlur=0;c.fillStyle='#111';c.beginPath();c.arc(x+lx*6,ey-4+ly*6,10,0,TAU);c.fill();c.fillStyle=col;c.shadowBlur=22}
      else if(mood==='scared'){const j=(ph%2)*4-2;rr(c,x-14+j,ey-16,28,32,14);c.fill();c.lineWidth=9;c.beginPath();c.moveTo(x-20,ey-40+(i?-6:8));c.lineTo(x+20,ey-40+(i?8:-6));c.stroke()}
      else if(mood==='focus'||mood==='evil'){const h=mood==='evil'?40:36;c.save();c.beginPath();c.moveTo(x-40,ey+(i?-22:-4));c.lineTo(x+40,ey+(i?-4:-22));c.lineTo(x+40,ey+60);c.lineTo(x-40,ey+60);c.clip();rr(c,x-20,ey-34,40,h+30,19);c.fill();c.restore()}
      else if(mood==='think'){rr(c,x-17,ey-44,34,42,16);c.fill()}
      else if(mood==='sad'){rr(c,x-17,ey-20,34,44,16);c.fill();c.lineWidth=8;c.beginPath();c.moveTo(x-22,ey-34+(i?-8:8));c.lineTo(x+22,ey-34+(i?8:-8));c.stroke()}
      else{const h=Math.max(8,64*open);rr(c,x-19,ey-h/2,38,h,Math.min(19,h/2));c.fill()}});
    c.lineWidth=8;c.beginPath();const mx=144+lx*14,my=154+ly*8;
    if(mood==='happy'||mood==='win'){c.arc(mx,my-8,18,.15*Math.PI,.85*Math.PI);c.stroke()}
    else if(mood==='wow'){c.arc(mx,my+4,10,0,TAU);c.fill()}
    else if(mood==='scared'){for(let i=0;i<=8;i++)c.lineTo(mx-24+i*6,my+(i%2?5:-5));c.stroke()}
    else if(mood==='evil'){c.moveTo(mx-18,my);c.quadraticCurveTo(mx+4,my+12,mx+24,my-10);c.stroke()}
    else if(mood==='sad'||mood==='dizzy'){c.arc(mx,my+12,15,1.2*Math.PI,1.8*Math.PI);c.stroke()}
    else if(mood==='think'){for(let i=0;i<3;i++){c.globalAlpha=(ph%4)>i?1:.25;c.beginPath();c.arc(mx-24+i*24,my,7,0,TAU);c.fill()}}
    c.restore();c.globalAlpha=1;const s=c.createLinearGradient(0,16,0,96);s.addColorStop(0,'rgba(255,255,255,.26)');s.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=s;c.beginPath();c.ellipse(116,46,78,22,-.08,0,TAU);c.fill();
    R.ft.needsUpdate=true}

  /* ---------- cannon ---------- */
  function cannon(team){const P=team==='P',g=new THREE.Group(),bm=P?M.brass:M.iron,bd=P?M.brassD:M.ironD,wd=P?M.cart:M.cartD;
    const L=(pts)=>new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[0],p[1])),30);
    const barrel=new THREE.Group(),inner=new THREE.Group();barrel.add(inner);inner.rotation.z=-Math.PI/2;
    inner.add(mesh(L([[.001,-.62],[.13,-.6],[.16,-.52],[.1,-.46],[.36,-.42],[.41,-.3],[.4,.0],[.35,.5],[.32,.95],[.33,1.1],[.42,1.16],[.45,1.26],[.44,1.38],[.38,1.42],[.27,1.4],[.25,1.1],[.25,.9]]),bm));
    const hole=new THREE.Mesh(new THREE.CircleGeometry(.262,24),M.hole);hole.rotation.x=-Math.PI/2;hole.position.y=1.3;inner.add(hole);
    for(const[y,r]of[[-.3,.42],[.12,.4],[.62,.36]]){const t=mesh(new THREE.TorusGeometry(r,.05,10,30),bd);t.rotation.x=Math.PI/2;t.position.y=y;inner.add(t)}
    g.add(barrel);
    const wheel=()=>{const w=new THREE.Group(),r=.46;w.add(mesh(new THREE.TorusGeometry(r,.075,10,30),wd));w.add(mesh(new THREE.TorusGeometry(r+.055,.035,8,30),bd));for(let i=0;i<8;i++){const s=mesh(new THREE.BoxGeometry(.07,r*1.9/2,.06),wd);s.position.set(Math.cos(i/8*TAU)*r/2,Math.sin(i/8*TAU)*r/2,0);s.rotation.z=i/8*TAU+Math.PI/2;w.add(s)}
      const h=mesh(new THREE.CylinderGeometry(.13,.13,.2,16),bm);h.rotation.x=Math.PI/2;w.add(h);return w};
    const w1=wheel(),w2=wheel();w1.position.set(.08,-.42,.5);w2.position.set(.08,-.42,-.5);g.add(w1,w2);
    for(const z of[-.36,.36]){const c=mesh(rbox(1.35,.3,.12,'wood',3,.05),wd);c.position.set(-.18,-.42,z);c.rotation.z=.2;g.add(c)}
    const ax=mesh(new THREE.CylinderGeometry(.07,.07,1.1,10),bd);ax.rotation.x=Math.PI/2;ax.position.set(.08,-.42,0);g.add(ax);
    compact(g);return{g,barrel,inner,wheels:[w1,w2]}}

  /* ---------- projectiles ---------- */
  function shot(kind){const g=new THREE.Group();
    if(kind==='ice'){const i=mesh(new THREE.IcosahedronGeometry(.46,1),M.ice);const s=mesh(new THREE.IcosahedronGeometry(.27,0),M.frost);g.add(s,i);for(let k=0;k<7;k++){const c=mesh(new THREE.ConeGeometry(.09,.32,5),M.ice);const d=new THREE.Vector3(Math.sin(k*2.4),Math.cos(k*1.7),Math.sin(k*4.1+1)).normalize();c.position.copy(d).multiplyScalar(.5);c.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d);g.add(c)}}
    else if(kind==='mega'){g.add(mesh(new THREE.SphereGeometry(.6,30,22),M.mega));for(const r of[0,Math.PI/2]){const b=mesh(new THREE.TorusGeometry(.6,.055,10,40),M.megaBand);b.rotation.y=r;g.add(b)}const c=mesh(new THREE.CylinderGeometry(.17,.2,.18,16),M.bolt);c.position.y=.64;g.add(c);const f=mesh(new THREE.CapsuleGeometry(.045,.16,4,8),M.cart);f.position.set(.03,.82,0);f.rotation.z=-.3;const s=mesh(new THREE.SphereGeometry(.09,10,8),M.fuse);s.position.set(.08,.96,0);g.add(f,s)}
    else if(kind==='triple'){for(let k=0;k<3;k++){const a=k/3*TAU+Math.PI/2;const b=mesh(new THREE.SphereGeometry(.3,24,18),M.ballIron);b.position.set(Math.cos(a)*.31,Math.sin(a)*.31,0);g.add(b)}const r=mesh(new THREE.TorusGeometry(.4,.045,8,28),M.bolt);g.add(r)}
    else if(kind==='mini')g.add(mesh(new THREE.SphereGeometry(.3,22,16),M.ballIron));
    else g.add(mesh(new THREE.SphereGeometry(.4,32,24),M.ballGold));
    return g}

  /* ---------- plants ---------- */
  const vcol=(g,f)=>{const p=g.attributes.position,c=new Float32Array(p.count*3),k=new THREE.Color();for(let i=0;i<p.count;i++){f(k,p.getX(i),p.getY(i),p.getZ(i),i);c[i*3]=k.r;c[i*3+1]=k.g;c[i*3+2]=k.b}g.setAttribute('color',new THREE.BufferAttribute(c,3));return g};
  let frondG;
  function frond(){if(frondG)return frondG;const L=3.5,N=22,pos=[],col=[],idx=[];const g=C(0x4f9a22),g2=C(0xa9d84a),k=new THREE.Color();
    const rib=t=>new THREE.Vector3(L*(t-.12*t*t),1.0*Math.sin(t*1.9)-1.9*t*t*t-.25*t*t,0);
    const quad=(a,b,c,d,t)=>{const i=pos.length/3;for(const[v,q]of[[a,0],[b,0],[c,1],[d,1]]){pos.push(v.x,v.y,v.z);k.copy(g).lerp(g2,clamp(q*.75+t*.3,0,1));col.push(k.r,k.g,k.b)}idx.push(i,i+1,i+2,i,i+2,i+3)};
    for(let i=0;i<N;i++){const t=(i+.4)/N,t2=(i+1.5)/N,a=rib(t),b=rib(Math.min(1,t2)),w=1.02*Math.pow(Math.sin(Math.PI*clamp(t*.86+.12,0,1)),.7);
      for(const s of[-1,1]){const tip=a.clone().add(new THREE.Vector3(.5*w+.12,-.42*w-.1*Math.random(),s*w)),tip2=tip.clone().add(new THREE.Vector3(.06,.0,-s*.05));quad(a,b,tip2,tip,t)}}
    frondG=new THREE.BufferGeometry();frondG.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));frondG.setAttribute('color',new THREE.Float32BufferAttribute(col,3));frondG.setIndex(idx);frondG.computeVertexNormals();frondG.shared=true;
    const n=frondG.attributes.normal;for(let i=0;i<n.count;i++)if(n.getY(i)<0)n.setXYZ(i,-n.getX(i),-n.getY(i),-n.getZ(i));return frondG}
  function palm(h,lean,seed){const r=seeded(seed),g=new THREE.Group(),seg=15,parts=[];
    const c=new THREE.QuadraticBezierCurve3(new THREE.Vector3(0,0,0),new THREE.Vector3(lean*.12,h*.55,0),new THREE.Vector3(lean,h,0));
    for(let i=0;i<seg;i++){const a=c.getPoint(i/seg),b=c.getPoint((i+1)/seg),d=b.clone().sub(a),t=i/seg,rad=lerp(.36,.2,Math.pow(t,.6))+(i===0?.1:0),q=new THREE.CylinderGeometry(rad*1.14,rad*.88,d.length()*1.06,12,2);
      vcol(q,(k,x,y)=>k.set(0x9a6a40).lerp(C(0xd0a068),clamp(y/d.length()+.5,0,1)).multiplyScalar(.88+r()*.16));
      q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize()));const m=a.add(b).multiplyScalar(.5);q.translate(m.x,m.y,m.z);parts.push(q)}
    g.add(mesh(mergeGeometries(parts),M.vc));const crown=new THREE.Group();crown.position.set(lean,h,0);g.add(crown);const fr=[];
    for(let i=0;i<13;i++){const f=mesh(frond(),M.vc2);const s=(i<8?1:.78)*(.88+r()*.2);f.scale.setScalar(s);f.rotation.order='YZX';f.rotation.y=i*2.4+r()*.3;f.rotation.z=i<8?-.12+r()*.2:.45+r()*.25;f.userData={z:f.rotation.z,p:r()*6};crown.add(f);fr.push(f)}
    for(let i=0;i<4;i++){const n=mesh(new THREE.SphereGeometry(.27,16,12),M.coco||(M.coco=new THREE.MeshStandardMaterial({color:0xb07a2c,roughness:.55})));n.position.set(Math.cos(i*1.7)*.33,-.28,Math.sin(i*1.7)*.33+.1);crown.add(n)}
    g.userData={crown,fr};return g}
  /* one tuft = several bent blades, instanced by the thousand */
  function tuft(n,h,w,spread,seed,c0,c1){const r=seeded(seed),pos=[],col=[],nor=[],idx=[],A=C(c0),B=C(c1),k=new THREE.Color();
    for(let i=0;i<n;i++){const a=r()*TAU,l=h*(.65+r()*.5),o=spread*r(),bx=Math.cos(a),bz=Math.sin(a),s=pos.length/3,px=-bz*w/2,pz=bx*w/2;
      [[0,1],[.45,.85],[.8,.5],[1,0]].forEach(([t,q])=>{const out=o*.35+spread*t*t*1.1,y=l*(t-.22*t*t*spread/h);for(const sd of q?[-1,1]:[0]){pos.push(bx*out+px*q*sd,y,bz*out+pz*q*sd);nor.push(bx*.35,.9,bz*.35+.25);k.copy(A).lerp(B,t);col.push(k.r,k.g,k.b)}});
      idx.push(s,s+1,s+2,s+1,s+3,s+2,s+2,s+3,s+4,s+3,s+5,s+4,s+4,s+5,s+6)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);return g}
  function flower(){const P=[],W=C(0xffffff),Y=C(0xffc22a);for(let i=0;i<6;i++){const p=new THREE.SphereGeometry(.12,8,6);p.scale(1,.35,.62);p.translate(.14,0,0);p.rotateY(i/6*TAU);P.push(vcol(p,k=>k.copy(W)))}const c=new THREE.SphereGeometry(.085,8,6);c.translate(0,.03,0);P.push(vcol(c,k=>k.copy(Y)));const g=mergeGeometries(P);g.rotateX(.75);return g}
  function crab(){const g=new THREE.Group(),m=new THREE.MeshStandardMaterial({color:0xff6a42,roughness:.4}),e=new THREE.MeshStandardMaterial({color:0x161616,roughness:.2});const b=mesh(new THREE.SphereGeometry(.22,16,12),m);b.scale.set(1.25,.7,.9);b.position.y=.2;g.add(b);g.userData.legs=[];
    for(const s of[-1,1]){const c=mesh(new THREE.SphereGeometry(.1,10,8),m);c.position.set(s*.36,.28,.14);c.scale.set(1,.8,.7);g.add(c);const st=mesh(new THREE.SphereGeometry(.05,8,6),e);st.position.set(s*.09,.38,.12);g.add(st);for(let i=0;i<3;i++){const l=mesh(new THREE.CapsuleGeometry(.022,.16,3,6),m);l.position.set(s*(.27+.02*i),.1,-.1+i*.1);l.rotation.z=s*.9;g.add(l);g.userData.legs.push(l)}}return g}
  function dolphin(){const g=new THREE.Group(),pts=[];for(let i=0;i<=14;i++){const t=i/14;pts.push(new THREE.Vector2(.36*Math.pow(Math.sin(Math.PI*Math.pow(t,.72)),.8)+.02,(t-.5)*2.6))}const b=new THREE.LatheGeometry(pts,16);b.rotateZ(Math.PI/2);const p=b.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i);p.setY(i,p.getY(i)-x*x*.13)}b.computeVertexNormals();
    vcol(b,(k,x,y)=>k.set(y<-.12-x*x*.13?0xe6f2f6:0x4f8fb4));g.add(mesh(b,M.vc));const m=new THREE.MeshStandardMaterial({color:0x4583a8,roughness:.4});const f=mesh(new THREE.ConeGeometry(.16,.42,4),m);f.scale.z=.3;f.position.set(.05,.45,0);f.rotation.z=-.5+Math.PI*.0;g.add(f);const t=mesh(new THREE.ConeGeometry(.3,.4,4),m);t.scale.z=1.6;t.scale.x=.3;t.rotation.z=1.9;t.position.set(1.35,-.28,0);g.add(t);return g}
  function balloon(){const g=new THREE.Group();const s=new THREE.SphereGeometry(.85,28,20);s.scale(1,1.12,1);const a=C(0xffffff),b=C(0xff5d5d);vcol(s,(k,x,y,z)=>k.copy(Math.floor((Math.atan2(z,x)/TAU+1)*8)%2?a:b));g.add(mesh(s,M.vc));
    for(const x of[-.28,.28]){const r=mesh(new THREE.CylinderGeometry(.015,.015,.75,5),M.cart);r.position.set(x,-1.2,0);r.rotation.z=x*-.5;g.add(r)}const c=mesh(rbox(.72,.56,.6,'wood',5),M.wood);c.position.y=-1.75;g.add(c);
    const hs=new THREE.Shape();hs.moveTo(0,-.2);hs.bezierCurveTo(-.36,.08,-.2,.3,0,.12);hs.bezierCurveTo(.2,.3,.36,.08,0,-.2);const h=mesh(new THREE.ExtrudeGeometry(hs,{depth:.07,bevelSize:.03,bevelThickness:.03,bevelSegments:2}),new THREE.MeshStandardMaterial({color:0xff3b3b,roughness:.3}));h.position.set(0,-1.76,.31);g.add(h);return g}
  return{compact,free,M,T,tex,initMaterials,block,rbox,boxUV,mesh,robot,drawFace,cannon,shot,palm,tuft,flower,vcol,crab,dolphin,balloon,windU,timeU,C,SC}
})();
