"use client";
import { useEffect, useRef } from "react";
const FS = `precision mediump float;uniform vec2 r;uniform float t;uniform vec3 p;
vec2 h2(vec2 q){q=vec2(dot(q,vec2(127.1,311.7)),dot(q,vec2(269.5,183.3)));return fract(sin(q)*43758.5453);}
float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5453);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 q){return n(q)*.55+n(q*2.1+7.)*.3+n(q*4.3+3.)*.15;}
void main(){vec2 u=gl_FragCoord.xy/r;float a=r.x/r.y;
 float persp=1./(1.2-u.y*.9);vec2 q=vec2((u.x-.5)*a*persp*3.4+9.,persp*5.2);q+=.5*vec2(n(q*1.3),n(q*1.3+5.));
 vec2 g=floor(q),f=fract(q);float d1=9.,d2=9.;vec2 id=vec2(0),off=vec2(0);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(float(x),float(y));vec2 c=o+.08+.84*h2(g+o)-f;float d=dot(c,c)*(.75+.6*h(g+o+3.));if(d<d1){d2=d1;d1=d;id=g+o;off=c;}else if(d<d2)d2=d;}
 float edge=sqrt(d2)-sqrt(d1);float hid=h(id);
 vec2 dp=vec2((u.x-p.x)*a,(u.y-p.y)*1.5);float fan=p.z*exp(-dot(dp,dp)*4.5);
 float zone=smoothstep(.34,.72,n(q*.42+vec2(t*.035,-t*.02))+fan*.45);
 float breath=.72+.28*sin(t*(.6+hid)+hid*6.28);
 float tex=fb(q*4.5+id*3.),grain=fb(q*13.+id);
 float seam=exp(-edge*8.5);
 float face=smoothstep(.45,.95,tex*.8+zone*.34+fan*.25)*step(.42,hid+fan*.5);
 float e=(seam*(.12+1.15*zone)+face*.62*zone)*breath*(1.+fan*1.1);
 e*=.12+.88*smoothstep(.02,.34,u.y);
 float lit=clamp(.5-off.y*.9+off.x*.25,0.,1.)*smoothstep(0.,.3,edge);
 vec3 ash=mix(vec3(.035,.024,.02),vec3(.27,.23,.21),lit*(.35+.65*grain)*(.35+.65*tex));
 vec3 c=ash*(1.-seam*.7);
 c+=vec3(.95,.17,.02)*e+vec3(1.,.5,.12)*pow(max(e-.3,0.),1.5)*1.3+vec3(1.,.88,.6)*pow(max(e-.85,0.),1.6)*1.2;
 float top=.80+.16*(fb(vec2(u.x*a*4.,2.))-.5)+.05*(1.-smoothstep(0.,.5,edge));float al=smoothstep(top,top-.16,u.y);
 float haze=smoothstep(1.,.45,u.y)*(.16+.12*n(vec2(u.x*a*2.,t*.4))+fan*.3);
 gl_FragColor=vec4(c*al+vec3(1.,.3,.07)*haze*(1.-al),al+haze*.3*(1.-al));}`;

