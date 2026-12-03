// ParticleIntro.tsx — ShiftDesk scroll-driven particle intro (New Era style)
// Drop this file into src/components/. Requires the `three` package (already used by React Three Fiber).
//
// Usage:
//   <ParticleIntro amp={micOrOutputLevel} warm={isSpecialist ? 1 : 0} onOpenDesk={() => ...}>
//     <LiveDesk />            {/* your existing desk renders in the final stage, over the orb */}
//   </ParticleIntro>
//
// amp:  0..1 — live mic level while the caller speaks, or Gemini Live output level while the AI speaks
// warm: 0..1 — 1 when the Specialist (EscalationAgent) is active; the orb shifts to warm orange

import { useEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";

type Props = { amp?: number; warm?: number; onOpenDesk?: () => void; onJudgeTour?: () => void; children?: ReactNode;
  /** fade the particles out in the last stage so the desk's own orb and panels stay clear (default: true when children are passed) */
  fadeAtDesk?: boolean };

const STAGES = 7;

const VERT = `
attribute vec3 p1;attribute vec3 p2;attribute vec3 p3;attribute vec3 p4;attribute vec3 p5;attribute vec3 p6;
attribute vec3 aCol;attribute float aSeed;
uniform float uTime,uFrom,uMix,uStage,uPR,uAmp,uWarm,uSize;
varying vec3 vCol;varying float vA;
vec3 rY(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
vec3 rX(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
vec3 rZ(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
vec3 shape(float k){
  if(k<.5)return rY(position,uTime*.02);
  if(k<1.5)return rX(rY(p1,uTime*.5/(.3+length(p1.xz))),.35);
  if(k<2.5)return rY(p2,uTime*.04);
  if(k<3.5)return rZ(p3,uTime*.12);
  if(k<4.5)return p4;
  if(k<5.5)return rX(rY(p5,uTime*.07),1.05);
  return rY(p6,uTime*.15);
}
float w(float k){return clamp(1.-abs(uStage-k),0.,1.);}
void main(){
  float m=clamp(uMix*1.5-aSeed*.5,0.,1.);m=m*m*(3.-2.*m);
  vec3 pos=mix(shape(uFrom),shape(min(uFrom+1.,6.)),m);
  float w3=w(3.),w4=w(4.),w6=w(6.);
  float d=.05+.25*w(2.);
  pos+=vec3(sin(uTime*.4+aSeed*60.),cos(uTime*.33+aSeed*41.),sin(uTime*.27+aSeed*77.))*d*(1.-w6*.85);
  pos*=1.+w6*(.035*sin(uTime*1.6)+uAmp*.45*(.5+.5*sin(aSeed*120.+uTime*9.))*(.4+.6*aSeed));
  vec3 warm=vec3(1.,.54,.24),blue=vec3(.24,.48,1.);
  vec3 c=aCol;
  c=mix(c,warm*(.7+.5*aSeed),w3*.45);
  c=mix(c,mix(blue,warm,smoothstep(-9.,9.,pos.x))*(.6+.5*aSeed),w4*.8);
  c=mix(c,warm*(.75+.4*aSeed),w6*uWarm*.85);
  vCol=c*(1.+.7*(w(0.)+w(2.))+.6*w3+.4*w4);
  vec4 mv=modelViewMatrix*vec4(pos,1.);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(uSize*(.6+aSeed*.9)*uPR*(9./max(-mv.z,.1)),1.,40.);
  vA=.75+.25*sin(uTime*2.+aSeed*100.);
}`;

const FRAG = `
uniform float uDim;
varying vec3 vCol;varying float vA;
void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;
float a=pow(1.-d*2.,1.8)*vA*.85*uDim;gl_FragColor=vec4(vCol,a);}`;

function buildShapes(N: number) {
  const R = Math.random, g = () => (R() + R() + R() + R() - 2) / 2;
  const P = Array.from({ length: STAGES }, () => new Float32Array(N * 3));
  const col = new Float32Array(N * 3), seed = new Float32Array(N);
  const O = new THREE.Color("#FF8A3D"), A = new THREE.Color("#FFB36B"), V = new THREE.Color("#9A7BFF"),
        B = new THREE.Color("#3D7BFF"), L = new THREE.Color("#7FA8FF"), c = new THREE.Color();
  const set = (k: number, i: number, x: number, y: number, z: number) => { P[k][i*3] = x; P[k][i*3+1] = y; P[k][i*3+2] = z; };
  for (let i = 0; i < N; i++) {
    seed[i] = R();
    let u = R()*2-1, a = R()*6.2832, r = 3 + Math.pow(R(), 1.5)*16; const s = Math.sqrt(1-u*u);
    set(0, i, Math.cos(a)*s*r, u*r*0.7, Math.sin(a)*s*r - 4);                       // deep-space field
    if (i % 10 < 5) set(1, i, g()*0.08, g()*0.08, g()*0.08);                          // single point
    else { r = 0.35 + Math.pow(R(), 1.5)*2.8; a = R()*6.2832; set(1, i, Math.cos(a)*r, g()*0.05*r, Math.sin(a)*r); }
    set(2, i, g()*9, g()*5, g()*6);                                                   // swarm
    a = R()*6.2832; r = 1.6 + Math.pow(R(), 1.8)*11;                                  // black hole
    set(3, i, Math.cos(a)*r, Math.sin(a)*r, -3 + (r - 1.6)*0.45 + g()*0.4);
    const hx = (R()*2 - 1)*18;                                                        // horizon arc
    set(4, i, hx, -2.6 - hx*hx*0.018 - Math.pow(R(), 2.5)*1.8 + g()*0.06, -6 + g()*2);
    if (i % 8 === 0) set(5, i, g()*0.9, g()*0.25, g()*0.9);                           // galaxy
    else { r = Math.pow(R(), 0.75)*6.5 + 0.1; a = (i % 3)*2.094 + r*0.85 + g()*0.5*(1.2 - r/7);
           set(5, i, Math.cos(a)*r, g()*0.25*(1.4 - r/6.5), Math.sin(a)*r); }
    const y = 1 - (i + 0.5)/N*2, rr = Math.sqrt(1 - y*y), ff = i*2.39996, os = 2.1*(1 + g()*0.03);
    set(6, i, Math.cos(ff)*rr*os, y*os, Math.sin(ff)*rr*os);                          // voice orb
    const t = R();
    if (t < 0.45) c.copy(O).lerp(A, R()); else if (t < 0.55) c.copy(V).lerp(t < 0.5 ? O : B, R()*0.5); else c.copy(B).lerp(L, R());
    c.multiplyScalar(0.6 + R()*0.45);
    col[i*3] = c.r; col[i*3+1] = c.g; col[i*3+2] = c.b;
  }
  return { P, col, seed };
}

const STORY = [
  { lab: "01 — The call", h: "One caller.", p: "A homeowner in Chennai with an AC that won't cool. One voice, one request, and the desk is already listening." },
  { lab: "02 — Gemini Live", h: "Every language.", p: "Tamil, Telugu, Hindi, Tanglish or Spanish. The desk replies in whatever the caller speaks, even when they switch mid-sentence." },
  { lab: "03 — Sentiment gate −0.50", h: "Frustration detected.", p: "A repeat caller's tone drops below the threshold. The gate is deterministic, so escalation happens the same way every time." },
  { lab: "04 — A2A hand-off", h: "Handed off. Nothing repeated.", p: "FrontAgent passes the booking, language and history to the Specialist by reference. The caller never starts over." },
  { lab: "05 — ShiftDesk Holo", h: "Shared context.", p: "Every agent sees the same bookings, stock levels and tickets, grounded in SQLite." },
];
const LANGS = ["தமிழ்", "తెలుగు", "हिंदी", "ಕನ್ನಡ", "മലയാളം", "Español", "العربية", "日本語"];

export default function ParticleIntro({ amp = 0, warm = 0, onOpenDesk, onJudgeTour, children, fadeAtDesk }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const live = useRef({ amp, warm, fade: fadeAtDesk ?? children != null });
  live.current.amp = amp; live.current.warm = warm; live.current.fade = fadeAtDesk ?? children != null;

  useEffect(() => {
    const canvas = canvasRef.current!, root = rootRef.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mobile = innerWidth < 768, N = mobile ? 10000 : 20000;
    const { P, col, seed } = buildShapes(N);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    const PR = Math.min(devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(PR); renderer.setClearColor(0x05060f, 1);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);
    camera.position.set(0, 0, 9);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(P[0], 3));
    for (let k = 1; k < STAGES; k++) geo.setAttribute("p" + k, new THREE.BufferAttribute(P[k], 3));
    geo.setAttribute("aCol", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    const U = { uTime: { value: 0 }, uFrom: { value: 0 }, uMix: { value: 0 }, uStage: { value: 0 }, uPR: { value: PR },
                uAmp: { value: 0 }, uWarm: { value: 0 }, uSize: { value: mobile ? 2.6 : 2.2 }, uDim: { value: 1 } };
    const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
    const group = new THREE.Group(); group.add(pts); scene.add(group);

    let wide = innerWidth > 900;
    const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix(); wide = innerWidth > 900; };
    resize(); addEventListener("resize", resize);
    let mx = 0, my = 0;
    const onMove = (e: PointerEvent) => { mx = e.clientX/innerWidth - .5; my = e.clientY/innerHeight - .5; };
    addEventListener("pointermove", onMove);

    const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.classList.add("pi-in")), { threshold: .35 });
    root.querySelectorAll(".pi-txt").forEach(t => io.observe(t));

    let cur = 0, amp = 0, raf = 0, running = true;
    const t0 = performance.now();
    const frame = (now: number) => {
      if (!running) return;
      const t = reduced ? 20 : (now - t0)/1000;
      const top = root.getBoundingClientRect().top;                // works whether the page or a container scrolls
      const target = Math.min(Math.max(-top/innerHeight, 0), STAGES - 1);
      cur = reduced ? target : cur + (target - cur)*0.08;
      let from = Math.floor(cur); if (from >= STAGES - 1) from = STAGES - 2;
      const f = Math.min(Math.max((cur - from - .15)/.7, 0), 1), mix = f*f*(3 - 2*f);
      U.uTime.value = t; U.uFrom.value = from; U.uMix.value = mix; U.uStage.value = from + mix;
      U.uDim.value = live.current.fade ? 1 - 0.88*Math.max(0, from + mix - 5) : 1;
      amp += (live.current.amp - amp)*0.15; U.uAmp.value = amp;
      U.uWarm.value += (live.current.warm - U.uWarm.value)*0.05;
      group.position.x += ((wide ? 1.9 : 0) - group.position.x)*0.05;
      group.position.y += ((wide ? 0 : 2.2) - group.position.y)*0.05;
      if (!reduced) { camera.position.x += (mx*0.8 - camera.position.x)*0.04; camera.position.y += (-my*0.5 - camera.position.y)*0.04; }
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      raf = requestAnimationFrame(frame);
    };
    const onVis = () => { if (document.hidden) { running = false; cancelAnimationFrame(raf); } else if (!running) { running = true; raf = requestAnimationFrame(frame); } };
    document.addEventListener("visibilitychange", onVis);
    raf = requestAnimationFrame(frame);

    return () => {
      running = false; cancelAnimationFrame(raf);
      removeEventListener("resize", resize); removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVis); io.disconnect();
      geo.dispose(); mat.dispose(); renderer.dispose();
    };
  }, []);

  const go = (k: number) => rootRef.current?.children[k + 1]?.scrollIntoView({ behavior: "smooth" });

  return (
    <div ref={rootRef} className="pi-root">
      <style>{CSS}</style>
      <canvas ref={canvasRef} className="pi-gl" aria-hidden="true" />
      <section className="pi-sec">
        <div className="pi-txt">
          <p className="pi-lab">ShiftDesk Holo · Chennai HVAC &amp; appliance service</p>
          <h1 className="pi-h1">Voice desk for frontline teams.</h1>
          <p className="pi-p">Answers in the caller's language. Hands off without repeats.</p>
          <div className="pi-cta">
            <button className="pi-btn pi-pri" onClick={() => { go(6); onOpenDesk?.(); }}>Open Live Desk</button>
            <button className="pi-btn" onClick={() => { go(1); onJudgeTour?.(); }}>Take the Judge Tour</button>
          </div>
        </div>
      </section>
      {STORY.map((s, i) => (
        <section className="pi-sec" key={s.lab} style={{ position: "relative" }}>
          {i === 1 && <div className="pi-langs" aria-hidden="true">{LANGS.map((l, k) =>
            <span key={l} style={{ left: `${46 + (k*37) % 44}%`, top: `${14 + k*10}%`, animationDelay: `${-k}s` }}>{l}</span>)}</div>}
          <div className="pi-txt"><p className="pi-lab">{s.lab}</p><h2 className="pi-h2">{s.h}</h2><p className="pi-p">{s.p}</p></div>
        </section>
      ))}
      <section className="pi-sec pi-desk">{children}</section>
    </div>
  );
}

