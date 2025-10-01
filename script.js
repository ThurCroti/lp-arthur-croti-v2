// Countdown de 24h — escopado à primeira sessão (.hero)
(function(){
  const root = document.querySelector('.hero #cd-hero');
  if(!root) return; // se não existir, não faz nada

  const el = {
    h: root.querySelector('[data-unit="h"]'),
    m: root.querySelector('[data-unit="m"]'),
    s: root.querySelector('[data-unit="s"]')
  };
  if(!el.h || !el.m || !el.s) return;

  const pad = n => String(n).padStart(2,'0');

  // Define o alvo: agora + 24h (não persiste entre reloads)
  const expiresAt = Date.now() + 24*60*60*1000;

  function tick(){
    const diff = expiresAt - Date.now();
    if(diff <= 0){
      el.h.textContent = '00';
      el.m.textContent = '00';
      el.s.textContent = '00';
      clearInterval(iv);
      return;
    }
    const totalSec = Math.floor(diff/1000);
    const hours    = Math.floor(totalSec/3600);
    const minutes  = Math.floor((totalSec%3600)/60);
    const seconds  = totalSec%60;

    el.h.textContent = pad(hours);
    el.m.textContent = pad(minutes);
    el.s.textContent = pad(seconds);
  }

  const iv = setInterval(tick, 1000);
  tick();

})();

