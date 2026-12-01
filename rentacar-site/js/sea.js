/*
 * Vellora Rent A Car — Gerçekçi Kıyı Okyanus Dalga Simülasyonu (WebGL Cinemagraph Shader)
 *
 * Hero (#filo) sahnesindeki deniz yüzeyini 3B perspektif düzlemine izdüşürerek:
 *  - Çok yönlü Trochoidal/Gerstner okyanus kabarmaları (swell) ve rüzgar çırpıntıları
 *  - Gerçek fotoğraf dokusu kırılması (refraction) ve 3B yüzey normali hesaplaması
 *  - Schlick Fresnel gökyüzü yansıması ve fırtına bulutu aralığından vuran gümüşi yakamoz
 *  - Dalga sırtlarında organik köpüklenme (whitecaps) ve sol koydaki kayalıklara vuran kıyı köpüğü
 * üretir. Araba tavanı, kayalıklar ve ufuk çizgisi yumuşak maskeyle %100 net korunur.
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

  if (!gl) return; // WebGL desteklenmiyorsa CSS yedek katmanı devreye girer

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
    uniform float uTime;

    /* --- Örütülü (procedural) gürültü ve FBM köpük/rüzgar dokusu --- */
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

    /* --- hero-sedan.png (1:1) üzerindeki deniz sınırları --- */
    float seaTopBoundary(float u) {
      float openHorizon = mix(0.5245, 0.5208, clamp((u - 0.37) / 0.63, 0.0, 1.0));
      // Sol uzaktaki burun (headland) silüeti denize doğru eğimli iner
      float headland = 0.5235 + clamp((0.376 - u) * 1.02, 0.0, 0.0305);
      float coveTop = mix(0.5555, 0.5495, clamp((u - 0.195) / 0.15, 0.0, 1.0));
      if (u < 0.346) return coveTop;
      if (u < 0.377) return max(openHorizon, headland);
      return openHorizon;
    }

    float seaBottomBoundary(float u) {
      // Kıyı kayalıkları + Mercedes tavan/cam silüeti + sağ falez sınırı
      if (u < 0.295) {
        return mix(0.5665, 0.5650, clamp((u - 0.19) / 0.105, 0.0, 1.0));
      }
      if (u < 0.355) {
        return mix(0.5650, 0.5710, (u - 0.295) / 0.060);
      }
      if (u < 0.398) {
        return mix(0.5710, 0.6210, (u - 0.355) / 0.043);
      }
      if (u < 0.476) {
        return mix(0.6210, 0.5955, (u - 0.398) / 0.078);
      }
      if (u < 0.610) {
        return 0.5950;
      }
      if (u < 0.690) {
        return mix(0.5950, 0.6190, (u - 0.610) / 0.080);
      }
      if (u < 0.755) {
        return mix(0.6190, 0.6465, (u - 0.690) / 0.065);
      }
      if (u < 0.875) {
        return mix(0.6465, 0.6545, (u - 0.755) / 0.120);
      }
      return mix(0.6545, 0.6725, (u - 0.875) / 0.125);
    }

    /* --- Gerstner/Trochoidal keskinleştirilmiş çok yönlü okyanus dalga yüksekliği --- */
    float trochoid(float ph, float sharp) {
      float s = max(0.5 + 0.5 * sin(ph), 0.0001);
      return pow(s, sharp) * 2.0 - 1.0;
    }

    float oceanHeight(vec2 w, float t) {
      // Hafif organik bükülme ile düz cetvel çizgisi hissini tamamen kır
      float warp = vnoise(w * 0.22 + vec2(-t * 0.08, t * 0.05)) * 1.35;

      // 1) Ana açık deniz kabarması (sol kıyıya ve kameraya doğru diyagonal)
      float ph1 = dot(w, vec2(-0.44, 0.898)) * 1.55 + t * 1.62 + warp * 0.65;
      float w1 = trochoid(ph1, 1.75) * 0.44;

      // 2) İkincil çapraz okyanus dalga seti (girişim / wave-set etkisi)
      float ph2 = dot(w, vec2(-0.78, 0.625)) * 2.35 + t * 2.05 - warp * 0.45;
      float w2 = trochoid(ph2, 1.60) * 0.27;

      // 3) Orta frekanslı kıyı yansıma dalgası
      float ph3 = dot(w, vec2(0.24, 0.97)) * 3.60 + t * 2.48 + warp * 0.35;
      float w3 = trochoid(ph3, 1.45) * 0.16;

      // 4) Rüzgar kaynaklı ince yüzey çırpıntıları (capillary chop)
      float ph4 = dot(w, vec2(-0.58, 0.81)) * 7.40 + t * 3.70;
      float w4 = sin(ph4 + vnoise(w * 0.9 + t * 0.3) * 2.2) * 0.075;

      float chop = (fbm(w * 1.35 + vec2(t * 0.42, t * 0.28)) - 0.5) * 0.14;
      return w1 + w2 + w3 + w4 + chop;
    }

    void main() {
      float u = vUv.x;
      float v = 1.0 - vUv.y; // Görüntü üstten alta 0..1

      if (u < 0.188 || v < 0.518 || v > 0.678) {
        gl_FragColor = vec4(0.0);
        return;
      }

      float topB = seaTopBoundary(u);
      float botB = seaBottomBoundary(u);
      if (v <= topB - 0.004 || v >= botB + 0.004) {
        gl_FragColor = vec4(0.0);
        return;
      }

      // Kenarlarda pürüzsüz geçiş maskesi (ufuk, kayalıklar ve araç tavanı net kalır)
      float fadeLeft  = smoothstep(0.192, 0.224, u);
      float fadeTop   = smoothstep(topB - 0.0015, topB + 0.0085, v);
      float fadeBot   = smoothstep(botB + 0.0010, botB - 0.0115, v);
      float mask = fadeLeft * fadeTop * fadeBot;
      if (mask <= 0.002) {
        gl_FragColor = vec4(0.0);
        return;
      }

      // 3B perspektif düzlem koordinatları: ufukta sık ve küçük, önde geniş ve derin dalgalar
      float horizon = 0.5175;
      float persp = clamp((v - horizon) / 0.160, 0.014, 1.0);
      float invZ = 1.0 / (persp + 0.036);
      vec2 world = vec2((u - 0.52) * invZ * 2.35, invZ * 0.92);

      // Ufukta aşırı yüksek frekanslı titreşimi (aliasing) sönümle
      float distAtten = smoothstep(0.014, 0.11, persp);

      float eps = mix(0.14, 0.035, persp);
      float hC = oceanHeight(world, uTime);
      float hX = oceanHeight(world + vec2(eps, 0.0), uTime);
      float hZ = oceanHeight(world + vec2(0.0, eps), uTime);

      float dhdx = ((hX - hC) / eps) * mix(0.38, 1.0, distAtten);
      float dhdz = ((hZ - hC) / eps) * mix(0.45, 1.0, distAtten);

      // Yüzey normali ve bakış açısı
      vec3 N = normalize(vec3(-dhdx * 0.52, 1.0, -dhdz * 0.62));
      vec3 V = normalize(vec3((0.54 - u) * 0.35, mix(0.13, 0.42, persp), 1.0));

      // Orijinal fotoğraftaki koyu kayacıkları (ör. 0.41, 0.547 deniz kayaları) koru
      vec3 baseOrig = texture2D(uTex, vec2(u, v)).rgb;
      float origLuma = dot(baseOrig, vec3(0.299, 0.587, 0.114));
      float rockGuard = smoothstep(0.022, 0.055, origLuma + (baseOrig.b - baseOrig.r) * 0.45);
      mask *= mix(0.25, 1.0, rockGuard);

      // Gerçek fotoğraf piksellerini perspektife duyarlı dalga kırılmasıyla (refraction) oynat
      float edgeSafe = smoothstep(0.0, 0.35, fadeTop) * smoothstep(0.0, 0.45, fadeBot) * fadeLeft;
      vec2 refr = vec2(
        dhdx * (0.0014 + 0.0068 * persp),
        (dhdz * 0.55 + hC * 0.45) * (0.0007 + 0.0044 * persp)
      ) * edgeSafe * rockGuard;

      vec2 sampleUv = vec2(
        clamp(u + refr.x, 0.195, 0.998),
        clamp(v + refr.y, topB + 0.002, botB - 0.002)
      );
      vec3 refrCol = texture2D(uTex, sampleUv).rgb;

      // Derin çukur gölgesi ve sırt aydınlanması (3B dalga hacmi)
      vec3 deepTrough = vec3(0.024, 0.068, 0.098);
      vec3 swellTint  = vec3(0.075, 0.165, 0.215);
      float waveShade = clamp(hC * 0.5 + 0.5, 0.0, 1.0);
      vec3 waterCol = mix(refrCol * 0.78 + deepTrough * 0.24, refrCol * 1.14 + swellTint * 0.18, waveShade);

      // Schlick Fresnel gökyüzü yansıması (sağ üstteki bulut açıklığından vuran gümüş-arduvaz ışık)
      float ndotv = clamp(dot(N, V), 0.0, 0.9999);
      float fresnel = 0.04 + 0.96 * pow(max(1.0 - ndotv, 0.0001), 4.2);
      float skyOpenRight = smoothstep(0.36, 0.88, u);
      vec3 skyDark  = vec3(0.11, 0.19, 0.24);
      vec3 skyLight = vec3(0.56, 0.67, 0.73);
      vec3 skyRefl  = mix(skyDark, skyLight, skyOpenRight * 0.75 + 0.15);
      waterCol = mix(waterCol, skyRefl, clamp(fresnel * 0.42 * (0.45 + 0.55 * distAtten), 0.0, 0.46));

      // Bulut aralığından denize vuran gerçekçi gümüşi alacakaranlık yakamozu (specular glint)
      vec3 L = normalize(vec3(0.38, 0.24, -0.89));
      vec3 H = normalize(L + V);
      float ndoth = max(dot(N, H), 0.0001);
      float specBroad = pow(ndoth, 26.0);
      float specSharp = pow(ndoth, 110.0);
      float skyCorridor = smoothstep(0.40, 0.78, u) * (1.0 - smoothstep(0.92, 1.02, u));
      vec3 glintCol = vec3(0.74, 0.85, 0.90) * (specBroad * 0.26 + specSharp * 0.52) * (0.35 + 0.85 * skyCorridor);
      waterCol += glintCol * rockGuard;

      // 1) Açık deniz dalga sırtlarında kırılan organik beyaz köpükler (whitecaps)
      float steep = length(vec2(dhdx, dhdz));
      float foamNoise = fbm(world * 3.4 + vec2(-uTime * 0.55, uTime * 0.35));
      float whitecap = smoothstep(0.52, 0.92, hC * 0.72 + steep * 0.34 + (foamNoise - 0.5) * 0.42);
      // Köpüğün dalga ardında bıraktığı dantel izi
      float wakeLace = smoothstep(0.46, 0.78, foamNoise) * smoothstep(0.24, 0.68, hC + 0.15) * 0.28;
      float openFoam = clamp(whitecap * 0.72 + wakeLace, 0.0, 0.82) * distAtten * rockGuard;

      // 2) Sol koydaki kayalık sahile vuran ve geri çekilen kıyı dalgası köpüğü (cove surf)
      float inCoveX = smoothstep(0.195, 0.225, u) * (1.0 - smoothstep(0.34, 0.43, u));
      float shoreDist = abs(v - (topB + 0.0055));
      float surfBand = exp(-shoreDist * 210.0) * inCoveX;
      float surfWave1 = pow(max(0.5 + 0.5 * sin(u * 42.0 - v * 130.0 + uTime * 2.15 + foamNoise * 3.2), 0.0001), 2.6);
      float surfWave2 = pow(max(0.5 + 0.5 * sin(u * 26.0 - v * 95.0 + uTime * 1.55 - foamNoise * 2.4), 0.0001), 2.2);
      float coveFoam = surfBand * mix(0.28, 0.95, max(surfWave1, surfWave2 * 0.8)) * smoothstep(0.32, 0.72, foamNoise + 0.22);

      // 3) Açıkta duran küçük deniz kayalarının (u ~ 0.41..0.44, v ~ 0.547) etrafında hafif köpük halkası
      float stackDist = length((vec2(u, v) - vec2(0.422, 0.547)) * vec2(1.0, 4.2));
      float stackFoam = smoothstep(0.032, 0.008, stackDist) * (0.4 + 0.6 * sin(uTime * 2.3 + foamNoise * 4.0)) * 0.42 * rockGuard;

      float totalFoam = clamp(openFoam + coveFoam + stackFoam, 0.0, 0.90);
      vec3 foamColor = mix(vec3(0.62, 0.73, 0.79), vec3(0.86, 0.93, 0.96), foamNoise);
      waterCol = mix(waterCol, foamColor, totalFoam);

      // Orijinal fotoğrafın sinematik karanlık atmosferiyle kusursuz harmanla
      vec3 finalCol = mix(baseOrig, waterCol, mask * 0.92);
      float outAlpha = mask;
      gl_FragColor = vec4(finalCol * outAlpha, outAlpha);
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

  function resize() {
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(512, Math.min(1536, Math.round((rect.width || 1024) * dpr)));
    const h = w; // .hero-stage 1:1 kare oranındadır
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  }

  let running = true;
  let rafId = 0;
  let t0 = performance.now();

  function render(now) {
    rafId = 0;
    if (!running || document.hidden) return;
    const elapsed = (now - t0) * 0.001;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(uTimeLoc, elapsed);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    rafId = requestAnimationFrame(render);
  }

  function startLoop() {
    if (!rafId && running && !document.hidden) {
      rafId = requestAnimationFrame(render);
    }
  }

  const img = new Image();
  img.decoding = 'async';
  img.onload = function () {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.uniform1i(uTexLoc, 0);

    stage.appendChild(canvas);
    stage.classList.add('webgl-sea-ready');
    resize();
    startLoop();
  };
  img.src = 'images/hero-sedan.png';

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
