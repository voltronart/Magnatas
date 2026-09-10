const listaComissoes = document.getElementById('lista-comissoes');
const listaVazia = document.getElementById('lista-vazia');

async function carregarComissoes() {
  try {
    const resposta = await fetch('/api/comissoes');

    if (resposta.status === 401) {
      window.location.href = '/login/';
      return;
    }

    const dados = await resposta.json();
    renderizarComissoes(dados.comissoes || []);
  } catch (erro) {
    listaVazia.textContent = 'Erro ao carregar comissões.';
    listaVazia.style.display = 'block';
  }
}

function renderizarComissoes(comissoes) {
  if (comissoes.length === 0) {
    listaComissoes.innerHTML = '';
    listaVazia.style.display = 'block';
    return;
  }

  listaVazia.style.display = 'none';

  listaComissoes.innerHTML = comissoes.map(c => `
    <div class="cartao-barbeiro">
      <div class="cartao-barbeiro-topo" onclick="alternarDetalhe(${c.barbeiro_id})">
        <div>
          <h3>${escaparHtml(c.barbeiro_nome)}</h3>
          <div class="info-secundaria">
            ${c.quantidade_atendimentos} atendimento(s)${c.quantidade_vendas > 0 ? ` · ${c.quantidade_vendas} produto(s) vendido(s)` : ''} este mês
          </div>
        </div>
        <div class="valores">
          <div class="comissao-valor">${formatarMoeda(c.total_comissao)}</div>
          <div class="faturamento-valor">de ${formatarMoeda(c.faturamento)} faturados</div>
        </div>
      </div>
      <div class="detalhe-atendimentos" id="detalhe-${c.barbeiro_id}">
        <p style="color: var(--cor-texto-muted); font-size: 13px;">Carregando detalhe...</p>
      </div>
    </div>
  `).join('');
}

async function alternarDetalhe(barbeiroId) {
  const painel = document.getElementById(`detalhe-${barbeiroId}`);
  const jaAberto = painel.classList.contains('aberto');

  if (jaAberto) {
    painel.classList.remove('aberto');
    return;
  }

  painel.classList.add('aberto');

  try {
    const resposta = await fetch(`/api/comissoes/${barbeiroId}/detalhe`);
    const dados = await resposta.json();

    if (!dados.atendimentos || dados.atendimentos.length === 0) {
      painel.innerHTML = '<p style="color: var(--cor-texto-muted); font-size: 13px;">Nenhum atendimento encontrado.</p>';
      return;
    }

    painel.innerHTML = dados.atendimentos.map(a => {
      const rotulo = a.tipo === 'PRODUTO'
        ? `Venda de produto: ${escaparHtml(a.descricao)}`
        : `${escaparHtml(a.cliente_nome)} — ${escaparHtml(a.descricao)}`;

      return `
        <div class="linha-atendimento">
          <span class="esquerda">${formatarData(a.data_hora)} — ${rotulo}</span>
          <span class="direita">+${formatarMoeda(a.valor_comissao)}</span>
        </div>
      `;
    }).join('');
  } catch (erro) {
    painel.innerHTML = '<p style="color: #E07A5F; font-size: 13px;">Erro ao carregar detalhe.</p>';
  }
}

function formatarData(dataIso) {
  const data = new Date(dataIso);
  return data.toLocaleDateString('pt-BR');
}

function formatarMoeda(valor) {
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function escaparHtml(texto) {
  const div = document.createElement('div');
  div.textContent = texto;
  return div.innerHTML;
}

document.getElementById('sair').addEventListener('click', () => {
  fetch('/api/auth/logout', { method: 'POST' })
    .then(() => window.location.href = '/login/');
});

carregarComissoes();