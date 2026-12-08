// Behaviour for index.html (moved out of the page so the Content-Security-Policy can block inline scripts).
const obs = new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); });
}, { threshold: 0.06, rootMargin: '0px 0px -30px 0px' });

document.querySelectorAll('.reveal').forEach(el => obs.observe(el));

const navLinks = document.getElementById('navLinks');
const navToggle = document.getElementById('navToggle');
navToggle.addEventListener('click', () => {
  const open = navLinks.classList.toggle('open');
  navToggle.setAttribute('aria-expanded', String(open));
});

/* email links: assembled at runtime so scrapers do not get a plain
   address, but with no inline handler so the page stays CSP-friendly */
document.querySelectorAll('.js-mail').forEach(a => {
  const addr = a.dataset.u + '@' + a.dataset.d;
  a.setAttribute('href', 'mailto:' + addr);
  if (a.dataset.show) a.textContent = addr;
  a.removeAttribute('data-u'); a.removeAttribute('data-d'); a.removeAttribute('data-show');
});

/* ── WELCOME CAROUSEL ── */
(() => {
  const slides = [...document.querySelectorAll('.carousel-slide')];
  if (!slides.length) return;
  const dotsWrap = document.getElementById('carDots');
  const frame = document.querySelector('.carousel-frame');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let i = 0, timer = null;

  slides.forEach((_, n) => {
    const b = document.createElement('button');
    b.className = 'carousel-dot' + (n === 0 ? ' active' : '');
    b.type = 'button';
    b.setAttribute('aria-label', `Show photo ${n + 1} of ${slides.length}`);
    if (n === 0) b.setAttribute('aria-current', 'true');
    b.addEventListener('click', () => { go(n); restart(); });
    dotsWrap.appendChild(b);
  });
  const dots = [...dotsWrap.children];

  // pull a slide's images out of lazy loading before it is shown,
  // so advancing never lands on a not-yet-loaded frame
  function preload(n) {
    const s = slides[(n + slides.length) % slides.length];
    s.querySelectorAll('img[loading="lazy"]').forEach(img => {
      img.loading = 'eager';
      if (!img.complete) { const u = img.src; img.src = ''; img.src = u; }
    });
  }

  function go(n) {
    i = (n + slides.length) % slides.length;
    slides.forEach((s, k) => {
      s.classList.toggle('active', k === i);
      if (k === i) s.removeAttribute('aria-hidden'); else s.setAttribute('aria-hidden', 'true');
    });
    dots.forEach((d, k) => {
      d.classList.toggle('active', k === i);
      if (k === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
    });
    preload(i + 1); preload(i - 1);
  }
  const next = () => go(i + 1), prev = () => go(i - 1);

  // Only run while on screen: no churn, and never land on an unloaded
  // frame. Defaults to true and lets the observer switch it off, so if
  // IntersectionObserver never reports, the carousel still plays rather
  // than sitting frozen.
  let visible = true;
  let userPaused = false;
  function start() { if (!reduce && !userPaused && visible && !timer) timer = setInterval(next, 5200); }
  function stop() { clearInterval(timer); timer = null; }
  function restart() { stop(); start(); }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible) { preload(i + 1); start(); } else stop();
    }, { threshold: 0.25 }).observe(frame);
  }

  document.getElementById('carNext').addEventListener('click', () => { next(); restart(); });
  document.getElementById('carPrev').addEventListener('click', () => { prev(); restart(); });

  // pause while hovered or focused, resume after
  frame.addEventListener('mouseenter', stop);
  frame.addEventListener('mouseleave', start);
  frame.addEventListener('focusin', stop);
  frame.addEventListener('focusout', start);

  // pause when the tab is hidden so it doesn't churn in the background
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());

  // pause / play button (not needed when motion is already off)
  const pauseBtn = document.getElementById('carPause');
  if (pauseBtn && !reduce) {
    pauseBtn.hidden = false;
    pauseBtn.addEventListener('click', () => {
      userPaused = !userPaused;
      pauseBtn.setAttribute('aria-pressed', String(userPaused));
      pauseBtn.querySelector('.carousel-pause-text').textContent = userPaused ? 'Play' : 'Pause';
      pauseBtn.classList.toggle('is-paused', userPaused);
      if (userPaused) stop(); else start();
    });
  }

  // keyboard: arrow keys work while focus is on any carousel control
  frame.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { next(); restart(); }
    if (e.key === 'ArrowLeft') { prev(); restart(); }
  });

  // swipe
  let x0 = null;
  frame.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; stop(); }, { passive: true });
  frame.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 45) dx < 0 ? next() : prev();
    x0 = null; start();
  }, { passive: true });

  start();
})();

/* talk video: swap the preview for the real player on request */
document.querySelectorAll('.yt-facade').forEach(btn => {
  btn.addEventListener('click', () => {
    const f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + btn.dataset.yt + '?autoplay=1';
    f.title = btn.dataset.title;
    f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    f.allowFullscreen = true;
    btn.replaceWith(f);
    f.focus();
  });
});

document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const href = a.getAttribute('href');
    if (href === '#') return;
    const t = document.querySelector(href);
    if (t) {
      e.preventDefault();
      t.scrollIntoView({ behavior: 'smooth', block: 'start' });
      history.replaceState(null, '', href);
      navLinks.classList.remove('open');
      navToggle.setAttribute('aria-expanded', 'false');
    }
  });
});

/* ── 3D: cards lean towards the pointer (mouse and pen only; never with reduced motion) ── */
(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  document.querySelectorAll('.content-card, .article-card, .trend-card, .dream-product').forEach(el => {
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.classList.add('is-tilting');
      el.style.transform = `perspective(900px) rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 7).toFixed(2)}deg) translateZ(12px)`;
    });
    el.addEventListener('pointerleave', () => { el.classList.remove('is-tilting'); el.style.transform = ''; });
  });
})();

/* ── 3D scenes (hero orbit, Dream globe): loaded once the page is ready, and only on a real graphics chip ── */
(() => {
  if (!document.querySelector('canvas[data-3d]')) return;
  const hasGpu = () => {
    try {
      const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return false;
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
      return !/swiftshader|llvmpipe|software|basic render/i.test(name);
    } catch (e) { return false; }
  };
  const load = () => {
    if (!hasGpu()) { document.documentElement.classList.add('no-3d'); return; }
    const s = document.createElement('script'); s.src = 'scene3d.js'; s.async = true;
    s.onerror = () => document.documentElement.classList.add('no-3d');
    document.body.appendChild(s);
  };
  const whenIdle = () => ('requestIdleCallback' in window) ? requestIdleCallback(load, { timeout: 1500 }) : setTimeout(load, 300);
  if (document.readyState === 'complete') whenIdle(); else window.addEventListener('load', whenIdle);
})();
