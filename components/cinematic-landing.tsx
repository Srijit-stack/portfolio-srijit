"use client";

import { useEffect, useRef } from "react";

interface ProgressState {
  target: number;
  current: number;
  scrollYNormTarget: number;
  scrollYNorm: number;
  mouseX: number;
  mouseY: number;
  smoothMouseX: number;
  smoothMouseY: number;
}

const VERTEX_SHADER = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

// Unified dark-purple atmospheric shader:
// - 0.00 -> 0.32: Pure black + subtle violet aura behind the opening mask emblem
// - 0.32 -> 0.78: Deep obsidian-black + metallic sheen + slow Wakandan vibranium energy waves
// - 0.78 -> 1.00+: Smoothly settles into a calmer, darker atmospheric background behind the rest of the site
const PLASMA_FRAGMENT_SHADER = `
  precision highp float;

  uniform vec2 u_res;
  uniform float u_time;
  uniform float u_progress;
  uniform float u_scrollDrift;
  uniform float u_mobile;
  uniform vec2 u_mouse;

  float hash(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      if (u_mobile > 0.5 && i >= 3) break;
      v += a * noise(p);
      p = rot * p * 2.05 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  float ridgeFbm(vec2 p) {
    float v = 0.0;
    float a = 0.54;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      if (u_mobile > 0.5 && i >= 3) break;
      float n = 1.0 - abs(noise(p) * 2.0 - 1.0);
      v += a * n * n;
      p = rot * p * 2.13 + vec2(3.1, 6.7);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_res.xy) / min(u_res.x, u_res.y);
    uv += u_mouse * 0.022;

    float aspectScale = clamp(u_res.x / max(1.0, u_res.y), 0.75, 1.85);
    vec2 pUV = vec2(uv.x / mix(1.0, aspectScale * 0.82, 0.65), uv.y);

    float p = u_progress;
    float t = u_time;

    // Pure black / near-black base transitioning smoothly into deep obsidian / dark violet ambient base
    float settleBase = smoothstep(0.66, 0.92, p);
    vec3 col = mix(vec3(0.0), vec3(0.012, 0.006, 0.022), settleBase);

    // Subtle deep violet aura behind the opening emblem video (ONLY 0.00 -> 0.32)
    float flowerAura = 1.0 - smoothstep(0.18, 0.33, p);
    if (flowerAura > 0.005) {
      float cr = length(uv);
      float aura = exp(-cr * cr / 0.045) * 0.28 + exp(-cr * cr / 0.14) * 0.12;
      col += vec3(0.28, 0.05, 0.55) * aura * flowerAura;
    }

    // Mid-Scroll Stage (0.30 -> 0.84): Deep Obsidian Metal + Restrained Wakandan Vibranium Energy Waves
    float wakandaIn = smoothstep(0.30, 0.44, p);
    float wakandaOut = 1.0 - smoothstep(0.68, 0.86, p);
    float wakandaVis = wakandaIn * wakandaOut;

    if (wakandaVis > 0.004) {
      // Brushed dark obsidian metallic sheen
      float microGrain = noise(vec2(pUV.x * 16.0 + u_mouse.x * 0.35, pUV.y * 86.0));
      float surfaceDepth = fbm(pUV * 1.45 + vec2(t * 0.025, -t * 0.018));
      vec3 obsidianMetal = mix(
        vec3(0.010, 0.008, 0.018),
        vec3(0.032, 0.022, 0.052),
        surfaceDepth * 0.74 + microGrain * 0.26
      );

      // Slow traveling vibranium energy wave fronts
      float w1Pos = fract(t * 0.042 + p * 0.22) * 2.8 - 1.4;
      float w1Coord = pUV.x * 0.78 + pUV.y * 0.54 + (surfaceDepth - 0.5) * 0.18;
      float wave1 = exp(-pow((w1Coord - w1Pos) * 4.0, 2.0));

      float w2Pos = fract(t * 0.029 + 0.46 + p * 0.16) * 2.8 - 1.4;
      float w2Coord = -pUV.x * 0.62 + pUV.y * 0.76 + (microGrain - 0.5) * 0.08;
      float wave2 = exp(-pow((w2Coord - w2Pos) * 3.5, 2.0)) * 0.72;

      // Subtle low-frequency kinetic shimmer across perimeter
      float ripple = 0.5 + 0.5 * sin(pUV.y * 5.2 - t * 0.45 + surfaceDepth * 2.8);
      float edgeWeight = smoothstep(0.20, 0.85, length(pUV));

      // Preserve deep dark obsidian contrast pocket behind centered SRIJIT BABU text
      float centerDist = length(uv * vec2(0.68, 1.24));
      float centerQuiet = mix(0.20, 1.0, smoothstep(0.18, 0.62, centerDist));

      float energy = clamp(((wave1 + wave2) * 0.88 + ripple * edgeWeight * 0.14) * centerQuiet, 0.0, 1.0);

      vec3 vibraniumDeep = vec3(0.11, 0.025, 0.24);
      vec3 vibraniumGlow = vec3(0.32, 0.10, 0.58);
      vec3 energyCol = mix(vec3(0.0), vibraniumDeep, smoothstep(0.06, 0.52, energy));
      energyCol = mix(energyCol, vibraniumGlow, smoothstep(0.45, 0.94, energy) * 0.68);

      col += (obsidianMetal + energyCol) * wakandaVis;
    }

    // Settled Continuous Portfolio Atmosphere (0.66 -> 1.00+): Untouched calm dark-violet backdrop behind normal sections
    float settle = smoothstep(0.66, 0.92, p);
    if (settle > 0.004) {
      float flowT = t * 0.16 + min(p, 1.0) * 2.4 + u_scrollDrift * 0.35;
      vec2 driftUV = pUV + vec2(0.0, u_scrollDrift * 0.10 * settle);

      vec2 q = vec2(
        fbm(driftUV * 1.65 + vec2(flowT * 0.24, -flowT * 0.18)),
        fbm(driftUV * 1.65 + vec2(5.2, 1.3) + vec2(-flowT * 0.20, flowT * 0.26))
      );
      vec2 w = vec2(
        fbm(driftUV * 2.45 + 2.2 * q + vec2(1.7, 9.2) - vec2(flowT * 0.28, 0.0)),
        fbm(driftUV * 2.45 + 2.2 * q + vec2(8.3, 2.8) + vec2(0.0, flowT * 0.26))
      );

      vec2 warped = driftUV + (w - 0.5) * 0.56 + (q - 0.5) * 0.30;
      float cloudField = fbm(warped * 2.75 + vec2(flowT * 0.20, -flowT * 0.16));
      float smokeDetail = fbm(warped * 4.8 - w * 2.2 + vec2(-flowT * 0.24, flowT * 0.20));
      float sharpPlasma = pow(clamp(ridgeFbm(warped * 3.5 + q * 1.9 - vec2(flowT * 0.22)), 0.0, 1.0), 1.85);

      float massUnion = 0.48 + 0.38 * cloudField;
      float shadowPockets = smoothstep(0.24, 0.80, smokeDetail);
      float density = massUnion * (0.42 + 0.52 * cloudField + 0.14 * sharpPlasma) * 0.44;

      float centerDist = length(uv * vec2(0.70, 1.18));
      float centerReadability = mix(0.24, 1.0, smoothstep(0.14, 0.60, centerDist));
      centerReadability = mix(centerReadability, 0.62, 0.7);
      float d = clamp(density * centerReadability, 0.0, 1.0);

      vec3 deepViolet       = vec3(0.06, 0.010, 0.14);
      vec3 darkPurple       = vec3(0.16, 0.025, 0.34);
      vec3 richPurple       = vec3(0.30, 0.055, 0.56);
      vec3 controlledPurple = vec3(0.45, 0.12,  0.74);

      vec3 settledCol = vec3(0.0);
      settledCol = mix(settledCol, deepViolet,       smoothstep(0.02, 0.22, d));
      settledCol = mix(settledCol, darkPurple,       smoothstep(0.18, 0.42, d));
      settledCol = mix(settledCol, richPurple,       smoothstep(0.36, 0.64, d) * (0.75 + 0.25 * shadowPockets));
      settledCol = mix(settledCol, controlledPurple, smoothstep(0.55, 0.84, d) * 0.35);

      settledCol *= mix(0.52, 1.04, shadowPockets);
      col += settledCol * (0.42 * settle);
    }

    // Subtle dark outer framing (gentler once settled into normal sections)
    float outerBlack = smoothstep(1.42, 0.42, length(uv * vec2(0.74, 0.94)));
    col *= mix(mix(0.10, 0.45, settleBase), 1.0, outerBlack);

    gl_FragColor = vec4(col, 1.0);
  }
`;

