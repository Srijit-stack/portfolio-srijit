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
// - 0.00 -> 0.32: Pure black + subtle violet aura behind the opening flower
// - 0.32 -> 0.78: Vibrant organic purple/magenta energy (capped at reference screenshot intensity)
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

    // Pure black / near-black base transitioning smoothly into deep dark violet ambient base
    float settleBase = smoothstep(0.58, 0.90, p);
    vec3 col = mix(vec3(0.0), vec3(0.012, 0.006, 0.022), settleBase);

    // Subtle deep violet aura behind the opening flower (ONLY 0.00 -> 0.32)
    float flowerAura = 1.0 - smoothstep(0.18, 0.33, p);
    if (flowerAura > 0.005) {
      float cr = length(uv);
      float aura = exp(-cr * cr / 0.045) * 0.28 + exp(-cr * cr / 0.14) * 0.12;
      col += vec3(0.28, 0.05, 0.55) * aura * flowerAura;
    }

    // Organic Energy Formation -> Controlled Cinematic Purple Blast -> Quiet Continuous Atmosphere
    // Never scales brighter during scroll; settles smoothly before Hero/photo enters
    float formIn = smoothstep(0.32, 0.56, p);
    float settle = smoothstep(0.58, 0.90, p);
    float blastPeak = formIn * (1.0 - settle * 0.58);

    if (formIn > 0.004) {
      float flowT = t * mix(0.34, 0.16, settle) + min(p, 1.0) * 2.4 + u_scrollDrift * 0.35;
      vec2 driftUV = pUV + vec2(0.0, u_scrollDrift * 0.10 * settle);

      // Two-stage Cartesian domain warping (organic plasma clouds, no flower/sunburst symmetry)
      vec2 q = vec2(
        fbm(driftUV * 1.65 + vec2(flowT * 0.24, -flowT * 0.18)),
        fbm(driftUV * 1.65 + vec2(5.2, 1.3) + vec2(-flowT * 0.20, flowT * 0.26))
      );
      vec2 w = vec2(
        fbm(driftUV * 2.45 + 2.2 * q + vec2(1.7, 9.2) - vec2(flowT * 0.28, 0.0)),
        fbm(driftUV * 2.45 + 2.2 * q + vec2(8.3, 2.8) + vec2(0.0, flowT * 0.26))
      );

      vec2 warped = driftUV + (w - 0.5) * 0.56 + (q - 0.5) * 0.30;

      // Four asymmetric plasma masses + gentle wide coverage once settled behind normal sections
      float expand = mix(0.24, 0.60, formIn) + 0.38 * settle;
      float dLeft  = length((warped - vec2(-0.48,  0.08)) * vec2(0.85, 1.15));
      float dRight = length((warped - vec2( 0.50, -0.06)) * vec2(0.85, 1.15));
      float dTop   = length((warped - vec2(-0.14,  0.42)) * vec2(1.1, 0.85));
      float dBot   = length((warped - vec2( 0.18, -0.44)) * vec2(1.05, 0.85));

      float mLeft  = exp(-dLeft  * dLeft  / (expand * 0.54));
      float mRight = exp(-dRight * dRight / (expand * 0.56));
      float mTop   = exp(-dTop   * dTop   / (expand * 0.44));
      float mBot   = exp(-dBot   * dBot   / (expand * 0.46));

      float cloudField = fbm(warped * 2.75 + vec2(flowT * 0.20, -flowT * 0.16));
      float smokeDetail = fbm(warped * 4.8 - w * 2.2 + vec2(-flowT * 0.24, flowT * 0.20));
      float sharpPlasma = pow(clamp(ridgeFbm(warped * 3.5 + q * 1.9 - vec2(flowT * 0.22)), 0.0, 1.0), 1.85);

      float massUnion = clamp((mLeft + mRight + mTop * 0.82 + mBot * 0.82) * 0.72, 0.0, 1.15);
      massUnion = mix(massUnion, 0.48 + 0.38 * cloudField, settle * 0.72);

      float shadowPockets = smoothstep(0.24, 0.80, smokeDetail);
      float density = massUnion * (0.42 + 0.52 * cloudField + 0.36 * sharpPlasma * (1.0 - settle * 0.60));
      density *= mix(0.85, 0.44, settle);

      // Keep central text & photo region darker & readable
      float centerDist = length(uv * vec2(0.70, 1.18));
      float centerReadability = mix(0.24, 1.0, smoothstep(0.14, 0.60, centerDist));
      centerReadability = mix(centerReadability, 0.62, settle * 0.7);
      float d = clamp(density * centerReadability, 0.0, 1.0);

      // Controlled mix-based palette: NO additive neon pink/white blowouts
      vec3 deepViolet       = vec3(0.06, 0.010, 0.14);
      vec3 darkPurple       = vec3(0.16, 0.025, 0.34);
      vec3 richPurple       = vec3(0.30, 0.055, 0.56);
      vec3 controlledPurple = vec3(0.45, 0.12,  0.74);
      vec3 subtleMagenta    = vec3(0.56, 0.13,  0.64);

      vec3 blastCol = vec3(0.0);
      blastCol = mix(blastCol, deepViolet,       smoothstep(0.02, 0.22, d));
      blastCol = mix(blastCol, darkPurple,       smoothstep(0.18, 0.42, d));
      blastCol = mix(blastCol, richPurple,       smoothstep(0.36, 0.64, d) * (0.75 + 0.25 * shadowPockets));
      blastCol = mix(blastCol, controlledPurple, smoothstep(0.55, 0.84, d) * (1.0 - settle * 0.65));
      blastCol = mix(blastCol, subtleMagenta,    smoothstep(0.70, 0.98, d * (0.65 + 0.45 * sharpPlasma)) * 0.55 * (1.0 - settle * 0.85));

      blastCol *= mix(0.52, 1.04, shadowPockets);
      col += blastCol * blastPeak;
    }

    // Subtle dark outer framing (gentler once settled into normal sections)
    float outerBlack = smoothstep(1.42, 0.42, length(uv * vec2(0.74, 0.94)));
    col *= mix(mix(0.08, 0.45, settleBase), 1.0, outerBlack);

    gl_FragColor = vec4(col, 1.0);
  }
