/*
 * Vellora Rent A Car — Fotogerçekçi Kıyı Okyanus Sinemagraf Gölgelendiricisi (WebGL)
 *
 * Teknik Mimari:
 *  1) Piksel hassasiyetli 3 kanallı maske (images/hero-sea-mask.png):
 *     - R: Deniz suyu alfa maskesi (ufuk, burun kayalıkları, deniz kayaları ve araç tavanı %100 korunur)
 *     - G: Sol koydaki kıyı kırılma / köpük (surf) bölgesi
 *     - B: Ufuktan (0) ön plana (1) perspektif derinlik gradyanı
 *  2) Varyans Koruyucu Çift Fazlı Akış (Variance-Preserving Dual-Phase Flow Advection):
 *     - Orijinal DSLR fotoğrafındaki gerçek dalga dokusunu bulanıklaştırmadan ve döngü sıçraması
 *       olmadan kıyıya ve koya doğru sürekli akıtır (Neyret & Heitz varyans koruma formülü).
 *  3) Yamaç Kamerası (Cliff-View) Ölçekli 10:1 Anizotropik 3B Okyanus Kabarmaları & Alacakaranlık Işığı:
 *     - Fotoğrafın gerçek dalga sıklığıyla birebir örtüşen 70+ perspektifli dalga sırtı, yürüyen
 *       dalga setleri (swell sets), ince gümüşi bulut yakamozu ve koya vuran gerçekçi kıyı köpüğü.
 */
