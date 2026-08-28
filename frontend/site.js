gsap.registerPlugin(ScrollTrigger);
/* =====================================================
   INTRO MAGNATAS
===================================================== */

const intro = document.getElementById("intro");

const linhaTop = document.querySelector(".intro-linha-top");
const linhaBottom = document.querySelector(".intro-linha-bottom");

const logo = document.querySelector(".intro-logo");
const subtitulo = document.querySelector(".intro-subtitulo");

const brilho = document.querySelector(".intro-brilho");


const introTimeline = gsap.timeline();


/* =====================================================
   1 — LINHA DOURADA
===================================================== */

introTimeline.to(linhaTop, {

    width: "100%",

    duration: 1.1,

    ease: "power3.out"

});


/* =====================================================
   2 — MAGNATAS
===================================================== */

introTimeline.to(logo, {

    opacity: 1,

    y: 0,

    duration: 1.1,

    ease: "power3.out"

}, "-=.4");


/* =====================================================
   3 — BARBEARIA
===================================================== */

introTimeline.to(subtitulo, {

    opacity: 1,

    y: 0,

    duration: .8,

    ease: "power2.out"

}, "-=.5");


/* =====================================================
   4 — LINHA INFERIOR
===================================================== */

introTimeline.to(linhaBottom, {

    width: "100%",

    duration: .9,

    ease: "power3.out"

}, "-=.3");


/* =====================================================
   5 — PAUSA
===================================================== */

introTimeline.to({}, {

    duration: .5

});


/* =====================================================
   6 — BRILHO PASSANDO
===================================================== */

introTimeline.to(brilho, {

    opacity: 1,

    left: "120%",

    duration: 1.2,

    ease: "power2.inOut"

});


/* =====================================================
   7 — REVELAÇÃO
===================================================== */

introTimeline.to(intro, {

    clipPath: "inset(0 0 100% 0)",

    duration: 1.3,

    ease: "power4.inOut"

});


/* =====================================================
   8 — FINALIZA
===================================================== */

introTimeline.set(intro, {

    display: "none"

});




const site = document.getElementById('site');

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

// Se o vídeo do hero não existir/não carregar, o fundo em gradiente
// (já definido no CSS) continua aparecendo normalmente no lugar dele —
// não precisa fazer nada aqui, é um comportamento natural do <video>.