/** A bed of living coals. Moving the pointer or a finger over it fans the embers; sparks rise from where you fan. */
export function Fire() {
  const bed = useRef<HTMLCanvasElement>(null), air = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const b = bed.current!, a = air.current!, box = b.parentElement!, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gl = b.getContext("webgl", { alpha: true, antialias: false, powerPreference: "low-power" }), x = a.getContext("2d")!;
    let u: Record<string, WebGLUniformLocation | null> = {};
    if (gl) {
      const pr = gl.createProgram()!;
      for (const [k, src] of [[gl.VERTEX_SHADER, "attribute vec2 v;void main(){gl_Position=vec4(v,0,1);}"], [gl.FRAGMENT_SHADER, FS]] as const) { const s = gl.createShader(k)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(pr, s); }
      gl.linkProgram(pr); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, "v"); gl.vertexAttribPointer(gl.getAttribLocation(pr, "v"), 2, gl.FLOAT, false, 0, 0);
      u = { r: gl.getUniformLocation(pr, "r"), t: gl.getUniformLocation(pr, "t"), p: gl.getUniformLocation(pr, "p") };
    }
    let W = 0, H = 0, on = true, raf = 0, last = 0, heat = 0.25, px = 0.62, py = 0.4, tx = px, ty = py;
    const size = () => { W = box.clientWidth; H = box.clientHeight; const q = Math.min(1, 1000 / W); b.width = Math.round(b.clientWidth * q); b.height = Math.round(b.clientHeight * q); gl?.viewport(0, 0, b.width, b.height); const d = Math.min(devicePixelRatio || 1, 1.5); a.width = W * d; a.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); };
    type S = { x: number; y: number; vx: number; vy: number; l: number; m: number; s: number; w: number };
    const sparks: S[] = [], rnd = (p: number, q: number) => p + Math.random() * (q - p);
    const spark = (sx: number): S => { const m = rnd(2.2, 5); return { x: sx, y: H - rnd(8, H * 0.12), vx: rnd(-10, 10), vy: -rnd(50, 150), l: m, m, s: rnd(0.7, 2), w: rnd(0, 6.28) }; };
    const frame = (ms: number) => {
      const t = ms / 1000, dt = Math.min(0.05, last ? t - last : 0.016); last = t;
      px += (tx - px) * dt * 5; py += (ty - py) * dt * 5; heat += (0.22 - heat) * dt * 0.8;
      if (gl) { gl.uniform2f(u.r, b.width, b.height); gl.uniform1f(u.t, t); gl.uniform3f(u.p, px, py, heat); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      if (Math.random() < dt * (5 + heat * 26) && sparks.length < 90) sparks.push(spark(Math.random() < heat ? (px + rnd(-0.08, 0.08)) * W : rnd(0, W)));
      x.clearRect(0, 0, W, H); x.globalCompositeOperation = "lighter";
      for (let i = sparks.length; i--;) { const s = sparks[i]; s.l -= dt; if (s.l <= 0) { sparks.splice(i, 1); continue; }
        s.w += dt * 2.4; s.x += (s.vx + Math.sin(s.w) * 16) * dt; s.y += s.vy * dt; s.vy *= 1 - dt * 0.12; const k = Math.min(1, (s.l / s.m) * 1.6), fl = 0.65 + 0.35 * Math.sin(s.w * 5);
        x.fillStyle = `rgba(255,${120 + 90 * k | 0},${40 + 60 * k | 0},${k * fl * 0.2})`; x.beginPath(); x.arc(s.x, s.y, s.s * 3.6, 0, 7); x.fill(); x.fillStyle = `rgba(255,${170 + 70 * k | 0},120,${k * fl})`; x.beginPath(); x.arc(s.x, s.y, s.s * (0.5 + 0.5 * k), 0, 7); x.fill(); }
      if (on && !still) raf = requestAnimationFrame(frame);
    };
    const fan = (cx: number, cy: number, k: number) => { const r = b.getBoundingClientRect(); tx = (cx - r.left) / r.width; ty = Math.min(0.75, Math.max(0.1, 1 - (cy - r.top) / r.height)); heat = Math.min(1, heat + k); };
    const move = (e: PointerEvent) => fan(e.clientX, e.clientY, Math.min(0.09, Math.hypot(e.movementX, e.movementY) / 420));
    const down = (e: PointerEvent) => { fan(e.clientX, e.clientY, 0.6); for (let i = 0; i < 14; i++) sparks.push(spark(tx * W + rnd(-40, 40))); };
    size(); frame(1200);
    if (still) return;
    const io = new IntersectionObserver((e) => { const v = e[0].isIntersecting && !document.hidden; if (v && !on) { on = true; last = 0; raf = requestAnimationFrame(frame); } else if (!v) { on = false; cancelAnimationFrame(raf); } });
    io.observe(box); const ro = new ResizeObserver(size); ro.observe(box);
    const host = box.closest("section") || box; host.addEventListener("pointermove", move); host.addEventListener("pointerdown", down);
    return () => { on = false; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); host.removeEventListener("pointermove", move); host.removeEventListener("pointerdown", down); };
  }, []);
  return <div className="fire" aria-hidden="true"><canvas ref={bed} className="bed" /><canvas ref={air} className="air" /></div>;
}
