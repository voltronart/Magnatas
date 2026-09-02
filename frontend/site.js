document.addEventListener('DOMContentLoaded', () => {

  // ===== INTRO: some sozinha após um tempo curto =====
  const intro = document.getElementById('intro');
  if (intro) {
    setTimeout(() => {
      intro.classList.add('intro--escondida');
    }, 1600);
  }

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
    gsap.registerPlugin(ScrollTrigger);
    if (window.ScrollToPlugin) gsap.registerPlugin(ScrollToPlugin);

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