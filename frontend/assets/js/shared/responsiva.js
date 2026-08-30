// Este script deixa QUALQUER tabela do sistema pronta para virar uma
// lista de "cartões" no celular, sem precisar mexer no código de cada
// tela. Ele copia o texto de cada cabeçalho da tabela (Nome, Telefone,
// Status...) e cola esse texto como um "rótulo" em cada célula. O CSS
// (em responsivo.css) usa esse rótulo pra mostrar "Nome: João" em telas
// pequenas, em vez de uma coluna apertada.

function aplicarRotulosResponsivos(tabela) {
  const cabecalhos = Array.from(tabela.querySelectorAll('thead th')).map(th => th.textContent.trim());

  tabela.querySelectorAll('tbody tr').forEach(linha => {
    Array.from(linha.children).forEach((celula, indice) => {
      if (cabecalhos[indice]) {
        celula.setAttribute('data-label', cabecalhos[indice]);
      }
    });
  });
}

function observarTabelas() {
  document.querySelectorAll('table').forEach(tabela => {
    const corpo = tabela.querySelector('tbody');
    if (!corpo) return;

    // Aplica os rótulos assim que a página carrega...
    aplicarRotulosResponsivos(tabela);

    // ...e continua aplicando toda vez que a lista for atualizada
    // (por exemplo, depois de cadastrar/editar/excluir um item, quando
    // o conteúdo da tabela é substituído de novo)
    const observador = new MutationObserver(() => aplicarRotulosResponsivos(tabela));
    observador.observe(corpo, { childList: true });
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', observarTabelas);
} else {
  observarTabelas();
}