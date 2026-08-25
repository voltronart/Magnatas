const corpoTabela = document.getElementById('corpo-tabela-clientes');
const listaVazia = document.getElementById('lista-vazia');
const tabela = document.getElementById('tabela-clientes');

const modalFundo = document.getElementById('modal-fundo');
const modalTitulo = document.getElementById('modal-titulo');
const formCliente = document.getElementById('form-cliente');
const modalErro = document.getElementById('modal-erro');
const botaoSalvar = document.getElementById('botao-salvar');

// -------- Carregar lista de clientes --------
async function carregarClientes() {
  try {
    const resposta = await fetch('/api/clientes');

    if (resposta.status === 401) {
      window.location.href = '/login/';
      return;
    }

    const dados = await resposta.json();
    renderizarClientes(dados.clientes || []);
  } catch (erro) {
    corpoTabela.innerHTML = '';
    listaVazia.textContent = 'Erro ao carregar clientes.';
    listaVazia.style.display = 'block';
    tabela.style.display = 'none';
  }
}

function renderizarClientes(clientes) {
  if (clientes.length === 0) {
    tabela.style.display = 'none';
    listaVazia.style.display = 'block';
    return;
  }

  tabela.style.display = 'table';
  listaVazia.style.display = 'none';

  corpoTabela.innerHTML = clientes.map(c => `
    <tr>
      <td>${escaparHtml(c.nome)}</td>
      <td>${escaparHtml(c.telefone || '—')}</td>
      <td><span class="tag-status tag-${c.status}">${formatarStatus(c.status)}</span></td>
      <td>${escaparHtml(c.servico_preferido || '—')}</td>
      <td>
        <button class="botao-secundario" onclick="abrirEdicao(${c.id})">Editar</button>
        <button class="botao-perigo" onclick="excluirCliente(${c.id})">Excluir</button>
      </td>
    </tr>
  `).join('');
}

function formatarStatus(status) {
  const nomes = {
    NOVO: 'Novo', ATIVO: 'Ativo', VIP: 'VIP',
    EM_RISCO: 'Em risco', INATIVO: 'Inativo'
  };
  return nomes[status] || status;
}

function escaparHtml(texto) {
  const div = document.createElement('div');
  div.textContent = texto;
  return div.innerHTML;
}

// -------- Modal: abrir para novo cliente --------
document.getElementById('botao-novo-cliente').addEventListener('click', () => {
  formCliente.reset();
  document.getElementById('cliente-id').value = '';
  modalTitulo.textContent = 'Novo cliente';
  modalErro.textContent = '';
  modalFundo.classList.add('aberto');
});

// -------- Modal: abrir para edição --------
async function abrirEdicao(id) {
  try {
    const resposta = await fetch(`/api/clientes/${id}`);
    const dados = await resposta.json();

    if (!resposta.ok) {
      alert(dados.erro || 'Erro ao carregar cliente.');
      return;
    }

    const c = dados.cliente;
    document.getElementById('cliente-id').value = c.id;
    document.getElementById('nome').value = c.nome || '';
    document.getElementById('telefone').value = c.telefone || '';
    document.getElementById('instagram').value = c.instagram || '';
    document.getElementById('data_nascimento').value = c.data_nascimento ? c.data_nascimento.split('T')[0] : '';
    document.getElementById('servico_preferido').value = c.servico_preferido || '';
    document.getElementById('status').value = c.status || 'NOVO';

    modalTitulo.textContent = 'Editar cliente';
    modalErro.textContent = '';
    modalFundo.classList.add('aberto');
  } catch (erro) {
    alert('Erro ao carregar dados do cliente.');
  }
}

// -------- Fechar modal --------
document.getElementById('botao-cancelar').addEventListener('click', () => {
  modalFundo.classList.remove('aberto');
});

// -------- Salvar (criar ou editar) --------
formCliente.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  modalErro.textContent = '';
  botaoSalvar.disabled = true;
  botaoSalvar.textContent = 'Salvando...';

  const id = document.getElementById('cliente-id').value;
  const corpo = {
    nome: document.getElementById('nome').value.trim(),
    telefone: document.getElementById('telefone').value.trim(),
    instagram: document.getElementById('instagram').value.trim(),
    data_nascimento: document.getElementById('data_nascimento').value || null,
    servico_preferido: document.getElementById('servico_preferido').value.trim(),
    status: document.getElementById('status').value
  };

  try {
    const resposta = await fetch(id ? `/api/clientes/${id}` : '/api/clientes', {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      modalErro.textContent = dados.erro || 'Erro ao salvar cliente.';
      botaoSalvar.disabled = false;
      botaoSalvar.textContent = 'Salvar';
      return;
    }

    modalFundo.classList.remove('aberto');
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar';
    carregarClientes();
  } catch (erro) {
    modalErro.textContent = 'Erro ao conectar com o servidor.';
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar';
  }
});

// -------- Excluir --------
async function excluirCliente(id) {
  if (!confirm('Tem certeza que deseja excluir este cliente?')) return;

  try {
    const resposta = await fetch(`/api/clientes/${id}`, { method: 'DELETE' });
    const dados = await resposta.json();

    if (!resposta.ok) {
      alert(dados.erro || 'Erro ao excluir cliente.');
      return;
    }

    carregarClientes();
  } catch (erro) {
    alert('Erro ao conectar com o servidor.');
  }
}

// -------- Botão sair --------
document.getElementById('sair').addEventListener('click', () => {
  fetch('/api/auth/logout', { method: 'POST' })
    .then(() => window.location.href = '/login/');
});

// Carrega a lista assim que a página abre
carregarClientes();