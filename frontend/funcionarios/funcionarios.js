const listaRanking = document.getElementById('lista-ranking');
const rankingVazio = document.getElementById('ranking-vazio');
const corpoTabela = document.getElementById('corpo-tabela-funcionarios');
const listaVazia = document.getElementById('lista-vazia');
const tabela = document.getElementById('tabela-funcionarios');

const modalFundo = document.getElementById('modal-fundo');
const modalTitulo = document.getElementById('modal-titulo');
const formFuncionario = document.getElementById('form-funcionario');
const modalErro = document.getElementById('modal-erro');
const botaoSalvar = document.getElementById('botao-salvar');
const labelSenha = document.getElementById('label-senha');
const campoSenha = document.getElementById('senha');
const campoAtivoContainer = document.getElementById('campo-ativo-container');

// -------- Ranking --------
async function carregarRanking() {
  try {
    const resposta = await fetch('/api/funcionarios/ranking');

    if (resposta.status === 401) {
      window.location.href = '/login/';
      return;
    }

    const dados = await resposta.json();
    renderizarRanking(dados.ranking || []);
  } catch (erro) {
    console.error('Erro ao carregar ranking:', erro);
  }
}

function renderizarRanking(ranking) {
  const comAtendimento = ranking.filter(r => r.quantidade_atendimentos > 0);

  if (comAtendimento.length === 0) {
    listaRanking.innerHTML = '';
    rankingVazio.style.display = 'block';
    return;
  }

  rankingVazio.style.display = 'none';

  listaRanking.innerHTML = ranking.map((r, indice) => `
    <div class="linha-ranking">
      <div class="posicao-ranking">${indice + 1}º</div>
      <div class="info-ranking">
        <div class="nome-ranking">${escaparHtml(r.nome)}</div>
        <div class="detalhe-ranking">${r.quantidade_atendimentos} atendimento(s) · ${r.clientes_distintos} cliente(s) · ticket médio ${formatarMoeda(r.ticket_medio)}</div>
      </div>
      <div class="faturamento-ranking">${formatarMoeda(r.faturamento)}</div>
    </div>
  `).join('');
}

// -------- Lista de funcionários --------
async function carregarFuncionarios() {
  try {
    const resposta = await fetch('/api/funcionarios');
    const dados = await resposta.json();
    renderizarFuncionarios(dados.funcionarios || []);
  } catch (erro) {
    listaVazia.textContent = 'Erro ao carregar funcionários.';
    listaVazia.style.display = 'block';
    tabela.style.display = 'none';
  }
}

function renderizarFuncionarios(funcionarios) {
  if (funcionarios.length === 0) {
    tabela.style.display = 'none';
    listaVazia.style.display = 'block';
    return;
  }

  tabela.style.display = 'table';
  listaVazia.style.display = 'none';

  corpoTabela.innerHTML = funcionarios.map(f => `
    <tr>
      <td>${escaparHtml(f.nome)}</td>
      <td>${escaparHtml(f.email)}</td>
      <td><span class="tag-cargo">${formatarCargo(f.cargo)}</span></td>
      <td><span class="tag-cargo ${f.ativo ? '' : 'tag-inativo'}">${f.ativo ? 'Ativo' : 'Inativo'}</span></td>
      <td>
        <button class="botao-secundario" onclick="abrirEdicao(${f.id})">Editar</button>
        ${f.ativo ? `<button class="botao-perigo" onclick="desativarFuncionario(${f.id})">Desativar</button>` : ''}
      </td>
    </tr>
  `).join('');
}

function formatarCargo(cargo) {
  const nomes = {
    ADMIN_REDE: 'Admin da Rede', GESTOR_FRANQUIA: 'Gestor da Franquia',
    GERENTE: 'Gerente', BARBEIRO: 'Barbeiro', RECEPCAO: 'Recepção', CONTADOR: 'Contador'
  };
  return nomes[cargo] || cargo;
}

