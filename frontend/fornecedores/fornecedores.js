const corpoTabela = document.getElementById('corpo-tabela-fornecedores');
const listaVazia = document.getElementById('lista-vazia');
const tabela = document.getElementById('tabela-fornecedores');

const modalFundo = document.getElementById('modal-fundo');
const modalTitulo = document.getElementById('modal-titulo');
const formFornecedor = document.getElementById('form-fornecedor');
const modalErro = document.getElementById('modal-erro');
const botaoSalvar = document.getElementById('botao-salvar');

async function carregarFornecedores() {
  try {
    const resposta = await fetch('/api/fornecedores');

    if (resposta.status === 401) {
      window.location.href = '/login/';
      return;
    }

    const dados = await resposta.json();
    renderizarFornecedores(dados.fornecedores || []);
  } catch (erro) {
    listaVazia.textContent = 'Erro ao carregar fornecedores.';
    listaVazia.style.display = 'block';
    tabela.style.display = 'none';
  }
}

function renderizarFornecedores(fornecedores) {
  if (fornecedores.length === 0) {
    tabela.style.display = 'none';
    listaVazia.style.display = 'block';
    return;
  }

  tabela.style.display = 'table';
  listaVazia.style.display = 'none';

  corpoTabela.innerHTML = fornecedores.map(f => `
    <tr>
      <td>${escaparHtml(f.nome)}</td>
      <td>${escaparHtml(f.contato || '—')}</td>
      <td>${escaparHtml(f.telefone || '—')}</td>
      <td>${escaparHtml(f.produtos_fornecidos || '—')}</td>
      <td>
        <button class="botao-secundario" onclick="abrirEdicao(${f.id})">Editar</button>
        <button class="botao-perigo" onclick="excluirFornecedor(${f.id})">Excluir</button>
      </td>
    </tr>
  `).join('');
}

function escaparHtml(texto) {
  const div = document.createElement('div');
  div.textContent = texto;
  return div.innerHTML;
}

document.getElementById('botao-novo-fornecedor').addEventListener('click', () => {
  formFornecedor.reset();
  document.getElementById('fornecedor-id').value = '';
  modalTitulo.textContent = 'Novo fornecedor';
  modalErro.textContent = '';
  modalFundo.classList.add('aberto');
});

async function abrirEdicao(id) {
  try {
    const resposta = await fetch(`/api/fornecedores/${id}`);
    const dados = await resposta.json();

    if (!resposta.ok) {
      alert(dados.erro || 'Erro ao carregar fornecedor.');
      return;
    }

    const f = dados.fornecedor;
    document.getElementById('fornecedor-id').value = f.id;
    document.getElementById('nome').value = f.nome || '';
    document.getElementById('contato').value = f.contato || '';
    document.getElementById('telefone').value = f.telefone || '';
    document.getElementById('produtos_fornecidos').value = f.produtos_fornecidos || '';
    document.getElementById('condicoes_pagamento').value = f.condicoes_pagamento || '';

    modalTitulo.textContent = 'Editar fornecedor';
    modalErro.textContent = '';
    modalFundo.classList.add('aberto');
  } catch (erro) {
    alert('Erro ao carregar dados do fornecedor.');
  }
}

document.getElementById('botao-cancelar').addEventListener('click', () => {
  modalFundo.classList.remove('aberto');
});

formFornecedor.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  modalErro.textContent = '';
  botaoSalvar.disabled = true;
  botaoSalvar.textContent = 'Salvando...';

  const id = document.getElementById('fornecedor-id').value;
  const corpo = {
    nome: document.getElementById('nome').value.trim(),
    contato: document.getElementById('contato').value.trim(),
    telefone: document.getElementById('telefone').value.trim(),
    produtos_fornecidos: document.getElementById('produtos_fornecidos').value.trim(),
    condicoes_pagamento: document.getElementById('condicoes_pagamento').value.trim()
  };

  try {
    const resposta = await fetch(id ? `/api/fornecedores/${id}` : '/api/fornecedores', {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      modalErro.textContent = dados.erro || 'Erro ao salvar fornecedor.';
      botaoSalvar.disabled = false;
      botaoSalvar.textContent = 'Salvar';
      return;
    }

    modalFundo.classList.remove('aberto');
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar';
    carregarFornecedores();
  } catch (erro) {
    modalErro.textContent = 'Erro ao conectar com o servidor.';
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar';
  }
});

async function excluirFornecedor(id) {
  if (!confirm('Tem certeza que deseja excluir este fornecedor?')) return;

  try {
    const resposta = await fetch(`/api/fornecedores/${id}`, { method: 'DELETE' });
    const dados = await resposta.json();

    if (!resposta.ok) {
      alert(dados.erro || 'Erro ao excluir fornecedor.');
      return;
    }

    carregarFornecedores();
  } catch (erro) {
    alert('Erro ao conectar com o servidor.');
  }
}

document.getElementById('sair').addEventListener('click', () => {
  fetch('/api/auth/logout', { method: 'POST' })
    .then(() => window.location.href = '/login/');
});

carregarFornecedores();