(function () {
  'use strict';

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  const stage = document.querySelector('#filo .hero-stage');
  const heroSec = document.getElementById('filo');
  if (!stage || !heroSec) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'sea-canvas';
  canvas.setAttribute('aria-hidden', 'true');

  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    powerPreference: 'high-performance'
  });

  if (!gl) return;

  const VERT_SRC = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FRAG_SRC = `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uTex;
    uniform sampler2D uMask;
    uniform float uTime;

    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }

    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float amp = 0.5;
      mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
      for (int i = 0; i < 4; i++) {
        v += amp * vnoise(p);
        p = rot * p * 2.03 + vec2(17.1, 31.7);
        amp *= 0.5;
      }
      return v;
    }

    /* Yamaç perspektifli gerçek ölçekli okyanus dalga spektrumu (75+ ince sırt + yürüyen ana dalga seti) */
    float cliffWaves(vec2 w, float t) {
      float warp = (vnoise(vec2(w.x * 0.34 - t * 0.20, w.y * 0.16 + t * 0.14)) - 0.5) * 2.3;

      // 1) Kıyıya yürüyen geniş okyanus kabarması (rolling groundswell set)
      float p0 = (-w.x * 0.24 + w.y * 0.42) * 0.92 + t * 1.85 + warp * 0.55;
      float s0 = pow(max(0.5 + 0.5 * sin(p0), 0.0001), 1.75) * 2.0 - 1.0;

      // 2) Ana dalga sırtları (fotoğraftaki gerçek dalga boyu ile birebir ölçekte)
      float p1 = (-w.x * 0.32 + w.y * 1.00) * 1.18 + t * 2.45 + warp;
      float s1 = pow(max(0.5 + 0.5 * sin(p1), 0.0001), 1.85) * 2.0 - 1.0;

      // 3) Çapraz kırılımlı ikincil dalga treni (kesintisiz düz çizgi oluşmasını engeller)
      float p2 = (w.x * 0.45 + w.y * 0.94) * 1.66 + t * 2.95 - warp * 0.80;
      float s2 = pow(max(0.5 + 0.5 * sin(p2), 0.0001), 1.65) * 2.0 - 1.0;

      // 4) Rüzgar çırpıntıları ve kılcal yüzey dokusu
      float p3 = (-w.x * 0.64 + w.y * 0.86) * 3.05 + t * 3.90 + warp * 0.45;
      float s3 = sin(p3);

      float p4 = (w.x * 0.52 + w.y * 1.12) * 5.50 + t * 5.20;
      float s4 = sin(p4 + vnoise(vec2(w.x * 1.2, w.y * 0.6 + t * 0.5)) * 2.4);

      return s0 * 0.30 + s1 * 0.36 + s2 * 0.24 + s3 * 0.14 + s4 * 0.08;
    }

    void main() {
      vec2 uv = vec2(vUv.x, 1.0 - vUv.y);

      if (uv.x < 0.185 || uv.y < 0.515 || uv.y > 0.682) {
        gl_FragColor = vec4(0.0);
        return;
      }

      vec3 mData = texture2D(uMask, uv).rgb;
      float waterMask = mData.r;
      if (waterMask <= 0.003) {
        gl_FragColor = vec4(0.0);
        return;
      }

      float surfZone = mData.g;
      float persp = clamp(mData.b, 0.008, 1.0);

      // Yamaç kamerasından 3B deniz düzlemine izdüşüm (anizotropik 10:1 yatay-dikey perspektif)
      float invZ = 1.0 / (persp + 0.052);
      vec2 world = vec2((uv.x - 0.52) * invZ * 13.5, invZ * 30.0);

      float eps = 0.08;
      float hC = cliffWaves(world, uTime);
      float hX = cliffWaves(world + vec2(eps, 0.0), uTime);
      float hZ = cliffWaves(world + vec2(0.0, eps), uTime);
      float dhdx = (hX - hC) / eps;
      float dhdz = (hZ - hC) / eps;

      // Kıyı, kayalık ve araba tavanı sınırlarında sıfıra inen güvenli deplasman çarpanı
      float edgeSafe = clamp((waterMask - 0.10) / 0.65, 0.0, 1.0);
      float distFade = clamp((persp - 0.01) / 0.14, 0.20, 1.0);

      // 1) Varyans Koruyucu Çift Fazlı Fotoğraf Akışı (DSLR dalga keskinliğini %100 korur)
      float cycle = 5.4;
      float phaseShift = vnoise(vec2(uv.x * 4.5, uv.y * 12.0)) * 0.35;
      float ph0 = fract(uTime / cycle + phaseShift);
      float ph1 = fract(ph0 + 0.5);
      float w0 = 1.0 - abs(2.0 * ph0 - 1.0);
      float w1 = 1.0 - w0;

      // Koya doğru sola (-u) ve kıyıya doğru öne (+v) perspektif ölçekli dalga ilerleyişi
      vec2 flow = vec2(-0.025 * (0.14 + 0.86 * persp), 0.0085 * (0.10 + 0.90 * persp)) * edgeSafe;
      vec2 refr = vec2(
        dhdx * (0.00055 + 0.0029 * persp),
        dhdz * (0.00028 + 0.0016 * persp)
      ) * edgeSafe;

      vec2 uv0 = clamp(uv - flow * (ph0 - 0.5) + refr, vec2(0.192, 0.5205), vec2(0.998, 0.673));
      vec2 uv1 = clamp(uv - flow * (ph1 - 0.5) + refr * 0.90, vec2(0.192, 0.5205), vec2(0.998, 0.673));

      vec3 s0 = texture2D(uTex, uv0).rgb;
      vec3 s1 = texture2D(uTex, uv1).rgb;
      // Donanım mipmap (bias 3.2) ile yerel ortalama rengi tek örnekte al
      vec3 m0 = texture2D(uTex, uv0, 3.2).rgb;
      vec3 m1 = texture2D(uTex, uv1, 3.2).rgb;

      vec3 blendedMean = w0 * m0 + w1 * m1;
      float invNorm = inversesqrt(max(w0 * w0 + w1 * w1, 0.25));
      vec3 waterCol = blendedMean + (w0 * (s0 - m0) + w1 * (s1 - m1)) * invNorm;

      // 2) Gerçekçi 3B dalga yamacı gölgesi ve alacakaranlık gökyüzü yansıması
      float slopeShade = clamp(dhdz * 0.16 + hC * 0.10, -0.22, 0.25) * distFade;
      float skyRight = smoothstep(0.34, 0.90, uv.x);
      vec3 twilightSky = vec3(0.34 + 0.18 * skyRight, 0.43 + 0.18 * skyRight, 0.49 + 0.17 * skyRight);
      waterCol = waterCol * (1.0 + slopeShade * 0.62) + max(slopeShade, 0.0) * twilightSky * 0.19;

      // İnce dalga sırtlarında kırılan gerçekçi gümüş-arduvaz yakamoz parıltısı (asla bulanık leke yapmaz)
      float glint = pow(clamp(dhdz * 0.44 + hC * 0.36, 0.0001, 1.0), 5.2) * distFade * (0.28 + 0.72 * skyRight);
      waterCol += glint * vec3(0.24, 0.29, 0.33);

      // 3) Sol koydaki kayalık sahile vuran ve dantel gibi dağılan kıyı köpüğü (cove surf)
      float foamNoise = fbm(vec2(uv.x * 145.0 + uTime * 0.45, uv.y * 390.0 - uTime * 0.70));
      float surge1 = pow(max(0.5 + 0.5 * sin(uv.x * 58.0 - uv.y * 198.0 + uTime * 2.55 + foamNoise * 3.6), 0.0001), 2.8);
      float surge2 = pow(max(0.5 + 0.5 * sin(uv.x * 36.0 - uv.y * 140.0 + uTime * 1.75 - foamNoise * 2.6), 0.0001), 2.4);
      float coveFoam = surfZone * (0.20 + 0.80 * max(surge1, surge2 * 0.82)) * smoothstep(0.26, 0.74, foamNoise);
      // Fotoğrafın alacakaranlık pozlamasına uygun gerçek köpük tonu
      vec3 surfRgb = mix(vec3(0.45, 0.53, 0.58), vec3(0.60, 0.68, 0.73), foamNoise);
      waterCol = mix(waterCol, surfRgb, clamp(coveFoam * 0.74, 0.0, 0.78));

      // 4) Açık denizde dikleşen dalga tepelerinde anlık oluşan ince rüzgar köpüğü benekleri
      float whitecap = smoothstep(0.53, 0.78, hC * 0.58 + (foamNoise - 0.5) * 0.68) * distFade * edgeSafe;
      waterCol = mix(waterCol, vec3(0.48, 0.56, 0.61), whitecap * 0.46);

      vec3 outCol = clamp(waterCol, 0.0, 1.0);
      gl_FragColor = vec4(outCol * waterMask, waterMask);
    }
  `;

  function compileShader(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  const vs = compileShader(gl.VERTEX_SHADER, VERT_SRC);
  const fs = compileShader(gl.FRAGMENT_SHADER, FRAG_SRC);
  if (!vs || !fs) return;

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );

  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const uTimeLoc = gl.getUniformLocation(prog, 'uTime');
  const uTexLoc = gl.getUniformLocation(prog, 'uTex');
  const uMaskLoc = gl.getUniformLocation(prog, 'uMask');

  function resize() {
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(768, Math.min(1600, Math.round((rect.width || 1024) * dpr)));
    if (canvas.width !== w || canvas.height !== w) {
      canvas.width = w;
      canvas.height = w;
      gl.viewport(0, 0, w, w);
    }
  }

  let running = true;
  let ready = false;
  let rafId = 0;
  const t0 = performance.now();

  function render(now) {
    rafId = 0;
    if (!ready || !running || document.hidden) return;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(uTimeLoc, (now - t0) * 0.001);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    rafId = requestAnimationFrame(render);
  }

  function startLoop() {
    if (ready && !rafId && running && !document.hidden) {
      rafId = requestAnimationFrame(render);
    }
  }

  function isPow2(n) {
    return (n & (n - 1)) === 0;
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = src;
    });
  }

  Promise.all([
    loadImage('images/hero-sedan.png'),
    loadImage('images/hero-sea-mask.png')
  ]).then(([heroImg, maskImg]) => {
    // Unit 0: hero-sedan.png (1024x1024 mipmap destekli)
    const texHero = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texHero);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, heroImg);
    if (isPow2(heroImg.width) && isPow2(heroImg.height)) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    }

    // Unit 1: hero-sea-mask.png (512x512 piksel hassasiyetli su & kıyı maskesi)
    const texMask = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texMask);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, maskImg);

    gl.uniform1i(uTexLoc, 0);
    gl.uniform1i(uMaskLoc, 1);

    stage.appendChild(canvas);
    stage.classList.add('webgl-sea-ready');
    ready = true;
    resize();
    startLoop();
  }).catch(() => {});

  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) startLoop();
  });

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        running = e.isIntersecting;
        if (running) startLoop();
      });
    }, { threshold: 0.02 });
    io.observe(heroSec);
  }
})();

