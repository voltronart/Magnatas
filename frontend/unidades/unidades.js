const corpoTabela = document.getElementById('corpo-tabela-unidades');
const modalFundo = document.getElementById('modal-fundo');
const modalTitulo = document.getElementById('modal-titulo');
const formUnidade = document.getElementById('form-unidade');
const modalErro = document.getElementById('modal-erro');
const botaoSalvar = document.getElementById('botao-salvar');
const campoStatusContainer = document.getElementById('campo-status-container');

async function carregarUnidades() {
  try {
    const resposta = await fetch('/api/unidades');

    if (resposta.status === 401) {
      window.location.href = '/login/';
      return;
    }

    const dados = await resposta.json();
    renderizarUnidades(dados.unidades || []);
  } catch (erro) {
    console.error('Erro ao carregar unidades:', erro);
  }
}

function renderizarUnidades(unidades) {
  corpoTabela.innerHTML = unidades.map(u => `
    <tr>
      <td>${escaparHtml(u.nome)}</td>
      <td>${escaparHtml(u.endereco || '—')}</td>
      <td>${escaparHtml(u.telefone || '—')}</td>
      <td><span class="tag-status tag-${u.status}">${u.status === 'ATIVA' ? 'Ativa' : 'Inativa'}</span></td>
      <td>
        <button class="botao-secundario" onclick="abrirEdicao(${u.id})">Editar</button>
      </td>
    </tr>
  `).join('');
}

function escaparHtml(texto) {
  const div = document.createElement('div');
  div.textContent = texto;
  return div.innerHTML;
}

document.getElementById('botao-nova-unidade').addEventListener('click', () => {
  formUnidade.reset();
  document.getElementById('unidade-id').value = '';
  modalTitulo.textContent = 'Nova unidade';
  modalErro.textContent = '';
  campoStatusContainer.style.display = 'none';
  modalFundo.classList.add('aberto');
});

async function abrirEdicao(id) {
  try {
    const resposta = await fetch(`/api/unidades/${id}`);
    const dados = await resposta.json();

    if (!resposta.ok) {
      alert(dados.erro || 'Erro ao carregar unidade.');
      return;
    }

    const u = dados.unidade;
    document.getElementById('unidade-id').value = u.id;
    document.getElementById('nome').value = u.nome || '';
    document.getElementById('endereco').value = u.endereco || '';
    document.getElementById('telefone').value = u.telefone || '';
    document.getElementById('status').value = u.status || 'ATIVA';

    modalTitulo.textContent = 'Editar unidade';
    modalErro.textContent = '';
    campoStatusContainer.style.display = 'block';
    modalFundo.classList.add('aberto');
  } catch (erro) {
    alert('Erro ao carregar dados da unidade.');
  }
}

document.getElementById('botao-cancelar').addEventListener('click', () => {
  modalFundo.classList.remove('aberto');
});

formUnidade.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  modalErro.textContent = '';
  botaoSalvar.disabled = true;
  botaoSalvar.textContent = 'Salvando...';

  const id = document.getElementById('unidade-id').value;
  const corpo = {
    nome: document.getElementById('nome').value.trim(),
    endereco: document.getElementById('endereco').value.trim(),
    telefone: document.getElementById('telefone').value.trim()
  };

  if (id) {
    corpo.status = document.getElementById('status').value;
  }

  try {
    const resposta = await fetch(id ? `/api/unidades/${id}` : '/api/unidades', {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      modalErro.textContent = dados.erro || 'Erro ao salvar unidade.';
      botaoSalvar.disabled = false;
      botaoSalvar.textContent = 'Salvar';
      return;
    }

    modalFundo.classList.remove('aberto');
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar';
    carregarUnidades();
  } catch (erro) {
    modalErro.textContent = 'Erro ao conectar com o servidor.';
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar';
  }
});

document.getElementById('sair').addEventListener('click', () => {
  fetch('/api/auth/logout', { method: 'POST' })
    .then(() => window.location.href = '/login/');
});

carregarUnidades();