interface WakandanGlyph {
  x: number;
  y: number;
  size: number;
  rot: number;
  period: number;
  phase: number;
  variant: 0 | 1 | 2;
}

interface OrganicParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  size: number;
  alpha: number;
  tone: 0 | 1 | 2;
}

function clamp01(v: number) {
  return Math.min(1, Math.max(0, v));
}

function mix(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function drawWakandanGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rot: number,
  variant: 0 | 1 | 2,
  alpha: number,
  dpr: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.lineWidth = Math.max(0.8, dpr * 0.9);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = `rgba(178, 134, 248, ${alpha})`;

  if (variant === 0) {
    // Wakandan triangle-diamond vibranium seal
    ctx.beginPath();
    ctx.moveTo(0, -radius);
    ctx.lineTo(radius * 0.866, radius * 0.5);
    ctx.lineTo(-radius * 0.866, radius * 0.5);
    ctx.closePath();
    ctx.stroke();

    const r2 = radius * 0.42;
    ctx.beginPath();
    ctx.moveTo(0, -r2);
    ctx.lineTo(r2 * 0.65, 0);
    ctx.lineTo(0, r2);
    ctx.lineTo(-r2 * 0.65, 0);
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -radius * 1.18);
    ctx.lineTo(0, -radius * 0.68);
    ctx.moveTo(0, radius * 0.55);
    ctx.lineTo(0, radius * 0.92);
    ctx.stroke();
  } else if (variant === 1) {
    // Nested architectural chevrons with horizontal trace ticks
    for (let k = 0; k < 3; k++) {
      const s = radius * (1 - k * 0.28);
      const yOff = (k - 1) * radius * 0.24;
      ctx.beginPath();
      ctx.moveTo(-s * 0.72, yOff + s * 0.36);
      ctx.lineTo(0, yOff - s * 0.36);
      ctx.lineTo(s * 0.72, yOff + s * 0.36);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-radius * 1.05, 0);
    ctx.lineTo(-radius * 0.68, 0);
    ctx.moveTo(radius * 0.68, 0);
    ctx.lineTo(radius * 1.05, 0);
    ctx.stroke();
  } else {
    // Segmented hexagon frame with inner cross-diamond
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a0 = (k / 6) * Math.PI * 2 + 0.14;
      const a1 = ((k + 1) / 6) * Math.PI * 2 - 0.14;
      ctx.moveTo(Math.cos(a0) * radius, Math.sin(a0) * radius);
      ctx.lineTo(Math.cos(a1) * radius, Math.sin(a1) * radius);
    }
    ctx.stroke();

    const rIn = radius * 0.36;
    ctx.beginPath();
    ctx.moveTo(0, -rIn);
    ctx.lineTo(rIn, 0);
    ctx.lineTo(0, rIn);
    ctx.lineTo(-rIn, 0);
    ctx.closePath();
    ctx.stroke();
  }

  ctx.restore();
}

function compileShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function CinematicLanding() {
  const sectionRef = useRef<HTMLElement>(null);
  const plasmaCanvasRef = useRef<HTMLCanvasElement>(null);
  const detailCanvasRef = useRef<HTMLCanvasElement>(null);
  const identityRef = useRef<HTMLDivElement>(null);
  const emblemVideoRef = useRef<HTMLVideoElement>(null);
  const midCopyRef = useRef<HTMLDivElement>(null);
  const scrollHintRef = useRef<HTMLDivElement>(null);

  const progressRef = useRef<ProgressState>({
    target: 0,
    current: 0,
    scrollYNormTarget: 0,
    scrollYNorm: 0,
    mouseX: 0,
    mouseY: 0,
    smoothMouseX: 0,
    smoothMouseY: 0,
  });

  // Compute normalized scroll progress 0 -> 1 across the cinematic landing section
  // plus continuous subtle scroll drift for the rest of the portfolio
  useEffect(() => {
    const updateScrollTarget = () => {
      const section = sectionRef.current;
      if (!section) return;
      const rect = section.getBoundingClientRect();
      const vh = Math.max(window.innerHeight, 480);
      const totalSpan = Math.max(1, section.offsetHeight - vh * 0.85);
      progressRef.current.target = clamp01(-rect.top / totalSpan);
      progressRef.current.scrollYNormTarget = Math.max(0, window.scrollY / vh);
    };

    updateScrollTarget();
    window.addEventListener("scroll", updateScrollTarget, { passive: true });
    window.addEventListener("resize", updateScrollTarget, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateScrollTarget);
      window.removeEventListener("resize", updateScrollTarget);
    };
  }, []);

  // Subtle pointer parallax
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      if (event.pointerType && event.pointerType !== "mouse") return;
      progressRef.current.mouseX = (event.clientX / window.innerWidth) * 2 - 1;
      progressRef.current.mouseY = -((event.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  // Unified ambient WebGL + Canvas2D loop across the entire continuous portfolio environment
  useEffect(() => {
    const plasmaCanvas = plasmaCanvasRef.current;
    const detailCanvas = detailCanvasRef.current;
    if (!plasmaCanvas || !detailCanvas) return;

    const isMobile = window.innerWidth < 768;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const gl = plasmaCanvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      powerPreference: "high-performance",
    });

    let glProgram: WebGLProgram | null = null;
    let glBuffer: WebGLBuffer | null = null;
    let uRes: WebGLUniformLocation | null = null;
    let uTime: WebGLUniformLocation | null = null;
    let uProgress: WebGLUniformLocation | null = null;
    let uScrollDrift: WebGLUniformLocation | null = null;
    let uMobile: WebGLUniformLocation | null = null;
    let uMouse: WebGLUniformLocation | null = null;

    if (gl) {
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, PLASMA_FRAGMENT_SHADER);
      if (vs && fs) {
        glProgram = gl.createProgram();
        if (glProgram) {
          gl.attachShader(glProgram, vs);
          gl.attachShader(glProgram, fs);
          gl.linkProgram(glProgram);
          if (gl.getProgramParameter(glProgram, gl.LINK_STATUS)) {
            gl.useProgram(glProgram);
            glBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, glBuffer);
            gl.bufferData(
              gl.ARRAY_BUFFER,
              new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
              gl.STATIC_DRAW
            );
            const posLoc = gl.getAttribLocation(glProgram, "a_position");
            gl.enableVertexAttribArray(posLoc);
            gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

            uRes = gl.getUniformLocation(glProgram, "u_res");
            uTime = gl.getUniformLocation(glProgram, "u_time");
            uProgress = gl.getUniformLocation(glProgram, "u_progress");
            uScrollDrift = gl.getUniformLocation(glProgram, "u_scrollDrift");
            uMobile = gl.getUniformLocation(glProgram, "u_mobile");
            uMouse = gl.getUniformLocation(glProgram, "u_mouse");
          }
        }
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      }
    }

    const ctx = detailCanvas.getContext("2d");

    // 1. Faint Off-Center Wakandan Geometric Symbols (0.30 -> 0.84, kept strictly outside central text)
    const desktopGlyphAnchors: Array<{ x: number; y: number; size: number; rot: number; period: number; phase: number; variant: 0 | 1 | 2 }> = [
      { x: 0.14, y: 0.24, size: 22, rot: 0, period: 13, phase: 0.08, variant: 0 },
      { x: 0.86, y: 0.26, size: 24, rot: Math.PI / 6, period: 15, phase: 0.34, variant: 1 },
      { x: 0.12, y: 0.72, size: 20, rot: -Math.PI / 6, period: 14, phase: 0.62, variant: 2 },
      { x: 0.88, y: 0.74, size: 22, rot: 0, period: 16, phase: 0.85, variant: 0 },
      { x: 0.24, y: 0.50, size: 18, rot: Math.PI / 4, period: 12, phase: 0.48, variant: 1 },
      { x: 0.76, y: 0.48, size: 18, rot: -Math.PI / 4, period: 14, phase: 0.18, variant: 2 },
      { x: 0.34, y: 0.16, size: 16, rot: 0, period: 17, phase: 0.72, variant: 2 },
      { x: 0.66, y: 0.84, size: 16, rot: 0, period: 15, phase: 0.41, variant: 1 },
    ];
    const wakandanGlyphs: WakandanGlyph[] = (
      isMobile ? desktopGlyphAnchors.slice(0, 4) : desktopGlyphAnchors
    ).map((g) => ({ ...g }));

    // 2. Subtle Floating Vibranium Particles (restrained count & gentle drift, quiet near center text)
    const particleCount = isMobile ? 42 : 95;
    const particles: OrganicParticle[] = Array.from({ length: particleCount }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.018,
      vy: -(0.012 + Math.random() * 0.026),
      phase: Math.random() * Math.PI * 2,
      size: 0.65 + Math.random() * 1.15,
      alpha: 0.26 + Math.random() * 0.44,
      tone: i % 5 === 0 ? 0 : i % 2 === 0 ? 2 : 1,
    }));

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      for (const c of [plasmaCanvas, detailCanvas]) {
        c.width = Math.floor(w * dpr);
        c.height = Math.floor(h * dpr);
        c.style.width = `${w}px`;
        c.style.height = `${h}px`;
      }
      if (gl) {
        gl.viewport(0, 0, plasmaCanvas.width, plasmaCanvas.height);
      }
    };

    resize();
    window.addEventListener("resize", resize);

    let rafId = 0;
    const start = performance.now();
    let prev = start;

    const tick = (now: number) => {
      const dt = Math.min((now - prev) / 1000, 0.05);
      prev = now;
      const elapsed = reducedMotion ? 0 : (now - start) / 1000;

      const st = progressRef.current;
      st.current += (st.target - st.current) * Math.min(1, dt * 12);
      st.scrollYNorm += (st.scrollYNormTarget - st.scrollYNorm) * Math.min(1, dt * 8);
      st.smoothMouseX += (st.mouseX - st.smoothMouseX) * Math.min(1, dt * 5);
      st.smoothMouseY += (st.mouseY - st.smoothMouseY) * Math.min(1, dt * 5);

      const p = st.current;
      const settle = smoothstep(0.66, 0.92, p);

      // Update DOM editorial layers cleanly based strictly on scroll progress p
      const idAlpha = 1 - smoothstep(0.16, 0.32, p);
      if (identityRef.current) {
        const idScale = 1 + smoothstep(0.16, 0.34, p) * 0.06;
        identityRef.current.style.opacity = `${idAlpha}`;
        identityRef.current.style.transform = `scale(${idScale})`;
        identityRef.current.style.visibility = idAlpha <= 0.01 ? "hidden" : "visible";
      }

      const emblemVideo = emblemVideoRef.current;
      if (emblemVideo && emblemVideo.readyState >= 1) {
        if (!emblemVideo.muted) emblemVideo.muted = true;
        if (reducedMotion) {
          if (!emblemVideo.paused) emblemVideo.pause();
          if (Math.abs(emblemVideo.currentTime - 4.27) > 0.05) emblemVideo.currentTime = 4.27;
        } else if (idAlpha > 0.01) {
          if (emblemVideo.currentTime < 4.25 || emblemVideo.currentTime >= 7.12) {
            emblemVideo.currentTime = 4.27;
          }
          if (emblemVideo.paused) {
            void emblemVideo.play().catch(() => {});
          }
        } else if (!emblemVideo.paused) {
          emblemVideo.pause();
        }
      }

      if (midCopyRef.current) {
        const fadeIn = smoothstep(0.38, 0.48, p);
        const fadeOut = 1 - smoothstep(0.65, 0.74, p);
        const midAlpha = fadeIn * fadeOut;
        const midY = (1 - fadeIn) * 18 - smoothstep(0.65, 0.74, p) * 24;
        midCopyRef.current.style.opacity = `${midAlpha}`;
        midCopyRef.current.style.transform = `translate(-50%, calc(-50% + ${midY}px))`;
        midCopyRef.current.style.visibility = midAlpha <= 0.01 ? "hidden" : "visible";
      }

      if (scrollHintRef.current) {
        const hintAlpha = (1 - smoothstep(0.05, 0.18, p)) * 0.65;
        scrollHintRef.current.style.opacity = `${hintAlpha}`;
      }

      // Render Unified WebGL Background (continuous across entire portfolio!)
      if (gl && glProgram) {
        gl.useProgram(glProgram);
        gl.uniform2f(uRes, plasmaCanvas.width, plasmaCanvas.height);
        gl.uniform1f(uTime, elapsed);
        gl.uniform1f(uProgress, p);
        gl.uniform1f(uScrollDrift, st.scrollYNorm);
        gl.uniform1f(uMobile, isMobile ? 1.0 : 0.0);
        gl.uniform2f(uMouse, st.smoothMouseX, st.smoothMouseY);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // Render Canvas 2D Details
      if (ctx) {
        const w = detailCanvas.width;
        const h = detailCanvas.height;
        const minDim = Math.min(w, h);

        ctx.clearRect(0, 0, w, h);

        if (!gl) {
          ctx.fillStyle = "#030206";
          ctx.fillRect(0, 0, w, h);
        }

        // STAGE 2 (0.30 -> 0.84): WAKANDAN GEOMETRIC VIBRANIUM LATTICE, PULSES & FAINT SYMBOLS
        const wakandaIn = smoothstep(0.30, 0.44, p);
        const wakandaOut = 1 - smoothstep(0.68, 0.86, p);
        const wakandaVis = wakandaIn * wakandaOut;

        if (wakandaVis > 0.01) {
          const cell = (isMobile ? 74 : 92) * dpr;
          const rowH = cell * 0.8660254;
          const parX = st.smoothMouseX * 8 * dpr;
          const parY = -st.smoothMouseY * 8 * dpr;
          const cols = Math.ceil(w / cell) + 2;
          const rows = Math.ceil(h / rowH) + 2;
          const startX = -cell + (parX % cell);
          const startY = -rowH + (parY % rowH);

          const w1Pos = ((elapsed * 0.042 + p * 0.22) % 1) * 2.8 - 1.4;
          const w2Pos = ((elapsed * 0.029 + 0.46 + p * 0.16) % 1) * 2.8 - 1.4;

          const waveAt = (sx: number, sy: number) => {
            const nx = (sx - w * 0.5) / minDim;
            const ny = (sy - h * 0.5) / minDim;
            const c1 = nx * 0.78 + ny * 0.54;
            const c2 = -nx * 0.62 + ny * 0.76;
            const v1 = Math.exp(-Math.pow((c1 - w1Pos) * 3.8, 2));
            const v2 = Math.exp(-Math.pow((c2 - w2Pos) * 3.4, 2)) * 0.8;
            return clamp01(v1 + v2);
          };

          const centerQuietAt = (sx: number, sy: number) => {
            const dxN = (sx - w * 0.5) / w;
            const dyN = (sy - h * 0.5) / h;
            return smoothstep(0.14, 0.42, Math.hypot(dxN * 1.35, dyN * 1.85));
          };

          // Pass 1: Etched dark metallic obsidian isometric weave (single batched stroke)
          ctx.beginPath();
          for (let r = 0; r < rows; r++) {
            const y0 = startY + r * rowH;
            const y1 = y0 + rowH;
            const xOffset = (r % 2) * (cell * 0.5);
            for (let c = 0; c < cols; c++) {
              const x0 = startX + c * cell + xOffset;
              const xMid = x0 + cell * 0.5;
              const x1 = x0 + cell;
              // Isometric chevron & diamond frame seams
              ctx.moveTo(x0, y0);
              ctx.lineTo(x1, y0);
              ctx.moveTo(x0, y0);
              ctx.lineTo(xMid, y1);
              ctx.moveTo(x1, y0);
              ctx.lineTo(xMid, y1);
            }
          }
          ctx.lineWidth = Math.max(0.6, 0.75 * dpr);
          ctx.strokeStyle = `rgba(124, 96, 176, ${0.075 * wakandaVis})`;
          ctx.stroke();

          // Pass 2: Restrained vibranium purple glow illuminating lattice segments as waves pass
          const litNodes: Array<{ x: number; y: number; a: number }> = [];
          ctx.lineCap = "round";

          for (let r = 0; r < rows; r++) {
            const y0 = startY + r * rowH;
            const y1 = y0 + rowH;
            const yMid = (y0 + y1) * 0.5;
            const xOffset = (r % 2) * (cell * 0.5);
            for (let c = 0; c < cols; c++) {
              const x0 = startX + c * cell + xOffset;
              const xMid = x0 + cell * 0.5;
              const x1 = x0 + cell;

              const cProtect = centerQuietAt(xMid, yMid);
              const edgeFade = 1 - smoothstep(0.55, 0.98, Math.hypot((xMid - w * 0.5) / w, (yMid - h * 0.5) / h) * 1.15);
              const pulse = waveAt(xMid, yMid) * (0.28 + 0.72 * cProtect) * (0.35 + 0.65 * edgeFade);
              if (pulse < 0.16) continue;

              const segAlpha = (pulse - 0.16) * 0.34 * wakandaVis;
              ctx.beginPath();
              ctx.moveTo(x0, y0);
              ctx.lineTo(xMid, y1);
              ctx.lineTo(x1, y0);
              if ((r + c) % 3 === 0) {
                ctx.moveTo(x0, y0);
                ctx.lineTo(x1, y0);
              }
              ctx.lineWidth = Math.max(0.85, 1.05 * dpr);
              ctx.strokeStyle = `rgba(162, 102, 255, ${segAlpha})`;
              ctx.stroke();

              if (pulse > 0.42 && (r + c) % 2 === 0 && cProtect > 0.35) {
                litNodes.push({ x: xMid, y: y1, a: (pulse - 0.42) * 0.48 * wakandaVis });
              }
            }
          }

          for (const nd of litNodes) {
            ctx.fillStyle = `rgba(216, 184, 255, ${nd.a})`;
            ctx.beginPath();
            ctx.arc(nd.x, nd.y, 1.35 * dpr, 0, Math.PI * 2);
            ctx.fill();
          }

          // Pass 3: Very faint Wakandan geometric symbols that appear and fade out gradually
          for (const g of wakandanGlyphs) {
            const gx = g.x * w + parX * 0.65;
            const gy = g.y * h + parY * 0.65;
            const cycle = Math.sin(((elapsed / g.period + g.phase) % 1) * Math.PI * 2);
            const breathe = cycle > 0 ? Math.pow(cycle, 1.55) : 0;
            const waveBoost = waveAt(gx, gy) * 0.35;
            const gAlpha = (0.04 + 0.15 * breathe + 0.12 * waveBoost) * wakandaVis;
            if (gAlpha <= 0.02) continue;

            drawWakandanGlyph(ctx, gx, gy, g.size * dpr, g.rot, g.variant, gAlpha, dpr);
          }
        }

        // Subtle floating vibranium particles (restrained, dimmed inside central text zone)
        const particleMaster =
          p < 0.34
            ? 0.22 * (1 - p * 0.4)
            : wakandaVis * 0.85 + settle * 0.22;
        if (particleMaster > 0.01) {
          for (const pt of particles) {
            const swayX = Math.sin(elapsed * 0.32 + pt.phase + p * 1.8) * 0.016;
            const swayY = Math.cos(elapsed * 0.26 + pt.phase + p * 1.4) * 0.014;
            const px = ((pt.x + pt.vx * elapsed + swayX + 2.0) % 1.0) * w;
            const py = ((pt.y + pt.vy * elapsed - st.scrollYNorm * 0.16 + swayY + 4.0) % 1.0) * h;

            const dxN = (px - w * 0.5) / w;
            const dyN = (py - h * 0.5) / h;
            const centerFade = mix(0.24, 1.0, smoothstep(0.12, 0.36, Math.hypot(dxN * 1.25, dyN * 1.7)));
            const alpha = pt.alpha * particleMaster * mix(1.0, centerFade, wakandaVis);
            if (alpha <= 0.02) continue;

            ctx.fillStyle =
              pt.tone === 0
                ? `rgba(242, 238, 252, ${alpha * 0.88})`
                : pt.tone === 2
                  ? `rgba(192, 132, 252, ${alpha * 0.92})`
                  : `rgba(147, 92, 240, ${alpha})`;
            ctx.beginPath();
            ctx.arc(px, py, pt.size * dpr, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      if (gl) {
        if (glBuffer) gl.deleteBuffer(glBuffer);
        if (glProgram) gl.deleteProgram(glProgram);
      }
    };
  }, []);

  return (
    <>
      {/* Continuous Page-Wide Atmospheric Environment (shared seamlessly across all sections) */}
      <div className="ambient-universe" aria-hidden="true">
        <canvas ref={plasmaCanvasRef} className="cinematic-canvas cinematic-plasma" />
        <canvas ref={detailCanvasRef} className="cinematic-canvas cinematic-detail" />
      </div>

      {/* Scroll-Driven Cinematic Landing Section */}
      <section ref={sectionRef} className="cinematic-section" aria-label="Cinematic showcase">
        <div className="cinematic-sticky">
          {/* First State Only (0% -> 32%): SRIJIT left of emblem video, BABU right & slightly lower */}
          <div ref={identityRef} className="cinematic-identity">
            <div className="cinematic-upper-label">THE PORTFOLIO</div>

            <div className="cinematic-split-frame" aria-label="SRIJIT BABU">
              <h1 className="cinematic-word cinematic-word-left">SRIJIT</h1>
              <div className="cinematic-emblem-slot" aria-hidden="true">
                <video
                  ref={emblemVideoRef}
                  className="cinematic-emblem-video"
                  src="/videos/emblem.mp4#t=4.27"
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="auto"
                  controls={false}
                  disablePictureInPicture
                  aria-hidden="true"
                />
              </div>
              <h1 className="cinematic-word cinematic-word-right">BABU</h1>
            </div>

            <div ref={scrollHintRef} className="cinematic-scroll-cue">
              SCROLL TO EXPLORE ↓
            </div>
          </div>

          {/* Mid-Blast Identity (38% -> 74%): Crisp & readable inside darker central contrast pocket */}
          <div ref={midCopyRef} className="cinematic-mid-copy" style={{ opacity: 0 }}>
            <span className="cinematic-mid-index">01</span>
            <p className="cinematic-mid-name">SRIJIT BABU</p>
            <div className="cinematic-mid-rule" />
            <p className="cinematic-mid-subtitle">
              AI &nbsp;•&nbsp; MACHINE LEARNING &nbsp;•&nbsp; FULL-STACK
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
