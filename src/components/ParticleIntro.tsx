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
    let u = R()*2-1, a = R()*6.2832, r = 0.8 + Math.pow(R(), 1.25)*15; const s = Math.sqrt(1-u*u);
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

const STORY: { lab: string; h: string; p: string; card: ReactNode }[] = [
  { lab: "01 — The call", h: "One caller.", p: "A homeowner in Chennai with an AC that won't cool. One voice, one request, and the desk is already listening.",
    card: <div className="pi-card">
      <p className="pi-cl">Sample call · seed data</p>
      <div className="pi-msg pi-u"><b>Caller · Tanglish</b>AC cooling aagala. BK-1001 booking status enna?</div>
      <div className="pi-msg pi-a"><b>FrontAgent · get_booking</b>BK-1001 is confirmed: HVAC Compressor Inspection, 29 Nov, 10:00.</div>
    </div> },
  { lab: "02 — Gemini Live", h: "Every language.", p: "Tamil, Telugu, Hindi, Tanglish or Spanish. The desk replies in whatever the caller speaks, even when they switch mid-sentence.",
    card: <div className="pi-card">
      <p className="pi-cl">11 Indian languages fully supported</p>
      <div className="pi-chips">{["English","தமிழ்","తెలుగు","हिंदी","ಕನ್ನಡ","മലയാളം","বাংলা","मराठी","ગુજરાતી","ਪੰਜਾਬੀ","ଓଡ଼ିଆ"].map(l => <span key={l}>{l}</span>)}</div>
      <p className="pi-cn">Plus every language Gemini Live supports. IDs like BK-1001 stay in Latin script.</p>
    </div> },
  { lab: "03 — Sentiment gate −0.50", h: "Frustration detected.", p: "A repeat caller's tone drops below the threshold. The gate is deterministic, so escalation happens the same way every time.",
    card: <div className="pi-card">
      <p className="pi-cl">Gate reading · sample turn</p>
      <div className="pi-meter"><i style={{ left: "25%" }} className="pi-th" /><i style={{ left: "17%" }} className="pi-nd" /></div>
      <div className="pi-scale"><span>−1.00</span><span className="pi-or">score −0.66 ≤ −0.50</span><span>+1.00</span></div>
      <div className="pi-sig"><code>repeat_contact_frustration</code><code>high_frustration_lexicon</code><code>repeat_id_complaint_3x</code></div>
    </div> },
  { lab: "04 — A2A hand-off", h: "Handed off. Nothing repeated.", p: "FrontAgent passes the booking, language and history to the Specialist by reference. The caller never starts over.",
    card: <div className="pi-card">
      <p className="pi-cl">ConversationContext · passed by reference</p>
      <dl className="pi-kv">
        <dt>From → to</dt><dd><span className="pi-bl">FrontAgent</span> → <span className="pi-or">EscalationAgent</span></dd>
        <dt>Booking</dt><dd>BK-1001</dd><dt>Language</dt><dd>ta-IN · Tanglish</dd>
        <dt>History</dt><dd>all turns kept</dd><dt>Questions repeated</dt><dd className="pi-ok">0</dd>
      </dl>
    </div> },
  { lab: "05 — ShiftDesk Holo", h: "Shared context.", p: "Every agent sees the same bookings, stock levels and tickets, grounded in SQLite.",
    card: <div className="pi-card">
      <p className="pi-cl">Tool calls · SQLite grounded</p>
      <ul className="pi-log">
        <li><code>get_booking</code><span>BK-1001 · confirmed</span></li>
        <li><code>get_inventory_item</code><span>SKU-103 · 0 in stock</span></li>
        <li><code>create_ticket</code><span>priority ticket opened</span></li>
      </ul>
    </div> },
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
      // progress from each section's real position, so sections can be any height
      const secs = root.querySelectorAll<HTMLElement>(":scope > .pi-sec");
      let target = 0;
      for (let k = 0; k < Math.min(secs.length, STAGES); k++) {
        const r = secs[k].getBoundingClientRect();
        if (r.top <= 0) target = k + Math.min(-r.top / Math.max(r.height, 1), 1);
      }
      target = Math.min(Math.max(target, 0), STAGES - 1);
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

  const go = (k: number) => rootRef.current?.querySelectorAll(":scope > .pi-sec")[k]?.scrollIntoView({ behavior: "smooth" });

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
          <div className="pi-stats">
            <div><b>11</b><span>Indian languages fully supported</span></div>
            <div><b>100%</b><span>escalation precision and recall on 28 test scenarios</span></div>
            <div><b>4.90/5</b><span>context kept across the hand-off</span></div>
          </div>
        </div>
      </section>
      {STORY.map((s, i) => (
        <section className="pi-sec" key={s.lab} style={{ position: "relative" }}>
          {i === 1 && <div className="pi-langs" aria-hidden="true">{LANGS.map((l, k) =>
            <span key={l} style={{ left: `${46 + (k*37) % 44}%`, top: `${14 + k*10}%`, animationDelay: `${-k}s` }}>{l}</span>)}</div>}
          <div className="pi-txt"><p className="pi-lab">{s.lab}</p><h2 className="pi-h2">{s.h}</h2><p className="pi-p">{s.p}</p>{s.card}</div>
        </section>
      ))}
      <section className="pi-sec pi-desk">{children}</section>
    </div>
  );
}

