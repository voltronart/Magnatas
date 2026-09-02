/* =====================================================
   INTRO MAGNATAS
===================================================== */

const intro = document.getElementById("intro");
const site = document.getElementById("site");

if (window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  if (window.ScrollToPlugin) gsap.registerPlugin(ScrollToPlugin);
}

const linhaTop = document.querySelector(".intro-linha-top");
const linhaBottom = document.querySelector(".intro-linha-bottom");

const logo = document.querySelector(".intro-logo");
const subtitulo = document.querySelector(".intro-subtitulo");

const brilho = document.querySelector(".intro-brilho");

if (window.gsap && intro && site && linhaTop && linhaBottom && logo && subtitulo && brilho) {

  const introTimeline = gsap.timeline();

  /* 1 — LINHA DOURADA */
  introTimeline.to(linhaTop, {
    width: "100%",
    duration: 1.1,
    ease: "power3.out"
  });

  /* 2 — MAGNATAS */
  introTimeline.to(logo, {
    opacity: 1,
    y: 0,
    duration: 1.1,
    ease: "power3.out"
  }, "-=.4");

  /* 3 — BARBEARIA */
  introTimeline.to(subtitulo, {
    opacity: 1,
    y: 0,
    duration: .8,
    ease: "power2.out"
  }, "-=.5");

  /* 4 — LINHA INFERIOR */
  introTimeline.to(linhaBottom, {
    width: "100%",
    duration: .9,
    ease: "power3.out"
  }, "-=.3");

  /* 5 — PAUSA */
  introTimeline.to({}, {
    duration: .5
  });

  /* 6 — BRILHO PASSANDO */
  introTimeline.to(brilho, {
    opacity: 1,
    left: "120%",
    duration: 1.2,
    ease: "power2.inOut"
  });

  /* 7 — REVELAÇÃO */
  introTimeline.to(intro, {
    clipPath: "inset(0 0 100% 0)",
    duration: 1.3,
    ease: "power4.inOut"
  });

  /* 8 — FINALIZA */
  introTimeline.set(intro, {
    display: "none"
  });

  function entrarNoSite() {
    intro.classList.add('saindo');
    site.classList.add('visivel');
  }

  // Entra automaticamente após a animação da intro terminar (2.5s)
  const tempoAutomatico = setTimeout(entrarNoSite, 2500);

  // Ou entra na hora se a pessoa clicar/tocar na tela
  intro.addEventListener('click', () => {
    clearTimeout(tempoAutomatico);
    entrarNoSite();
  });

} else if (intro && site) {
  // ===== Fallback sem GSAP: some com a intro de forma simples =====
  const entrarNoSiteFallback = () => {
    intro.classList.add('saindo');
    intro.style.transition = 'opacity 0.6s ease';
    intro.style.opacity = '0';
    site.classList.add('visivel');
    setTimeout(() => { intro.style.display = 'none'; }, 650);
  };

  const tempoAutomaticoFallback = setTimeout(entrarNoSiteFallback, 1800);
  intro.addEventListener('click', () => {
    clearTimeout(tempoAutomaticoFallback);
    entrarNoSiteFallback();
  });
}

// Se o vídeo do hero não existir/não carregar, o fundo em gradiente
// (já definido no CSS) continua aparecendo normalmente no lugar dele —
// não precisa fazer nada aqui, é um comportamento natural do <video>.


/* =====================================================
   RESTANTE DO SITE (roda quando o DOM está pronto)
===================================================== */
document.addEventListener('DOMContentLoaded', () => {

  // ===== HEADER: transparente sobre o vídeo, sólido ao rolar =====
  const topo = document.querySelector('.topo-site');
  if (topo) {
    const alternarTopo = () => {
      if (window.scrollY > 60) {
        topo.classList.add('topo-site--scroll');
      } else {
        topo.classList.remove('topo-site--scroll');
      }
    };
    alternarTopo();
    window.addEventListener('scroll', alternarTopo, { passive: true });
  }

  // ===== Reveal dos cards de produto ao entrar na viewport =====
  if (window.gsap && window.ScrollTrigger) {

    gsap.utils.toArray('.cartao-produto').forEach((card, i) => {
      gsap.fromTo(card,
        { opacity: 0, y: 24 },
        {
          opacity: 1,
          y: 0,
          duration: 0.6,
          delay: (i % 4) * 0.06,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: card,
            start: 'top 88%',
          }
        }
      );
    });

    // Cortes do Momento: reveal só no desktop (no mobile a flutuação em CSS já cuida do movimento)
    if (window.matchMedia('(min-width: 861px)').matches) {
      gsap.utils.toArray('.cartao-corte').forEach((card, i) => {
        gsap.fromTo(card,
          { opacity: 0, y: 24 },
          {
            opacity: 1,
            y: 0,
            duration: 0.6,
            delay: (i % 3) * 0.08,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: card,
              start: 'top 88%',
            }
          }
        );
      });
    }
  }

  // ===== Carrossel suave (produtos e cortes) =====
  // O CSS cuida do snap por padrão; se o GSAP carregar, assume o encaixe
  // com uma curva de easing em vez do "solta e trava" nativo do navegador.
  if (window.gsap && window.ScrollToPlugin) {

    const suavizarCarrossel = (seletor) => {
      const container = document.querySelector(seletor);
      if (!container) return;

      container.style.scrollSnapType = 'none';

      let tempoParado;
      let arrastando = false;

      const encaixarNoCardMaisProximo = () => {
        const cards = Array.from(container.children);
        if (!cards.length) return;

        let maisProximo = cards[0];
        let menorDistancia = Infinity;

        cards.forEach((card) => {
          const distancia = Math.abs(card.offsetLeft - container.scrollLeft);
          if (distancia < menorDistancia) {
            menorDistancia = distancia;
            maisProximo = card;
          }
        });

        gsap.to(container, {
          scrollTo: { x: maisProximo.offsetLeft },
          duration: 0.55,
          ease: 'power3.out',
        });
      };

      container.addEventListener('scroll', () => {
        if (arrastando) return;
        clearTimeout(tempoParado);
        tempoParado = setTimeout(encaixarNoCardMaisProximo, 100);
      }, { passive: true });

      // Evita o snap disparar no meio de um arraste ativo (touch)
      container.addEventListener('touchstart', () => { arrastando = true; }, { passive: true });
      container.addEventListener('touchend', () => {
        arrastando = false;
        clearTimeout(tempoParado);
        tempoParado = setTimeout(encaixarNoCardMaisProximo, 60);
      }, { passive: true });
    };

    suavizarCarrossel('.grade-produtos');
    suavizarCarrossel('.grade-cortes');
  }

});