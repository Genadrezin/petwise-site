/* Pet Wise Resort — experiência de rolagem
   GSAP + ScrollTrigger + Lenis + canvas frame sequence */
(() => {
  'use strict';

  /* ===== CONFIG =====
     Número de WhatsApp funcional (formato internacional, só dígitos).
     Fonte: link da bio do Instagram @petwiseresort (wa.me/554130788295). */
  const WHATSAPP_NUMBER = '554130788295';
  const FRAME_COUNT = 161;
  const framePath = i => `assets/frames/f_${String(i + 1).padStart(3, '0')}.webp`;

  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  // a experiência começa sempre na porta da recepção
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  const mqMobile = window.matchMedia('(max-width: 700px)');
  let mobile = mqMobile.matches;
  mqMobile.addEventListener('change', e => { mobile = e.matches; });
  const isMobile = () => mobile;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById('year').textContent = new Date().getFullYear();

  /* ---------- WhatsApp ---------- */
  const waLink = msg => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg || 'Olá, Pet Wise!')}`;
  document.querySelectorAll('.js-wa').forEach(a => {
    a.href = waLink(a.dataset.msg);
    a.target = '_blank';
    a.rel = 'noopener';
  });
  document.getElementById('quoteForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const pet = (f.get('pet') || '').toString().trim();
    const msg = `Olá, Pet Wise! Gostaria de um orçamento de ${f.get('servico')}` +
      (pet ? ` para o(a) ${pet}` : '') + `, porte ${String(f.get('porte')).toLowerCase()}.`;
    window.open(waLink(msg), '_blank', 'noopener');
  });

  /* ---------- Lenis ---------- */
  // com movimento reduzido, a rolagem fica nativa (sem inércia)
  const lenis = new Lenis({ lerp: 0.085, smoothWheel: !reduced });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();

  document.querySelectorAll('a[href^="#"]').forEach(a => {
    if (a.classList.contains('js-wa')) return;
    a.addEventListener('click', e => {
      const id = a.getAttribute('href');
      const el = id === '#topo' ? 0 : document.querySelector(id);
      if (el === null) return;
      e.preventDefault();
      closeMenu();
      lenis.scrollTo(el, { offset: 0, duration: 1.6 });
    });
  });

  /* ---------- menu mobile ---------- */
  const burger = document.getElementById('burger');
  const mmenu = document.getElementById('mmenu');
  // o estado muda no clique; a transição CSS só o mostra (pode ser revertida no meio)
  let scrollReady = false;
  function setMenu(open) {
    mmenu.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    mmenu.setAttribute('aria-hidden', String(!open));
    document.body.classList.toggle('menu-open', open);
    // a página atrás do menu não rola
    if (scrollReady) open ? lenis.stop() : lenis.start();
  }
  function closeMenu() { if (mmenu.classList.contains('is-open')) setMenu(false); }
  burger.addEventListener('click', () => setMenu(!mmenu.classList.contains('is-open')));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && mmenu.classList.contains('is-open')) { setMenu(false); burger.focus(); }
  });

  /* ---------- canvas: sequência de quadros ---------- */
  const canvas = document.getElementById('journeyCanvas');
  const ctx = canvas.getContext('2d');
  const frames = new Array(FRAME_COUNT);
  const state = { frame: 0 };
  let lastDrawn = -1;

  function sizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    // redimensionar o canvas apaga o bitmap: só quando o tamanho muda de verdade
    if (w === canvas.width && h === canvas.height && lastDrawn !== -1) return;
    canvas.width = w;
    canvas.height = h;
    lastDrawn = -1;
    draw();
  }
  function nearestLoaded(i) {
    for (let d = 0; d < FRAME_COUNT; d++) {
      if (frames[i - d] && frames[i - d].complete && frames[i - d].naturalWidth) return frames[i - d];
      if (frames[i + d] && frames[i + d].complete && frames[i + d].naturalWidth) return frames[i + d];
    }
    return null;
  }
  function draw() {
    const i = Math.round(state.frame);
    if (i === lastDrawn) return;
    const img = nearestLoaded(i);
    if (!img) return;
    const cw = canvas.width, ch = canvas.height;
    const ir = img.naturalWidth / img.naturalHeight, cr = cw / ch;
    let w, h;
    if (cr > ir) { w = cw; h = cw / ir; } else { h = ch; w = ch * ir; }
    // no mobile, enquadra um pouco à direita (onde a ação acontece)
    const focusX = isMobile() ? 0.48 : 0.5;
    const x = (cw - w) * focusX, y = (ch - h) / 2;
    ctx.drawImage(img, x, y, w, h);
    lastDrawn = i;
  }

  /* ---------- preload ---------- */
  const bar = document.getElementById('loaderBar');
  const pct = document.getElementById('loaderPct');
  let loaded = 0, started = false;
  function onFrameLoad() {
    loaded++;
    const p = Math.round((loaded / FRAME_COUNT) * 100);
    bar.style.transform = `scaleX(${p / 100})`;
    pct.textContent = p + '%';
    if (loaded === 1) sizeCanvas();
    if (loaded === FRAME_COUNT) start();
  }
  for (let i = 0; i < FRAME_COUNT; i++) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = onFrameLoad;
    img.onerror = onFrameLoad;
    img.src = framePath(i);
    frames[i] = img;
  }
  setTimeout(start, 9000); // não prende o visitante em conexões lentas

  // O ScrollTrigger já recalcula sozinho (com debounce e ignorando a barra de endereço do celular).
  // Antes, um refresh() manual a cada resize fazia a página "pular" quando a barra do navegador aparecia/sumia.
  let resizeRaf = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(sizeCanvas);
  });

  /* ---------- split de títulos em linhas ---------- */
  document.querySelectorAll('.split').forEach(el => {
    const parts = el.innerHTML.split(/<br\s*\/?>/i);
    el.innerHTML = parts.map(p => `<span class="line"><span>${p.trim()}</span></span>`).join('');
  });

  /* =========================================================
     START: depois do preload
     ========================================================= */
  function start() {
    if (started) return;
    started = true;
    sizeCanvas();
    // monta todos os ScrollTriggers ainda atrás do loader: nenhum trabalho pesado
    // no main thread durante a abertura das portas
    setupScroll();
    scrollReady = true;

    // a abertura é um único gesto: loader sai, portas abrem, câmera assenta e o texto
    // da intro entra em cascata (atrasos não uniformes). A rolagem é liberada assim que
    // as portas começam a abrir: a animação nunca segura o visitante.
    const intro = document.querySelector('.chapter--intro');
    const introParts = ['.eyebrow', 'h1', '.lead', '.scrollcue']
      .map(s => intro.querySelector(s)).filter(Boolean);
    const delays = [0, .07, .2, .34];

    const tl = gsap.timeline();
    tl.to('#loader', { autoAlpha: 0, duration: .6, ease: 'power2.out' })
      .add(() => { if (!mmenu.classList.contains('is-open')) lenis.start(); }, '-=.2')
      .addLabel('open', '-=.2');
    if (reduced) {
      tl.from(introParts, { autoAlpha: 0, duration: .5, ease: 'power1.out' }, 'open');
    } else {
      // portas se abrem: a entrada no resort
      tl.to('.doors__l', { xPercent: -100, duration: 1.4, ease: 'expo.inOut' }, 'open')
        .to('.doors__r', { xPercent: 100, duration: 1.4, ease: 'expo.inOut' }, 'open')
        .fromTo('#journeyCanvas', { scale: 1.12 }, { scale: 1, duration: 2, ease: 'expo.out' }, 'open')
        .set('.doors', { display: 'none' });
      introParts.forEach((el, i) => {
        tl.from(el, { y: 22, autoAlpha: 0, duration: 1, ease: 'expo.out' }, `open+=${.75 + delays[i]}`);
      });
    }
  }

  function setupScroll() {
    /* ----- jornada ----- */
    const chapters = [...document.querySelectorAll('.chapter')].map(el => ({
      el, from: parseFloat(el.dataset.from), to: parseFloat(el.dataset.to),
      right: el.classList.contains('chapter--right'), on: null
    }));
    const shade = document.querySelector('.journey__shade');
    const jbar = document.getElementById('journeyBar');
    const fade = 0.035;

    function updateChapters(p) {
      let activeRight = false;
      chapters.forEach(c => {
        let o = 0;
        if (p >= c.from && p <= c.to) {
          const fadeIn = c.from === 0 ? 1 : (p - c.from) / fade;
          const fadeOut = c.to > 1 ? 1 : (c.to - p) / fade;
          o = Math.min(fadeIn, fadeOut);
        }
        o = Math.max(0, Math.min(1, o));
        const vis = o > 0.01;
        c.el.style.opacity = o;
        c.el.style.visibility = vis ? 'visible' : 'hidden';
        const shift = (1 - o) * 30;
        const baseY = (c.el.classList.contains('chapter--intro') || isMobile()) ? '' : 'translateY(-50%) ';
        c.el.style.transform = `${baseY}translateY(${shift}px)`;
        if (vis && c.right) activeRight = true;
      });
      shade.classList.toggle('is-right', activeRight);
      jbar.style.transform = `scaleX(${p})`;
    }
    updateChapters(0);

    gsap.to(state, {
      frame: FRAME_COUNT - 1,
      ease: 'none',
      scrollTrigger: {
        trigger: '#journey',
        start: 'top top',
        end: 'bottom bottom',
        scrub: reduced ? true : 0.6,
        onUpdate: self => updateChapters(self.progress)
      },
      onUpdate: draw
    });

    /* ----- nav e botão flutuante ----- */
    const nav = document.getElementById('nav');
    const waf = document.querySelector('.wa-float');
    ScrollTrigger.create({
      trigger: '#servicos', start: 'top 80px',
      onEnter: () => { nav.classList.add('is-solid'); waf.classList.add('is-on'); },
      onLeaveBack: () => { nav.classList.remove('is-solid'); waf.classList.remove('is-on'); }
    });

    /* ----- títulos em linhas ----- */
    document.querySelectorAll('.split').forEach(el => {
      if (el.closest('.journey')) return;
      gsap.from(el.querySelectorAll('.line>span'), reduced
        ? { autoAlpha: 0, duration: .5, scrollTrigger: { trigger: el, start: 'top 85%' } }
        : { yPercent: 110, duration: 1.1, ease: 'expo.out', stagger: .08,
            scrollTrigger: { trigger: el, start: 'top 85%' } });
    });
    gsap.utils.toArray('.reveal').forEach(el => {
      gsap.from(el, {
        y: reduced ? 0 : 28, autoAlpha: 0, duration: reduced ? .5 : 1, ease: 'expo.out',
        scrollTrigger: { trigger: el, start: 'top 88%' }
      });
    });

    /* ----- serviços: imagem flutuante com máscara circular ----- */
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const float = document.querySelector('.svc__float');
    const floatImg = document.getElementById('svcFloatImg');
    const items = document.querySelectorAll('.svc__item');
    const xTo = gsap.quickTo(float, 'x', { duration: .6, ease: 'power3' });
    const yTo = gsap.quickTo(float, 'y', { duration: .6, ease: 'power3' });
    items.forEach(it => {
      it.addEventListener('mouseenter', () => {
        // só com mouse de verdade: em tela de toque o "hover" fica preso após o toque
        if (!finePointer.matches) return;
        floatImg.src = it.dataset.img;
        float.classList.add('is-on');
        gsap.fromTo(floatImg, { scale: 1.3 }, { scale: 1.05, duration: 1, ease: 'expo.out' });
      });
      it.addEventListener('mouseleave', () => float.classList.remove('is-on'));
    });
    document.querySelector('.svc').addEventListener('mousemove', e => {
      xTo(e.clientX + 30); yTo(e.clientY - 190);
    });
    // no toque, abre o item ao chegar no centro da tela
    items.forEach(it => ScrollTrigger.create({
      trigger: it, start: 'top 50%', end: 'bottom 50%',
      toggleClass: { targets: it, className: 'is-active' }
    }));

    /* ----- sobre: diafragma circular + parallax ----- */
    gsap.fromTo('[data-iris]', { clipPath: 'circle(12% at 50% 50%)' }, {
      clipPath: 'circle(75% at 50% 50%)', ease: 'none',
      scrollTrigger: { trigger: '.about', start: 'top 80%', end: 'center 55%', scrub: true }
    });
    if (!reduced) gsap.fromTo('[data-iris] img', { yPercent: -10, scale: 1.15 }, {
      yPercent: 0, scale: 1, ease: 'none',
      scrollTrigger: { trigger: '.about', start: 'top bottom', end: 'bottom top', scrub: true }
    });

    /* ----- galeria: diafragma octogonal + zoom + parallax ----- */
    const oct = r => {
      const pts = [];
      for (let k = 0; k < 8; k++) {
        const a = (Math.PI / 4) * k + Math.PI / 8;
        pts.push(`${(50 + r * Math.cos(a)).toFixed(2)}% ${(50 + r * Math.sin(a)).toFixed(2)}%`);
      }
      return `polygon(${pts.join(',')})`;
    };
    const track = document.getElementById('galleryTrack');
    const cards = gsap.utils.toArray('.gcard');
    const mm = gsap.matchMedia();

    mm.add('(min-width: 701px)', () => {
      const dist = () => track.scrollWidth - window.innerWidth;
      const hTween = gsap.to(track, {
        x: () => -dist(), ease: 'none',
        scrollTrigger: {
          trigger: '#gallery', start: 'top top', end: () => '+=' + dist(),
          pin: true, scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1
        }
      });
      cards.forEach(card => {
        const frame = card.querySelector('.gcard__frame');
        const img = card.querySelector('img');
        gsap.fromTo(frame, { clipPath: oct(6) }, {
          clipPath: oct(82), ease: 'power2.out',
          scrollTrigger: { trigger: card, containerAnimation: hTween, start: 'left 95%', end: 'left 45%', scrub: true }
        });
        if (!reduced) gsap.fromTo(img, { scale: 1.35, xPercent: 8 }, {
          scale: 1, xPercent: -8, ease: 'none',
          scrollTrigger: { trigger: card, containerAnimation: hTween, start: 'left right', end: 'right left', scrub: true }
        });
      });
    });
    mm.add('(max-width: 700px)', () => {
      cards.forEach(card => {
        const frame = card.querySelector('.gcard__frame');
        const img = card.querySelector('img');
        gsap.fromTo(frame, { clipPath: oct(6) }, {
          clipPath: oct(82), ease: 'power2.out',
          scrollTrigger: { trigger: card, start: 'top 95%', end: 'top 45%', scrub: true }
        });
        if (!reduced) gsap.fromTo(img, { scale: 1.3 }, {
          scale: 1, ease: 'none',
          scrollTrigger: { trigger: card, start: 'top bottom', end: 'bottom top', scrub: true }
        });
      });
    });

    /* ----- CTA: íris abre o gramado ----- */
    gsap.fromTo('.cta__bg', { clipPath: 'circle(16% at 50% 55%)' }, {
      clipPath: 'circle(100% at 50% 50%)', ease: 'none',
      scrollTrigger: { trigger: '.cta', start: 'top 85%', end: 'top 10%', scrub: true }
    });
    if (!reduced) gsap.fromTo('.cta__bg img', { yPercent: -12 }, {
      yPercent: 0, ease: 'none',
      scrollTrigger: { trigger: '.cta', start: 'top bottom', end: 'bottom top', scrub: true }
    });

    ScrollTrigger.refresh();
  }

  if (reduced) { /* sem portas animadas */ document.querySelector('.doors').style.display = 'none'; }
})();
