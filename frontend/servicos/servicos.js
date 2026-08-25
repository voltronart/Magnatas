const corpoTabela = document.getElementById('corpo-tabela-servicos');
const listaVazia = document.getElementById('lista-vazia');
const tabela = document.getElementById('tabela-servicos');

const modalFundo = document.getElementById('modal-fundo');
const modalTitulo = document.getElementById('modal-titulo');
const formServico = document.getElementById('form-servico');
const modalErro = document.getElementById('modal-erro');
const botaoSalvar = document.getElementById('botao-salvar');

async function carregarServicos() {
  try {
    const resposta = await fetch('/api/servicos');

    if (resposta.status === 401) {
      window.location.href = '/login/';
      return;
    }

    const dados = await resposta.json();
    renderizarServicos(dados.servicos || []);
  } catch (erro) {
    listaVazia.textContent = 'Erro ao carregar serviços.';
    listaVazia.style.display = 'block';
    tabela.style.display = 'none';
  }
}

function renderizarServicos(servicos) {
  if (servicos.length === 0) {
    tabela.style.display = 'none';
    listaVazia.style.display = 'block';
    return;
  }

  tabela.style.display = 'table';
  listaVazia.style.display = 'none';

  corpoTabela.innerHTML = servicos.map(s => `
    <tr>
      <td>${escaparHtml(s.nome)}</td>
      <td>${s.duracao_minutos} min</td>
      <td>${formatarMoeda(s.preco)}</td>
      <td>${s.comissao_percentual}%</td>
      <td>
        <button class="botao-secundario" onclick="abrirEdicao(${s.id})">Editar</button>
        <button class="botao-perigo" onclick="excluirServico(${s.id})">Excluir</button>
      </td>
    </tr>
  `).join('');
}

function formatarMoeda(valor) {
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function escaparHtml(texto) {
  const div = document.createElement('div');
  div.textContent = texto;
  return div.innerHTML;
}

document.getElementById('botao-novo-servico').addEventListener('click', () => {
  formServico.reset();
  document.getElementById('servico-id').value = '';
  document.getElementById('comissao_percentual').value = 40;
  modalTitulo.textContent = 'Novo serviço';
  modalErro.textContent = '';
  modalFundo.classList.add('aberto');
});

async function abrirEdicao(id) {
  try {
    const resposta = await fetch(`/api/servicos/${id}`);
    const dados = await resposta.json();

    if (!resposta.ok) {
      alert(dados.erro || 'Erro ao carregar serviço.');
      return;
    }

    const s = dados.servico;
    document.getElementById('servico-id').value = s.id;
    document.getElementById('nome').value = s.nome || '';
    document.getElementById('duracao_minutos').value = s.duracao_minutos;
    document.getElementById('preco').value = s.preco;
    document.getElementById('comissao_percentual').value = s.comissao_percentual;

    modalTitulo.textContent = 'Editar serviço';
    modalErro.textContent = '';
    modalFundo.classList.add('aberto');
  } catch (erro) {
    alert('Erro ao carregar dados do serviço.');
  }
}

document.getElementById('botao-cancelar').addEventListener('click', () => {
  modalFundo.classList.remove('aberto');
});

formServico.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  modalErro.textContent = '';
  botaoSalvar.disabled = true;
  botaoSalvar.textContent = 'Salvando...';

  const id = document.getElementById('servico-id').value;
  const corpo = {
    nome: document.getElementById('nome').value.trim(),
    duracao_minutos: Number(document.getElementById('duracao_minutos').value),
    preco: Number(document.getElementById('preco').value),
    comissao_percentual: Number(document.getElementById('comissao_percentual').value) || 40
  };

  try {
    const resposta = await fetch(id ? `/api/servicos/${id}` : '/api/servicos', {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      modalErro.textContent = dados.erro || 'Erro ao salvar serviço.';
      botaoSalvar.disabled = false;
      botaoSalvar.textContent = 'Salvar';
      return;
    }

    modalFundo.classList.remove('aberto');
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar';
    carregarServicos();
  } catch (erro) {
    modalErro.textContent = 'Erro ao conectar com o servidor.';
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar';
  }
});

async function excluirServico(id) {
  if (!confirm('Tem certeza que deseja excluir este serviço?')) return;

  try {
    const resposta = await fetch(`/api/servicos/${id}`, { method: 'DELETE' });
    const dados = await resposta.json();

    if (!resposta.ok) {
      alert(dados.erro || 'Erro ao excluir serviço.');
      return;
    }

    carregarServicos();
  } catch (erro) {
    alert('Erro ao conectar com o servidor.');
  }
}

document.getElementById('sair').addEventListener('click', () => {
  fetch('/api/auth/logout', { method: 'POST' })
    .then(() => window.location.href = '/login/');
});

carregarServicos();