const CSS = `
.pi-root{position:relative;color:#fff;font-family:"Inter Tight",Inter,system-ui,sans-serif}
.pi-gl{position:fixed;inset:0;width:100%;height:100%;display:block;z-index:0;pointer-events:none}
.pi-sec{position:relative;z-index:1;min-height:82vh;display:flex;align-items:center;padding:72px max(6vw,20px)}
.pi-sec:first-of-type{min-height:92vh}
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
.pi-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:40px;max-width:560px}
.pi-stats div{padding:14px 16px;border-radius:16px;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.08);backdrop-filter:blur(10px)}
.pi-stats b{display:block;font-size:24px;font-weight:500;letter-spacing:-.02em}
.pi-stats span{display:block;font-size:12.5px;line-height:1.4;color:rgba(255,255,255,.55);margin-top:4px}
.pi-card{margin-top:28px;padding:18px 20px;border-radius:18px;background:rgba(10,12,26,.6);border:1px solid rgba(255,255,255,.09);backdrop-filter:blur(12px);max-width:480px;text-shadow:none}
.pi-cl{font:11px/1 "JetBrains Mono",ui-monospace,monospace;color:rgba(255,255,255,.45);margin:0 0 14px}
.pi-cn{font-size:13px;color:rgba(255,255,255,.55);margin:12px 0 0}
.pi-msg{font-size:14.5px;line-height:1.45;padding:10px 14px;border-radius:14px;margin-top:8px;max-width:92%}
.pi-msg b{display:block;font:500 11px "JetBrains Mono",ui-monospace,monospace;margin-bottom:4px;color:rgba(255,255,255,.5)}
.pi-u{background:rgba(255,255,255,.06)}
.pi-a{margin-left:auto;background:rgba(61,123,255,.14);border:1px solid rgba(61,123,255,.3)}
.pi-chips{display:flex;flex-wrap:wrap;gap:8px}
.pi-chips span{font-size:14px;padding:6px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.03)}
.pi-chips span:first-child{border-color:transparent;background:linear-gradient(#0c0e1c,#0c0e1c) padding-box,linear-gradient(90deg,#FF8A3D,#3D7BFF) border-box}
.pi-meter{position:relative;height:10px;border-radius:999px;background:linear-gradient(90deg,#FF8A3D,#9A7BFF 50%,#3D7BFF)}
.pi-meter i{position:absolute;top:50%;transform:translate(-50%,-50%)}
.pi-th{width:2px;height:22px;background:#fff;opacity:.8}
.pi-nd{width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 0 0 4px rgba(255,138,61,.35)}
.pi-scale{display:flex;justify-content:space-between;font:11px "JetBrains Mono",ui-monospace,monospace;color:rgba(255,255,255,.45);margin-top:10px}
.pi-sig{display:flex;flex-wrap:wrap;gap:6px;margin-top:14px}
.pi-sig code,.pi-log code{font:11.5px "JetBrains Mono",ui-monospace,monospace;padding:4px 8px;border-radius:8px;background:rgba(255,138,61,.1);color:#FFB36B}
.pi-kv{display:grid;grid-template-columns:auto 1fr;gap:8px 16px;margin:0;font-size:14px}
.pi-kv dt{color:rgba(255,255,255,.5)}.pi-kv dd{margin:0;text-align:right;font-family:"JetBrains Mono",ui-monospace,monospace;font-size:13px}
.pi-log{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.pi-log li{display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:13.5px;color:rgba(255,255,255,.75)}
.pi-log code{background:rgba(61,123,255,.12);color:#9DBBFF}
.pi-or{color:#FFB36B}.pi-bl{color:#7FA8FF}.pi-ok{color:#8FE3B0}
@media(max-width:600px){.pi-stats{grid-template-columns:1fr}.pi-card{padding:14px 16px}}
.pi-langs{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.pi-langs span{position:absolute;font-size:clamp(15px,1.6vw,22px);color:rgba(255,255,255,.3);animation:pi-fl 9s ease-in-out infinite}
@keyframes pi-fl{50%{transform:translate(10px,-14px);color:rgba(255,255,255,.5)}}
@media(max-width:600px){.pi-sec{align-items:flex-end;padding-bottom:12vh}}
@media(prefers-reduced-motion:reduce){.pi-txt{transition:none}.pi-langs span{animation:none}}
`;
