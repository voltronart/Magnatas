/* MAGNATA'S BARBEARIA — comportamento. Requer GSAP, ScrollTrigger e Lenis (opcional). */
(function () {
  'use strict';

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var html = document.documentElement;
  var g = window.gsap, ST = window.ScrollTrigger;
  var reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lenis = null;

  if (g && ST) g.registerPlugin(ST);

  /* ---------- Rolagem suave (Lenis + ScrollTrigger) ---------- */
  if (window.Lenis && g && ST && !reduzir) {
    lenis = new Lenis({ lerp: 0.09 });
    lenis.on('scroll', ST.update);
    g.ticker.add(function (t) { lenis.raf(t * 1000); });
    g.ticker.lagSmoothing(0);
  }

  function revelarHero() {
    if (g && !reduzir) g.from('[data-in]', { y: 36, autoAlpha: 0, duration: 1, stagger: 0.12, ease: 'power3.out', delay: 0.25 });
  }

  /* ---------- 1. Intro cinematográfica ---------- */
  function intro() {
    var el = $('#intro');

    function fim() {
      html.classList.remove('intro-ativa');
      html.style.overflow = '';
      if (el) el.style.display = 'none';
      if (lenis) lenis.start();
      try { sessionStorage.setItem('magnatas:intro', '1'); } catch (e) {}
    }

    if (!el || !html.classList.contains('intro-ativa') || reduzir || !g) { fim(); revelarHero(); return; }

    var camadaV = $('.intro-camada--vinho', el), camadaP = $('.intro-camada--preto', el);
    var conteudo = $('.intro-conteudo', el), topo = $('.intro-linha-top', el), base = $('.intro-linha-bottom', el);
    var logo = $('.intro-logo', el), sub = $('.intro-subtitulo', el), local = $('.intro-local', el);
    var brilho = $('.intro-brilho', el), pular = $('.intro-pular', el);

    var texto = logo.textContent.trim();
    logo.setAttribute('role', 'img');
    logo.setAttribute('aria-label', texto);
    logo.textContent = '';
    texto.split('').forEach(function (c) {
      var s = document.createElement('span');
      s.className = 'intro-letra';
      s.setAttribute('aria-hidden', 'true');
      s.textContent = c;
      logo.appendChild(s);
    });
    var letras = $$('.intro-letra', logo);

    g.set(letras, { yPercent: 115 });
    g.set([topo, base], { width: 0 });
    g.set([sub, local], { autoAlpha: 0, y: 10 });
    g.set(brilho, { autoAlpha: 0, left: '-40%' });
    logo.classList.add('dividido');
    html.style.overflow = 'hidden';
    if (lenis) lenis.stop();

    var saindo = false, principal = null;

    function sair(rapido) {
      if (saindo) return;
      saindo = true;
      el.classList.add('saindo');
      var d = rapido ? 0.6 : 1.1;
      revelarHero();
      g.timeline({ onComplete: fim })
        .to([conteudo, pular], { autoAlpha: 0, y: -16, duration: rapido ? 0.25 : 0.5, ease: 'power2.in' })
        .to(camadaP, { clipPath: 'inset(0% 0% 100% 0%)', duration: d, ease: 'power4.inOut' }, rapido ? '-=0.1' : '-=0.2')
        .to(camadaV, { clipPath: 'inset(0% 0% 100% 0%)', duration: d, ease: 'power4.inOut' }, '<0.15');
    }

    function pularIntro() {
      if (saindo) return;
      if (principal) principal.kill();
      sair(true);
    }

    function iniciar() {
      if (saindo) return;
      principal = g.timeline({ onComplete: function () { sair(false); } })
        .to(pular, { autoAlpha: 1, duration: 0.5 }, 0.6)
        .to(topo, { width: '100%', duration: 0.8, ease: 'power3.inOut' }, 0)
        .to(letras, { yPercent: 0, duration: 0.9, stagger: 0.06, ease: 'power4.out' }, 0.5)
        .to(sub, { autoAlpha: 1, y: 0, duration: 0.7 }, '-=0.45')
        .to(base, { width: '100%', duration: 0.8, ease: 'power3.inOut' }, '-=0.5')
        .to(local, { autoAlpha: 1, y: 0, duration: 0.6 }, '-=0.4')
        .to(brilho, { autoAlpha: 1, left: '120%', duration: 1, ease: 'power2.inOut' }, '+=0.15');
    }

    el.addEventListener('click', pularIntro);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') pularIntro(); });

    var fonte = (document.fonts && document.fonts.load) ? document.fonts.load('600 1em Cinzel') : Promise.resolve();
    Promise.race([fonte, new Promise(function (r) { setTimeout(r, 1500); })]).then(iniciar, iniciar);
    setTimeout(pularIntro, 10000);
  }

  /* ---------- 2. Header: compacta ao rolar, some ao descer, volta ao subir ---------- */
  function header() {
    var topo = $('#topo'), ultimo = 0;
    function atualizar() {
      var y = window.scrollY;
      topo.classList.toggle('compacto', y > 60);
      topo.classList.toggle('oculto', y > ultimo && y > 400);
      ultimo = y;
    }
    window.addEventListener('scroll', atualizar, { passive: true });
    atualizar();

    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="#"]');
      if (!a) return;
      var alvo = $(a.getAttribute('href'));
      if (!alvo) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(alvo, { offset: -60 });
      else alvo.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth' });
    });
  }

  /* ---------- 3. Produtos ---------- */
  var PRODUTOS = [
    ['balm', 'Balm Barba', 'Barba / cuidado', 'Hidratação e controle.'],
    ['facial', 'Água Facial', 'Pele / pós-barba', 'Ajuda a cuidar da pele no pós-barba.'],
    ['leave', 'Leave-in Liss', 'Finalização', 'Maciez, nutrição e brilho para barba e cabelo.'],
    ['pomada', 'Pomada Modeladora', 'Styling', 'Efeito seco para fixar e modelar cabelo e barba.'],
    ['shampoo', 'Shampoo Barba', 'Barba / limpeza', 'Limpeza profunda, sem ressecar.'],
    ['silicone', 'Silicone Barba', 'Barba / finalização', 'Ajuda a hidratar, alinhar e definir os fios.'],
    ['turbo', 'Turbo Capilar', 'Cuidado capilar', 'Cuidado e fortalecimento dos fios.']
  ];

  function produtos() {
    var grade = $('#grade-produtos');
    PRODUTOS.forEach(function (p) {
      var a = document.createElement('article');
      a.className = 'prod';
      a.tabIndex = 0;
      a.innerHTML = '<div class="prod-img"><i style="background-image:url(/assets/img/' + p[0] + '.jpg)"></i></div>' +
        '<div class="prod-info"><span class="cat">' + p[2] + '</span><h3>' + p[1] + '</h3><p>' + p[3] + ' Consulte preços em nossa loja.</p></div>';
      grade.appendChild(a);
    });

    if (!g || !ST || reduzir) return;
    g.set('.prod', { autoAlpha: 0, y: 70 });
    ST.batch('.prod', { start: 'top 88%', once: true, onEnter: function (b) {
      g.to(b, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.12, ease: 'power3.out' });
    } });
    $$('.prod-img').forEach(function (im) {
      g.fromTo(im, { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: im.parentNode, scrub: true } });
    });
    g.set('[data-rev], .cta .botao', { autoAlpha: 0, y: 40 });
    ST.batch('[data-rev], .cta .botao', { start: 'top 90%', once: true, onEnter: function (b) {
      g.to(b, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.15, ease: 'power3.out' });
    } });
  }

  /* ---------- 4. Mini-game (Canvas): aparar o degradê ---------- */
  function game() {
    var cv = $('#game-canvas');
    var W = 600, H = 420;
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    var cab = document.createElement('canvas');
    cab.width = W; cab.height = H;
    var hx = cab.getContext('2d');

    var NIVEIS = { baixo: 250, medio: 215, alto: 180 };
    var STEP = 10, R = 17;
    var nivel = NIVEIS.medio, cel = [], alvos = 1, manter = 1, bons = 0, erros = 0;
    var rodando = false, apertado = false, visivel = false, t0 = 0, flash = 0, mx = -99, my = -99, part = [], fim = '';
    var elT = $('#game-tempo'), elP = $('#game-pontos'), elR = $('#game-resultado'), btn = $('#game-start');

    function cabelo(x, y) {
      var a = (x - 300) / 135, b = (y - 215) / 160, c = (x - 300) / 105, d = (y - 250) / 120;
      return a * a + b * b <= 1 && c * c + d * d > 1;
    }

    function montar() {
      hx.globalCompositeOperation = 'source-over';
      hx.clearRect(0, 0, W, H);
      hx.save();
      hx.beginPath();
      hx.ellipse(300, 215, 135, 160, 0, 0, 7);
      hx.moveTo(405, 250);
      hx.ellipse(300, 250, 105, 120, 0, 0, 7);
      hx.fillStyle = '#15100d';
      hx.fill('evenodd');
      hx.clip('evenodd');
      for (var i = 0; i < 1600; i++) {
        var x = Math.random() * W, y = Math.random() * H;
        hx.strokeStyle = Math.random() < 0.2 ? '#3b2d25' : '#070504';
        hx.lineWidth = 1.2;
        hx.beginPath();
        hx.moveTo(x, y);
        hx.lineTo(x + (Math.random() - 0.5) * 8, y - 6 - Math.random() * 6);
        hx.stroke();
      }
      hx.restore();

      cel = []; alvos = 0; manter = 0; bons = 0; erros = 0; part = [];
      for (var yy = 0; yy < H; yy += STEP) {
        for (var xx = 0; xx < W; xx += STEP) {
          if (cabelo(xx + 5, yy + 5)) {
            var alvo = yy + 5 > nivel;
            cel.push({ x: xx + 5, y: yy + 5, a: alvo, c: false });
            if (alvo) alvos++; else manter++;
          }
        }
      }
      elP.textContent = 0;
    }

    function pontos() {
      var p = Math.max(0, Math.round(bons / alvos * 100 - erros / manter * 150));
      elP.textContent = p;
      return p;
    }

    function cortar(x, y) {
      hx.globalCompositeOperation = 'destination-out';
      hx.beginPath();
      hx.arc(x, y, R, 0, 7);
      hx.fill();
      for (var i = 0; i < cel.length; i++) {
        var c = cel[i];
        if (c.c) continue;
        var dx = c.x - x, dy = c.y - y;
        if (dx * dx + dy * dy < R * R) {
          c.c = true;
          if (c.a) bons++; else { erros++; flash = 1; }
          if (Math.random() < 0.35) part.push({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 3, vy: Math.random() * 2 + 0.5, v: 1, k: c.a });
        }
      }
      pontos();
    }

    function terminar() {
      rodando = false;
      var p = pontos();
      var rank = p >= 85 ? 'Mestre da navalha' : p >= 60 ? 'Barbeiro de respeito' : p >= 30 ? 'Aprendiz' : 'A cadeira te espera';
      fim = p + ' pontos: ' + rank;
      elR.innerHTML = '<strong>' + fim + '.</strong> Quer um corte de verdade? <a href="/agendar/">Agende seu horário</a>.';
      btn.textContent = 'Jogar de novo';
    }

    function pos(e) {
      var r = cv.getBoundingClientRect();
      return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height];
    }

    cv.addEventListener('pointerdown', function (e) {
      var p = pos(e); mx = p[0]; my = p[1]; apertado = true;
      cv.setPointerCapture(e.pointerId);
      if (rodando) cortar(mx, my);
    });
    cv.addEventListener('pointermove', function (e) {
      var p = pos(e), dx = p[0] - mx, dy = p[1] - my;
      var n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 6));
      if (apertado && rodando) for (var i = 1; i <= n; i++) cortar(mx + dx * i / n, my + dy * i / n);
      mx = p[0]; my = p[1];
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) { cv.addEventListener(ev, function () { apertado = false; }); });
    cv.addEventListener('pointerleave', function () { if (!apertado) { mx = -99; my = -99; } });

    $$('.estilo').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.estilo').forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
        nivel = NIVEIS[b.dataset.nivel];
        rodando = false; fim = ''; elR.textContent = ''; btn.textContent = 'Começar';
        montar();
      });
    });

    btn.addEventListener('click', function () {
      montar(); fim = ''; elR.textContent = '';
      t0 = performance.now(); rodando = true; btn.textContent = 'Recomeçar';
    });

    function desenhar() {
      ctx.clearRect(0, 0, W, H);
      var gr = ctx.createRadialGradient(300, 200, 40, 300, 200, 330);
      gr.addColorStop(0, '#3a1822'); gr.addColorStop(1, '#0A0A0A');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#c79a78'; ctx.fillRect(268, 340, 64, 60);
      ctx.fillStyle = '#542532'; ctx.fillRect(150, 385, 300, 35);
      ctx.fillStyle = '#d9b08c';
      ctx.beginPath(); ctx.ellipse(300, 250, 105, 120, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(195, 255, 12, 24, 0, 0, 7); ctx.ellipse(405, 255, 12, 24, 0, 0, 7); ctx.fill();
      ctx.drawImage(cab, 0, 0);

      ctx.setLineDash([8, 6]); ctx.strokeStyle = '#C6A15B'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(110, nivel); ctx.lineTo(490, nivel); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#E4CB90'; ctx.font = '12px Jost, sans-serif';
      ctx.fillText('apare abaixo desta linha', 112, nivel - 6);

      for (var i = part.length - 1; i >= 0; i--) {
        var p = part[i];
        p.x += p.vx; p.y += p.vy; p.vy += 0.08; p.v -= 0.02;
        if (p.v <= 0) { part.splice(i, 1); continue; }
        ctx.globalAlpha = p.v; ctx.fillStyle = p.k ? '#C6A15B' : '#a83a58';
        ctx.fillRect(p.x, p.y, 3, 3);
      }
      ctx.globalAlpha = 1;

      if (flash > 0) { ctx.fillStyle = 'rgba(120,30,55,' + flash * 0.45 + ')'; ctx.fillRect(0, 0, W, H); flash -= 0.06; }

      if (mx > 0) {
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(mx, my, R, 0, 7); ctx.stroke();
      }

      if (!rodando) {
        ctx.fillStyle = 'rgba(10,10,10,.6)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
        ctx.font = '600 26px Cinzel, serif';
        ctx.fillText(fim || 'Escolha o estilo e comece', W / 2, H / 2);
        ctx.textAlign = 'left';
      }
    }

    function laco(t) {
      requestAnimationFrame(laco);
      if (!visivel) return;
      if (rodando) {
        var resta = Math.max(0, 30 - (t - t0) / 1000);
        elT.textContent = Math.ceil(resta);
        if (resta <= 0) terminar();
      }
      desenhar();
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { visivel = en[0].isIntersecting; }).observe(cv);
    } else { visivel = true; }

    montar();
    requestAnimationFrame(laco);
  }

  /* ---------- 5. Transição entre páginas (véu vinho) ---------- */
  function transicao() {
    if (!g) return;
    var veu = document.createElement('div');
    veu.className = 'veu';
    document.body.appendChild(veu);
    g.set(veu, { yPercent: 100 });

    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="/"]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank' || reduzir) return;
      e.preventDefault();
      g.to(veu, { yPercent: 0, duration: 0.7, ease: 'power4.inOut', onComplete: function () { location.href = a.href; } });
    });
    window.addEventListener('pageshow', function (e) { if (e.persisted) g.set(veu, { yPercent: 100 }); });
  }

  header();
  produtos();
  game();
  transicao();
  intro();
})();