`;

interface Petal {
  angle: number;
  length: number;
  width: number;
  curve: number;
  wobbleSpeed: number;
  phase: number;
  silverEdge: boolean;
}

interface CoreFacet {
  angle: number;
  dist: number;
  len: number;
  wid: number;
  rot: number;
  bright: number;
}

interface EnergyTendril {
  originX: number;
  originY: number;
  dirAngle: number;
  length: number;
  curve: number;
  thickness: number;
  speed: number;
  phase: number;
  magenta: boolean;
}

interface OrganicShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  rotSpeed: number;
  size: number;
  aspect: number;
  alpha: number;
  magenta: boolean;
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

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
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

    // 1. Opening Flower Sculpture Data (ONLY drawn for progress < 0.34)
    const petalCount = isMobile ? 16 : 30;
    const petals: Petal[] = Array.from({ length: petalCount }, (_, i) => ({
      angle: (i / petalCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.22,
      length: 0.14 + Math.random() * 0.14,
      width: (isMobile ? 4.5 : 6.5) + Math.random() * (isMobile ? 4.5 : 8.5),
      curve: (Math.random() > 0.5 ? 1 : -1) * (0.28 + Math.random() * 0.5),
      wobbleSpeed: 0.65 + Math.random() * 0.85,
      phase: Math.random() * Math.PI * 2,
      silverEdge: i % 3 !== 0,
    }));

    const facetCount = isMobile ? 7 : 11;
    const coreFacets: CoreFacet[] = Array.from({ length: facetCount }, (_, i) => ({
      angle: (i / facetCount) * Math.PI * 2 + 0.15,
      dist: 0.014 + Math.random() * 0.028,
      len: 0.032 + Math.random() * 0.032,
      wid: 0.013 + Math.random() * 0.014,
      rot: Math.random() * Math.PI,
      bright: 0.5 + Math.random() * 0.5,
    }));

    // 2. Organic Perimeter Energy Tendrils (0.34 -> 0.92 during blast, fades out when settled)
    const tendrilCount = isMobile ? 10 : 20;
    const energyTendrils: EnergyTendril[] = Array.from({ length: tendrilCount }, (_, i) => {
      const side = i % 4;
      const originX = side === 0 ? -0.05 : side === 1 ? 1.05 : 0.15 + Math.random() * 0.7;
      const originY = side === 2 ? -0.05 : side === 3 ? 1.05 : 0.15 + Math.random() * 0.7;
      const targetX = 0.5 + (Math.random() - 0.5) * 0.55;
      const targetY = 0.5 + (Math.random() - 0.5) * 0.55;
      const dirAngle = Math.atan2(targetY - originY, targetX - originX);

      return {
        originX,
        originY,
        dirAngle,
        length: 0.28 + Math.random() * 0.34,
        curve: (Math.random() > 0.5 ? 1 : -1) * (0.22 + Math.random() * 0.38),
        thickness: (isMobile ? 2.5 : 4) + Math.random() * 4,
        speed: 0.5 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
        magenta: i % 2 === 0,
      };
    });

    // 3. Asymmetric Drifting Crystalline Fragments (0.34 -> 0.92 during blast, fades out when settled)
    const shardCount = isMobile ? 16 : 38;
    const organicShards: OrganicShard[] = Array.from({ length: shardCount }, (_, i) => {
      const edgeAngle = (i / shardCount) * Math.PI * 2;
      const startR = 0.24 + Math.random() * 0.32;
      return {
        x: 0.5 + Math.cos(edgeAngle) * startR,
        y: 0.5 + Math.sin(edgeAngle) * startR * 0.85,
        vx: Math.cos(edgeAngle + (Math.random() - 0.5) * 0.8) * (0.04 + Math.random() * 0.08),
        vy: Math.sin(edgeAngle + (Math.random() - 0.5) * 0.8) * (0.04 + Math.random() * 0.08),
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.9,
        size: (isMobile ? 5 : 7) + Math.random() * (isMobile ? 9 : 15),
        aspect: 0.2 + Math.random() * 0.3,
        alpha: 0.38 + Math.random() * 0.52,
        magenta: i % 2 === 0,
      };
    });

    // 4. Subtle Continuous Atmospheric Particles (brighter in blast, quiet & sparse across normal sections)
    const particleCount = isMobile ? 65 : 165;
    const particles: OrganicParticle[] = Array.from({ length: particleCount }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.05,
      vy: (Math.random() - 0.5) * 0.05,
      phase: Math.random() * Math.PI * 2,
      size: 0.65 + Math.random() * 1.4,
      alpha: 0.28 + Math.random() * 0.55,
      tone: i % 6 === 0 ? 0 : i % 2 === 0 ? 2 : 1,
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
      const settle = smoothstep(0.58, 0.90, p);

      // Update DOM editorial layers cleanly based strictly on scroll progress p
      if (identityRef.current) {
        const idAlpha = 1 - smoothstep(0.16, 0.32, p);
        const idScale = 1 + smoothstep(0.16, 0.34, p) * 0.06;
        identityRef.current.style.opacity = `${idAlpha}`;
        identityRef.current.style.transform = `scale(${idScale})`;
        identityRef.current.style.visibility = idAlpha <= 0.01 ? "hidden" : "visible";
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
        const cx = w * 0.5 + st.smoothMouseX * 14 * dpr;
        const cy = h * 0.5 - st.smoothMouseY * 14 * dpr;

        ctx.clearRect(0, 0, w, h);

        if (!gl) {
          ctx.fillStyle = "#030206";
          ctx.fillRect(0, 0, w, h);
        }

        // STAGE 1 ONLY (0.00 -> 0.34): THE FLOWER SCULPTURE
        const flowerAlpha = 1 - smoothstep(0.18, 0.34, p);
        if (flowerAlpha > 0.005) {
          const flowerScale = 1 - smoothstep(0.18, 0.34, p) * 0.38;

          for (const petal of petals) {
            const wobble = Math.sin(elapsed * petal.wobbleSpeed + petal.phase) * 0.12;
            const a = petal.angle + elapsed * 0.05 + wobble * 0.3;
            const len = petal.length * minDim * flowerScale;
            const baseW = petal.width * dpr * flowerScale;

            const dirX = Math.cos(a);
            const dirY = Math.sin(a);
            const perpX = -dirY;
            const perpY = dirX;

            const startX = cx + dirX * (minDim * 0.016);
            const startY = cy + dirY * (minDim * 0.016);
            const tipX = cx + dirX * len + perpX * len * petal.curve * 0.52;
            const tipY = cy + dirY * len + perpY * len * petal.curve * 0.52;

            const c1x = cx + dirX * len * 0.42 + perpX * len * petal.curve * 0.34;
            const c1y = cy + dirY * len * 0.42 + perpY * len * petal.curve * 0.34;
            const c2x = cx + dirX * len * 0.78 - perpX * len * petal.curve * 0.18;
            const c2y = cy + dirY * len * 0.78 - perpY * len * petal.curve * 0.18;

            ctx.beginPath();
            ctx.moveTo(startX + perpX * baseW, startY + perpY * baseW);
            ctx.bezierCurveTo(
              c1x + perpX * baseW * 0.62,
              c1y + perpY * baseW * 0.62,
              c2x + perpX * baseW * 0.2,
              c2y + perpY * baseW * 0.2,
              tipX,
              tipY
            );
            ctx.bezierCurveTo(
              c2x - perpX * baseW * 0.18,
              c2y - perpY * baseW * 0.18,
              c1x - perpX * baseW * 0.52,
              c1y - perpY * baseW * 0.52,
              startX - perpX * baseW * 0.85,
              startY - perpY * baseW * 0.85
            );
            ctx.closePath();

            ctx.fillStyle = `rgba(8, 4, 14, ${0.95 * flowerAlpha})`;
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(startX + perpX * baseW, startY + perpY * baseW);
            ctx.bezierCurveTo(
              c1x + perpX * baseW * 0.62,
              c1y + perpY * baseW * 0.62,
              c2x + perpX * baseW * 0.2,
              c2y + perpY * baseW * 0.2,
              tipX,
              tipY
            );
            ctx.lineWidth = Math.max(0.85, 1.15 * dpr);
            ctx.strokeStyle = petal.silverEdge
              ? `rgba(255, 255, 255, ${0.88 * flowerAlpha})`
              : `rgba(192, 132, 252, ${0.82 * flowerAlpha})`;
            ctx.stroke();
          }

          for (const facet of coreFacets) {
            const fa = facet.angle + elapsed * 0.07;
            const fx = cx + Math.cos(fa) * facet.dist * minDim * flowerScale;
            const fy = cy + Math.sin(fa) * facet.dist * minDim * flowerScale;
            const fl = facet.len * minDim * flowerScale;
            const fw = facet.wid * minDim * flowerScale;

            ctx.save();
            ctx.translate(fx, fy);
            ctx.rotate(facet.rot + fa);
            ctx.beginPath();
            ctx.moveTo(0, -fl);
            ctx.lineTo(fw, 0.1 * fl);
            ctx.lineTo(0, fl * 0.82);
            ctx.lineTo(-fw * 0.85, -0.08 * fl);
            ctx.closePath();
            ctx.fillStyle = `rgba(107, 33, 168, ${0.65 * facet.bright * flowerAlpha})`;
            ctx.fill();
            ctx.lineWidth = Math.max(0.8, 1.0 * dpr);
            ctx.strokeStyle = `rgba(233, 213, 255, ${0.75 * flowerAlpha})`;
            ctx.stroke();
            ctx.restore();
          }
        }

        // STAGE 2 (0.34 -> 0.86): SUBTLE ORGANIC PERIMETER TENDRILS & SHARDS
        const orgIn = smoothstep(0.34, 0.56, p);
        const orgOut = 1 - smoothstep(0.66, 0.88, p);
        const orgVis = orgIn * orgOut;

        if (orgVis > 0.01) {
          for (const tr of energyTendrils) {
            const curl = Math.sin(elapsed * tr.speed + tr.phase + p * 4.5) * 0.25;
            const reach = tr.length * minDim * (0.45 + 0.7 * orgIn);
            const sx = tr.originX * w + st.smoothMouseX * 10 * dpr;
            const sy = tr.originY * h - st.smoothMouseY * 10 * dpr;
            const a = tr.dirAngle + curl * 0.45;
            const ex = sx + Math.cos(a) * reach;
            const ey = sy + Math.sin(a) * reach;

            const perpX = -Math.sin(a);
            const perpY = Math.cos(a);
            const c1x = sx + Math.cos(a) * reach * 0.42 + perpX * reach * tr.curve;
            const c1y = sy + Math.sin(a) * reach * 0.42 + perpY * reach * tr.curve;
            const c2x = sx + Math.cos(a) * reach * 0.78 - perpX * reach * tr.curve * 0.6;
            const c2y = sy + Math.sin(a) * reach * 0.78 - perpY * reach * tr.curve * 0.6;

            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.bezierCurveTo(c1x, c1y, c2x, c2y, ex, ey);
            ctx.lineWidth = tr.thickness * dpr * 0.35;
            ctx.lineCap = "round";
            ctx.strokeStyle = tr.magenta
              ? `rgba(182, 74, 210, ${0.24 * orgVis})`
              : `rgba(148, 86, 228, ${0.26 * orgVis})`;
            ctx.stroke();

            ctx.lineWidth = Math.max(0.65, 0.85 * dpr);
            ctx.strokeStyle = `rgba(214, 188, 248, ${0.28 * orgVis})`;
            ctx.stroke();
          }

          for (const sh of organicShards) {
            const driftT = elapsed * 0.16 + p * 2.4;
            const sx = ((sh.x + sh.vx * driftT + 1.5) % 1.0) * w;
            const sy = ((sh.y + sh.vy * driftT + 1.5) % 1.0) * h;

            const dxN = (sx - w * 0.5) / w;
            const dyN = (sy - h * 0.5) / h;
            const centerClear = smoothstep(0.14, 0.34, Math.hypot(dxN, dyN));
            const alpha = sh.alpha * orgVis * centerClear * 0.65;
            if (alpha <= 0.02) continue;

            const len = sh.size * dpr;
            const wid = len * sh.aspect;

            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(sh.rot + elapsed * sh.rotSpeed + p * 1.6);
            ctx.beginPath();
            ctx.moveTo(0, -len);
            ctx.lineTo(wid, 0.14 * len);
            ctx.lineTo(0, len * 0.75);
            ctx.lineTo(-wid * 0.85, -0.1 * len);
            ctx.closePath();
            ctx.fillStyle = sh.magenta
              ? `rgba(138, 42, 168, ${alpha * 0.38})`
              : `rgba(92, 34, 148, ${alpha * 0.42})`;
            ctx.fill();
            ctx.lineWidth = Math.max(0.75, 0.9 * dpr);
            ctx.strokeStyle = sh.magenta
              ? `rgba(216, 172, 238, ${alpha * 0.72})`
              : `rgba(186, 154, 235, ${alpha * 0.70})`;
            ctx.stroke();
            ctx.restore();
          }
        }

        // Subtle continuous atmospheric particles (quiet during opening & settled normal sections)
        const particleMaster =
          p < 0.34
            ? 0.24 * (1 - p * 0.4)
            : (orgIn * (1 - settle * 0.68) + settle * 0.24) * 0.88;
        if (particleMaster > 0.01) {
          for (const pt of particles) {
            const swirlX = Math.sin(elapsed * 0.28 + pt.phase + p * 2.5) * 0.035;
            const swirlY = Math.cos(elapsed * 0.24 + pt.phase + p * 2.1) * 0.035;
            const px = ((pt.x + pt.vx * (elapsed * 0.4 + p * 2.8) + swirlX + 2.0) % 1.0) * w;
            const py = ((pt.y + pt.vy * (elapsed * 0.4 + p * 2.8) - st.scrollYNorm * 0.18 + swirlY + 4.0) % 1.0) * h;

            const alpha = pt.alpha * particleMaster;
            if (alpha <= 0.02) continue;

            ctx.fillStyle =
              pt.tone === 0
                ? `rgba(246, 244, 250, ${alpha})`
                : pt.tone === 2
                  ? `rgba(216, 110, 232, ${alpha * (1 - settle * 0.45)})`
                  : `rgba(167, 118, 240, ${alpha})`;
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
          {/* First State Only (0% -> 32%): SRIJIT left of flower, BABU right & slightly lower */}
          <div ref={identityRef} className="cinematic-identity">
            <div className="cinematic-upper-label">THE PORTFOLIO</div>

            <div className="cinematic-split-frame" aria-label="SRIJIT BABU">
              <h1 className="cinematic-word cinematic-word-left">SRIJIT</h1>
              <span className="cinematic-flower-slot" aria-hidden="true" />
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
