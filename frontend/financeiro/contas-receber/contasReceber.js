const corpoTabela = document.getElementById('corpo-tabela-contas');
const listaVazia = document.getElementById('lista-vazia');
const tabela = document.getElementById('tabela-contas');

const modalFundo = document.getElementById('modal-fundo');
const formConta = document.getElementById('form-conta');
const modalErro = document.getElementById('modal-erro');
const botaoSalvar = document.getElementById('botao-salvar');

async function carregarContas() {
  try {
    const resposta = await fetch('/api/contas-receber');

    if (resposta.status === 401) {
      window.location.href = '/login/';
      return;
    }

    const dados = await resposta.json();
    renderizarContas(dados.contas || []);
  } catch (erro) {
    listaVazia.textContent = 'Erro ao carregar contas.';
    listaVazia.style.display = 'block';
    tabela.style.display = 'none';
  }
}

function renderizarContas(contas) {
  if (contas.length === 0) {
    tabela.style.display = 'none';
    listaVazia.style.display = 'block';
    return;
  }

  tabela.style.display = 'table';
  listaVazia.style.display = 'none';

  corpoTabela.innerHTML = contas.map(c => `
    <tr>
      <td>${escaparHtml(c.cliente_nome)}</td>
      <td>${escaparHtml(c.categoria)}</td>
      <td>${formatarData(c.data_vencimento)}</td>
      <td>${formatarMoeda(c.valor)}</td>
      <td><span class="tag-status tag-${c.status_visual}">${formatarStatusVisual(c.status_visual)}</span></td>
      <td>
        ${c.status !== 'RECEBIDO' ? `<button class="botao-secundario" onclick="marcarComoRecebida(${c.id})">Marcar recebido</button>` : ''}
        <button class="botao-perigo" onclick="excluirConta(${c.id})">Excluir</button>
      </td>
    </tr>
  `).join('');
}

function formatarStatusVisual(statusVisual) {
  const nomes = {
    ATRASADA: '🔴 Atrasada',
    VENCE_HOJE: '🔴 Vence hoje',
    VENCE_EM_BREVE: '🟡 Vence em breve',
    PENDENTE: 'Pendente',
    RECEBIDO: '🟢 Recebido'
  };
  return nomes[statusVisual] || statusVisual;
}

function formatarData(dataIso) {
  const [ano, mes, dia] = dataIso.split('T')[0].split('-');
  return `${dia}/${mes}/${ano}`;
}

function formatarMoeda(valor) {
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function escaparHtml(texto) {
  const div = document.createElement('div');
  div.textContent = texto;
  return div.innerHTML;
}

document.getElementById('botao-nova-conta').addEventListener('click', () => {
  formConta.reset();
  modalErro.textContent = '';
  modalFundo.classList.add('aberto');
});

document.getElementById('botao-cancelar').addEventListener('click', () => {
  modalFundo.classList.remove('aberto');
});

formConta.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  modalErro.textContent = '';
  botaoSalvar.disabled = true;
  botaoSalvar.textContent = 'Salvando...';

  const corpo = {
    cliente_nome: document.getElementById('cliente_nome').value.trim(),
    categoria: document.getElementById('categoria').value.trim(),
    valor: Number(document.getElementById('valor').value),
    data_vencimento: document.getElementById('data_vencimento').value
  };

  try {
    const resposta = await fetch('/api/contas-receber', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      modalErro.textContent = dados.erro || 'Erro ao salvar conta.';
      botaoSalvar.disabled = false;
      botaoSalvar.textContent = 'Salvar';
      return;
    }

    modalFundo.classList.remove('aberto');
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar';
    carregarContas();
  } catch (erro) {
    modalErro.textContent = 'Erro ao conectar com o servidor.';
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar';
  }
});

async function marcarComoRecebida(id) {
  if (!confirm('Confirma o recebimento? Isso vai criar automaticamente uma entrada no Caixa.')) return;

  try {
    const resposta = await fetch(`/api/contas-receber/${id}/receber`, { method: 'POST' });
    const dados = await resposta.json();

    if (!resposta.ok) {
      alert(dados.erro || 'Erro ao marcar como recebido.');
      return;
    }

    carregarContas();
  } catch (erro) {
    alert('Erro ao conectar com o servidor.');
  }
}

async function excluirConta(id) {
  if (!confirm('Tem certeza que deseja excluir esta conta?')) return;

  try {
    const resposta = await fetch(`/api/contas-receber/${id}`, { method: 'DELETE' });
    const dados = await resposta.json();

    if (!resposta.ok) {
      alert(dados.erro || 'Erro ao excluir conta.');
      return;
    }

    carregarContas();
  } catch (erro) {
    alert('Erro ao conectar com o servidor.');
  }
}

document.getElementById('sair').addEventListener('click', () => {
  fetch('/api/auth/logout', { method: 'POST' })
    .then(() => window.location.href = '/login/');
});

carregarContas();