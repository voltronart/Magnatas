const corpoTabela = document.getElementById('corpo-tabela-caixa');
const listaVazia = document.getElementById('lista-vazia');
const tabela = document.getElementById('tabela-caixa');

const modalFundo = document.getElementById('modal-fundo');
const formMovimentacao = document.getElementById('form-movimentacao');
const modalErro = document.getElementById('modal-erro');
const botaoSalvar = document.getElementById('botao-salvar');

// -------- Carregar resumo do dia --------
async function carregarResumo() {
  try {
    const resposta = await fetch('/api/caixa/resumo');
    const dados = await resposta.json();

    document.getElementById('resumo-entradas').textContent = formatarMoeda(dados.total_entradas);
    document.getElementById('resumo-saidas').textContent = formatarMoeda(dados.total_saidas);
    document.getElementById('resumo-resultado').textContent = formatarMoeda(dados.resultado);
  } catch (erro) {
    console.error('Erro ao carregar resumo:', erro);
  }
}

// -------- Carregar movimentações --------
async function carregarMovimentacoes() {
  try {
    const resposta = await fetch('/api/caixa');

    if (resposta.status === 401) {
      window.location.href = '/login/';
      return;
    }

    const dados = await resposta.json();
    renderizarMovimentacoes(dados.movimentacoes || []);
  } catch (erro) {
    listaVazia.textContent = 'Erro ao carregar caixa.';
    listaVazia.style.display = 'block';
    tabela.style.display = 'none';
  }
}

function renderizarMovimentacoes(movimentacoes) {
  if (movimentacoes.length === 0) {
    tabela.style.display = 'none';
    listaVazia.style.display = 'block';
    return;
  }

  tabela.style.display = 'table';
  listaVazia.style.display = 'none';

  corpoTabela.innerHTML = movimentacoes.map(m => `
    <tr>
      <td>${formatarData(m.criado_em)}</td>
      <td><span class="tag-status tag-${m.tipo}">${m.tipo === 'ENTRADA' ? 'Entrada' : 'Saída'}</span></td>
      <td>${escaparHtml(m.categoria)}</td>
      <td>${escaparHtml(m.descricao || '—')}</td>
      <td>${formatarMoeda(m.valor)}</td>
      <td>
        <button class="botao-perigo" onclick="excluirMovimentacao(${m.id})">Excluir</button>
      </td>
    </tr>
  `).join('');
}

function formatarData(dataIso) {
  const data = new Date(dataIso);
  return data.toLocaleDateString('pt-BR') + ' ' + data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function formatarMoeda(valor) {
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function escaparHtml(texto) {
  const div = document.createElement('div');
  div.textContent = texto;
  return div.innerHTML;
}

// -------- Modal --------
document.getElementById('botao-nova-movimentacao').addEventListener('click', () => {
  formMovimentacao.reset();
  modalErro.textContent = '';
  modalFundo.classList.add('aberto');
});

document.getElementById('botao-cancelar').addEventListener('click', () => {
  modalFundo.classList.remove('aberto');
});

formMovimentacao.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  modalErro.textContent = '';
  botaoSalvar.disabled = true;
  botaoSalvar.textContent = 'Salvando...';

  const corpo = {
    tipo: document.getElementById('tipo').value,
    categoria: document.getElementById('categoria').value.trim(),
    valor: Number(document.getElementById('valor').value),
    forma_pagamento: document.getElementById('forma_pagamento').value || null,
    descricao: document.getElementById('descricao').value.trim()
  };

  try {
    const resposta = await fetch('/api/caixa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      modalErro.textContent = dados.erro || 'Erro ao salvar movimentação.';
      botaoSalvar.disabled = false;
      botaoSalvar.textContent = 'Salvar';
      return;
    }

    modalFundo.classList.remove('aberto');
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar';
    carregarMovimentacoes();
    carregarResumo();
  } catch (erro) {
    modalErro.textContent = 'Erro ao conectar com o servidor.';
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar';
  }
});

// -------- Excluir --------
async function excluirMovimentacao(id) {
  if (!confirm('Tem certeza que deseja excluir esta movimentação?')) return;

  try {
    const resposta = await fetch(`/api/caixa/${id}`, { method: 'DELETE' });
    const dados = await resposta.json();

    if (!resposta.ok) {
      alert(dados.erro || 'Erro ao excluir movimentação.');
      return;
    }

    carregarMovimentacoes();
    carregarResumo();
  } catch (erro) {
    alert('Erro ao conectar com o servidor.');
  }
}

document.getElementById('sair').addEventListener('click', () => {
  fetch('/api/auth/logout', { method: 'POST' })
    .then(() => window.location.href = '/login/');
});

carregarResumo();
carregarMovimentacoes();