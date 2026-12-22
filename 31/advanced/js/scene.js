/* Island Wars - scene: renderer, sky, sea, islands, particles, camera */
const World3=(()=>{
  const M=Art.M,V=(x,y,z)=>new THREE.Vector3(x,y,z);
  let renderer,scene,camera,sun,env={},levelGroup,canvas;
  const S={quality:1,dpr:1,W:1,H:1,time:0,span:20.6,sk:1};
  const cam={x:0,y:7.3,d:52,gx:0,gy:7.3,gz:1,z:1,shake:0,base:52,baseY:7.3,k:3,roll:0};
  const seaU={uT:{value:0},uN:{value:null},uIA:{value:new THREE.Vector4()},uIB:{value:new THREE.Vector4()},uIC:{value:[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()]},uSun:{value:V(-.42,.62,.5).normalize()}};

  function init(cv){canvas=cv;
    renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true,powerPreference:'high-performance'});
    renderer.toneMapping=THREE.NeutralToneMapping;renderer.toneMappingExposure=1.08;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
    scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(38,1,2,1600);Art.initMaterials();
    /* image-based light from a painted sky */
    const es=new THREE.Scene(),sg=new THREE.SphereGeometry(50,32,24);Art.vcol(sg,(k,x,y)=>{const t=y/50;if(t>0)k.set(0xcdeeff).lerp(Art.C(0x3f9df0),Math.pow(t,.6)).multiplyScalar(1.05);else k.set(0xf2ead6).lerp(Art.C(0xc9b58c),-t).multiplyScalar(.8)});
    es.add(new THREE.Mesh(sg,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide})));
    const bx=(x,y,z,s,i)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(s,16,12),new THREE.MeshBasicMaterial({color:new THREE.Color(1,.95,.82).multiplyScalar(i)}));m.position.set(x,y,z);es.add(m)};bx(-20,28,22,6,16);bx(24,22,24,7,3);bx(0,38,0,8,3);
    const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(es,.03).texture;scene.environmentIntensity=.72;pm.dispose();
    scene.add(new THREE.HemisphereLight(0xd8f0ff,0xb5a27a,.55));
    sun=new THREE.DirectionalLight(0xffefcf,3.1);sun.position.set(-15,30,25);sun.target.position.set(0,5,0);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
    Object.assign(sun.shadow.camera,{left:-18,right:18,top:15,bottom:-13,near:5,far:75});sun.shadow.bias=-.0006;sun.shadow.normalBias=.045;sun.shadow.radius=4;scene.add(sun,sun.target);
    const fill=new THREE.DirectionalLight(0xbfe6ff,.5);fill.position.set(18,8,22);scene.add(fill);
    sky();sea();clouds();farIsles();gulls();particles();
    levelGroup=new THREE.Group();scene.add(levelGroup)}

  function sky(){
    const m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec3 d;void main(){vec3 n=normalize(d);float e=max(n.y,0.);vec3 hz=vec3(.42,.80,1.),mid=vec3(.075,.42,.92),top=vec3(.012,.19,.72);
      vec3 c=mix(hz,mid,smoothstep(0.,.17,e));c=mix(c,top,smoothstep(.13,.46,e));float s=max(dot(n,normalize(vec3(-.158,.222,-1.))),0.);c+=vec3(1.,.86,.55)*(pow(s,140.)*.16+pow(s,22.)*.05);gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`});
    const o=new THREE.Mesh(new THREE.SphereGeometry(1000,32,24),m);o.renderOrder=-10;o.frustumCulled=false;scene.add(o);env.sky=o;
    /* sun: soft disc with gentle rays */
    const N=512,c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d');x.translate(N/2,N/2);let g=x.createRadialGradient(0,0,0,0,0,N/2);
    g.addColorStop(0,'rgba(255,255,248,1)');g.addColorStop(.09,'rgba(255,250,215,1)');g.addColorStop(.15,'rgba(255,232,150,.5)');g.addColorStop(.36,'rgba(255,214,120,.13)');g.addColorStop(1,'rgba(255,220,140,0)');x.fillStyle=g;x.fillRect(-N/2,-N/2,N,N);
    const r=seeded(5);for(let i=0;i<34;i++){const a=i/34*TAU+r()*.1,l=N*(.24+r()*.24),w=.012+r()*.022;const rg=x.createRadialGradient(0,0,20,0,0,l);rg.addColorStop(0,'rgba(255,240,180,.26)');rg.addColorStop(1,'rgba(255,240,190,0)');x.fillStyle=rg;x.beginPath();x.moveTo(0,0);x.lineTo(Math.cos(a-w)*l,Math.sin(a-w)*l);x.lineTo(Math.cos(a+w)*l,Math.sin(a+w)*l);x.fill()}
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Mesh(new THREE.PlaneGeometry(104,104),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,fog:false}));s.position.set(-58,92,-350);s.renderOrder=-9;scene.add(s);env.sun=s}

  function sea(){
    /* tiling noise: r = height, g = ridged foam, ba = slope */
    const N=256,h=new Float32Array(N*N),d=new Uint8Array(N*N*4);for(let y=0;y<N;y++)for(let x=0;x<N;x++)h[y*N+x]=fbm(x/N*6,y/N*6,6,5,3);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x,a=voro(x/N*7+(fbm(x/N*8,y/N*8,8,3,50)-.5)*1.7,y/N*7+(fbm(x/N*8,y/N*8,8,3,60)-.5)*1.7,7,9);
      d[i*4]=h[i]*255;d[i*4+1]=(1-smooth(0,.16,a[1]-a[0]))*255;d[i*4+2]=clamp((h[y*N+(x+1)%N]-h[y*N+(x+N-1)%N])*9+.5,0,1)*255;d[i*4+3]=clamp((h[((y+1)%N)*N+x]-h[((y+N-1)%N)*N+x])*9+.5,0,1)*255}
    const t=new THREE.DataTexture(d,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;seaU.uN.value=t;
    const nx=96,nz=200,pos=[],idx=[];for(let j=0;j<=nz;j++){const q=j/nz,z=74-(q<.72?q/.72*90:90+Math.pow((q-.72)/.28,3)*860),w=70+Math.max(0,(20-z))*1.7;for(let i=0;i<=nx;i++)pos.push((i/nx-.5)*w,0,z)}
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,e=c+1;idx.push(a,b,c,b,e,c)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);
    const m=new THREE.ShaderMaterial({uniforms:seaU,vertexShader:`uniform float uT;varying vec3 vP;varying float vH;varying float vCrest;varying float vSl;
      void main(){vec3 p=position;float f=1.-smoothstep(20.,90.,-p.z);float near=smoothstep(4.,16.,p.z);
        float a=sin(p.x*.17+p.z*.42+uT*.85),b=sin(-p.x*.23+p.z*.31+uT*.7+1.3),c=sin(p.x*.55+p.z*.8+uT*1.5);
        float ph=p.z*.62+sin(p.x*.16+uT*.2)*1.25+sin(p.x*.37-uT*.13)*.35-uT*.7;float big=pow(.5+.5*sin(ph),2.6);vSl=cos(ph)*near;
        float y=(a*.11+b*.1+c*.045)*f+big*near*1.25*(.62+.38*sin(p.x*.21-uT*.33+p.z*.05));vCrest=big*near;p.z+=big*near*.75;
        p.y+=y;vH=y;vP=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader:`precision highp float;uniform float uT;uniform sampler2D uN;uniform vec4 uIA;uniform vec4 uIB;uniform vec3 uIC[4];uniform vec3 uSun;varying vec3 vP;varying float vH;varying float vCrest;varying float vSl;
      float sd(vec2 p,vec4 b){vec2 q=abs(p-b.xy)-b.zw+vec2(2.6);return length(max(q,0.))+min(max(q.x,q.y),0.)-2.6;}
      void main(){vec2 p=vP.xz;float far=smoothstep(8.,-140.,vP.z);
        vec4 n1=texture2D(uN,p*vec2(.045,.085)+vec2(.012,.02)*uT),n2=texture2D(uN,p*vec2(.11,.2)+vec2(-.022,.03)*uT),n3=texture2D(uN,p*vec2(.013,.03)+vec2(.004,-.006)*uT);
        vec2 sl=(n1.ba-.5)*1.5+(n2.ba-.5)*1.1+(n3.ba-.5)*1.1;sl*=mix(1.,.45,far);vec3 N=normalize(vec3(-sl.x*.95,1.,-sl.y*1.25-vH*.12));
        vec3 E=normalize(cameraPosition-vP);float fr=.02+.34*pow(1.-max(dot(N,E),0.),3.6);
        vec3 shallow=vec3(.008,.50,.50),mid=vec3(.003,.27,.42),deep=vec3(.004,.13,.42);
        float s=min(sd(p,uIA),sd(p,uIB));for(int i=0;i<4;i++)s=min(s,length(p-uIC[i].xy)-uIC[i].z);
        vec3 c=mix(mid,deep,smoothstep(-2.,-75.,vP.z));c=mix(c,shallow,exp(-max(s,0.)*.32)*.85);c=mix(c,shallow,smoothstep(6.,26.,vP.z)*.55);
        float lift=smoothstep(-.2,.9,vH)+n1.r*.5-.25;c=mix(c,vec3(.03,.66,.62),clamp(lift*.42,0.,.6)*(1.-far));c*=.70+.60*n1.r+.34*(n2.r-.5);c*=1.-.30*max(vSl,0.);c=mix(c,vec3(.02,.72,.66),clamp(vCrest*.5+max(-vSl,0.)*.12,0.,.6));
        vec3 R=reflect(-E,N);vec3 skyc=mix(vec3(.22,.66,.88),vec3(.04,.36,.80),smoothstep(.0,.5,R.y));c=mix(c,skyc,fr);
        float sp=pow(max(dot(N,normalize(E+uSun)),0.),150.);c+=vec3(1.,.95,.8)*sp*.85*(1.-far*.6);float gl=smoothstep(.985,1.,dot(N,normalize(vec3(-.06,1.,.10))))*smoothstep(.55,.75,n2.r);c+=gl*.22*(1.-far);
        float lace=max(n1.g*.9,n2.g*.75);
        float w1=sin(s*2.1-uT*1.5+n1.r*7.)*.5+.5;float shore=smoothstep(2.1,.2,s+(n1.r-.5)*2.6)*(.7+.6*lace)+smoothstep(4.6,.8,s)*w1*lace*.95;
        float crest=smoothstep(.70,.98,vCrest+(n1.r-.5)*.75+(n3.r-.5)*.5)*(.45+.8*lace)+smoothstep(.25,.9,vCrest)*lace*.35;
        float caps=smoothstep(.62,.74,n3.r)*n2.g*.65*(1.-far)+smoothstep(.66,.78,n1.r)*smoothstep(.5,.62,n3.r)*.35*smoothstep(-160.,-10.,vP.z);
        float foam=clamp(shore+crest+caps,0.,1.);c=mix(c,vec3(.93,.985,1.),foam*.93);
        c=mix(c,vec3(.30,.70,.92),smoothstep(-160.,-760.,vP.z)*.72);gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`});
    const o=new THREE.Mesh(g,m);o.frustumCulled=false;scene.add(o);env.sea=o}

  /* cumulus painted from overlapping lit spheres with noisy edges */
  function cloudTex(seed,flat){const W=320,H=176,r=seeded(seed),B=[],c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d'),im=x.createImageData(W,H);
    const hump=t=>Math.pow(Math.sin(Math.PI*clamp(t,0,1)),.8)*(.55+.45*Math.sin(t*9+seed)*Math.sin(t*4+seed*2));
    for(let i=0;i<78;i++){const t=.07+r()*.86,h=Math.max(.1,hump(t))*flat,y=r()*h;B.push([t*W,H*.82-y*H*.72,(9+r()*24)*(.5+h*.8)*(1-y/Math.max(h,.01)*.25),r()*18])}
    const lx=-.52,ly=-.72,lz=.46;for(let j=0;j<H;j++)for(let i=0;i<W;i++){const nx=(fbm(i/W*18,j/H*10,64,4,seed)-.5)*17,ny=(fbm(i/W*18,j/H*10,64,4,seed+9)-.5)*17,px=i+nx,py=j+ny;let z=-99,sh=0,al=0,wt=0;
      for(const b of B){const dx=(px-b[0])/b[2],dy=(py-b[1])/b[2],q=dx*dx+dy*dy;if(q<1.25){al=Math.max(al,1-smooth(.62,1.25,q));if(q<1){const nz=Math.sqrt(1-q),zz=nz*b[2]+b[3],w=Math.exp((zz-20)*.22);sh+=w*clamp(dx*lx+dy*ly+nz*lz,-.3,1);wt+=w}}}
      const l=wt?sh/wt:.2,low=smooth(H*.4,H*.86,j),k=clamp(.60+l*.52-low*.22,0,1);const base=1-smooth(H*.80,H*.95,j+ny*.6),q=(j*W+i)*4;
      im.data[q]=lerp(140,255,k);im.data[q+1]=lerp(190,255,k);im.data[q+2]=lerp(236,255,k);im.data[q+3]=al*base*255}
    x.putImageData(im,0,0);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
  function clouds(){env.clouds=[];const T=[cloudTex(3,1),cloudTex(11,.85),cloudTex(23,.5)];
    for(const[i,x,y,z,w,o]of[[0,-20,37,-160,58,1],[1,44,52,-175,48,1],[2,14,15,-240,38,.8],[2,-30,20,-250,46,.75],[1,-95,46,-190,66,.95],[0,104,34,-200,70,.95],[2,52,17,-260,50,.7],[2,-2,9,-300,60,.55],[1,170,55,-220,80,.9],[0,-170,38,-230,80,.9]]){
      const m=new THREE.Mesh(new THREE.PlaneGeometry(w,w*.55),new THREE.MeshBasicMaterial({map:T[i],transparent:true,opacity:o,depthWrite:false,toneMapped:false}));m.position.set(x,y,z);m.renderOrder=-8;m.userData={x,s:.12+Math.random()*.12};scene.add(m);env.clouds.push(m)}}

  function farIsles(){const haze=Art.C(0x7ccdf2);const mk=(x,z,w,h,seed,fogged)=>{const nx=70,nz=22,p=[],c=[],id=[],k=new THREE.Color();
      for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const u=i/nx*2-1,v=j/nz*2-1,d=Math.max(0,1-Math.pow(Math.abs(u),2.2)-v*v),n=fbm(i*.085+seed*3,j*.13+seed,99,4,seed),y=h*Math.pow(d,.65)*(.35+1.1*n)-.5;p.push(x+u*w,y,z+v*w*.32);
        k.set(0x1c6a2c).lerp(Art.C(0x74a63a),fbm(i*.5,j*.5,99,3,seed+4)).lerp(Art.C(0xb9a57c),(1-smooth(.2,h*.16,y+n*.5))*.8).lerp(haze,fogged);c.push(k.r,k.g,k.b)}
      for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i;id.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2)}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(id);g.computeVertexNormals();scene.add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true})))};
    mk(-2,-200,19,11.5,3,.24);mk(-17,-250,18,8,8,.42);mk(20,-260,22,9.5,12,.42);mk(10,-140,5,3.6,17,.1);mk(-85,-280,36,14,21,.55);mk(90,-270,38,16,25,.5)}

  function gulls(){env.gulls=[];const wm=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.7,side:THREE.DoubleSide,emissive:0x9fc4d8,emissiveIntensity:.25});
    const w1=new THREE.BufferGeometry();w1.setAttribute('position',new THREE.Float32BufferAttribute([0,0,.2, 0,0,-.22, .8,.16,-.12, .8,.16,.12, 1.75,-.06,-.32],3));w1.setIndex([0,2,1,0,3,2,3,4,2]);w1.computeVertexNormals();
    for(let i=0;i<6;i++){const g=new THREE.Group(),b=new THREE.Mesh(new THREE.SphereGeometry(.2,10,8),wm);b.scale.set(.75,.7,2.1);g.add(b);const L=new THREE.Mesh(w1,wm),R=new THREE.Mesh(w1,wm);R.scale.x=-1;g.add(L,R);const bk=new THREE.Mesh(new THREE.ConeGeometry(.06,.2,6),M.bolt);bk.rotation.x=Math.PI/2;bk.position.z=.5;g.add(bk);
      g.userData={L,R,a:i*1.1,r:7+i*2.2,cx:6-i*2.6,cy:21+((i*37)%7),cz:-22-i*5,s:.16+.03*(i%3),p:i*2,scare:0};g.scale.setScalar(1.15);scene.add(g);env.gulls.push(g)}}

  /* ---------- islands ---------- */
  const footR=(th,rx,rz,n)=>{const c=Math.cos(th),s=Math.sin(th);return[rx*Math.sign(c)*Math.pow(Math.abs(c),2/n),rz*Math.sign(s)*Math.pow(Math.abs(s),2/n)]};
  /* even spacing along the outline, so rock detail never stretches */
  const arcs=new Map();function arcTable(rx,rz,n,cols){const k=[rx,rz,n,cols].join();if(arcs.has(k))return arcs.get(k);const N=2400,L=[0];let p=footR(0,rx,rz,n);for(let i=1;i<=N;i++){const q=footR(i/N*TAU,rx,rz,n);L.push(L[i-1]+Math.hypot(q[0]-p[0],q[1]-p[1]));p=q}
    const t=[];let j=0;for(let i=0;i<=cols;i++){const w=i/cols*L[N];while(j<N-1&&L[j+1]<w)j++;t.push((j+(w-L[j])/Math.max(1e-6,L[j+1]-L[j]))/N*TAU)}t.len=L[N];arcs.set(k,t);return t}
  const edgeN=(th,rx,rz,n)=>{const a=footR(th+.004,rx,rz,n),b=footR(th-.004,rx,rz,n),x=a[0]-b[0],z=a[1]-b[1],l=Math.hypot(x,z)||1;return[z/l,-x/l]};
  function cliff(o){const cols=o.cols||230,rows=o.rows||34,B=-2.2,top=o.top,p=[],c=[],uv=[],id=[],k=new THREE.Color(),n=o.n||4,sd=o.seed;
    const strata=[];{let y=B;const r=seeded(sd);while(y<top){const h=.9+r()*1.25;strata.push([y,Math.min(top,y+h),r()*100|0,1.1+r()*1.1]);y+=h}}
    const AT=arcTable(o.rx,o.rz,n,cols),per=AT.len;
    for(let j=0;j<=rows;j++){const v=j/rows,y=lerp(B,top,v);const si=Math.max(0,strata.findIndex(s=>y<=s[1])),st=strata[si],ed=Math.min(y-st[0],st[1]-y);
      for(let i=0;i<=cols;i++){const th=AT[i],f=footR(th,o.rx,o.rz,n),[nx,nz]=edgeN(th,o.rx,o.rz,n);
        const arc=(i%cols)/cols*per,cell=arc/st[3]+st[2]*.37,ci=Math.floor(cell),cf=cell-ci,ce=Math.min(cf,1-cf)*st[3];
        const blk=hash2(ci,si,sd)*.8-.25,groove=(1-smooth(0,.15,ce))*.3+(1-smooth(0,.13,ed))*.24;
        const ns=(fbm(arc*.7,y*.7,999,4,sd)-.5)*.62;const base=1.05*Math.pow(1-smooth(0,1,(y-B)/(top-B)),1.4)*(o.flare===undefined?1:o.flare);
        const tk=smooth(top,top-.7,y),off=(blk-groove+ns)*tk*(o.rough||1)+base-.12;
        p.push(o.cx+f[0]+nx*off,y+(hash2(ci,si,sd+3)-.5)*.16*tk,o.cz+f[1]+nz*off);uv.push(arc*.155,y*.155);
        const wet=1-smooth(.2,1.35,y+ns);k.setRGB(1,1,1).lerp(Art.C(0xe8cfa6),hash2(ci,si,sd+7)*.55).multiplyScalar(1-groove*1.15);k.lerp(Art.C(0x6d7a72),wet*.75);k.lerp(Art.C(0xb08a58),(1-smooth(.5,3,y))*.28);c.push(k.r,k.g,k.b)}}
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const a=j*(cols+1)+i,b=a+1,d=a+cols+1,e=d+1;id.push(a,d,b,b,d,e)}
    let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(id);g.computeVertexNormals();
    const m=Art.mesh(g,M.rock);return m}
  function cap(o){const cols=230,n=o.n||4,AT=arcTable(o.rx,o.rz,n,cols),sd=o.seed,rings=7,p=[],c=[],uv=[],id=[],k=new THREE.Color(),L=[];
    const ring=(fn)=>{const s=p.length/3;for(let i=0;i<=cols;i++){const th=AT[i],f=footR(th,o.rx,o.rz,n),e=edgeN(th,o.rx,o.rz,n);const q=fn(th,f,e[0],e[1],i%cols);p.push(q[0]+o.cx,q[1],q[2]+o.cz);k.set(q[3]);if(q[4])k.multiplyScalar(q[4]);c.push(k.r,k.g,k.b);uv.push((q[0]+o.cx)*.35,(q[2]+q[1]*1.0)*.35)}L.push(s)};
    for(let r=0;r<=rings;r++){const s=r/rings*.985;ring((t,f)=>[f[0]*s,o.top+(fbm(f[0]*s*.5+50,f[1]*s*.5+50,999,3,sd)-.45)*.1,f[1]*s,0xf2ffdc])}
    const drop=i=>.45+1.05*Math.pow(fbm(i*.16,sd,cols*.16|0||1,3,sd),1.5)+.5*hash2(i>>1,2,sd)*.7;
    ring((t,f,nx,nz,i)=>[f[0]+nx*.2,o.top-.02,f[1]+nz*.2,0xffffff]);ring((t,f,nx,nz,i)=>[f[0]+nx*.42,o.top-.2,f[1]+nz*.42,0xeaffc8]);
    ring((t,f,nx,nz,i)=>[f[0]+nx*(.4+.1*hash2(i,1,sd)),o.top-.2-drop(i)*.55,f[1]+nz*.42,0xb9d992]);ring((t,f,nx,nz,i)=>[f[0]+nx*.2,o.top-.2-drop(i),f[1]+nz*.2,0x7fa662]);
    for(let j=0;j<L.length-1;j++)for(let i=0;i<cols;i++){const a=L[j]+i,b=a+1,d=L[j+1]+i,e=d+1;id.push(a,b,d,b,e,d)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(id);g.computeVertexNormals();return Art.mesh(g,M.grass)}
  let swayMat;
  function grassMat(){if(swayMat)return swayMat;swayMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,side:THREE.DoubleSide});
    swayMat.onBeforeCompile=s=>{s.uniforms.uT=Art.timeU;s.uniforms.uW=Art.windU;s.vertexShader='uniform float uT;uniform float uW;\n'+s.vertexShader.replace('#include <begin_vertex>',`vec3 transformed=position;
      #ifdef USE_INSTANCING
      float ph=instanceMatrix[3].x*.7+instanceMatrix[3].z*.5;float b=position.y*position.y;transformed.x+=b*(sin(uT*1.9+ph)*.22+uW*.05);
      #endif`)
      /* blades use up-facing normals; keep them on both faces */
      ;s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')};return swayMat}
  const geo={};
  function foliage(o,grp,keep){const r=seeded(o.seed+3);geo.t=geo.t||Art.tuft(7,.42,.085,.2,4,0x3f8420,0xa6d84a);geo.h=geo.h||Art.tuft(8,.62,.09,.34,9,0x32751c,0x92cc40);geo.f=geo.f||Art.flower();geo.a=geo.a||Art.tuft(16,1.25,.17,.75,14,0x2f7d2a,0x9bd650);
    const AT=arcTable(o.rx,o.rz,o.n||4,900),rth=()=>AT[r()*900|0];const q=new THREE.Quaternion(),e=new THREE.Euler(),m=new THREE.Matrix4(),n=o.n||4;
    const place=(g,cnt,fn,mat,sh)=>{const im=new THREE.InstancedMesh(g,mat||grassMat(),cnt);const col=new THREE.Color();for(let i=0;i<cnt;i++){const a=fn(i);e.set(a[3]||0,a[4]===undefined?r()*TAU:a[4],a[5]||0,'ZXY');q.setFromEuler(e);m.compose(V(a[0],a[1],a[2]),q,V(a[6],a[6]*(a[7]||1),a[6]));im.setMatrixAt(i,m);if(!mat){const s=.82+r()*.35;im.setColorAt(i,col.setRGB(s,s,s*.9))}}im.receiveShadow=true;im.castShadow=!!sh;im.frustumCulled=false;grp.add(im);return im};
    const area=o.rx*o.rz*4,q1=Math.round(area*(S.low?5:9.5));
    place(geo.t,q1,()=>{const th=rth(),s=Math.sqrt(r())*.99,f=footR(th,o.rx,o.rz,n);const front=f[1]*s>2.6;return[o.cx+f[0]*s,o.top-.03,o.cz+f[1]*s,0,undefined,0,front?.6+r()*.4:.34+r()*.3]});
    const rim=Math.round((o.rx+o.rz)*4*(S.low?7:13));
    place(geo.h,rim,()=>{const th=rth(),f=footR(th,o.rx,o.rz,n),[nx,nz]=edgeN(th,o.rx,o.rz,n),d=r(),y=o.top-.05-d*d*.75,tilt=.25+d*1.15;return[o.cx+f[0]+nx*(.22+d*.16),y,o.cz+f[1]+nz*(.22+d*.16),nz*tilt,undefined,-nx*tilt,.5+r()*.4]});
    place(geo.f,Math.round(6+area*.12),()=>{const th=Math.PI*(.15+r()*.7),s=.55+r()*.42,f=footR(th,o.rx,o.rz,n);return[o.cx+f[0]*s,o.top+.22+r()*.12,o.cz+Math.abs(f[1])*s,0,r()*6,0,.95+r()*.5]},M.vc,false);
    place(geo.a,Math.round(5+o.rx*.8),i=>{const th=i%2?Math.PI*(.1+r()*.8):Math.PI*(1.1+r()*.8),f=footR(th,o.rx,o.rz,n),s=i%2?.8+r()*.1:.75,x=o.cx+f[0]*s,hid=i%2&&Math.abs(x-(keep||0))<2.4;return[x,o.top-.05,o.cz+f[1]*s,0,undefined,0,hid?.01:i%2?.5+r()*.3:.8+r()*.5]},null,true)}
  function boulder(x,y,z,s,seed){const g0=new THREE.IcosahedronGeometry(1,4);let g=g0;const p=g.attributes.position,r=seeded(seed),pl=[];for(let i=0;i<13;i++)pl.push([V(r()*2-1,r()*1.6-.6,r()*2-1).normalize(),.62+r()*.26]);const v=V(0,0,0);
    for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);for(const[n,d]of pl){const k=v.dot(n)-d;if(k>0)v.addScaledVector(n,-k*.93)}p.setXYZ(i,v.x*s*1.2,v.y*s*.9,v.z*s)}
    g.deleteAttribute('uv');g.deleteAttribute('normal');g=mergeVertices(g,1e-3);g.computeVertexNormals();Art.boxUV(g,.3,r(),r());Art.vcol(g,(k,a,b)=>k.set(0xffffff).lerp(Art.C(0x7d8078),1-smooth(.1,1,b+y)));const m=Art.mesh(g,M.rock);m.position.set(x,y,z);m.rotation.y=r()*6;return m}

  /* cfg.isles = [{edge,top,side,stumps}], returns animated handles */
  function buildLevel(cfg){S.span=cfg.span||20.6;S.sk=S.span/20.6;const sc=sun.shadow.camera;sc.left=-18*S.sk;sc.right=18*S.sk;sc.updateProjectionMatrix();if(S.H>1)resize(S.W,S.H);
    disposeGroup(levelGroup);env.palms=[];env.crabs=[];
    seaU.uIC.value.forEach(v=>v.set(0,-9999,0));let si=0;
    cfg.isles.forEach((s,k)=>{const rx=s.rx||7.2,rz=s.rz||4.6,o={cx:s.edge+s.side*rx,cz:-.9,rx,rz,top:s.top,seed:s.seed,n:s.n||4.5};
      levelGroup.add(cliff(o),cap(o));foliage(o,levelGroup,k?cfg.unitE:cfg.unitP);(k?seaU.uIB:seaU.uIA).value.set(o.cx,o.cz,rx+.75,rz+.75);
      const r=seeded(s.seed+50);for(let i=0;i<8;i++){const a=i/8*2.6-.35,fx=s.edge+s.side*(i<2?-.4+r()*.4:(i-1)*1.75),fz=i<2?1.8+i*1.3:o.cz+rz+.7+r()*.8;levelGroup.add(boulder(fx,.05+r()*.35,fz,.75+r()*.75,s.seed*10+i))}
      for(let i=0;i<3;i++)levelGroup.add(boulder(s.edge+s.side*(3.2+i*2.4+r()),s.top+.22,o.cz-2.6-r()*.9,.5+r()*.5,s.seed*20+i));
      levelGroup.add(boulder(s.edge+s.side*(k?6.4:5.9),s.top+.1,2.55,.5,s.seed*31));
      (s.palms||[]).forEach(([x,z,h,l],i)=>{const p=Art.palm(h,l,s.seed+i*7);p.position.set(x,s.top-.1,z);levelGroup.add(p);env.palms.push(p)});
      const c=Art.crab();c.position.set(s.edge+s.side*2.4,s.top+.06,2.35);c.userData.x0=c.position.x;c.userData.p=k*3;c.userData.side=s.side;levelGroup.add(c);env.crabs.push(c);
      (s.stumps||[]).forEach((q,i)=>{const oo={cx:q.x,cz:0,rx:q.r,rz:q.r*1.5,top:q.top,seed:s.seed+70+i,cols:60,rows:16,n:3,flare:.5,rough:.55};levelGroup.add(cliff(oo));if(q.grass){levelGroup.add(cap(oo));foliage(oo,levelGroup,q.x)}else{const cp=Art.mesh(new THREE.CylinderGeometry(q.r*.98,q.r*1.08,.35,20),M.rock);Art.vcol(cp.geometry,kk=>kk.set(0xfff2d8));cp.scale.z=1.5;cp.position.set(q.x,q.top-.17,0);levelGroup.add(cp)}if(si<4)seaU.uIC.value[si++].set(q.x,0,q.r+.95)})});
    /* boulders are static: draw them together */Art.compact(levelGroup);Object.assign(cam,{x:cfg.camX||0})}
  function disposeGroup(g){Object.values(geo).forEach(q=>q.shared=true);Art.free(g)}

  /* ---------- particles (fixed pools) ---------- */
  const NP=300,NC=340,puffs=[],chips=[];let pg,pm,ci,pi=0,cii=0,rings=[],ri=0;
  function particles(){
    const N=128,c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d'),im=x.createImageData(N,N);
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){const u=i/N*2-1,v=j/N*2-1,d=Math.hypot(u,v),n=fbm(i/N*5,j/N*5,9,4,7),a=clamp((1-smooth(.35,.98,d+(n-.5)*.75)),0,1),l=clamp(.72-v*.3-u*.12+(n-.5)*.55,0,1),q=(j*N+i)*4;im.data[q]=im.data[q+1]=im.data[q+2]=l*255;im.data[q+3]=a*255}
    x.putImageData(im,0,0);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.NoColorSpace;
    pg=new THREE.InstancedBufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));pg.setIndex([0,1,2,0,2,3]);
    for(const[n,s]of[['iP',4],['iC',4],['iR',1]]){const a=new THREE.InstancedBufferAttribute(new Float32Array(NP*s),s);a.setUsage(THREE.DynamicDrawUsage);pg.setAttribute(n,a)}pg.instanceCount=0;
    pm=new THREE.Mesh(pg,new THREE.ShaderMaterial({uniforms:{t:{value:t}},transparent:true,depthWrite:false,vertexShader:`attribute vec4 iP;attribute vec4 iC;attribute float iR;varying vec2 u;varying vec4 c;void main(){u=position.xy*.5+.5;c=iC;float s=sin(iR),k=cos(iR);vec2 q=mat2(k,-s,s,k)*position.xy*iP.w;vec4 m=modelViewMatrix*vec4(iP.xyz,1.);m.xy+=q;gl_Position=projectionMatrix*m;}`,
      fragmentShader:`uniform sampler2D t;varying vec2 u;varying vec4 c;void main(){vec4 k=texture2D(t,u);gl_FragColor=vec4(c.rgb*(.62+.55*k.r),k.a*c.a);
      #include <colorspace_fragment>
      }`}));pm.frustumCulled=false;pm.renderOrder=5;scene.add(pm);for(let i=0;i<NP;i++)puffs.push({l:0});
    ci=new THREE.InstancedMesh(new RoundedBoxGeometry(1,1,1,1,.12),new THREE.MeshStandardMaterial({roughness:.6}),NC);ci.instanceMatrix.setUsage(THREE.DynamicDrawUsage);ci.castShadow=true;ci.frustumCulled=false;const w=new THREE.Color(1,1,1);const z=new THREE.Matrix4().makeScale(0,0,0);for(let i=0;i<NC;i++){ci.setMatrixAt(i,z);ci.setColorAt(i,w);chips.push({l:0,o:new THREE.Object3D()})}scene.add(ci);
    const rc=document.createElement('canvas');rc.width=rc.height=256;const y=rc.getContext('2d'),g=y.createRadialGradient(128,128,60,128,128,127);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.62,'rgba(255,255,255,.12)');g.addColorStop(.88,'rgba(255,255,255,.95)');g.addColorStop(1,'rgba(255,255,255,0)');y.fillStyle=g;y.fillRect(0,0,256,256);const rt=new THREE.CanvasTexture(rc);
    for(let i=0;i<14;i++){const m=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.MeshBasicMaterial({map:rt,transparent:true,depthWrite:false,opacity:0,side:THREE.DoubleSide}));m.visible=false;m.renderOrder=6;scene.add(m);rings.push({m,l:0})}}
  const tc=new THREE.Color();
  function puff(x,y,z,vx,vy,vz,s0,s1,life,color,a=.8,grav=0,drag=1.5){const p=puffs[pi=(pi+1)%NP];tc.set(color);Object.assign(p,{x,y,z,vx,vy,vz,s0,s1,l:life,L:life,r:tc.r,g:tc.g,b:tc.b,a,grav,drag,rot:rnd(TAU),vr:rnd(-.8,.8)});return p}
  function chip(x,y,z,vx,vy,vz,sx,sy,sz,life,color,kind=0){const p=chips[cii=(cii+1)%NC];Object.assign(p,{vx,vy,vz,sx,sy,sz,l:life,L:life,kind,ax:rnd(-9,9),ay:rnd(-9,9),az:rnd(-9,9)});p.o.position.set(x,y,z);p.o.rotation.set(rnd(6),rnd(6),rnd(6));ci.setColorAt(cii,tc.set(color));ci.instanceColor.needsUpdate=true}
  function ringFx(x,y,z,s0,s1,life,color,a,flat){const r=rings[ri=(ri+1)%rings.length];r.l=r.L=life;r.s0=s0;r.s1=s1;r.a=a;r.m.visible=true;r.m.material.color.set(color);r.m.position.set(x,y,z);r.m.rotation.x=flat?-Math.PI/2:0;r.flat=flat}
  const pal={wood:[0xb06a2e,0x8a4a1e,0xd8924a],stone:[0xf0e0c0,0xd8c4a0,0xb89c74],white:[0xfff6e6,0xe8d8bc,0xffffff],gold:[0xffc02e,0xe89a10,0xffd766],glass:[0xc8f6ff,0x9fe8fa,0xffffff],metal:[0x7c8494,0x5a606e,0xa4acbc],barrel:[0xe0452e,0x3a3438,0xffb02e],ice:[0xdff8ff,0x9fdcf8,0xffffff]};
  const fx={
    muzzle(x,y,a,big){const c=Math.cos(a),s=Math.sin(a);for(let i=0;i<(big?26:17);i++){const v=rnd(2,big?12:9),q=rnd(-.35,.35);puff(x+c*.2,y+s*.2,rnd(-.2,.2),Math.cos(a+q)*v,Math.sin(a+q)*v+.4,rnd(-1,1.4),.22,rnd(.7,1.35)*(big?1.4:1),rnd(.6,1.4),pick([0xffffff,0xf3efe6,0xe6e2da]),.75,.7,3.2)}
      for(let i=0;i<5;i++)puff(x+c*.3,y+s*.3,.1,c*rnd(2,6),s*rnd(2,6),0,.3,.65,.16,pick([0xffb63a,0xffd97a]),.85,0,2);ringFx(x,y,.3,.3,big?2.2:1.5,.35,0xfff4d8,.55)},
    trail(x,y,k){const col={gold:0xfff3d0,ice:0xc8f2ff,mega:0xd9d4cc}[k]||0xf2f0ea;puff(x+rnd(-.08,.08),y+rnd(-.08,.08),rnd(-.1,.1),rnd(-.2,.2),rnd(-.1,.3),0,k==='mega'?.34:.2,k==='mega'?.6:.34,k==='mega'?.75:.5,col,.45,.1,1);if(k==='ice'&&Math.random()<.5)chip(x,y,0,rnd(-1,1),rnd(-1,1),rnd(-1,1),.08,.08,.08,.6,0xdff8ff,1)},
    dust(x,y,m,n=6,s=1){for(let i=0;i<n;i++)puff(x+rnd(-.5,.5)*s,y+rnd(-.3,.3)*s,rnd(-.4,1.4),rnd(-1.8,1.8)*s,rnd(.2,1.8)*s,rnd(0,.8),.2*s,rnd(.55,1.05)*s,rnd(.5,1.1),m==='wood'?0xd9b48a:m==='gold'?0xffe2a0:m==='glass'?0xe4fbff:0xefe2c8,.5,.3,2.4)},
    chips(x,y,m,n=10,s=1,vx=0,vy=0){const p=pal[m]||pal.stone;for(let i=0;i<n;i++){const wd=m==='wood',gl=m==='glass'||m==='ice';const a=wd?rnd(.05,.09):rnd(.07,.2)*s;chip(x+rnd(-.5,.5)*s,y+rnd(-.5,.5)*s,rnd(-.8,1.2),vx*.35+rnd(-5,5)*s,vy*.3+rnd(1,7.5)*s,rnd(-1.5,5),a,wd?rnd(.25,.6)*s:gl?a*.25:a*rnd(.7,1.2),gl?a*1.4:a,rnd(.9,1.8),pick(p))}},
    boom(x,y,r){const n=Math.min(46,10+r*8|0);for(let i=0;i<n;i++){const a=rnd(TAU),v=rnd(.6,3.4)*r;puff(x+Math.cos(a)*r*.15,y+Math.sin(a)*r*.15,rnd(0,.9),Math.cos(a)*v,Math.sin(a)*v,rnd(0,1.6),.3*r*.4,rnd(.35,.62)*r*.8,rnd(.25,.55),pick([0xff9a2a,0xffc046,0xffe08a,0xff7a24]),.85,0,4.4)}
      for(let i=0;i<n*.9;i++){const a=rnd(TAU),v=rnd(.4,2.6)*r;puff(x+Math.cos(a)*r*.2,y+Math.sin(a)*r*.2,rnd(-.6,.6),Math.cos(a)*v,Math.sin(a)*v+.8,rnd(-.6,.6),.2*r*.4,rnd(.4,.72)*r*.75,rnd(.8,1.7),pick([0xd8cfc2,0xeee6da,0xb8aea2]),.55,1.1,2.8)}
      for(let i=0;i<r*7;i++){const a=rnd(TAU),v=rnd(3,8);chip(x,y,rnd(0,.6),Math.cos(a)*v,Math.sin(a)*v+2,rnd(0,4),.09,.09,.09,rnd(.5,1.1),pick([0xffc046,0xffe08a,0xff9a2a]),1)}
      ringFx(x,y,1.2,r*.25,r*1.25,.5+r*.05,0xfff6e2,.8);if(r>3)ringFx(x,y,1.1,r*.1,r*1.9,.95,0xffffff,.45)},
    ice(x,y,r){for(let i=0;i<30;i++){const a=rnd(TAU),v=rnd(.5,3)*r;puff(x,y,rnd(0,.8),Math.cos(a)*v,Math.sin(a)*v,rnd(0,1),.3,rnd(.8,1.5),rnd(.5,1.2),pick([0xe2f8ff,0xb6ecff,0xffffff]),.6,-.2,3.6)}for(let i=0;i<34;i++){const a=rnd(TAU),v=rnd(2,8);chip(x,y,rnd(0,.6),Math.cos(a)*v,Math.sin(a)*v+1,rnd(0,4),.13,.05,.13,rnd(.8,1.7),pick(pal.ice))}ringFx(x,y,1.1,.4,r*1.2,.6,0xbdf0ff,.9)},
    splash(x,z,s){for(let i=0;i<16*s;i++){const a=rnd(TAU),v=rnd(.4,2.2)*s;puff(x+Math.cos(a)*.3*s,.1,z+Math.sin(a)*.3*s,Math.cos(a)*v,rnd(2.5,8.5)*Math.sqrt(s),Math.sin(a)*v*.6+.4,.25*s,rnd(.45,.85)*s,rnd(.5,1.05),pick([0xffffff,0xeafcff,0xc6f2f6]),.85,-11,.6)}
      for(let i=0;i<14*s;i++){const a=rnd(TAU),v=rnd(1,4)*s;chip(x,.2,z,Math.cos(a)*v,rnd(4,10)*Math.sqrt(s),Math.sin(a)*v,.11*s,.11*s,.11*s,rnd(.7,1.3),pick([0xffffff,0xd6f7fb,0x9fe6ee]),1)}
      ringFx(x,.32,z,.3*s,2.6*s,1.1,0xffffff,.85,true);ringFx(x,.3,z,.2*s,4.4*s,1.9,0xe8fdff,.5,true)},
    confetti(x,y,n){for(let i=0;i<n;i++)chip(x+rnd(-1,1),y,rnd(-1,2.5),rnd(-6,6),rnd(6,14),rnd(-2,3),.17,.02,.11,rnd(2.6,4.4),pick([0xffbc26,0xffffff,0x20c9d8,0xff6a4a,0x69b94a]),2)},
    frostBreath(x,y,w,h){puff(x+rnd(-w/2,w/2),y+h/2,1.3,rnd(-.2,.2),.3,0,.15,.4,1,0xe6fbff,.35,0,1)},
    ring:ringFx,puff,chip};
  const zero=new THREE.Matrix4().makeScale(0,0,0);
  function stepParticles(dt){let n=0;const A=pg.attributes.iP.array,B=pg.attributes.iC.array,Rr=pg.attributes.iR.array;
    for(const p of puffs){if(p.l<=0)continue;p.l-=dt;if(p.l<=0)continue;const k=Math.exp(-p.drag*dt);p.vx*=k;p.vy=p.vy*k+p.grav*dt;p.vz*=k;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.rot+=p.vr*dt;const t=1-p.l/p.L,s=lerp(p.s0,p.s1,1-Math.pow(1-t,2.4));
      A[n*4]=p.x;A[n*4+1]=p.y;A[n*4+2]=p.z;A[n*4+3]=s;B[n*4]=p.r;B[n*4+1]=p.g;B[n*4+2]=p.b;B[n*4+3]=p.a*Math.min(1,t*10)*Math.pow(1-t,1.15);Rr[n]=p.rot;n++}
    pg.instanceCount=n;pg.attributes.iP.needsUpdate=pg.attributes.iC.needsUpdate=pg.attributes.iR.needsUpdate=true;let any=false;
    for(let i=0;i<NC;i++){const p=chips[i];if(p.l<=0)continue;any=true;p.l-=dt;const o=p.o;if(p.l<=0||o.position.y<-.4){p.l=0;ci.setMatrixAt(i,zero);continue}
      if(p.kind===2){p.vx*=Math.exp(-1.6*dt);p.vz*=Math.exp(-1.6*dt);p.vy=Math.max(p.vy-14*dt,-2.2+Math.sin(p.l*7+i)*.7)}else p.vy-=(p.kind===1?10:15)*dt;
      o.position.x+=p.vx*dt;o.position.y+=p.vy*dt;o.position.z+=p.vz*dt;o.rotation.x+=p.ax*dt;o.rotation.y+=p.ay*dt;o.rotation.z+=p.az*dt;const s=Math.min(1,p.l*3);o.scale.set(p.sx*s,p.sy*s,p.sz*s);o.updateMatrix();ci.setMatrixAt(i,o.matrix)}
    if(any)ci.instanceMatrix.needsUpdate=true;
    for(const r of rings)if(r.l>0){r.l-=dt;const t=1-Math.max(0,r.l)/r.L,s=lerp(r.s0,r.s1,1-Math.pow(1-t,2.6));r.m.scale.set(s,s,1);r.m.material.opacity=r.a*Math.pow(1-t,1.4);if(r.l<=0)r.m.visible=false}}

  /* ---------- ambient life ---------- */
  let dol=null,dolT=5;
  function scareGulls(x){env.gulls.forEach(g=>g.userData.scare=Math.min(1.5,g.userData.scare+1))}
  function shakePalms(x,s){env.palms.forEach(p=>{const d=Math.abs(p.position.x-x);p.userData.kick=Math.max(p.userData.kick||0,s*Math.max(0,1-d/14))})}
  function ambient(dt,wind){S.time+=dt;const t=S.time;seaU.uT.value=t;Art.timeU.value=t;Art.windU.value=damp(Art.windU.value,wind,1.5,dt);const w=Art.windU.value;
    for(const c of env.clouds){c.position.x+=c.userData.s*dt*(1+w*.35);if(c.position.x>210)c.position.x=-210;if(c.position.x<-210)c.position.x=210}
    for(const g of env.gulls){const u=g.userData;u.scare=Math.max(0,u.scare-dt*.35);const s=1+u.scare*1.6;u.a+=dt*u.s*s;const x=u.cx+Math.cos(u.a)*u.r,z=u.cz+Math.sin(u.a)*u.r*.7;g.position.set(x,u.cy+Math.sin(u.a*2+u.p)*1.2+u.scare*2.5,z);g.rotation.y=Math.atan2(-Math.sin(u.a)*u.r,Math.cos(u.a)*u.r*.7);const f=Math.sin(t*(5+u.scare*7)+u.p)*(.22+.35*Math.max(0,Math.sin(t*.6+u.p)));u.L.rotation.z=f+.12;u.R.rotation.z=-f-.12}
    for(const p of env.palms||[]){const u=p.userData;u.kick=(u.kick||0)*Math.exp(-1.6*dt);const k=Math.sin(t*11)*u.kick*.12;p.rotation.z=-w*.007+Math.sin(t*.9+p.position.x)*.012+k;for(const f of u.fr){f.rotation.z=f.userData.z+Math.sin(t*1.5+f.userData.p)*(.05+Math.abs(w)*.012)+Math.sin(t*13+f.userData.p)*u.kick*.22-Math.cos(f.rotation.y)*w*.022}}
    for(const c of env.crabs||[]){const u=c.userData,ph=(t*.25+u.p)%4,mv=ph<1?ph:ph<2?1:ph<3?3-ph:0;c.position.x=u.x0+u.side*mv*1.6;const mo=(ph<1||(ph>2&&ph<3));u.legs.forEach((l,i)=>l.rotation.x=mo?Math.sin(t*22+i*1.7)*.5:0);c.position.y+=0}
    dolT-=dt;if(dolT<0&&!dol){dol=Art.dolphin();dol.userData={t:0,x:rnd(-3,2),d:pick([-1,1]),z:rnd(7,12)};scene.add(dol);dolT=rnd(14,26)}
    if(dol){const u=dol.userData,b=u.t;u.t+=dt*.62;const q=u.t;dol.position.set(u.x+u.d*(q-.5)*6.4,-.9+Math.sin(Math.PI*q)*3.1,u.z);dol.rotation.set(0,u.d<0?0:Math.PI,0);dol.rotation.z=(u.d<0?1:1)*Math.cos(Math.PI*q)*-.95;if(b<.12&&q>=.12||b<.88&&q>=.88)fx.splash(dol.position.x,u.z,.55);if(q>1){scene.remove(dol);dol=null}}
    if(env.intro!==undefined){}}

  /* ---------- camera ---------- */
  function resize(w,h){S.W=w;S.H=h;const asp=w/h;camera.aspect=asp;const t=Math.tan(camera.fov*Math.PI/360),wide=asp>.85,need=wide?Math.max(S.span/asp,17.6*h/Math.max(120,h-(h<=560?h<=460?205:225:235))):Math.max(S.span/asp,27);cam.base=need/2/t;cam.baseY=wide?7.6-16/h*need:lerp(6.9,7.4,smooth(27,36,need))+Math.max(0,need-37)*.03;
    renderer.setPixelRatio(S.dpr);renderer.setSize(w,h,false);camera.updateProjectionMatrix()}
  function focus(x,y,z,k=3){/* close-ups stay equally close on the wide maps */if(z<.85)z/=S.sk;cam.gx=x;cam.gy=y;cam.gz=z;cam.k=k}
  function home(k=2.2){focus(0,cam.baseY,1,k)}
  function shake(a){cam.shake=Math.min(.55,cam.shake+a)}
  function updateCam(dt){cam.x=damp(cam.x,cam.gx,cam.k,dt);cam.y=damp(cam.y,cam.gy,cam.k,dt);cam.z=damp(cam.z,cam.gz,cam.k,dt);cam.shake*=Math.exp(-4.5*dt);const t=S.time*1,s=cam.shake,d=cam.base*cam.z;
    const sx=(Math.sin(t*31)+Math.sin(t*47))*s*.3,sy=(Math.sin(t*37+2)+Math.sin(t*53))*s*.3;const oy=.9*cam.z+(cam.orbY||0);
    camera.position.set(cam.x+sx+(cam.orbX||0)+Math.sin(S.time*.25)*.25,cam.y+sy+oy,d);camera.lookAt(cam.x+sx,cam.y+sy,0)}
  const ray=new THREE.Raycaster(),pl=new THREE.Plane(V(0,0,1),0);
  function toWorld(px,py){ray.setFromCamera(new THREE.Vector2(px/S.W*2-1,-(py/S.H)*2+1),camera);const o=V(0,0,0);return ray.ray.intersectPlane(pl,o)?o:null}
  function toScreen(x,y,z=0){const v=V(x,y,z).project(camera);return[(v.x+1)/2*S.W,(1-v.y)/2*S.H]}
  /* bake HUD icons from the real models */
  function icon(obj,size,o={}){const s=new THREE.Scene();s.environment=scene.environment;s.environmentIntensity=o.env||.9;const l=new THREE.DirectionalLight(0xfff2d8,3);l.position.set(-3,5,6);s.add(l,new THREE.HemisphereLight(0xffffff,0xd8c8a8,.7),obj);const c=new THREE.PerspectiveCamera(24,1,.1,50);c.position.set(0,o.y||0,o.d||5);c.lookAt(0,o.y||0,0);
    const pr=renderer.getPixelRatio(),sh=renderer.shadowMap.enabled;renderer.shadowMap.enabled=false;renderer.setPixelRatio(1);renderer.setSize(size,size,false);renderer.setClearColor(0,0);renderer.render(s,c);const u=canvas.toDataURL('image/png');renderer.shadowMap.enabled=sh;renderer.setPixelRatio(pr);s.remove(obj);return u}
  const render=()=>renderer.render(scene,camera);
  function setDpr(d){S.dpr=d;resize(S.W,S.H)}
  function lowTier(){S.low=true;levelGroup.traverse(o=>{if(o.isInstancedMesh&&o.count>200)o.count=o.count*.55|0});sun.shadow.mapSize.set(1024,1024);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
  return{init,S,cam,env,fx,buildLevel,resize,focus,home,shake,updateCam,ambient,stepParticles,toWorld,toScreen,icon,render,setDpr,lowTier,scareGulls,shakePalms,get scene(){return scene},get renderer(){return renderer},get camera(){return camera}}
})();