function formatarMoeda(valor) {
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function escaparHtml(texto) {
  const div = document.createElement('div');
  div.textContent = texto;
  return div.innerHTML;
}

// -------- Modal: novo --------
document.getElementById('botao-novo-funcionario').addEventListener('click', () => {
  formFuncionario.reset();
  document.getElementById('funcionario-id').value = '';
  modalTitulo.textContent = 'Novo funcionário';
  modalErro.textContent = '';
  labelSenha.textContent = 'Senha (login inicial) *';
  campoSenha.required = true;
  campoSenha.style.display = 'block';
  labelSenha.style.display = 'block';
  campoAtivoContainer.style.display = 'none';
  modalFundo.classList.add('aberto');
});

// -------- Modal: editar --------
async function abrirEdicao(id) {
  try {
    const resposta = await fetch(`/api/funcionarios/${id}`);
    const dados = await resposta.json();

    if (!resposta.ok) {
      alert(dados.erro || 'Erro ao carregar funcionário.');
      return;
    }

    const f = dados.funcionario;
    document.getElementById('funcionario-id').value = f.id;
    document.getElementById('nome').value = f.nome || '';
    document.getElementById('email').value = f.email || '';
    document.getElementById('cargo').value = f.cargo || 'BARBEIRO';
    document.getElementById('data_entrada').value = f.data_entrada ? f.data_entrada.split('T')[0] : '';
    document.getElementById('horario_trabalho').value = f.horario_trabalho || '';
    document.getElementById('meta_individual').value = f.meta_individual || '';
    document.getElementById('ativo').value = f.ativo ? 'true' : 'false';

    modalTitulo.textContent = 'Editar funcionário';
    modalErro.textContent = '';

    // Ao editar, não trocamos a senha por aqui (fica pra uma função futura de "resetar senha")
    campoSenha.required = false;
    campoSenha.style.display = 'none';
    labelSenha.style.display = 'none';
    campoAtivoContainer.style.display = 'block';

    modalFundo.classList.add('aberto');
  } catch (erro) {
    alert('Erro ao carregar dados do funcionário.');
  }
}

document.getElementById('botao-cancelar').addEventListener('click', () => {
  modalFundo.classList.remove('aberto');
});

// -------- Salvar --------
formFuncionario.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  modalErro.textContent = '';
  botaoSalvar.disabled = true;
  botaoSalvar.textContent = 'Salvando...';

  const id = document.getElementById('funcionario-id').value;
  const corpo = {
    nome: document.getElementById('nome').value.trim(),
    email: document.getElementById('email').value.trim(),
    cargo: document.getElementById('cargo').value,
    data_entrada: document.getElementById('data_entrada').value || null,
    horario_trabalho: document.getElementById('horario_trabalho').value.trim(),
    meta_individual: document.getElementById('meta_individual').value ? Number(document.getElementById('meta_individual').value) : null
  };

  if (!id) {
    corpo.senha = document.getElementById('senha').value;
  } else {
    corpo.ativo = document.getElementById('ativo').value === 'true';
  }

  try {
    const resposta = await fetch(id ? `/api/funcionarios/${id}` : '/api/funcionarios', {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      modalErro.textContent = dados.erro || 'Erro ao salvar funcionário.';
      botaoSalvar.disabled = false;
      botaoSalvar.textContent = 'Salvar';
      return;
    }

    modalFundo.classList.remove('aberto');
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar';
    carregarFuncionarios();
    carregarRanking();
  } catch (erro) {
    modalErro.textContent = 'Erro ao conectar com o servidor.';
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar';
  }
});

// -------- Desativar --------
async function desativarFuncionario(id) {
  if (!confirm('Tem certeza que deseja desativar este funcionário? Ele não vai mais conseguir fazer login, mas o histórico dele é mantido.')) return;

  try {
    const resposta = await fetch(`/api/funcionarios/${id}`, { method: 'DELETE' });
    const dados = await resposta.json();

    if (!resposta.ok) {
      alert(dados.erro || 'Erro ao desativar funcionário.');
      return;
    }

    carregarFuncionarios();
    carregarRanking();
  } catch (erro) {
    alert('Erro ao conectar com o servidor.');
  }
}

document.getElementById('sair').addEventListener('click', () => {
  fetch('/api/auth/logout', { method: 'POST' })
    .then(() => window.location.href = '/login/');
});

carregarRanking();
carregarFuncionarios();