// ============ Carrossel infinito de clientes (logos) ============
(function(){
  const section = document.querySelector('.clients');
  if (!section) return;

  const carousel = section.querySelector('.clients-carousel');
  const railA = carousel && carousel.querySelector('.clients-rail:not(.clone)');
  const railB = carousel && carousel.querySelector('.clients-rail.clone');
  if (!carousel || !railA || !railB) {
    console.warn('[clients-carousel] Estrutura do carrossel ausente.');
    return;
  }

  // Copia conteúdo para o railB (clone)
  railB.innerHTML = railA.innerHTML;

  let pos = 0;
  let last = performance.now();
  let speed = parseFloat(carousel.dataset.speed) || 20; // px/s
  let paused = false;

  function loop(now){
    if (!paused){
      const dt = (now - last)/1000;
      pos -= speed * dt;
      const railWidth = railA.scrollWidth;
      if (pos <= -railWidth) pos += railWidth;
      if (pos > 0) pos -= railWidth;
      railA.style.transform = `translate3d(${pos}px,0,0)`;
      railB.style.transform = `translate3d(${pos + railWidth}px,0,0)`;
    }
    last = now;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // pausa no hover
  carousel.addEventListener('mouseenter', () => paused = true);
  carousel.addEventListener('mouseleave', () => paused = false);

})();

// ===== Slider leve para .portfolio (9:16 e futuros 16:9) — otimizado desktop/mobile =====
(function(){
  const sliders = document.querySelectorAll('.portfolio .slider');
  if (!sliders.length) return;
  sliders.forEach(initSlider);

  function initSlider(slider){
    const track    = slider.querySelector('.track');
    const slides   = Array.from(slider.querySelectorAll('.slide'));
    const prevBtn  = slider.querySelector('.prev');
    const nextBtn  = slider.querySelector('.next');
    const dotsBox  = slider.querySelector('.dots');
    if (!track || slides.length === 0) return;

    // cria dots
    const dots = slides.map((_, i) => {
      const dot = document.createElement('button');
      dot.className = 'dot';
      dot.type = 'button';
      dot.setAttribute('aria-label', `Ir para o slide ${i+1}`);
      dot.addEventListener('click', () => goTo(i));
      dotsBox && dotsBox.appendChild(dot);
      return dot;
    });

    // índice inicial: se houver .is-active no HTML, começa nele
    let index = Math.max(0, slides.findIndex(s => s.classList.contains('is-active')));
    if (index === -1) index = 0;

    // aplica estado inicial
    setActive(index, {scroll:false});
    updateUI();

    // setas
    prevBtn && prevBtn.addEventListener('click', () => goTo(index - 1));
    nextBtn && nextBtn.addEventListener('click', () => goTo(index + 1));

    // teclado (acessibilidade)
    track.addEventListener('keydown', (e)=>{
      if(e.key === 'ArrowLeft') { e.preventDefault(); goTo(index-1); }
      if(e.key === 'ArrowRight'){ e.preventDefault(); goTo(index+1); }
    });

    // clique/arrasto (mouse/touch) — mobile friendly com pointer events
    let isDown = false, startX = 0, startScroll = 0;
    track.addEventListener('pointerdown', (e) => {
      isDown = true;
      track.setPointerCapture(e.pointerId);
      startX = e.clientX;
      startScroll = track.scrollLeft;
    });
    track.addEventListener('pointermove', (e) => {
      if (!isDown) return;
      const dx = e.clientX - startX;
      track.scrollLeft = startScroll - dx;
    });
    window.addEventListener('pointerup', () => {
      if (!isDown) return; isDown = false;
      snapToNearest();
    });

    // atualiza índice quando rola por teclado/scroll
    track.addEventListener('scroll', debounce(() => {
      const ni = nearestIndex();
      if (ni !== index) { index = ni; setActive(index); updateUI(); }
    }, 120));

    // ajusta ao redimensionar (responsivo: centraliza o slide atual)
    const ro = new ResizeObserver(()=> centerOn(index));
    ro.observe(track);
    window.addEventListener('orientationchange', ()=> setTimeout(()=>centerOn(index), 250), {passive:true});

    // funções utilitárias ----------------------------
    function goTo(i){
      i = clamp(i, 0, slides.length - 1);
      index = i;
      setActive(index);
      centerOn(index);
      updateUI();
    }

    function setActive(i, opts={scroll:true}){
      slides.forEach((sl, j)=>{
        sl.classList.toggle('is-active', j === i);
        const v = sl.querySelector('video');
        if(!v) return;
        if (j !== i){
          // Se sair do ativo, pausamos para economizar CPU/bateria
          try{ v.pause && v.pause(); }catch(_){ }
        }
        // No slide ativo não forçamos play nem mute: é um player normal com controles
      });
      if (opts.scroll) centerOn(i);
    }

    function centerOn(i){
      const sl = slides[i];
      if (!sl) return;
      // centraliza o slide ativo na área visível, independente da largura (3-up ou 1-up)
      const offset = sl.offsetLeft - (track.clientWidth - sl.clientWidth)/2;
      track.scrollTo({left: offset, behavior: 'smooth'});
    }

    function updateUI(){
      if (prevBtn) prevBtn.disabled = (index === 0);
      if (nextBtn) nextBtn.disabled = (index === slides.length - 1);
      dots.forEach((d, i) => d.setAttribute('aria-current', i === index ? 'true' : 'false'));
    }

    function nearestIndex(){
      const mid = track.scrollLeft + track.clientWidth / 2;
      let bestI = 0, best = Infinity;
      slides.forEach((sl, i) => {
        const center = sl.offsetLeft + sl.clientWidth / 2;
        const dist = Math.abs(center - mid);
        if (dist < best) { best = dist; bestI = i; }
      });
      return bestI;
    }

    function clamp(n, min, max){ return Math.max(min, Math.min(n, max)); }
    function debounce(fn, ms){ let t; return (...a)=>{ clearTimeout(t); t=setTimeout(()=>fn(...a),ms); }; }
  }
})();

// ============ Carrossel infinito — .portfolio-infinite ============
(function () {
  const section = document.querySelector('.portfolio-infinite');
  if (!section) return;

  const carousel = section.querySelector('.infinite-carousel');
  const railA = carousel.querySelector('.rail:not(.clone)');
  const railB = carousel.querySelector('.rail.clone');

  if (!carousel || !railA || !railB) {
    console.warn('[portfolio-infinite] Estrutura do carrossel ausente (carousel/railA/railB).');
    return;
  }
  
  // Modal
  const viewer = section.querySelector('.viewer');
  const viewerVideo = viewer ? viewer.querySelector('.viewer-video') : null;
  const viewerClose = viewer ? viewer.querySelector('.viewer-close') : null;
  const viewerBackdrop = viewer ? viewer.querySelector('.viewer-backdrop') : null;

  if (!viewer || !viewerVideo || !viewerClose || !viewerBackdrop) {
    console.warn('[portfolio-infinite] Viewer modal markup ausente.');
  }
  // Garante que o modal não fique preso ao stacking context da seção
  if (viewer && viewer.parentElement !== document.body) {
    document.body.appendChild(viewer);
  }

  // Clona a base e prepara padding responsivo (sem "buraco" no loop)
  const baseHTML = railA.innerHTML; // conteúdo original
  railB.innerHTML = baseHTML;

  function computeUnit(){
    const cs = getComputedStyle(railA);
    const gap = parseFloat(cs.columnGap || cs.gap) || 12; // pega o gap atual do CSS (desktop/mobile)
    const first = railA.querySelector('.item');
    const w = first ? Math.round(first.getBoundingClientRect().width) : 120;
    return { gap, item: w, unit: w + gap };
  }

  function repad(){
    const { unit } = computeUnit();
    // restaura conteúdo base nas duas rails
    railA.innerHTML = baseHTML;
    railB.innerHTML = baseHTML;
    // quantos clones extras são necessários para cobrir a viewport com folga
    const need = Math.ceil((carousel.clientWidth + unit) / unit) + 1; // +1 garante cobertura
    const originals = Array.from((new DOMParser()).parseFromString(baseHTML, 'text/html').body.children);
    for(let i=0;i<need;i++){
      const idx = i % originals.length;
      railA.appendChild(originals[idx].cloneNode(true));
      railB.appendChild(originals[idx].cloneNode(true));
    }
    setCarouselHeight();
    // normaliza posição após o repad para não piscar
    const railWidth = railA.scrollWidth;
    if (pos <= -railWidth) pos += railWidth;
    if (pos > 0) pos -= railWidth;
    railA.style.transform = `translate3d(${pos}px,0,0)`;
    railB.style.transform = `translate3d(${pos + railWidth}px,0,0)`;
  }

  // Ajusta a altura do carrossel para a altura do conteúdo (rails absolutas)
  function setCarouselHeight(){
    const h = railA.getBoundingClientRect().height;
    carousel.style.height = h + 'px';
  }
  setCarouselHeight();
  const roCarousel = new ResizeObserver(() => { setCarouselHeight(); });
  roCarousel.observe(railA);
  window.addEventListener('resize', debounce(() => { repad(); }, 150));
  window.addEventListener('orientationchange', () => setTimeout(() => { repad(); }, 250), { passive: true });

  // Variáveis de animação
  let speed = 40; // px por segundo (ajuste se quiser mais rápido/lento)
  let pos = 0;
  let last = performance.now();
  let paused = false;
  let dragged = false, moveAccum = 0;

  function openViewer(src){
    if (!viewer || !viewerVideo) return;
    // assegura camada máxima e bloqueia scroll do fundo
    viewer.style.zIndex = '10010';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    viewer.setAttribute('aria-hidden', 'false');
    carousel.style.pointerEvents = 'none';

    // reseta qualquer estado anterior e prepara o novo src
    try { viewerVideo.pause && viewerVideo.pause(); } catch(_) {}
    viewerVideo.removeAttribute('src');
    viewerVideo.preload = 'auto';
    viewerVideo.src = src;

    const onReady = () => {
      viewerVideo.removeEventListener('canplay', onReady);
      viewerVideo.play().catch(()=>{ /* usuário pode apertar play manualmente */ });
    };
    const onErr = () => {
      viewerVideo.removeEventListener('error', onErr);
      console.error('[portfolio-infinite] Falha ao carregar vídeo:', src);
    };

    viewerVideo.addEventListener('canplay', onReady, { once: true });
    viewerVideo.addEventListener('error', onErr, { once: true });
    viewerVideo.load();
  }
  function closeViewer(){
    if (!viewer || !viewerVideo) return;
    viewer.setAttribute('aria-hidden', 'true');
    // reabilita scroll do fundo
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    try { viewerVideo.pause(); } catch(_) {}
    viewerVideo.removeAttribute('src');
    paused = false;
    carousel.style.pointerEvents = '';
  }

  function loop(now) {
    if (!paused) {
      const dt = (now - last) / 1000;
      pos -= speed * dt;
      const railWidth = railA.scrollWidth; // após repad
      // normaliza pos para o intervalo [-railWidth, 0)
      if (pos <= -railWidth) pos += railWidth;
      if (pos > 0) pos -= railWidth;
      railA.style.transform = `translate3d(${pos}px,0,0)`;
      railB.style.transform = `translate3d(${pos + railWidth}px,0,0)`;
    }
    last = now;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // === Pausa quando passa o mouse ou começa drag ===
  carousel.addEventListener('mouseenter', () => paused = true);
  carousel.addEventListener('mouseleave', () => paused = false);

  // === Drag manual ===
  let isDown = false, startX = 0, startPos = 0;
  carousel.addEventListener('pointerdown', e => {
    const onItem = e.target && e.target.closest && e.target.closest('.item');
    if (onItem) {
      // Prioriza clique no item: não inicia drag
      paused = true;
      return;
    }
    isDown = true; dragged = false; moveAccum = 0;
    paused = true;
    startX = e.clientX;
    startPos = pos;
    carousel.setPointerCapture(e.pointerId);
  });
  carousel.addEventListener('pointermove', e => {
    if (!isDown) return;
    const dx = e.clientX - startX;
    moveAccum = Math.max(moveAccum, Math.abs(dx));
    if (moveAccum > 6) dragged = true;
    pos = startPos + dx;
    const railWidth = railA.scrollWidth;
    if (pos <= -railWidth) pos += railWidth;
    if (pos > 0) pos -= railWidth;
    railA.style.transform = `translate3d(${pos}px,0,0)`;
    railB.style.transform = `translate3d(${pos + railWidth}px,0,0)`;
  });
  carousel.addEventListener('pointerup', (e) => {
    isDown = false;
    // se não arrastou e soltou em um .item, trate como clique manual (iOS/Android confiável)
    const btn = !dragged && e.target && e.target.closest && e.target.closest('.item');
    if (btn) {
      const src = btn.getAttribute('data-video');
      if (src) openViewer(src);
      return; // mantém pausado até fechar
    }
    paused = false;
    const railWidth = railA.scrollWidth;
    if (pos <= -railWidth) pos += railWidth;
    if (pos > 0) pos -= railWidth;
    railA.style.transform = `translate3d(${pos}px,0,0)`;
    railB.style.transform = `translate3d(${pos + railWidth}px,0,0)`;
    setTimeout(()=>{ dragged = false; }, 50);
  });

  // Fallback por clique (desktop): abre modal ao clicar na miniatura
  carousel.addEventListener('click', (e) => {
    if (dragged) return; // ignorar clique após drag
    const btn = e.target && e.target.closest && e.target.closest('.item');
    if (!btn) return;
    const src = btn.getAttribute('data-video');
    if (src) openViewer(src);
  });

  // Fallback extra para mobile: trata toque leve sem arrasto
  carousel.addEventListener('touchend', (e) => {
    if (dragged) return;
    const btn = e.target && e.target.closest && e.target.closest('.item');
    if (!btn) return;
    const src = btn.getAttribute('data-video');
    if (src) openViewer(src);
  }, {passive:true});

  if (viewerClose) viewerClose.addEventListener('click', closeViewer);
  if (viewerBackdrop) viewerBackdrop.addEventListener('click', closeViewer);
  window.addEventListener('keydown', e => { if (e.key === 'Escape') closeViewer(); });

  function debounce(fn, ms){ let t; return (...a)=>{ clearTimeout(t); t=setTimeout(()=>fn(...a),ms); }; }
})();

// ============ Sessão 16:9 — carrossel infinito (classes wide-*) ============
(function () {
  const section = document.querySelector('.wide-reels');
  if (!section) return; // se a seção não existe na página, sai

  // elementos principais
  const carousel = section.querySelector('.wide-carousel');
  const trackA   = carousel && carousel.querySelector('.wide-track:not(.wide-clone)');
  const trackB   = carousel && carousel.querySelector('.wide-track.wide-clone');
  if (!carousel || !trackA || !trackB) {
    console.warn('[wide-reels] Estrutura do carrossel ausente.');
    return;
  }

  // modal exclusivo desta sessão
  const viewer        = section.querySelector('.wide-viewer');
  const viewerVideo   = viewer ? viewer.querySelector('.wide-video')  : null;
  const viewerClose   = viewer ? viewer.querySelector('.wide-close')  : null;
  const viewerBackdrop= viewer ? viewer.querySelector('.wide-backdrop'): null;
  // Promove modal para o <body> para evitar sobreposição por stacking contexts da seção
  if (viewer && viewer.parentElement !== document.body) {
    document.body.appendChild(viewer);
  }

  // conteúdo base para repovoar as trilhas (mantém isolado)
  const baseHTML = trackA.innerHTML;
  trackB.innerHTML = baseHTML;

  // util: pega largura real do item e gap do CSS
  function computeUnit(){
    const cs = getComputedStyle(trackA);
    const gap = parseFloat(cs.columnGap || cs.gap) || 14; // bate com o CSS .wide-track
    const first = trackA.querySelector('.wide-item');
    const w = first ? Math.round(first.getBoundingClientRect().width) : 220;
    return { gap, item: w, unit: w + gap };
  }

  // ajusta altura do container (trilhas são absolutas)
  function setCarouselHeight(){
    const h = trackA.getBoundingClientRect().height;
    carousel.style.height = h + 'px';
  }

  // repopula as trilhas com clones suficientes (evita "buraco" no loop)
  let pos = 0;
  function repad(){
    const { unit } = computeUnit();
    trackA.innerHTML = baseHTML;
    trackB.innerHTML = baseHTML;

    const need = Math.ceil((carousel.clientWidth + unit) / unit) + 1; // +1 folga
    const originals = Array.from((new DOMParser()).parseFromString(baseHTML, 'text/html').body.children);
    for (let i = 0; i < need; i++){
      const el = originals[i % originals.length].cloneNode(true);
      trackA.appendChild(el.cloneNode(true));
      trackB.appendChild(el.cloneNode(true));
    }

    // normaliza posição e aplica transform
    const trackW = trackA.scrollWidth;
    if (pos <= -trackW) pos += trackW;
    if (pos > 0)       pos -= trackW;
    trackA.style.transform = `translate3d(${pos}px,0,0)`;
    trackB.style.transform = `translate3d(${pos + trackW}px,0,0)`;

    setCarouselHeight();
  }

  // init / observers
  repad();
  const ro = new ResizeObserver(() => setCarouselHeight());
  ro.observe(trackA);
  window.addEventListener('resize', debounce(() => repad(), 150), { passive: true });
  window.addEventListener('orientationchange', () => setTimeout(() => repad(), 250), { passive: true });

  // animação (px/s) — pode ajustar via data-speed no HTML
  let speed  = parseFloat(carousel.dataset.speed) || 34;
  let last   = performance.now();
  let paused = false;
  let dragged = false, moveAccum = 0;

  function loop(now){
    if (!paused){
      const dt = (now - last)/1000;
      pos -= speed * dt;
      const trackW = trackA.scrollWidth;
      if (pos <= -trackW) pos += trackW;
      if (pos > 0)        pos -= trackW;
      trackA.style.transform = `translate3d(${pos}px,0,0)`;
      trackB.style.transform = `translate3d(${pos + trackW}px,0,0)`;
    }
    last = now;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // pausa no hover (desktop)
  carousel.addEventListener('mouseenter', () => paused = true);
  carousel.addEventListener('mouseleave', () => paused = false);

  // drag manual
  let isDown = false, startX = 0, startPos = 0;
  carousel.addEventListener('pointerdown', e => {
    const onItem = e.target && e.target.closest && e.target.closest('.wide-item');
    if (onItem){ paused = true; return; } // prioriza clique no item
    isDown = true; dragged = false; moveAccum = 0;
    paused = true; startX = e.clientX; startPos = pos;
    carousel.setPointerCapture(e.pointerId);
  });
  carousel.addEventListener('pointermove', e => {
    if (!isDown) return;
    const dx = e.clientX - startX;
    moveAccum = Math.max(moveAccum, Math.abs(dx));
    if (moveAccum > 6) dragged = true;
    pos = startPos + dx;
    const trackW = trackA.scrollWidth;
    if (pos <= -trackW) pos += trackW;
    if (pos > 0)        pos -= trackW;
    trackA.style.transform = `translate3d(${pos}px,0,0)`;
    trackB.style.transform = `translate3d(${pos + trackW}px,0,0)`;
  });
  carousel.addEventListener('pointerup', e => {
    isDown = false;
    // clique curto abre modal
    const btn = !dragged && e.target && e.target.closest && e.target.closest('.wide-item');
    if (btn){
      const src = btn.getAttribute('data-video');
      if (src) openViewer(src);
      return;
    }
    paused = false;
    const trackW = trackA.scrollWidth;
    if (pos <= -trackW) pos += trackW;
    if (pos > 0)        pos -= trackW;
    trackA.style.transform = `translate3d(${pos}px,0,0)`;
    trackB.style.transform = `translate3d(${pos + trackW}px,0,0)`;
    setTimeout(() => dragged = false, 50);
  });

  // clique / toque (fallbacks)
  carousel.addEventListener('click', e => {
    if (dragged) return;
    const btn = e.target && e.target.closest && e.target.closest('.wide-item');
    if (!btn) return;
    e.preventDefault();
    const src = btn.getAttribute('data-video');
    if (src) openViewer(src);
  });
  carousel.addEventListener('touchend', e => {
    if (dragged) return;
    const btn = e.target && e.target.closest && e.target.closest('.wide-item');
    if (!btn) return;
    e.preventDefault();
    const src = btn.getAttribute('data-video');
    if (src) openViewer(src);
  }, { passive: false });

  // modal helpers — isolados
  function openViewer(src){
    if (!viewer || !viewerVideo) return;
    // assegura camada máxima e bloqueia scroll do fundo
    viewer.style.zIndex = '10020';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    viewer.setAttribute('aria-hidden', 'false');
    carousel.style.pointerEvents = 'none';

    try { viewerVideo.pause && viewerVideo.pause(); } catch(_) {}
    viewerVideo.removeAttribute('src');
    viewerVideo.preload = 'auto';
    viewerVideo.src = src;

    const onReady = () => {
      viewerVideo.removeEventListener('canplay', onReady);
      viewerVideo.play().catch(()=>{});
    };
    const onErr = () => {
      viewerVideo.removeEventListener('error', onErr);
      console.error('[wide-reels] Falha ao carregar vídeo:', src);
    };

    viewerVideo.addEventListener('canplay', onReady, { once: true });
    viewerVideo.addEventListener('error', onErr, { once: true });
    viewerVideo.load();
  }
  function closeViewer(){
    if (!viewer || !viewerVideo) return;
    viewer.setAttribute('aria-hidden', 'true');
    // reabilita scroll do fundo
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    try { viewerVideo.pause(); } catch(_) {}
    viewerVideo.removeAttribute('src');
    paused = false;
    carousel.style.pointerEvents = '';
  }
  viewerClose    && viewerClose.addEventListener('click',  closeViewer);
  viewerBackdrop && viewerBackdrop.addEventListener('click', closeViewer);
  window.addEventListener('keydown', e => { if (e.key === 'Escape') closeViewer(); });

  // util local (não polui global)
  function debounce(fn, ms){ let t; return (...a)=>{ clearTimeout(t); t=setTimeout(()=>fn(...a), ms); }; }
})();
// ================== DEPOIMENTOS CARROSSEL ==================
document.addEventListener("DOMContentLoaded", () => {
  const testimonialCarousels = document.querySelectorAll(".testimonials-carousel");

  testimonialCarousels.forEach(carousel => {
    const rail = carousel.querySelector(".testimonials-rail");
    const clone = rail.cloneNode(true);
    clone.classList.add("clone");
    carousel.appendChild(clone);

    let pos = 0;
    const speed = 0.6; // ajuste para mais rápido ou mais lento

    function animate() {
      pos -= speed;
      if (Math.abs(pos) >= rail.scrollWidth) {
        pos = 0;
      }
      rail.style.transform = `translateX(${pos}px)`;
      clone.style.transform = `translateX(${pos + rail.scrollWidth}px)`;
      requestAnimationFrame(animate);
    }
    animate();
  });
});
// ================== FAQ Accordion ==================
document.querySelectorAll('.faq-question').forEach(btn => {
  btn.addEventListener('click', () => {
    const item = btn.closest('.faq-item');
    const open = item.classList.contains('open');

    // Fecha todos os outros
    document.querySelectorAll('.faq-item').forEach(el => {
      el.classList.remove('open');
      el.querySelector('.faq-question').setAttribute('aria-expanded', 'false');
    });

    // Se o item clicado não estava aberto, abre ele
    if (!open) {
      item.classList.add('open');
      btn.setAttribute('aria-expanded', 'true');
    }
  });
});

document.addEventListener("DOMContentLoaded", () => {
  const waBtn = document.querySelector(".whatsapp-float");
  waBtn.style.display = "flex"; // garante que aparece só quando DOM está pronto
});
