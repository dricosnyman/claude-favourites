/* DRAFT 1 of 2, NEVER RUN: written in one go and only syntax-checked (both files joined, plus a closing "})();"). Not part of the build. See HANDOFF_FINALE.md. */
/* ==========================================================================
   MISTLECROFT — the last ten minutes: the Long Bell, the Reckoning, the Chronicle.
   Registers two phases with the table (41_table.js):
     finale  mount (the belfry and the seats), steps commit · peek · tweak, beats omen · reveal · roll · strike
     over    one clock-synchronised show: the bell breaks (or rings), the lanterns are counted, the Cup is given,
             and then the Chronicle stays until somebody asks for another evening
   Parts: 1 the Belfry (WebGL: the villain's painting and the Heart bell) · 2 villains and words · 3 the board
          4 choosing · 5 the beats of a toll · 6 the ending show · 7 the Reckoning · 8 the Cup · 9 the Chronicle
   Every moment is timed from the server clock, so all phones see it together and a refresh lands in the right place.
   ========================================================================== */
(() => {
  'use strict';
  const T = UI.Table; if (!T || !UI.registerPhase) return;
  const { snd, buzz, H, icon, calm, anim, tapOn, join, plural, C, painted, artUrl, nameOf, P, isMe, name, color, avatar, now } = T, vars = Art.vars, TAU = Math.PI * 2;
  const CANCEL = { stop: 1 }, ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t), hex3 = c => { const n = parseInt(c.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

  /* ================================================================== 1. THE BELFRY
     One canvas behind the whole table. It paints the villain (their painting, breathing and drifting, flinching when struck,
     burning away at the end) and hangs the Heart bell in front: a real turning, swinging bronze bell whose cracks open with
     every blow. Without WebGL it falls back to the painting and a drawn bell. */
  const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){return vn(p)*.55+vn(p*2.03+7.1)*.3+vn(p*4.1+3.7)*.15;}`;
  const VS2 = 'attribute vec2 p;void main(){gl_Position=vec4(p,.99,1.);}';
  const FSV = `precision highp float;uniform sampler2D tex;uniform vec2 R,eye,foc;uniform float pr,t,size,hv,hurt,rage,burn,gain,still;uniform vec4 shock;uniform vec3 tint,hot;uniform vec2 bell;
  ${NOISE}
  void main(){vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/pr;vec2 d=p-shock.xy;float l=length(d);float ring=exp(-pow((l-shock.z)/44.,2.))*shock.w;vec2 q=p-d/max(l,1.)*ring*30.;
    float br=1.+.014*sin(t*.9)+.07*rage;vec2 uv=foc+(q-eye)/(size*br);float far=smoothstep(.05,.42,length(uv-foc));
    vec2 w=vec2(fbm(uv*3.4+vec2(t*.06,-t*.12)),fbm(uv*3.4+vec2(5.2-t*.05,t*.1)))-.5;uv+=w*(.006+.03*far)*(1.+rage)*still;uv.x+=hurt*.012*sin(t*70.);
    vec2 e=smoothstep(vec2(0.),vec2(.1),uv)*smoothstep(vec2(0.),vec2(.1),1.-uv);float inb=e.x*e.y;vec2 cu=clamp(uv,.002,.998);float ca=.008*hurt+.004*ring;
    vec3 c=vec3(texture2D(tex,cu+vec2(ca,0.)).r,texture2D(tex,cu).g,texture2D(tex,cu-vec2(ca,0.)).b);float lum=max(c.r,max(c.g,c.b));
    float near=exp(-dot(uv-foc,uv-foc)*22.);c+=c*smoothstep(.34,.92,lum)*near*(.35+.3*sin(t*1.7)+rage*1.5);c=mix(c,c*c*(3.-2.*c),.35);
    c*=gain;c+=tint*(.05+.16*rage)*near*gain;c=mix(c,vec3(1.,.93,.8)*(lum*.9+.12),hurt*.5);c+=tint*ring*.25;
    float a=inb*(1.-smoothstep(hv*.58,hv,p.y))*smoothstep(-30.,60.,p.y);
    float n=fbm(uv*7.+2.)*.62+smoothstep(0.,hv,length(p-bell))*.5;float k=burn*1.35-n;float gone=smoothstep(0.,.05,k);vec3 em=hot*(exp(-abs(k)*20.)*1.3+exp(-abs(k)*6.)*.3)*step(.001,burn)*step(burn,.999);
    gl_FragColor=vec4(c*a*(1.-gone)+em*a,a*(1.-gone));}`;
  const VSB = `attribute vec3 pos,nor,cen,rnd;attribute vec4 dat;uniform vec2 R,cen2;uniform float pr,scl,burst,kind;uniform vec4 rot;uniform vec3 sa,sb,sc;varying vec3 vN,vP;varying vec2 vUv;varying vec2 vI;varying float vG;
  vec3 ra(vec3 p,vec3 a,float g){float s=sin(g),c=cos(g);return p*c+cross(a,p)*s+a*dot(a,p)*(1.-c);}
  vec3 rz(vec3 p,float g){float s=sin(g),c=cos(g);return vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z);}vec3 rx(vec3 p,float g){float s=sin(g),c=cos(g);return vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);}vec3 ry(vec3 p,float g){float s=sin(g),c=cos(g);return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}
  void main(){vec3 q=pos,n=nor;float k=0.;if(abs(dat.w-sa.x)<.5)k=sa.y;if(abs(dat.w-sb.x)<.5)k=sb.y;if(abs(dat.w-sc.x)<.5)k=sc.y;float b=burst*(.55+.75*rnd.x);float m=max(b,k);vG=m;
    if(kind<.5&&m>0.){vec3 ax=normalize(rnd*2.-1.+.001);float g=m*(1.5+5.*rnd.y);q=cen+ra(q-cen,ax,g);n=ra(n,ax,g);vec3 o=normalize(vec3(cen.x,cen.y*.5,cen.z)+.001);q+=o*m*(1.5+2.6*rnd.z)*(1.+step(.001,k)*.6);q.y+=m*.5-m*m*.9;}
    if(kind<1.5||kind>2.5){q=ry(q,rot.w);n=ry(n,rot.w);}q.y-=1.42;float g=kind>1.5&&kind<2.5?rot.z:kind>2.5?0.:rot.x;if(kind>1.5&&kind<2.5){q.y+=.55;q=rz(q,g);q.y-=.55;q=rz(q,rot.x);n=rz(n,rot.x);}else{q=rx(q,rot.y);n=rx(n,rot.y);q=rz(q,g);n=rz(n,g);}q.y+=1.42;
    vN=n;vP=q;vUv=dat.xy;vI=vec2(dat.z,rnd.x);float w=1.-q.z/6.5;vec2 s=(cen2+vec2(q.x,-q.y)*scl/w)*pr;gl_Position=vec4(s.x/R.x*2.-1.,1.-s.y/R.y*2.,-q.z*.12,1.);}`;
  const FSB = `precision highp float;uniform sampler2D map;uniform float t,crack,heat,glow,burst,kind,fade,flash;uniform vec3 tint,hot;varying vec3 vN,vP;varying vec2 vUv;varying vec2 vI;varying float vG;
  float ht(vec2 u){float v=u.y;float r=exp(-pow((v-.93)*70.,2.))+exp(-pow((v-.885)*90.,2.))+exp(-pow((v-.155)*80.,2.))+exp(-pow((v-.12)*110.,2.))*.7+exp(-pow((v-.655)*90.,2.));
    float band=smoothstep(.67,.69,v)*(1.-smoothstep(.86,.875,v));float x=fract(u.x*12.)-.5,y=(v-.69)/.17;float arch=abs(length(vec2(x*1.9,(y-.45)*.9))-.55);float fr=smoothstep(.13,.04,arch)*step(.3,y)+smoothstep(.12,.04,abs(abs(x)-.29))*step(y,.45);float st=pow(max(0.,1.-length(vec2(x,(y-.42)*.55))*5.5),1.2)*1.4;return r*.9+band*(fr*.6+st);}
  void main(){vec3 N=normalize(vN);float back=gl_FrontFacing?0.:1.;if(back>.5)N=-N;vec3 T1=normalize(cross(vec3(0.,1.,0.),N)+.0001),T2=cross(N,T1);
    vec4 m=texture2D(map,vUv);vec3 col;float inside=max(back,vI.x);float A=1.;
    if(kind<.5&&inside<.5){vec2 e=vec2(.0035,.006);float h0=ht(vUv),hx=ht(vUv+vec2(e.x,0.))-h0,hy=ht(vUv+vec2(0.,e.y))-h0;N=normalize(N-T1*hx*.55-T2*hy*.55);
      vec3 r=reflect(vec3(0.,0.,-1.),N);vec3 env=mix(vec3(.05,.035,.09),vec3(.26,.28,.5),smoothstep(-.7,.9,r.y));
      env+=vec3(1.,.66,.3)*pow(max(dot(r,normalize(vec3(-.75,-.25,.62))),0.),9.)*1.9;env+=vec3(.75,.84,1.)*pow(max(dot(r,normalize(vec3(.62,.66,.42))),0.),26.)*2.3;env+=vec3(1.,.8,.5)*pow(max(dot(r,normalize(vec3(-.2,.9,.4))),0.),14.)*.6;
      float rim=pow(1.-clamp(N.z,0.,1.),2.6);vec3 bz=mix(vec3(.62,.42,.22),vec3(.25,.42,.38),m.a*m.a*.6);col=env*bz*1.7+bz*.1*max(dot(N,normalize(vec3(-.3,.5,.8))),0.);col*=.72+.5*h0*.5+.1;col+=tint*rim*1.15;col*=.62+.38*smoothstep(-1.1,.6,vP.y);
      float on=smoothstep(0.,.07,crack-m.g);float w=(.035+.12*crack)*on;float line=1.-smoothstep(w*.35,w+.012,m.r);line*=step(.001,on);float halo=(1.-smoothstep(0.,w*5.+.04,m.r))*on;
      vec3 g=mix(tint*1.5+.12,hot*1.5,heat);g=mix(g,vec3(1.35,1.2,.95),smoothstep(.7,1.,heat)*.6);float pul=.75+.35*glow;col*=1.-line*.6;col+=g*(line*1.25+halo*halo*.34)*pul;
    }else if(kind<.5){float d=smoothstep(-1.2,.9,vP.y);vec3 g=mix(tint*1.5+.08,hot*1.4,heat);col=g*(.22+.6*glow*heat+.3*glow)*(1.-d*.55)+vec3(.05,.03,.05);}
    else if(kind<1.5||kind>2.5){vec3 r=reflect(vec3(0.,0.,-1.),N);vec3 bz=vec3(.52,.36,.2);col=bz*(.18+.9*pow(max(dot(r,normalize(vec3(-.7,.2,.6))),0.),5.)+.7*pow(max(dot(r,normalize(vec3(.5,.7,.5))),0.),12.));col+=tint*pow(1.-clamp(N.z,0.,1.),2.)*.7;}
    else{vec3 g=mix(tint*1.6+.15,hot*1.5,.35+heat*.65);float f=clamp(N.z,0.,1.);col=mix(vec3(.08,.04,.06),g*(1.+.9*glow),.35+.65*f*f);if(vUv.y>.5)col=vec3(.12,.09,.1)*(.5+f);}
    if(vG>0.){float hh=smoothstep(0.,.25,vG);col=mix(col,hot*(.55+.8*vI.y)+col*.6,hh*.55);}
    col=mix(col,vec3(1.,.96,.88),flash);A=fade;if(vG>.9)A*=clamp(1.-(vG-.9)*(.9+vI.y),0.,1.);gl_FragColor=vec4(col*A,A);}`;
  const FSG = `precision highp float;uniform vec2 R,cen2;uniform float pr,rad,amp,t,rays;uniform vec3 tint;
  void main(){vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/pr-cen2;float l=length(p)/rad;float a=atan(p.y,p.x);float g=exp(-l*l*3.4)+.28*exp(-l*1.9);
    float s=sin(a*7.+t*.35)*.5+sin(a*11.-t*.27)*.3+sin(a*23.+t*.13)*.2;g+=rays*max(s,0.)*exp(-l*1.05)*.75;g*=amp*smoothstep(3.2,1.2,l);gl_FragColor=vec4(tint*g,0.);}`;

  const PROFILE = [[1.0, 0], [.985, .2], [.945, .345], [.865, .43], [.72, .472], [.46, .5], [.16, .53], [-.14, .575], [-.41, .648], [-.63, .755], [-.79, .87], [-.9, .96], [-.965, 1.0], [-1.0, .985], [-.985, .915], [-.8, .8], [-.42, .59], [.1, .475], [.66, .42], [.86, .33], [.92, 0]];
  function lathe(pro, seg, sub, o) {   // → rings of {r,y,nr,ny} by Catmull-Rom, then triangles
    const pts = [], cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); for (let i = 0; i < pro.length - 1; i++) { const g = k => pro[clamp(k, 0, pro.length - 1)], n = i === pro.length - 2 ? sub + 1 : sub; for (let s = 0; s < n; s++) { const t = s / sub; pts.push([Math.max(0, cr(g(i - 1)[1], g(i)[1], g(i + 1)[1], g(i + 2)[1], t)), cr(g(i - 1)[0], g(i)[0], g(i + 1)[0], g(i + 2)[0], t), (i + t) / (pro.length - 1)]); } }
    const out = []; const nrm = i => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; };
    for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < seg; j++) { const v = (ii, jj) => { const p = pts[ii], n = nrm(ii), th = jj / seg * TAU, c = Math.cos(th), s = Math.sin(th); return { p: [p[0] * c, p[1], p[0] * s], n: [n[0] * c, n[1], n[0] * s], u: jj / seg, y: p[1], k: p[2] }; }; const a = v(i, j), b = v(i + 1, j), c = v(i + 1, j + 1), d = v(i, j + 1); out.push([a, c, b], [a, d, c]); } void o; return out; }
  /* the crack map: jittered cells wrapped round the bell. r edge distance · g when this crack opens · a patina */
  function crackMap() {
    const NX = 9, NY = 5, W = 512, Hh = 256, rn = (() => { let s = 77; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), S = []; for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) S.push([(x + .15 + rn() * .7 + (y % 2) * .4) / NX % 1, (y + .15 + rn() * .7) / NY, rn(), rn(), rn()]);
    const nz = []; for (let i = 0; i < 64 * 64; i++) nz.push(rn()); const vn = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), f = x - X, g = y - Y, a = (i, j) => nz[((j % 64 + 64) % 64) * 64 + (i % 64 + 64) % 64], u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(a(X, Y), a(X + 1, Y), u), lerp(a(X, Y + 1), a(X + 1, Y + 1), u), v); };
    const near = (u, v) => { let b1 = 9, b2 = 9, id = 0; const cx = Math.floor(u * NX), cy = Math.floor(v * NY); for (let j = cy - 2; j <= cy + 2; j++) { if (j < 0 || j >= NY) continue; for (let i = cx - 2; i <= cx + 2; i++) { const k = j * NX + ((i % NX) + NX) % NX, s = S[k]; let dx = Math.abs(u - s[0]); dx = Math.min(dx, 1 - dx) * 3.6; const dy = (v - s[1]) * 2, d = dx * dx + dy * dy; if (d < b1) { b2 = b1; b1 = d; id = k; } else if (d < b2) b2 = d; } } return [id, Math.sqrt(b2) - Math.sqrt(b1)]; };
    const IMP = [[.26, .34, 0], [.17, .58, .5], [.35, .2, .75], [.22, .12, 1.05], [.31, .74, 1.2]], px = new Uint8Array(W * Hh * 4);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const u = x / W, v = y / Hh, wu = u + (vn(u * 64, v * 22) - .5) * .022 + (vn(u * 192, v * 60) - .5) * .008, wv = v + (vn(u * 64 + 9, v * 22 + 4) - .5) * .045 + (vn(u * 192, v * 60 + 9) - .5) * .014, e = near((wu + 1) % 1, clamp(wv, 0, .999))[1]; let o = 9; for (const [a, b, c] of IMP) { let dx = Math.abs(u - a); dx = Math.min(dx, 1 - dx) * 3.6; o = Math.min(o, Math.hypot(dx, (v - b) * 2) + c); } const i = (y * W + x) * 4; px[i] = Math.min(255, e * 3.2 * 255); px[i + 1] = Math.min(255, (o / 2.5 + (vn(u * 32, v * 16) - .5) * .12) * 255); px[i + 2] = 0; px[i + 3] = 255 * vn(u * 24, v * 14); }
    return { W, H: Hh, px, S, near };
  }

  const Bel = (() => {
    let B = null;
    /** the one belfry of this table: Bel.get(villain) makes or finds it; Bel.drop() lets it go unless somebody claims it at once */
    function get(id) { if (B && B.host === T.el && B.id === id && !B.dead) { clearTimeout(B.dropT); return B; } if (B) B.destroy(); B = make(id); return B; }
    function drop(ms) { if (!B) return; const b = B; clearTimeout(b.dropT); b.dropT = setTimeout(() => { b.destroy(); if (B === b) B = null; }, ms || 0); }
    function make(id) {
      const V = VIL[id], host = T.el, cv = h('canvas.fn-gl', { 'aria-hidden': 'true' }); let gl = null; if (!/nogl/.test(location.search)) try { gl = cv.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); } catch (e) { gl = null; }
      const b = { id, host, cv, ok: !!gl, dead: false, listeners: [] }, still = calm();
      /* what we aim for (at) and where we are now (is) */
      const at = { bx: innerWidth / 2, by: 300, bs: 80, ex: innerWidth / 2, ey: 160, hv: 420, crack: 0, heat: 0, rage: 0, gain: .82, glow: .5, burn: 0, burst: 0, fade: 1, rays: 0, amp: .6 }, is = Object.assign({}, at); b.at = at; b.is = is;
      const ph = { a: 0, va: 0, x: 0, vx: 0, c: 0, vc: 0, yaw: .25, vy: 0, hurt: 0, flash: 0, sh: [0, 0, 0, 0], shv: 0 }, shards = [[-9, 0, 0], [-9, 0, 0], [-9, 0, 0]]; b.ph = ph; let t0 = performance.now(), last = t0, raf = 0, pr = Math.min(window.devicePixelRatio || 1, 1.6), slow = 0, W = 0, Hh = 0, tex = null, img = null, beat = 0;
      host.classList.add('fn-on'); host.insertBefore(cv, host.children[1] || null);
      const size = () => { W = host.clientWidth; Hh = host.clientHeight; cv.width = Math.round(W * pr); cv.height = Math.round(Hh * pr); }; size(); const onSize = () => { size(); if (b.relayout) b.relayout(); }; window.addEventListener('resize', onSize);
      let G = null; if (gl) try { G = setup(); } catch (e) { console.warn('belfry', e); b.ok = false; } if (!G) { b.ok = false; host.classList.add('fn-flat'); cv.remove(); b.flat = h('div.fn-flatv', { 'aria-hidden': 'true' }, artUrl('villain', id) ? h('img', { src: artUrl('villain', id), alt: '' }) : null); host.insertBefore(b.flat, host.children[1] || null); b.svg = h('div.fn-flatb', { html: bellSVG() }); b.flat.appendChild(b.svg); }
      function sh(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
      function prog(v, f) { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const x = gl.getActiveUniform(p, i).name; u[x] = gl.getUniformLocation(p, x); } return { p, u }; }
      function setup() {
        const pv = prog(VS2, FSV), pb = prog(VSB, FSB), pg = prog(VS2, FSG), quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const M = crackMap(), map = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, map); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, M.W, M.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, M.px); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const D = [], push = (tris, cells) => { const from = D.length / 16; for (const tr of tris) { const cu = (tr[0].u + tr[1].u + tr[2].u) / 3, cy = (tr[0].y + tr[1].y + tr[2].y) / 3; let c = -1, cen = [0, 0, 0], rn = [.5, .5, .5]; if (cells) { c = M.near(cu % 1, clamp((cy + 1) / 2, 0, .999))[0]; const s = M.S[c], y = s[1] * 2 - 1, r = .6, th = s[0] * TAU; cen = [Math.cos(th) * r, y, Math.sin(th) * r]; rn = [s[2], s[3], s[4]]; } const inn = cells && (tr[0].k + tr[1].k + tr[2].k) / 3 > .655 ? 1 : 0; for (const v of tr) D.push(...v.p, ...v.n, ...cen, ...rn, v.u, cells ? (v.y + 1) / 2 : v.k, inn, c); } return [from, D.length / 16 - from]; };
        const bell = push(lathe(PROFILE, 84, 3), true);
        /* the crown loops and the yoke the bell hangs from */
        const knob = lathe([[1.3, 0], [1.28, .1], [1.2, .16], [1.1, .13], [1.02, .2], [.96, .3]], 24, 2); const beam = lathe([[-.62, 0], [-.62, .12], [-.56, .16], [-.5, .1], [0, .115], [.5, .1], [.56, .16], [.62, .12], [.62, 0]], 18, 2).map(t => t.map(v => ({ p: [v.p[1], v.p[0] + 1.42, v.p[2]], n: [v.n[1], v.n[0], v.n[2]], u: v.u, y: v.y, k: v.k }))); const yoke = push(knob, false), bm = push(beam, false);
        /* the clapper: a rod and the burning heart of the bell */
        const clap = push(lathe([[-1.36, 0], [-1.33, .12], [-1.22, .205], [-1.08, .2], [-.97, .1], [-.9, .035], [-.2, .03], [.7, .03], [.7, 0]], 24, 3), false);
        const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(D), gl.STATIC_DRAW); const loc = ['pos', 'nor', 'cen', 'rnd', 'dat'].map(n => gl.getAttribLocation(pb.p, n));
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
        const url = artUrl('villain', id); if (url) { img = new Image(); img.crossOrigin = 'anonymous'; img.onload = () => { if (b.dead) return; try { const c2 = h('canvas'); c2.width = c2.height = 1024; c2.getContext('2d').drawImage(img, 0, 0, 1024, 1024); tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c2); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); b.texAt = performance.now(); } catch (e) { tex = null; host.classList.remove('fn-tex'); } }; img.src = url; }
        return { pv, pb, pg, quad, vb, loc, bell, yoke, bm, clap, map, M };
      }
      const tint = hex3(V.glow), hot = hex3(V.hot);
      function draw(t) {
        const u2 = (p, o) => { for (const k in o) { const l = p.u[k], v = o[k]; if (!l) continue; if (typeof v === 'number') gl.uniform1f(l, v); else gl['uniform' + v.length + 'fv'](l, v); } }; gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const R = [cv.width, cv.height], bx = is.bx, by = is.by, s = is.bs, amp = still ? 0 : 1;
        const flat = p => { gl.useProgram(p.p); gl.bindBuffer(gl.ARRAY_BUFFER, G.quad); const l = gl.getAttribLocation(p.p, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); };
        gl.disable(gl.DEPTH_TEST);
        if (tex && is.burn < 1) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, Math.max(0, cv.height - is.hv * pr), cv.width, is.hv * pr); flat(G.pv); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); u2(G.pv, { R, pr, t, eye: [is.ex, is.ey], foc: V.foc, size: V.size(W, is.hv), hv: is.hv, hurt: ph.hurt * amp, rage: is.rage + .12 * ph.hurt, burn: is.burn, gain: is.gain * Math.min(1, (performance.now() - b.texAt) / 700), still: amp, shock: [ph.sh[0], ph.sh[1], ph.sh[2], ph.sh[3] * amp], tint, hot, bell: [bx, by] }); gl.uniform1i(G.pv.u.tex, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); }
        const glow = is.glow * (1 + .5 * beat), gc = is.heat > .5 || is.burst > 0 ? hot : tint.map((x, i) => lerp(x, hot[i], is.heat)); const halo = (a, r, rays) => { flat(G.pg); u2(G.pg, { R, pr, cen2: [bx, by + s * .1], rad: r, amp: a, t, rays, tint: gc }); gl.drawArrays(gl.TRIANGLES, 0, 3); };
        halo(is.amp * (.34 + .3 * glow) + ph.flash * .8, s * (1.9 + .3 * beat), is.rays);
        if (is.fade > .01) {
          gl.enable(gl.DEPTH_TEST); gl.useProgram(G.pb.p); gl.bindBuffer(gl.ARRAY_BUFFER, G.vb); let o = 0; G.loc.forEach((l, i) => { const n = i === 4 ? 4 : 3; if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 64, o); } o += n * 4; });
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.map); gl.uniform1i(G.pb.u.map, 0); u2(G.pb, { R, pr, cen2: [bx, by], scl: s, rot: [ph.a, ph.x, ph.c, ph.yaw], burst: is.burst, sa: shards[0], sb: shards[1], sc: shards[2], t, crack: is.crack, heat: is.heat, glow, fade: is.fade, flash: ph.flash * .55, tint, hot });
          const part = (k, r) => { gl.uniform1f(G.pb.u.kind, k); gl.drawArrays(gl.TRIANGLES, r[0], r[1]); }; if (is.burst < .02) { part(3, G.bm); part(1, G.yoke); } part(2, G.clap); part(0, G.bell);
          for (let i = 0; i < 5; i++) gl.disableVertexAttribArray(G.loc[i]);
        }
        gl.disable(gl.DEPTH_TEST);
      }
      function frame(ts) {
        if (b.dead) return; raf = requestAnimationFrame(frame); if (!host.isConnected || T.el !== host) { b.destroy(); return; } if (document.hidden) return; let dt = (ts - last) / 1000; if (still && dt < .09) return; last = ts; if (b.ok && dt > .034 && dt < .3) { if (++slow > 26 && pr > .8) { slow = 0; pr = Math.max(.75, pr * .8); size(); } } else slow = Math.max(0, slow - .5); dt = Math.min(dt, .05); const t = (ts - t0) / 1000, k = 1 - Math.exp(-dt * 7), k2 = 1 - Math.exp(-dt * 3);
        for (const q in at) { if (b.snapNext) is[q] = at[q]; else is[q] += (at[q] - is[q]) * (['bx', 'by', 'bs', 'ex', 'ey', 'hv'].includes(q) ? k : q === 'burst' || q === 'burn' ? 1 : k2); } b.snapNext = false; const m = still ? .25 : 1;
        /* the bell is a heavy pendulum, the heart inside it swings late */
        for (let i = 0; i < 2; i++) { const d = dt / 2; ph.va += (-9 * Math.sin(ph.a) - .5 * ph.va + Math.sin(t * .9) * .05) * d; ph.a += ph.va * d; ph.vx += (-16 * ph.x - 1.6 * ph.vx) * d; ph.x += ph.vx * d; ph.vc += (-15 * Math.sin(ph.c + ph.a * .7) - .7 * ph.vc) * d; ph.c += ph.vc * d; if (Math.abs(ph.c) > .42) { ph.c = Math.sign(ph.c) * .42; ph.vc *= -.35; } }
        ph.vy += (-.5 * (ph.yaw - .2 * Math.sin(t * .23)) - .8 * ph.vy) * dt; ph.yaw += ph.vy * dt; ph.a = clamp(ph.a, -.95 * m, .95 * m); ph.hurt *= Math.exp(-dt * 4.2); ph.flash *= Math.exp(-dt * 3.4); if (ph.sh[3] > .004) { ph.sh[2] += ph.shv * dt; ph.sh[3] *= Math.exp(-dt * 1.9); }
        const bt = (t * (.75 + is.heat * .7)) % 1; beat = Math.exp(-bt * 7) + .6 * Math.exp(-Math.abs(bt - .28) * 14); for (const s of shards) if (s[0] >= 0 && s[1] > 0 && s[1] < 30) s[1] += dt * (s[1] < .9 ? .9 : 6);
        if (b.ok) { try { draw(t); } catch (e) { b.ok = false; console.warn('belfry draw', e); } } else { b.svg.style.transform = `translate(${is.bx}px,${is.by}px) scale(${is.bs / 50}) rotate(${-ph.a}rad)`; b.svg.style.opacity = String(is.fade * (is.burst > 0 ? Math.max(0, 1 - is.burst * 2) : 1)); vars(b.svg, { '--ck': is.crack }); b.flat.firstChild && (b.flat.firstChild.style.opacity = String((1 - is.burn) * is.gain)); }
        b.listeners.forEach(f => f(b, t));
      }
      raf = requestAnimationFrame(frame);
      Object.assign(b, {
        W: () => W, H: () => Hh,
        /** a point on the bell's waist in page pixels */
        point: () => ({ x: is.bx + Math.sin(ph.a) * is.bs * 1.5, y: is.by + is.bs * .1 }),
        toll(p) { p = p || 1; ph.va += (Math.random() < .5 ? -1 : 1) * 2.3 * p * (still ? .3 : 1); ph.sh = [is.bx, is.by, 10, 1.1 * p]; ph.shv = 620; ph.flash = Math.max(ph.flash, .12 * p); },
        hit(p, dir) { p = p || .5; ph.va += (dir || (Math.random() - .5)) * 2.2 * p * (still ? .3 : 1); ph.vx -= 1.5 * p; ph.vy += (dir || 0) * 2 * p; ph.vc += (dir || 1) * 2 * p; ph.hurt = Math.min(1, ph.hurt + .35 + .6 * p); ph.flash = Math.min(1, ph.flash + .25 + .4 * p); ph.sh = [is.bx, is.by, 6, .5 + .9 * p]; ph.shv = 520 + 300 * p; },
        /** a piece breaks out of the front of the bell → where it leaves from */
        shard(i) { const s = shards[i % 3]; if (G) { const front = G.M.S.map((q, n) => [n, Math.abs(q[0] - (.25 - ph.yaw / TAU)) + Math.abs(q[1] - (.62 - i * .22)) * .7]).filter(q => !shards.some(z => z[0] === q[0])).sort((a, c) => a[1] - c[1])[0]; s[0] = front[0]; } else s[0] = i; s[1] = .001; return b.point(); },
        /** pieces that are already gone (after a refresh) */
        gone(n) { for (let i = 0; i < Math.min(n, 3); i++) if (shards[i][0] < 0) { b.shard(i); shards[i][1] = 31; } },
        snap() { b.snapNext = true; }, on(f) { b.listeners.push(f); return () => { b.listeners = b.listeners.filter(x => x !== f); }; },
        destroy() { if (b.dead) return; b.dead = true; cancelAnimationFrame(raf); clearTimeout(b.dropT); window.removeEventListener('resize', onSize); cv.remove(); if (b.flat) b.flat.remove(); host.classList.remove('fn-on', 'fn-flat', 'fn-tex'); if (gl) try { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) {} }
      });
      return b;
    }
    return { get, drop, cur: () => B && !B.dead ? B : null };
  })();
  /* the same bell as a drawing: the fallback, the Chronicle and the small marks */
  function bellSVG(o) { o = o || {}; const k = 'bl' + Math.random().toString(36).slice(2, 7); return `<svg viewBox="-60 -80 120 150" class="bell-i" aria-hidden="true"><defs><linearGradient id="${k}" x1="0" x2="1"><stop offset="0" stop-color="#4a2c14"/><stop offset=".22" stop-color="#d79a52"/><stop offset=".4" stop-color="#8a5526"/><stop offset=".72" stop-color="#3a2114"/><stop offset=".9" stop-color="#8d7aa8"/><stop offset="1" stop-color="#2a1a18"/></linearGradient></defs><circle cx="0" cy="58" r="10" fill="${o.heart || '#ffb35c'}"/><path d="M-9-52a9 9 0 0 1 18 0" fill="none" stroke="#7a5026" stroke-width="6"/><path d="M0-50C24-50 25-30 27-6c2 24 10 34 23 50 2 4 0 7-4 7H-46c-4 0-6-3-4-7 13-16 21-26 23-50C-25-30-24-50 0-50z" fill="url(#${k})"/><path d="M-26-14h52M-28-4h56M-44 40h88" stroke="rgba(255,220,160,.4)" stroke-width="1.6" fill="none"/><path class="bell-c" d="M4 8l-9 8 6 9-12 9 4 12M-5 16l-14-3-6-10M1 25l13 4 5 11 12 4M4 8l7-12-4-10 6-11" fill="none" stroke="${o.crack || '#ffdf9a'}" stroke-width="2.4" stroke-linejoin="round" stroke-dasharray="120" style="stroke-dashoffset:calc(120*(1 - var(--ck,${o.ck == null ? 1 : o.ck})))"/></svg>`; }
