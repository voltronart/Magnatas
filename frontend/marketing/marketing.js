function trocarAba(aba) {
  document.querySelectorAll('.aba-conteudo').forEach(el => el.classList.remove('ativa'));
  document.querySelectorAll('.submenu button').forEach(el => el.classList.remove('ativo'));

  document.getElementById(`aba-${aba}`).classList.add('ativa');
  event.target.classList.add('ativo');

  if (aba === 'avaliacoes') carregarAvaliacoes();
  if (aba === 'fidelidade') carregarFidelidade();
  if (aba === 'recuperacao') carregarRecuperacao();
}

// -------- Avaliações --------
async function carregarAvaliacoes() {
  try {
    const resposta = await fetch('/api/marketing/avaliacoes');

    if (resposta.status === 401) {
      window.location.href = '/login/';
      return;
    }

    const dados = await resposta.json();
    renderizarResumoAvaliacoes(dados.resumo);
    renderizarAvaliacoes(dados.avaliacoes || []);
  } catch (erro) {
    console.error('Erro ao carregar avaliações:', erro);
  }
}

function renderizarResumoAvaliacoes(resumo) {
  document.getElementById('media-geral').innerHTML = resumo.total > 0
    ? `${resumo.media_geral.toFixed(1)} <span class="estrelas">★</span>`
    : '—';
  document.getElementById('total-avaliacoes').textContent = resumo.total;
  document.getElementById('total-baixas').textContent = resumo.baixas;
}

function renderizarAvaliacoes(avaliacoes) {
  const tabela = document.getElementById('tabela-avaliacoes');
  const vazio = document.getElementById('avaliacoes-vazio');

  if (avaliacoes.length === 0) {
    tabela.style.display = 'none';
    vazio.style.display = 'block';
    return;
  }

  tabela.style.display = 'table';
  vazio.style.display = 'none';

  document.getElementById('corpo-tabela-avaliacoes').innerHTML = avaliacoes.map(a => `
    <tr>
      <td>${escaparHtml(a.cliente_nome)}</td>
      <td>${escaparHtml(a.barbeiro_nome || '—')}</td>
      <td class="estrelas">${'★'.repeat(a.nota)}${'☆'.repeat(5 - a.nota)}</td>
      <td>${escaparHtml(a.comentario || '—')}</td>
      <td>${formatarData(a.criado_em)}</td>
    </tr>
  `).join('');
}

// -------- Fidelidade --------
async function carregarFidelidade() {
  try {
    const resposta = await fetch('/api/marketing/fidelidade');
    const dados = await resposta.json();
    renderizarFidelidade(dados.ranking || []);
  } catch (erro) {
    console.error('Erro ao carregar fidelidade:', erro);
  }
}

function renderizarFidelidade(ranking) {
  const lista = document.getElementById('lista-fidelidade');
  const vazio = document.getElementById('fidelidade-vazio');

  if (ranking.length === 0) {
    lista.innerHTML = '';
    vazio.style.display = 'block';
    return;
  }

  vazio.style.display = 'none';

  lista.innerHTML = ranking.map((c, indice) => `
    <div class="linha-fidelidade">
      <div class="posicao-ranking">${indice + 1}º</div>
      <div class="nome-fid">${escaparHtml(c.nome)}</div>
      <div class="pontos-fid">${c.pontos_fidelidade} pts</div>
    </div>
  `).join('');
}

// -------- Recuperação --------
async function carregarRecuperacao() {
  try {
    const resposta = await fetch('/api/marketing/recuperacao');
    const dados = await resposta.json();
    renderizarRecuperacao(dados.clientes || []);
  } catch (erro) {
    console.error('Erro ao carregar recuperação:', erro);
  }
}

function renderizarRecuperacao(clientes) {
  const lista = document.getElementById('lista-recuperacao');
  const vazio = document.getElementById('recuperacao-vazio');

  if (clientes.length === 0) {
    lista.innerHTML = '';
    vazio.style.display = 'block';
    return;
  }

  vazio.style.display = 'none';

  lista.innerHTML = clientes.map(c => `
    <div class="cartao-cliente-recuperacao">
      <div>
        <div class="nome">${escaparHtml(c.nome)}</div>
        <div class="detalhe">${escaparHtml(c.telefone || 'sem telefone')} · costuma voltar a cada ${c.media_dias_entre_visitas} dias</div>
      </div>
      <div class="dias-atraso">${c.dias_desde_ultima_visita} dias sem voltar</div>
    </div>
  `).join('');
}

function formatarData(dataIso) {
  return new Date(dataIso).toLocaleDateString('pt-BR');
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

carregarAvaliacoes();