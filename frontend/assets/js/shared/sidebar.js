// Lista de itens do menu lateral, na ordem em que devem aparecer.
// "href" precisa bater com o começo da URL da página para marcar como ativo.
const ITENS_MENU = [
  { href: '/dashboard/', label: 'Dashboard' },
  { href: '/clientes/', label: 'Clientes' },
  { href: '/servicos/', label: 'Serviços' },
  { href: '/agenda/', label: 'Agenda' },
  { href: '/caixa/', label: 'Caixa' },
  { href: '/financeiro/contas-pagar/', label: 'Financeiro' },
  { href: '/estoque/', label: 'Estoque' },
  { href: '/fornecedores/', label: 'Fornecedores' },
  { href: '/funcionarios/', label: 'Funcionários' },
  { href: '/unidades/', label: 'Unidades' },
  { href: '/checklists/', label: 'Checklists' },
  { href: '/auditorias/', label: 'Auditoria' },
  { href: '/marketing/', label: 'Marketing' },
  { href: '/franquias/', label: 'Franquias' },
  { href: '/inteligencia/', label: 'Inteligência' },
  { href: '/horario-funcionamento/', label: 'Horário' }
];

function montarSidebar() {
  const caminhoAtual = window.location.pathname;

  // Considera "ativo" o item cujo href é o começo da URL atual.
  // Trata o caso do Financeiro, que tem 4 sub-telas diferentes.
  function estaAtivo(href) {
    if (href === '/financeiro/contas-pagar/') {
      return caminhoAtual.startsWith('/financeiro/');
    }
    return caminhoAtual.startsWith(href);
  }

  const linksHtml = ITENS_MENU.map(item => `
    <a href="${item.href}" class="${estaAtivo(item.href) ? 'ativo' : ''}">${item.label}</a>
  `).join('');

  const sidebarHtml = `
    <button class="botao-hamburguer" id="botao-hamburguer">☰</button>
    <div class="sidebar-fundo-mobile" id="sidebar-fundo-mobile"></div>
    <div class="sidebar" id="sidebar-elemento">
      <div class="sidebar-topo">
        <h1>MAGNATAS</h1>
      </div>
      <nav class="sidebar-nav">
        ${linksHtml}
      </nav>
      <div class="sidebar-rodape">
        <button id="botao-sair-sidebar">Sair</button>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('afterbegin', sidebarHtml);
  document.body.classList.add('com-sidebar');

  // Botão de sair
  document.getElementById('botao-sair-sidebar').addEventListener('click', () => {
    fetch('/api/auth/logout', { method: 'POST' })
      .then(() => window.location.href = '/login/');
  });

  // Comportamento do menu no celular: abre/fecha com o botão hambúrguer
  const sidebar = document.getElementById('sidebar-elemento');
  const fundoMobile = document.getElementById('sidebar-fundo-mobile');
  const botaoHamburguer = document.getElementById('botao-hamburguer');

  function abrirMenuMobile() {
    sidebar.classList.add('aberto');
    fundoMobile.classList.add('aberto');
  }

  function fecharMenuMobile() {
    sidebar.classList.remove('aberto');
    fundoMobile.classList.remove('aberto');
  }

  botaoHamburguer.addEventListener('click', () => {
    if (sidebar.classList.contains('aberto')) {
      fecharMenuMobile();
    } else {
      abrirMenuMobile();
    }
  });

  fundoMobile.addEventListener('click', fecharMenuMobile);
}

montarSidebar();