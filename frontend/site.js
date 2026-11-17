
/* =========================================================
   MAGNATA'S BARBEARIA
   SITE.JS — CONTROLE GERAL DO SITE

   Responsabilidades:
   1. Intro de apresentação
   2. Header durante a rolagem
   3. Animações GSAP
   4. ScrollTrigger
   5. Integração com Barba.js

   HTML + CSS + JavaScript puro
========================================================= */

(function () {
  'use strict';

  /* =====================================================
     1. CONFIGURAÇÕES GLOBAIS
  ===================================================== */

  const REDUZIR_MOVIMENTO = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
  }


  /* =====================================================
     2. INTRO MAGNATAS

     A intro deve aparecer somente no primeiro carregamento.
     Ela não será reiniciada durante as navegações do Barba.
  ===================================================== */

  function iniciarIntro() {

    const intro = document.getElementById('intro');
    const site = document.getElementById('site');

    if (!intro || !site) return;

    const linhaTop = intro.querySelector('.intro-linha-top');
    const linhaBottom = intro.querySelector('.intro-linha-bottom');
    const logo = intro.querySelector('.intro-logo');
    const subtitulo = intro.querySelector('.intro-subtitulo');
    const brilho = intro.querySelector('.intro-brilho');

    let timelineIntro = null;
    let finalizada = false;
    let temporizadorSeguranca = null;

    /* -----------------------------------------------
       FINALIZAÇÃO DA INTRO
    ----------------------------------------------- */

    function finalizarIntro() {

      if (finalizada) return;

      finalizada = true;

      clearTimeout(temporizadorSeguranca);

      site.classList.add('visivel');

      intro.style.display = 'none';

      if (timelineIntro) {
        timelineIntro.kill();
      }
    }


    /* -----------------------------------------------
       PULAR INTRO
    ----------------------------------------------- */

    function pularIntro() {

      if (finalizada) return;

      finalizada = true;

      clearTimeout(temporizadorSeguranca);

      if (timelineIntro) {
        timelineIntro.kill();
      }

      site.classList.add('visivel');

      if (window.gsap) {

        gsap.to(intro, {
          autoAlpha: 0,
          duration: 0.6,
          ease: 'power2.out',
          onComplete: function () {
            intro.style.display = 'none';
          }
        });

      } else {

        intro.style.transition = 'opacity 0.6s ease';
        intro.style.opacity = '0';

        setTimeout(function () {
          intro.style.display = 'none';
        }, 650);
      }
    }


    /* -----------------------------------------------
       VERIFICAÇÃO DOS ELEMENTOS
    ----------------------------------------------- */

    if (
      !linhaTop ||
      !linhaBottom ||
      !logo ||
      !subtitulo ||
      !brilho
    ) {
      console.warn('Intro Magnatas: elementos não encontrados.');
      finalizarIntro();
      return;
    }


    /* -----------------------------------------------
       ACESSIBILIDADE E FALLBACK
    ----------------------------------------------- */

    if (REDUZIR_MOVIMENTO || !window.gsap) {

      site.classList.add('visivel');
      intro.style.display = 'none';

      return;
    }


    /* -----------------------------------------------
       ESTADO INICIAL
    ----------------------------------------------- */

    gsap.set([linhaTop, linhaBottom], {
      width: 0
    });

    gsap.set(logo, {
      autoAlpha: 0,
      y: 14
    });

    gsap.set(subtitulo, {
      autoAlpha: 0,
      y: 14
    });

    gsap.set(brilho, {
      autoAlpha: 0,
      left: '-40%'
    });


    /* -----------------------------------------------
       TIMELINE PRINCIPAL
    ----------------------------------------------- */

    timelineIntro = gsap.timeline({
      onComplete: finalizarIntro
    });

    timelineIntro

      // 1 — Linha superior
      .to(linhaTop, {
        width: '100%',
        duration: 1.1,
        ease: 'power3.out'
      })

      // 2 — MAGNATAS
      .to(logo, {
        autoAlpha: 1,
        y: 0,
        duration: 1.1,
        ease: 'power3.out'
      }, '-=0.4')

      // 3 — BARBEARIA
      .to(subtitulo, {
        autoAlpha: 1,
        y: 0,
        duration: 0.8,
        ease: 'power2.out'
      }, '-=0.5')

      // 4 — Linha inferior
      .to(linhaBottom, {
        width: '100%',
        duration: 0.9,
        ease: 'power3.out'
      }, '-=0.3')

      // 5 — Pausa
      .to({}, {
        duration: 0.5
      })

      // 6 — Brilho dourado
      .to(brilho, {
        autoAlpha: 1,
        left: '120%',
        duration: 1.2,
        ease: 'power2.inOut'
      })

      // 7 — Revelação do site
      .to(intro, {
        clipPath: 'inset(0% 0% 100% 0%)',
        duration: 1.3,
        ease: 'power4.inOut'
      });


    /* -----------------------------------------------
       INTERAÇÃO: PULAR INTRO
    ----------------------------------------------- */

    intro.addEventListener('click', pularIntro);

    /* -----------------------------------------------
       SEGURANÇA
       Evita que o visitante fique preso na intro.
    ----------------------------------------------- */

    temporizadorSeguranca = setTimeout(function () {

      if (!finalizada) {
        pularIntro();
      }

    }, 9000);

  }


  /* =====================================================
     3. HEADER

     O listener é global e registrado uma única vez.
     A referência do header é atualizada pelo Barba.
  ===================================================== */

  let headerAtual = null;

  function atualizarHeader() {

    if (!headerAtual) return;

    if (window.scrollY > 60) {

      headerAtual.classList.add('topo-site--scroll');

    } else {

      headerAtual.classList.remove('topo-site--scroll');

    }
  }


  /* =====================================================
     4. CONTROLE DAS ANIMAÇÕES DE CADA PÁGINA

     Cada navegação do Barba cria um novo contexto GSAP.
     Ao sair da página, o contexto anterior é revertido.
  ===================================================== */

  let contextoPagina = null;


  /* -----------------------------------------------
     LIMPAR ANIMAÇÕES DA PÁGINA ANTERIOR
  ----------------------------------------------- */

  function limparPagina() {

    if (contextoPagina) {

      contextoPagina.revert();

      contextoPagina = null;

    }

    headerAtual = null;

  }


  /* -----------------------------------------------
     INICIAR ANIMAÇÕES DA PÁGINA ATUAL
  ----------------------------------------------- */

  function iniciarPagina(container) {

    if (!container) return;

    // Limpa qualquer animação anterior.
    limparPagina();


    /* -----------------------------------------------
       HEADER
    ----------------------------------------------- */

    headerAtual = container.querySelector('.topo-site');

    atualizarHeader();


    /* -----------------------------------------------
       VÍDEO DO HERO
    ----------------------------------------------- */

    const videoHero = container.querySelector('.hero-video');

    if (videoHero) {

      const tentativaPlay = videoHero.play();

      if (
        tentativaPlay &&
        typeof tentativaPlay.catch === 'function'
      ) {

        tentativaPlay.catch(function (erro) {

          console.info(
            'O navegador não permitiu iniciar o vídeo automaticamente.',
            erro
          );

        });

      }
    }


    /* -----------------------------------------------
       VERIFICAÇÃO DO GSAP
    ----------------------------------------------- */

    if (
      !window.gsap ||
      !window.ScrollTrigger ||
      REDUZIR_MOVIMENTO
    ) {
      return;
    }


    /* =================================================
       CONTEXTO GSAP

       Todas as animações criadas dentro deste contexto
       poderão ser removidas com contextoPagina.revert().
    ================================================= */

    contextoPagina = gsap.context(function () {


      /* -----------------------------------------------
         4.1 — REVEAL DOS PRODUTOS
      ----------------------------------------------- */

      const cardsProdutos = gsap.utils.toArray(
        '.cartao-produto',
        container
      );

      cardsProdutos.forEach(function (card, indice) {

        gsap.fromTo(
          card,

          {
            autoAlpha: 0,
            y: 24
          },

          {
            autoAlpha: 1,
            y: 0,

            duration: 0.65,

            delay: (indice % 4) * 0.06,

            ease: 'power2.out',

            scrollTrigger: {
              trigger: card,
              start: 'top 88%',
              once: true
            }
          }
        );

      });


      /* -----------------------------------------------
         4.2 — REVEAL DA EXPERIÊNCIA

         No mobile, o CSS controla o movimento.
         No desktop, GSAP controla a entrada dos cards.
      ----------------------------------------------- */

      if (window.matchMedia('(min-width: 861px)').matches) {

        const cardsExperiencia = gsap.utils.toArray(
          '.cartao-corte',
          container
        );

        cardsExperiencia.forEach(function (card, indice) {

          gsap.fromTo(
            card,

            {
              autoAlpha: 0,
              y: 24
            },

            {
              autoAlpha: 1,
              y: 0,

              duration: 0.7,

              delay: (indice % 3) * 0.08,

              ease: 'power2.out',

              scrollTrigger: {
                trigger: card,
                start: 'top 88%',
                once: true
              }
            }
          );

        });

      }

    }, container);


    /* -----------------------------------------------
       ATUALIZAR POSIÇÕES
    ----------------------------------------------- */

    ScrollTrigger.refresh();

  }


  /* =====================================================
     5. INICIALIZAÇÃO DO SITE
  ===================================================== */

  function iniciarSite() {

    // A intro é executada apenas na primeira carga.
    iniciarIntro();

    // Inicializa a página que já está no HTML.
    const containerInicial = document.querySelector(
      '[data-barba="container"]'
    );

    iniciarPagina(containerInicial);


    /* -----------------------------------------------
       EVENTO DO BARBA.JS

       O HTML dispara magnatas:page-enter após a entrada
       de uma nova página.
    ----------------------------------------------- */

    window.addEventListener('magnatas:page-enter', function () {

      const novoContainer = document.querySelector(
        '[data-barba="container"]'
      );

      iniciarPagina(novoContainer);

    });


    /* -----------------------------------------------
       LISTENER GLOBAL DO HEADER
    ----------------------------------------------- */

    window.addEventListener('scroll', atualizarHeader, {
      passive: true
    });


    /* -----------------------------------------------
       REDIMENSIONAMENTO DA JANELA
    ----------------------------------------------- */

    let redimensionamentoPendente = false;

    window.addEventListener('resize', function () {

      if (redimensionamentoPendente) return;

      redimensionamentoPendente = true;

      window.requestAnimationFrame(function () {

        redimensionamentoPendente = false;

        if (window.ScrollTrigger) {
          ScrollTrigger.refresh();
        }

      });

    }, {
      passive: true
    });

  }


  /* =====================================================
     6. DOM PRONTO
  ===================================================== */

  if (document.readyState === 'loading') {

    document.addEventListener(
      'DOMContentLoaded',
      iniciarSite,
      { once: true }
    );

  } else {

    iniciarSite();

  }

})();
