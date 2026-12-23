/**
 * Legacy Family Seasonal Sky Easter Egg
 * - Dec 1 – Dec 26: Flying Santa sleigh & reindeer silhouette with golden stardust trail
 * - Dec 27 – Jan 2: Minimalist New Year fireworks bursts in the background sky
 * - Jan 3 – Nov 30: Completely dormant (zero DOM/CPU overhead)
 *
 * Preview overrides: ?sky=santa | ?sky=newyear | ?sky=off
 * Warm palette opt-in (for light storefronts): <script ... data-sky-theme="warm" defer></script>
 */
(function () {
  'use strict';

  if (window.__legacySeasonalSkyLoaded) return;
  window.__legacySeasonalSkyLoaded = true;

  // Respect reduced motion preference
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  const scriptEl = document.currentScript;
  const theme = (scriptEl && scriptEl.getAttribute('data-sky-theme')) === 'warm' ? 'warm' : 'dark';

  function resolveMode() {
    try {
      const q = new URLSearchParams(window.location.search).get('sky');
      if (q === 'santa' || q === 'newyear' || q === 'off') return q;
    } catch (_) { /* ignore */ }

    const now = new Date();
    const month = now.getMonth() + 1; // 1–12
    const day = now.getDate();        // 1–31
    if (month === 12 && day >= 1 && day <= 26) return 'santa';
    if ((month === 12 && day >= 27) || (month === 1 && day <= 2)) return 'newyear';
    return 'off';
  }

  const mode = resolveMode();
  if (mode === 'off') return;

  const isWarm = theme === 'warm';

  // Ensure layer sits cleanly behind interactive controls and never blocks clicks
  function createOverlay(tag, extraStyle) {
    const el = document.createElement(tag);
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText =
      'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;overflow:hidden;z-index:20;' +
      (extraStyle || '');
    document.body.appendChild(el);
    return el;
  }

  /* ------------------------------------------------------------------------ */
  /* Mode 1: Flying Santa & 4 Reindeer Silhouette + Stardust Trail            */
  /* ------------------------------------------------------------------------ */
  function startSantaMode() {
    const fillColor = isWarm ? 'rgba(74, 52, 38, 0.36)' : 'rgba(226, 232, 240, 0.56)';
    const reinColor = isWarm ? 'rgba(74, 52, 38, 0.28)' : 'rgba(226, 232, 240, 0.42)';
    const sparkleColors = isWarm
      ? ['#c89b5a', '#b55b6e', '#e2b97e', '#d9a468']
      : ['#fde68a', '#f8fafc', '#bae6fd', '#fcd34d'];

    const style = document.createElement('style');
    style.textContent = `
      @keyframes legacy-santa-bob {
        0%, 100% { transform: translateY(0px) rotate(-1.5deg); }
        50% { transform: translateY(-10px) rotate(1.2deg); }
      }
      @keyframes legacy-rudolph-glow {
        0%, 100% { opacity: 0.68; }
        50% { opacity: 1; }
      }
      @keyframes legacy-stardust-fade {
        0% { transform: translate(0, 0) scale(1); opacity: 0.85; }
        100% { transform: translate(var(--dx, -18px), var(--dy, 14px)) scale(0.1); opacity: 0; }
      }
      @keyframes legacy-deer-hop {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-2.4px); }
      }
      .legacy-santa-wrap {
        position: absolute;
        left: 0;
        will-change: transform;
        filter: ${isWarm ? 'none' : 'drop-shadow(0 0 10px rgba(253, 230, 138, 0.16))'};
      }
      .legacy-santa-bob {
        animation: legacy-santa-bob 3.4s ease-in-out infinite;
      }
      .legacy-rudolph-nose {
        animation: legacy-rudolph-glow 1.3s ease-in-out infinite;
      }
      .legacy-deer-a { animation: legacy-deer-hop 0.7s ease-in-out infinite; }
      .legacy-deer-b { animation: legacy-deer-hop 0.7s ease-in-out -0.35s infinite; }
      .legacy-stardust {
        position: absolute;
        border-radius: 999px;
        pointer-events: none;
        animation: legacy-stardust-fade 1.6s ease-out forwards;
      }
    `;
    document.head.appendChild(style);

    const layer = createOverlay('div');

    // Crisp side-profile silhouette: sleigh + Santa + gift sack + curved reins + 4 reindeer
    // Outer <g transform="translate(x,y)"> holds position; inner <g class="cls"> handles hop so CSS never overrides position!
    function deerSvg(x, y, cls, isRudolph) {
      return `
        <g transform="translate(${x},${y})">
          <g class="${cls}">
            <!-- branching antlers -->
            <path d="M29 6 L31.5 -2 M31 1.5 L35 -0.5 M30 3.5 L26.5 1 M26.5 6.5 L24.5 0.5 M25.5 3 L23 2" stroke="${fillColor}" stroke-width="1.3" stroke-linecap="round" fill="none"/>
            <!-- body, chest, neck & snout -->
            <path d="M4 17 C6 12, 16 11, 22.5 12.5 C25.5 13, 27.5 9.5, 29.5 6.5 L35 6.5 C36.5 6.6, 37.2 8.2, 35.8 9.2 L32 11.4 C30.5 14.5, 28.2 18, 24 19.5 L20.5 20.5 C15 21.5, 9 21.5, 5 19.5 Z" fill="${fillColor}"/>
            <!-- fluffy tail -->
            <path d="M4.5 17 L0.5 13.5 L3 18.5 Z" fill="${fillColor}"/>
            <!-- leaping front legs -->
            <path d="M24 19 L30.5 23 L35 21.5" stroke="${fillColor}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
            <path d="M22 19.5 L27 25 L30.5 26.5" stroke="${fillColor}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
            <!-- leaping back legs -->
            <path d="M9 19.5 L4 24 L0 25" stroke="${fillColor}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
            <path d="M11 20 L7.5 25 L4 27.5" stroke="${fillColor}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
            ${isRudolph ? '<circle class="legacy-rudolph-nose" cx="36.8" cy="8.1" r="2.7" fill="#ff4d52" style="filter:drop-shadow(0 0 7px #ff4d52)"/>' : ''}
          </g>
        </g>
      `;
    }

    const svgMarkup = `
      <svg viewBox="0 0 320 74" width="320" height="74" xmlns="http://www.w3.org/2000/svg" style="display:block;overflow:visible;">
        <!-- Reins connecting sleigh to reindeer team -->
        <path d="M84 40 Q108 48 134 36 Q160 32 184 32 Q212 31 238 30 Q262 29 282 26" stroke="${reinColor}" stroke-width="1.2" fill="none" stroke-linecap="round"/>
        <path d="M84 42 Q109 51 135 38 Q161 35 185 35 Q213 34 239 33 Q263 32 283 28" stroke="${reinColor}" stroke-width="0.95" fill="none" stroke-linecap="round"/>

        <!-- Sleigh runners -->
        <path d="M4 60 C16 62, 68 62, 79 58 C87 55, 90 48, 84 44 C80 41, 76 44, 79 47" stroke="${fillColor}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <path d="M24 51 L24 60 M56 50 L56 59" stroke="${fillColor}" stroke-width="2.1" stroke-linecap="round"/>

        <!-- Gift sack -->
        <path d="M12 49 C9 38, 13 28, 22 25 C30 24, 37 32, 38 44 Z" fill="${fillColor}"/>
        <path d="M18 25 L15 19 L22 21.5 L25 18 L25 25 Z" fill="${fillColor}"/>

        <!-- Santa torso, beard, hat & waving arm -->
        <path d="M42 48 C41 36, 44 26, 52 24 C60 24, 64 32, 64 45 Z" fill="${fillColor}"/>
        <circle cx="53.5" cy="20" r="5.3" fill="${fillColor}"/>
        <!-- Classic curved Santa hat + pom-pom -->
        <path d="M48 18.5 C49 10, 56 6, 46 5.5 C51 8, 52.5 12, 59 17.5 Z" fill="${fillColor}"/>
        <circle cx="45" cy="6" r="2.5" fill="${fillColor}"/>
        <!-- Arm holding reins -->
        <path d="M59 30 L72 37" stroke="${fillColor}" stroke-width="3.4" stroke-linecap="round"/>

        <!-- Curved sleigh body -->
        <path d="M8 43 C17 45, 32 49, 51 48 C64 47, 74 41, 80 32 C83 27, 89 29, 86 35 C82 45, 72 54, 55 54 L19 54 C10 54, 5 49, 8 43 Z" fill="${fillColor}"/>

        <!-- 4 leaping reindeer (front one is Rudolph!) -->
        ${deerSvg(108, 24, 'legacy-deer-a', false)}
        ${deerSvg(156, 20, 'legacy-deer-b', false)}
        ${deerSvg(206, 18, 'legacy-deer-a', false)}
        ${deerSvg(256, 14, 'legacy-deer-b', true)}
      </svg>
    `;

    let flying = false;

    function spawnStardust(x, y, scale) {
      const p = document.createElement('span');
      p.className = 'legacy-stardust';
      const size = (1.8 + Math.random() * 2.8) * scale;
      const color = sparkleColors[Math.floor(Math.random() * sparkleColors.length)];
      const dx = -12 - Math.random() * 26;
      const dy = (Math.random() - 0.35) * 26;
      p.style.cssText =
        `left:${x}px;top:${y}px;width:${size}px;height:${size}px;background:${color};` +
        `box-shadow:0 0 ${isWarm ? 3 : 7}px ${color};--dx:${dx}px;--dy:${dy}px;`;
      layer.appendChild(p);
      setTimeout(() => p.remove(), 1700);
    }

    function launchFlyby() {
      if (flying || document.hidden) return;
      flying = true;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const scale = vw < 640 ? 0.62 : 0.85 + Math.random() * 0.2;
      const startY = Math.round(Math.max(106, vh * (0.14 + Math.random() * 0.12)));
      const durationMs = vw < 640 ? 11500 : 15500 + Math.random() * 3500;
      const sleighW = 320 * scale;
      const startX = -sleighW - 30;
      const endX = vw + 40;

      const wrap = document.createElement('div');
      wrap.className = 'legacy-santa-wrap';
      wrap.style.top = `${startY}px`;
      wrap.style.transform = `translate3d(${startX}px, 0, 0) scale(${scale})`;
      wrap.style.transformOrigin = 'left center';

      const inner = document.createElement('div');
      inner.className = 'legacy-santa-bob';
      inner.innerHTML = svgMarkup;
      wrap.appendChild(inner);
      layer.appendChild(wrap);

      const t0 = performance.now();
      let lastSpark = 0;

      function frame(now) {
        const p = (now - t0) / durationMs;
        if (p >= 1) {
          wrap.remove();
          flying = false;
          scheduleNext(24000 + Math.random() * 14000);
          return;
        }
        const curX = startX + (endX - startX) * p;
        const arcY = Math.sin(p * Math.PI) * -22;
        wrap.style.transform = `translate3d(${curX.toFixed(1)}px, ${arcY.toFixed(1)}px, 0) scale(${scale})`;

        if (now - lastSpark > 68) {
          lastSpark = now;
          const tailX = curX + 20 * scale;
          const tailY = startY + arcY + (36 + (Math.random() - 0.5) * 20) * scale;
          if (tailX > -10 && tailX < vw + 10) {
            spawnStardust(tailX, tailY, scale);
          }
        }
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }

    let timer = null;
    function scheduleNext(ms) {
      clearTimeout(timer);
      timer = setTimeout(launchFlyby, ms);
    }

    // First graceful flyby shortly after load so visitors catch the Easter egg
    scheduleNext(2200);
  }

  /* ------------------------------------------------------------------------ */
  /* Mode 2: Classy Minimalist New Year Fireworks (Dec 27 – Jan 2)            */
  /* ------------------------------------------------------------------------ */
  function startNewYearMode() {
    const canvas = createOverlay('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = isWarm
      ? ['#c89b5a', '#b55b6e', '#d4a373', '#a85d38', '#e6c78d']
      : ['#fde68a', '#bae6fd', '#f8fafc', '#38bdf8', '#fcd34d'];

    let w = 0;
    let h = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const particles = [];

    function burst(cx, cy) {
      const color = palette[Math.floor(Math.random() * palette.length)];
      const count = 26 + Math.floor(Math.random() * 14);
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.16;
        const speed = 1.2 + Math.random() * 2.2;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: 0.01 + Math.random() * 0.008,
          size: 1.4 + Math.random() * 1.4,
          color
        });
      }
    }

    function launchRandomBurst() {
      if (document.hidden) return;
      const cx = w * (0.14 + Math.random() * 0.72);
      const cy = h * (0.12 + Math.random() * 0.24);
      burst(cx, cy);
    }

    let rafRunning = false;
    function tick() {
      ctx.clearRect(0, 0, w, h);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.025;
        p.life -= p.decay;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, p.life * (isWarm ? 0.55 : 0.75));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (particles.length > 0) {
        requestAnimationFrame(tick);
      } else {
        rafRunning = false;
      }
    }

    function triggerBurst() {
      launchRandomBurst();
      if (!rafRunning) {
        rafRunning = true;
        requestAnimationFrame(tick);
      }
    }

    // Welcome burst shortly after load, then occasional calm bursts
    setTimeout(() => {
      triggerBurst();
      setTimeout(triggerBurst, 650);
    }, 1200);

    setInterval(() => {
      triggerBurst();
      if (Math.random() < 0.35) {
        setTimeout(triggerBurst, 420 + Math.random() * 350);
      }
    }, 4200);
  }

  function init() {
    if (mode === 'santa') startSantaMode();
    else if (mode === 'newyear') startNewYearMode();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