const CSS = `
.pi-root{position:relative;color:#fff;font-family:"Inter Tight",Inter,system-ui,sans-serif}
.pi-gl{position:fixed;inset:0;width:100%;height:100%;display:block;z-index:0;pointer-events:none}
.pi-sec{position:relative;z-index:1;min-height:100vh;display:flex;align-items:center;padding:96px max(6vw,20px)}
.pi-desk{display:block}
.pi-txt{max-width:540px;opacity:0;transform:translateY(16px);transition:opacity .6s ease-out,transform .6s ease-out;text-shadow:0 2px 24px rgba(5,6,15,.9)}
.pi-txt.pi-in{opacity:1;transform:none}
.pi-lab{font:12px/1 "JetBrains Mono",ui-monospace,monospace;color:rgba(255,255,255,.45);margin:0 0 18px}
.pi-h1,.pi-h2{font-weight:500;letter-spacing:-.035em;line-height:1.02;margin:0 0 20px}
.pi-h1{font-size:clamp(44px,7vw,96px)}.pi-h2{font-size:clamp(40px,5.6vw,80px)}
.pi-p{color:rgba(255,255,255,.7);font-size:17px;margin:0;max-width:44ch}
.pi-cta{display:flex;flex-wrap:wrap;gap:12px;margin-top:32px}
.pi-btn{font-family:inherit;font-weight:500;font-size:15px;color:#fff;min-height:46px;padding:0 22px;border-radius:999px;cursor:pointer;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.03);backdrop-filter:blur(12px)}
.pi-btn:hover{background:rgba(255,255,255,.07)}
.pi-pri{border:0;background:linear-gradient(90deg,#FF8A3D,#9A7BFF 50%,#3D7BFF);color:#0a0b14}
.pi-langs{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.pi-langs span{position:absolute;font-size:clamp(15px,1.6vw,22px);color:rgba(255,255,255,.3);animation:pi-fl 9s ease-in-out infinite}
@keyframes pi-fl{50%{transform:translate(10px,-14px);color:rgba(255,255,255,.5)}}
@media(max-width:600px){.pi-sec{align-items:flex-end;padding-bottom:12vh}}
@media(prefers-reduced-motion:reduce){.pi-txt{transition:none}.pi-langs span{animation:none}}
`;
