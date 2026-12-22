/* Pet Wise Resort — experiência de rolagem
   GSAP + ScrollTrigger + Lenis + canvas frame sequence */
(() => {
  'use strict';

  /* ===== CONFIG =====
     Número de WhatsApp funcional (formato internacional, só dígitos).
     Fonte: link da bio do Instagram @petwiseresort (wa.me/554130788295). */
  const WHATSAPP_NUMBER = '554130788295';
  /* Hero v2 (jornada da Zooey): hero_previa_completa.mp4, 726 quadros a 24 fps (30,25 s).
     Todos os quadros, na taxa nativa: a versão a 12 fps parecia travada.
     Computador e celular deitado: frames24/f_001..f_726 (1280x720, ~16,6 MB).
     Celular em pé: frames24/p/, os mesmos quadros na altura total do vídeo (720 px), só com a faixa
     que cabe na tela (540 px de largura, ~14 MB). s_NNN são as cenas originais em alta resolução,
     alinhadas ao vídeo: aparecem quando a câmera para. */
  const FRAME_COUNT = 726;
  const FRAME_FPS = 24;
  // Velocidade de cada trecho entre paradas (1 = tempo real do vídeo). O primeiro é a referência: ali
  // a câmera do vídeo anda devagar. Nos outros ela anda até 3 vezes mais rápido dentro da própria
  // imagem, então o mesmo 1,5 parecia acelerado.
  const PLAYBACK = [1.5, 1.2, 1, .9, 1, 1.2];
  // celular em pé ou deitado
  const phone = window.matchMedia('(max-width: 767px), (pointer: coarse) and (max-height: 500px)').matches;
  // o recorte vertical cobre telas de até 3:4; acima disso, só o quadro inteiro serve
  const fitsPortrait = () => phone && window.innerWidth / window.innerHeight <= .75;
  let portrait = fitsPortrait();
  const pad = i => String(i + 1).padStart(3, '0');
  const framePath = i => `assets/frames24/${portrait ? 'p/' : ''}f_${pad(i)}.webp`;
  const stillPath = i => `assets/frames24/p/s_${pad(i)}.webp`;
  const STILL_FRAMES = [0, 242, 362, 484, 724]; // paradas que têm cena original
  const POSTER_SRC = portrait ? stillPath(0) : phone ? 'assets/img/hero-poster-m.webp' : 'assets/img/hero-poster.webp'; // cena1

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
      if (el === 0) resumeFrames(0);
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
    ctx.imageSmoothingQuality = 'high'; // redimensionar o canvas zera esta opção
    lastDrawn = -1;
    draw();
  }
  function nearestLoaded(i) {
    for (let d = 0; d < FRAME_COUNT; d++) {
      if (ready(frames[i - d])) return frames[i - d];
      if (ready(frames[i + d])) return frames[i + d];
    }
    return null;
  }
  // Desenha o quadro fracionário: quando a posição cai entre dois quadros, o seguinte
  // entra por cima com opacidade proporcional. Isso preenche os intervalos entre os
  // 24 quadros/s do vídeo e a tela roda na taxa do monitor sem "degraus".
  let lastF = -1;
  function paint(img, alpha) {
    const cw = canvas.width, ch = canvas.height;
    const ir = (img.naturalWidth || img.width) / (img.naturalHeight || img.height), cr = cw / ch;
    let w, h;
    if (cr > ir) { w = cw; h = cw / ir; } else { h = ch; w = ch * ir; }
    // no mobile, enquadra um pouco à direita (onde a ação acontece)
    const focusX = isMobile() ? 0.48 : 0.5;
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, (cw - w) * focusX, (ch - h) / 2, w, h);
  }
  // <img> carregado ou ImageBitmap aberto (fechado, a largura vira 0)
  const ready = img => img && ('complete' in img ? img.complete && img.naturalWidth : img.width);
  // poster (cena1): aparece enquanto os quadros carregam e é a única imagem com movimento reduzido
  const poster = new Image();
  poster.decoding = 'async';
  poster.onload = () => { lastDrawn = -1; draw(); };
  poster.src = POSTER_SRC;
  function draw() {
    const f = Math.max(0, Math.min(FRAME_COUNT - 1, state.frame));
    if (lastDrawn !== -1 && Math.abs(f - lastF) < 0.01) return;
    const i0 = Math.floor(f), t = f - i0;
    const a = ready(frames[i0]) ? frames[i0] : (nearestLoaded(i0) || (ready(bridge) ? bridge : ready(poster) ? poster : null));
    if (!a) return;
    paint(a, 1);
    const b = frames[i0 + 1];
    if (t > 0.02 && ready(b)) paint(b, t);
    // perto da parada, a cena original em alta resolução entra por cima
    if (portrait) for (const k of STILL_FRAMES) {
      const near = 1 - Math.abs(f - k) / 3;
      if (near > 0 && ready(stills[k])) paint(stills[k], Math.min(1, near * 1.05));
    }
    ctx.globalAlpha = 1;
    if (phone) decodeWindow();
    lastF = f;
    lastDrawn = i0;
  }

  /* ---------- preload ---------- */
  const bar = document.getElementById('loaderBar');
  const pct = document.getElementById('loaderPct');
  // No computador a jornada abre com todos os quadros carregados. No celular abre quando o primeiro
  // trecho (até a parada do quadro 108) chegou; o resto baixa em seguida.
  // Em conexões lentas abre após 9 s, e cada trecho espera os seus quadros (goTo).
  const START_AT = phone ? 110 : FRAME_COUNT;
  let loaded = 0, started = false, framesPaused = false;
  const done = new Uint8Array(FRAME_COUNT);
  let head = 0; // quadros carregados em sequência a partir do primeiro
  function setPct(p) {
    bar.style.transform = `scaleX(${p / 100})`;
    pct.textContent = p + '%';
  }
  function onFrameLoad(i) {
    loaded++;
    done[i] = 1;
    while (head < FRAME_COUNT && done[head]) head++;
    if (!started) setPct(Math.min(100, Math.round((head / START_AT) * 100)));
    if (loaded === 1) sizeCanvas();
    if (phone) decodeWindow(true);
    // um quadro perto da posição atual chegou: redesenha
    if (Math.abs(i - state.frame) < 2) { lastDrawn = -1; draw(); }
    if (head >= START_AT || loaded === FRAME_COUNT) start();
  }
  // baixa os quadros que faltam, começando pelos mais próximos de `from`
  function loadFrames(from) {
    if (phone) { loadPhoneFrames(from); return; }
    const missing = [];
    for (let i = 0; i < FRAME_COUNT; i++) if (!frames[i]) missing.push(i);
    missing.sort((a, b) => Math.abs(a - from) - Math.abs(b - from));
    missing.forEach(i => {
      const img = new Image();
      const finish = () => { if (frames[i] === img) onFrameLoad(i); }; // ignora quadro cancelado
      img.decoding = 'async';
      // decodifica já no carregamento: o primeiro drawImage de cada quadro não trava a rolagem
      img.onload = () => { (img.decode ? img.decode() : Promise.resolve()).catch(() => {}).then(finish); };
      img.onerror = finish;
      frames[i] = img;
      img.src = framePath(i);
    });
  }
  // quem pula a introdução não gasta dados com ela; os quadros já baixados ficam
  function pauseFrames() {
    if (reduced || loaded === FRAME_COUNT) return;
    framesPaused = true;
    if (phone) { download.abort(); return; }
    for (let i = 0; i < FRAME_COUNT; i++) {
      const img = frames[i];
      if (done[i] || !img) continue;
      frames[i] = undefined;
      img.onload = img.onerror = null;
      img.src = ''; // aborta o download em andamento
    }
  }
  // voltou para a introdução: baixa o que faltou
  function resumeFrames(from) {
    if (!framesPaused) return;
    framesPaused = false;
    loadFrames(from);
  }

  /* ---------- celular: memória sob controle ----------
     Os 726 quadros abertos passariam de 1 GB e o navegador poderia fechar a página. Aqui eles ficam
     guardados comprimidos (blobs) e só uma janela em torno da posição fica aberta (ImageBitmap),
     com mais folga no sentido em que a câmera anda. */
  const OPEN_BYTES = 200e6;
  const blobs = new Array(FRAME_COUNT);
  const opening = new Set();
  let stills = {};
  let download = null;      // cancela os downloads do conjunto atual
  let generation = 0;       // muda quando o celular gira e o conjunto é trocado
  let travelDir = 1, away = false, windowAt = -1;
  let bridge = null;        // último quadro do conjunto anterior, até o novo chegar

  const openImage = blob => window.createImageBitmap ? createImageBitmap(blob) : new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(img.src); ok(img); };
    img.onerror = fail;
    img.src = URL.createObjectURL(blob);
  });
  const closeImage = img => { if (img && img.close) img.close(); };

  function loadPhoneFrames(from) {
    const { signal } = download = new AbortController();
    const queue = [];
    for (let i = 0; i < FRAME_COUNT; i++) if (!done[i]) queue.push({ i, url: framePath(i) });
    if (portrait) STILL_FRAMES.forEach(i => { if (!stills[i]) queue.push({ i: i - .5, still: i, url: stillPath(i) }); });
    queue.sort((a, b) => Math.abs(a.i - from) - Math.abs(b.i - from));
    // poucos downloads por vez, em ordem: em rede lenta, o próximo trecho chega primeiro
    const worker = async () => {
      while (queue.length && !signal.aborted) {
        const job = queue.shift();
        let blob = null;
        try {
          const res = await fetch(job.url, { signal });
          if (res.ok) blob = await res.blob();
        } catch (e) { /* falha de rede: o quadro vizinho cobre a falta */ }
        if (signal.aborted) return;
        if (job.still === undefined) { blobs[job.i] = blob; onFrameLoad(job.i); continue; }
        const img = blob && await openImage(blob).catch(() => null);
        if (signal.aborted) { closeImage(img); return; }
        if (img) { stills[job.still] = img; lastDrawn = -1; draw(); }
      }
    };
    for (let n = 0; n < 12; n++) worker();
  }

  function decodeWindow(force) {
    const at = Math.round(state.frame);
    if (!force && at === windowAt) return;
    windowAt = at;
    const room = Math.floor(OPEN_BYTES / ((portrait ? 540 : 1280) * 720 * 4) / (away ? 6 : 1));
    const behind = Math.round(room * .2), ahead = room - behind;
    const lo = at - (travelDir > 0 ? behind : ahead), hi = at + (travelDir > 0 ? ahead : behind);
    for (let i = 0; i < FRAME_COUNT; i++) {
      if (frames[i] && (i < lo || i > hi)) { closeImage(frames[i]); frames[i] = undefined; }
    }
    for (let d = 0; d <= ahead && opening.size < 6; d++) {
      for (const i of d ? [at + d * travelDir, at - d * travelDir] : [at]) {
        if (i < lo || i > hi || !blobs[i] || frames[i] || opening.has(i) || opening.size >= 6) continue;
        opening.add(i);
        const gen = generation;
        openImage(blobs[i]).catch(() => null).then(img => {
          if (gen !== generation) { closeImage(img); return; }
          opening.delete(i);
          if (img) frames[i] = img; else blobs[i] = null;
          if (Math.abs(i - state.frame) < 2) { lastDrawn = -1; draw(); }
          decodeWindow(true);
        });
      }
    }
  }
  // os primeiros quadros do trecho já estão abertos?
  const windowReady = (a, b) => {
    const dir = b < a ? -1 : 1;
    for (let k = a, n = 0; n < 16 && k !== b + dir; k += dir, n++) if (blobs[k] && !frames[k]) return false;
    return true;
  };

  // o celular girou: troca o recorte vertical pelo quadro inteiro, ou o contrário
  let lastWidth = window.innerWidth;
  function checkRotation() {
    if (!phone || reduced || window.innerWidth === lastWidth) return; // o teclado só muda a altura
    lastWidth = window.innerWidth;
    if (fitsPortrait() === portrait) return;
    portrait = !portrait;
    if (download) download.abort();
    generation++;
    opening.clear();
    const keep = nearestLoaded(Math.round(state.frame));
    if (bridge !== keep) closeImage(bridge);
    bridge = keep || bridge;
    frames.forEach((img, i) => { if (img !== bridge) closeImage(img); frames[i] = undefined; });
    Object.values(stills).forEach(closeImage);
    stills = {};
    blobs.fill(undefined);
    done.fill(0);
    loaded = head = 0;
    lastDrawn = -1;
    if (!framesPaused) loadFrames(Math.round(state.frame));
  }

  if (reduced) {
    // movimento reduzido: só o poster estático, sem baixar a sequência
    const go = () => { setPct(100); sizeCanvas(); start(); };
    poster.complete ? go() : (poster.addEventListener('load', go), poster.addEventListener('error', go));
  } else {
    loadFrames(0);
  }
  setTimeout(() => start(), 9000); // não prende o visitante em conexões lentas

  // O ScrollTrigger já recalcula sozinho (com debounce e ignorando a barra de endereço do celular).
  // Antes, um refresh() manual a cada resize fazia a página "pular" quando a barra do navegador aparecia/sumia.
  let resizeRaf = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => { checkRotation(); sizeCanvas(); });
  });

  /* ---------- split de títulos em linhas ---------- */
  document.querySelectorAll('.split').forEach(el => {
    const parts = el.innerHTML.split(/<br\s*\/?>/i);
    el.innerHTML = parts.map(p => `<span class="line"><span>${p.trim()}</span></span>`).join('');
  });

  /* =========================================================
     START: depois do preload
     ========================================================= */
  // "Pular introdução" também durante o carregamento: vai direto a Serviços, sem portas nem jornada
  document.getElementById('loaderSkip').addEventListener('click', () => start(true));

  function start(skip = false) {
    if (started) return;
    started = true;
    sizeCanvas();
    // monta todos os ScrollTriggers ainda atrás do loader: nenhum trabalho pesado
    // no main thread durante a abertura das portas
    setupScroll();
    scrollReady = true;

    if (skip) {
      pauseFrames();
      const services = document.getElementById('servicos');
      gsap.set('#loader', { autoAlpha: 0 });
      gsap.set('.doors', { display: 'none' });
      lenis.start();
      lenis.scrollTo(services.offsetTop, { immediate: true, force: true });
      services.setAttribute('tabindex', '-1');
      services.focus({ preventScroll: true });
      return;
    }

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
    /* ----- jornada em capítulos: um gesto = um capítulo -----
       O vídeo continua amarrado à posição da rolagem (o canvas segue o scroll),
       mas dentro da jornada cada gesto de roda, swipe ou tecla é interceptado e
       vira uma rolagem animada até a próxima parada. Ao chegar, o título aparece. */
    // paradas (quadro do vídeo a 24 fps): intro na recepção (0), Recepção no corredor quando a
    // Zooey se vira para a câmera (108), Banho (242), Veterinário (362), Hotel com a Zooey deitada
    // na suíte (484), Day Care (576) e o final na vista aérea (724)
    const STOP_FRAMES = [0, 108, 242, 362, 484, 576, FRAME_COUNT - 2];
    const frameAt = y => Math.round(Math.max(0, Math.min(1, (y - jTop()) / jLen())) * (FRAME_COUNT - 1));
    // o trecho até a próxima parada já está todo carregado?
    const segReady = (a, b) => { for (let k = Math.min(a, b); k <= Math.max(a, b); k++) if (!done[k]) return false; return !phone || windowReady(a, b); };
    const stops = STOP_FRAMES.map(f => f / (FRAME_COUNT - 1));
    const chapters = [...document.querySelectorAll('.chapter')].map(el => ({
      el, stop: parseInt(el.dataset.stop, 10), right: el.classList.contains('chapter--right')
    }));
    const journey = document.getElementById('journey');
    const shade = document.querySelector('.journey__shade');
    const jbar = document.getElementById('journeyBar');
    const services = document.getElementById('servicos');

    const jTop = () => journey.offsetTop;
    const jLen = () => journey.offsetHeight - window.innerHeight;
    const stopY = i => jTop() + stops[i] * jLen();
    const inJourney = y => y >= jTop() - 2 && y <= jTop() + jLen() + 2;
    // faixa entre a última parada e o topo de Serviços: o palco já está saindo da tela
    const inExit = y => y > jTop() + jLen() + 2 && y < services.offsetTop - 2;

    // título: aparece só quando a câmera para; some assim que ela volta a andar
    let shownStop = -1;
    function showChapter(i) {
      if (i === shownStop) return;
      shownStop = i;
      let activeRight = false;
      chapters.forEach(c => {
        const on = c.stop === i;
        if (on && c.right) activeRight = true;
        gsap.killTweensOf(c.el);
        if (on) {
          gsap.set(c.el, { visibility: 'visible' });
          gsap.fromTo(c.el, { opacity: 0, y: reduced ? 0 : 24 },
            { opacity: 1, y: 0, duration: reduced ? .2 : .7, ease: 'expo.out' });
        } else {
          gsap.to(c.el, { opacity: 0, duration: .2, ease: 'power1.out',
            onComplete: () => { c.el.style.visibility = 'hidden'; } });
        }
      });
      shade.classList.toggle('is-right', activeRight);
    }
    // os blocos já têm translateY(-50%) / translateX(-50%) no CSS: o GSAP preserva via yPercent/xPercent
    chapters.forEach(c => {
      if (c.el.classList.contains('chapter--final')) gsap.set(c.el, { xPercent: -50, x: 0, y: 0 });
      else if (!c.el.classList.contains('chapter--intro')) gsap.set(c.el, { yPercent: isMobile() ? 0 : -50, y: 0 });
      gsap.set(c.el, { opacity: 0, visibility: 'hidden' });
    });

    gsap.to(state, {
      frame: FRAME_COUNT - 1,
      ease: 'none',
      scrollTrigger: {
        trigger: '#journey', start: 'top top', end: 'bottom bottom',
        scrub: reduced ? true : 0.15,
        onUpdate: self => { jbar.style.transform = `scaleX(${self.progress})`; }
      },
      onUpdate: draw
    });

    let moveId = 0; // cada movimento novo cancela a espera do anterior
    let animating = false, lastInput = 0, idleTimer = 0, safety = 0, lastDir = 1;
    function arrive() {
      animating = false;
      const y = window.scrollY;
      const i = stops.findIndex((_, k) => Math.abs(stopY(k) - y) < 6);
      if (i > -1) showChapter(i);
    }
    function goTo(i) {
      i = Math.max(0, Math.min(stops.length - 1, i));
      const from = window.scrollY, to = stopY(i);
      resumeFrames(frameAt(from));
      travelDir = to < from ? -1 : 1;
      if (phone && !reduced) decodeWindow(true);
      if (Math.abs(to - from) < 2) { showChapter(i); return; }
      animating = true;
      const id = ++moveId;
      showChapter(-1);
      // se os quadros do trecho ainda não chegaram, espera (até 6 s) em vez de mostrar a câmera parada
      if (!reduced && !segReady(frameAt(from), STOP_FRAMES[i])) {
        const t0 = performance.now();
        const wait = () => id !== moveId ? null : (segReady(frameAt(from), STOP_FRAMES[i]) || performance.now() - t0 > 6000)
          ? run(i, from, to) : setTimeout(wait, 100);
        wait();
        return;
      }
      run(i, from, to);
    }
    const easeFirst = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    // arranca e freia em 1/4 do tempo e mantém velocidade constante no meio, sem pico
    const easeSteady = t => t < .25 ? t * t / .375 : t > .75 ? 1 - (1 - t) * (1 - t) / .375 : (t - .125) / .75;
    function run(i, from, to) {
      // duração proporcional ao trecho de vídeo (FRAME_FPS quadros/s, acelerado por PLAYBACK)
      const secs = Math.abs(to - from) / jLen() * (FRAME_COUNT - 1) / FRAME_FPS;
      const leg = Math.min(PLAYBACK.length - 1, to > from ? Math.max(0, i - 1) : i);
      const duration = reduced ? 0 : Math.min(6, Math.max(.9, secs / PLAYBACK[leg]));
      lenis.scrollTo(to, { duration, immediate: reduced, lock: true, force: true,
        easing: leg === 0 ? easeFirst : easeSteady,
        onComplete: arrive });
      // rede de segurança: nunca deixa a jornada travada se o onComplete não vier
      clearTimeout(safety);
      safety = setTimeout(() => { if (animating) { lenis.scrollTo(to, { immediate: true, force: true }); arrive(); } }, duration * 1000 + 400);
      if (reduced) requestAnimationFrame(arrive);
    }
    function exitDown() {
      moveId++;
      animating = true;
      showChapter(-1);
      lenis.scrollTo(services.offsetTop, { duration: reduced ? 0 : 1.2, immediate: reduced, lock: true, force: true,
        onComplete: () => { animating = false; } });
      clearTimeout(safety);
      safety = setTimeout(() => { animating = false; }, (reduced ? 0 : 1200) + 400);
      if (reduced) animating = false;
    }
    // próximo passo a partir da posição atual (funciona mesmo se a pessoa parou no meio)
    function step(dir) {
      const y = window.scrollY;
      if (dir > 0) {
        const i = stops.findIndex((_, k) => stopY(k) > y + 4);
        i === -1 ? exitDown() : goTo(i);
      } else {
        let i = -1;
        stops.forEach((_, k) => { if (stopY(k) < y - 4) i = k; });
        if (i > -1) goTo(i);
      }
    }
    // a jornada só "segura" a rolagem enquanto a pessoa está nela; da última parada para baixo
    // e de fora dela para cima, a rolagem volta a ser livre
    function claims(dir) {
      if (!scrollReady || lenis.isStopped || mmenu.classList.contains('is-open')) return false;
      const y = window.scrollY;
      if (!inJourney(y) && !inExit(y)) return false;
      if (dir < 0 && y <= jTop() + 2) return false;
      return true;
    }

    // roda e trackpad: o primeiro evento dispara; a inércia do trackpad é engolida até
    // haver uma pausa real entre gestos (180 ms) depois que o capítulo terminou
    window.addEventListener('wheel', e => {
      if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      const dir = Math.sign(e.deltaY);
      if (dir) lastDir = dir;
      if (!dir || !claims(dir)) return;
      e.preventDefault();
      e.stopPropagation();
      const now = performance.now();
      const gap = now - lastInput;
      lastInput = now;
      if (animating || gap < 180) return;
      step(dir);
    }, { passive: false, capture: true });

    // toque: um swipe (> 40 px) avança ou volta um capítulo
    let touchY = null;
    window.addEventListener('touchstart', e => { touchY = e.touches[0].clientY; }, { passive: true });
    window.addEventListener('touchmove', e => {
      if (touchY === null) return;
      const dy = touchY - e.touches[0].clientY;
      const dir = Math.sign(dy);
      if (dir) lastDir = dir;
      if (!dir || !claims(dir)) return;
      e.preventDefault();
      if (animating || Math.abs(dy) < 40) return;
      touchY = null;
      step(dir);
    }, { passive: false });
    window.addEventListener('touchend', () => { touchY = null; }, { passive: true });

    // teclado: setas, PageUp/PageDown e espaço
    const KEYS = { ArrowDown: 1, PageDown: 1, ' ': 1, ArrowUp: -1, PageUp: -1 };
    window.addEventListener('keydown', e => {
      const dir = KEYS[e.key];
      if (!dir || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target.closest && e.target.closest('input, textarea, select, button, a, [contenteditable]') && e.key === ' ') return;
      const d = e.shiftKey && e.key === ' ' ? -1 : dir;
      lastDir = d;
      if (!claims(d)) return;
      e.preventDefault();
      if (!animating) step(d);
    });

    // se a pessoa chegar no meio da jornada por outro caminho (barra de rolagem, âncora,
    // vindo de baixo), assenta na parada mais próxima quando a rolagem para
    window.addEventListener('scroll', () => {
      clearTimeout(idleTimer);
      if (animating) return;
      if (framesPaused && window.scrollY < services.offsetTop - 2) resumeFrames(frameAt(window.scrollY));
      idleTimer = setTimeout(() => {
        const y = window.scrollY;
        if (animating) return;
        if (inExit(y)) {
          const last = stops.length - 1;
          // quem está subindo volta para a última parada; quem está descendo segue para Serviços
          lastDir < 0 ? goTo(last) : exitDown();
          return;
        }
        if (!inJourney(y)) { showChapter(-1); return; }
        let best = 0;
        stops.forEach((_, k) => { if (Math.abs(stopY(k) - y) < Math.abs(stopY(best) - y)) best = k; });
        Math.abs(stopY(best) - y) < 6 ? showChapter(best) : goTo(best);
      }, 160);
    }, { passive: true });

    document.querySelector('.journey__skip').addEventListener('click', () => {
      if (lenis.isStopped && !mmenu.classList.contains('is-open')) lenis.start();
      pauseFrames();
      exitDown();
      services.setAttribute('tabindex', '-1');
      setTimeout(() => services.focus({ preventScroll: true }), reduced ? 0 : 1250);
    });

    showChapter(0);

    /* ----- nav e botão flutuante ----- */
    const nav = document.getElementById('nav');
    const waf = document.querySelector('.wa-float');
    ScrollTrigger.create({
      trigger: '#servicos', start: 'top 80px',
      onEnter: () => { away = true; if (phone && !reduced) decodeWindow(true); nav.classList.add('is-solid'); waf.classList.add('is-on'); },
      onLeaveBack: () => { away = false; if (phone && !reduced) decodeWindow(true); nav.classList.remove('is-solid'); waf.classList.remove('is-on'); }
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

    /* ----- serviços: imagem estática ao lado da lista ----- */
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const floatImg = document.getElementById('svcFloatImg');
    const items = document.querySelectorAll('.svc__item');
    const showImg = it => { if (!floatImg.src.endsWith(it.dataset.img)) floatImg.src = it.dataset.img; };
    items.forEach(it => {
      new Image().src = it.dataset.img; // pré-carrega para a troca não piscar
      it.addEventListener('mouseenter', () => { if (finePointer.matches) showImg(it); });
    });
    // destaca o item no centro da tela e mostra a foto dele
    items.forEach(it => ScrollTrigger.create({
      trigger: it, start: 'top 50%', end: 'bottom 50%',
      toggleClass: { targets: it, className: 'is-active' },
      onToggle: self => { if (self.isActive) showImg(it); }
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
        if (!reduced) gsap.fromTo(img, { scale: 1.12, xPercent: 3 }, {
          scale: 1.04, xPercent: -1.5, ease: 'none',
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
        if (!reduced) gsap.fromTo(img, { scale: 1.1 }, {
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

    /* ----- feed do Instagram: carrega depois e muda a altura da página -----
       sem recalcular, a íris do contato (logo abaixo) abriria na posição errada */
    const feed = document.getElementById('instaFeed');
    if (feed && 'ResizeObserver' in window) {
      let feedH = feed.offsetHeight, feedTimer = 0;
      new ResizeObserver(() => {
        if (Math.abs(feed.offsetHeight - feedH) < 2) return;
        feedH = feed.offsetHeight;
        clearTimeout(feedTimer);
        feedTimer = setTimeout(() => ScrollTrigger.refresh(), 200);
      }).observe(feed);
    }
  }

  if (reduced) { /* sem portas animadas */ document.querySelector('.doors').style.display = 'none'; }
})();
