const corpoTabela = document.getElementById('corpo-tabela-agenda');
const listaVazia = document.getElementById('lista-vazia');
const tabela = document.getElementById('tabela-agenda');

const modalFundo = document.getElementById('modal-fundo');
const modalTitulo = document.getElementById('modal-titulo');
const formAgendamento = document.getElementById('form-agendamento');
const modalErro = document.getElementById('modal-erro');
const botaoSalvar = document.getElementById('botao-salvar');
const selectCliente = document.getElementById('cliente_id');
const selectServico = document.getElementById('servico_id');
const selectBarbeiro = document.getElementById('barbeiro_id');

// -------- Carregar clientes e serviços para os selects --------
async function carregarListasParaSelects() {
  try {
    const [respClientes, respServicos, respFuncionarios] = await Promise.all([
      fetch('/api/clientes'),
      fetch('/api/servicos'),
      fetch('/api/funcionarios')
    ]);
    const dadosClientes = await respClientes.json();
    const dadosServicos = await respServicos.json();
    const dadosFuncionarios = await respFuncionarios.json();

    selectCliente.innerHTML = '<option value="">Selecione...</option>' +
      (dadosClientes.clientes || []).map(c => `<option value="${c.id}">${escaparHtml(c.nome)}</option>`).join('');

    selectServico.innerHTML = '<option value="">Selecione...</option>' +
      (dadosServicos.servicos || []).map(s => `<option value="${s.id}">${escaparHtml(s.nome)} (${s.duracao_minutos}min - ${formatarMoeda(s.preco)})</option>`).join('');

    const barbeiros = (dadosFuncionarios.funcionarios || []).filter(f => f.cargo === 'BARBEIRO' && f.ativo);
    selectBarbeiro.innerHTML = '<option value="">Selecione...</option>' +
      barbeiros.map(b => `<option value="${b.id}">${escaparHtml(b.nome)}</option>`).join('');
  } catch (erro) {
    console.error('Erro ao carregar listas:', erro);
  }
}

// -------- Carregar agendamentos --------
async function carregarAgendamentos() {
  try {
    const resposta = await fetch('/api/agendamentos');

    if (resposta.status === 401) {
      window.location.href = '/login/';
      return;
    }

    const dados = await resposta.json();
    renderizarAgendamentos(dados.agendamentos || []);
  } catch (erro) {
    listaVazia.textContent = 'Erro ao carregar agenda.';
    listaVazia.style.display = 'block';
    tabela.style.display = 'none';
  }
}

function renderizarAgendamentos(agendamentos) {
  if (agendamentos.length === 0) {
    tabela.style.display = 'none';
    listaVazia.style.display = 'block';
    return;
  }

  tabela.style.display = 'table';
  listaVazia.style.display = 'none';

  corpoTabela.innerHTML = agendamentos.map(a => `
    <tr>
      <td>${formatarDataHora(a.data_hora)}</td>
      <td>${escaparHtml(a.cliente_nome)}</td>
      <td>${escaparHtml(a.servico_nome)}</td>
      <td>${escaparHtml(a.barbeiro_nome || '—')}</td>
      <td><span class="tag-status tag-${a.status}">${formatarStatus(a.status)}</span></td>
      <td>
        <button class="botao-secundario" onclick="enviarWhatsapp('${a.cliente_telefone || ''}', '${escaparHtml(a.cliente_nome)}', '${escaparHtml(a.servico_nome)}', '${a.data_hora}')">WhatsApp</button>
        ${a.status === 'CONCLUIDO' ? `<button class="botao-secundario" onclick="abrirAvaliacao(${a.id}, ${a.cliente_id}, ${a.barbeiro_id || 'null'}, '${escaparHtml(a.cliente_nome)}')">Avaliar</button>` : ''}
        <button class="botao-secundario" onclick="abrirEdicao(${a.id})">Editar</button>
        <button class="botao-perigo" onclick="excluirAgendamento(${a.id})">Excluir</button>
      </td>
    </tr>
  `).join('');
}

function formatarDataHora(dataIso) {
  const data = new Date(dataIso);
  return data.toLocaleDateString('pt-BR') + ' às ' + data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function formatarStatus(status) {
  const nomes = {
    AGENDADO: 'Agendado', CONFIRMADO: 'Confirmado', CONCLUIDO: 'Concluído',
    CANCELADO: 'Cancelado', NAO_COMPARECEU: 'Não compareceu'
  };
  return nomes[status] || status;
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
document.getElementById('botao-novo-agendamento').addEventListener('click', async () => {
  formAgendamento.reset();
  document.getElementById('agendamento-id').value = '';
  modalTitulo.textContent = 'Novo agendamento';
  modalErro.textContent = '';
  await carregarListasParaSelects();
  modalFundo.classList.add('aberto');
});

// -------- Modal: editar --------
async function abrirEdicao(id) {
  try {
    await carregarListasParaSelects();

    const resposta = await fetch(`/api/agendamentos/${id}`);
    const dados = await resposta.json();

    if (!resposta.ok) {
      alert(dados.erro || 'Erro ao carregar agendamento.');
      return;
    }

    const a = dados.agendamento;
    const dataHora = new Date(a.data_hora);

    document.getElementById('agendamento-id').value = a.id;
    selectCliente.value = a.cliente_id;
    selectServico.value = a.servico_id;
    selectBarbeiro.value = a.barbeiro_id || '';
    document.getElementById('data').value = dataHora.toISOString().split('T')[0];
    document.getElementById('hora').value = dataHora.toTimeString().slice(0, 5);
    document.getElementById('status').value = a.status;
    document.getElementById('forma_pagamento').value = '';
    document.getElementById('observacoes').value = a.observacoes || '';

    modalTitulo.textContent = 'Editar agendamento';
    modalErro.textContent = '';
    modalFundo.classList.add('aberto');
  } catch (erro) {
    alert('Erro ao carregar dados do agendamento.');
  }
}

document.getElementById('botao-cancelar').addEventListener('click', () => {
  modalFundo.classList.remove('aberto');
});

// -------- Salvar --------
formAgendamento.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  modalErro.textContent = '';
  botaoSalvar.disabled = true;
  botaoSalvar.textContent = 'Salvando...';

  const id = document.getElementById('agendamento-id').value;
  const data = document.getElementById('data').value;
  const hora = document.getElementById('hora').value;

  const corpo = {
    cliente_id: Number(selectCliente.value),
    servico_id: Number(selectServico.value),
    barbeiro_id: selectBarbeiro.value ? Number(selectBarbeiro.value) : null,
    data_hora: `${data}T${hora}:00`,
    status: document.getElementById('status').value,
    forma_pagamento: document.getElementById('forma_pagamento') ? document.getElementById('forma_pagamento').value || null : null,
    observacoes: document.getElementById('observacoes').value.trim()
  };

  try {
    const resposta = await fetch(id ? `/api/agendamentos/${id}` : '/api/agendamentos', {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      modalErro.textContent = dados.erro || 'Erro ao salvar agendamento.';
      botaoSalvar.disabled = false;
      botaoSalvar.textContent = 'Salvar';
      return;
    }

    modalFundo.classList.remove('aberto');
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar';
    carregarAgendamentos();
  } catch (erro) {
    modalErro.textContent = 'Erro ao conectar com o servidor.';
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar';
  }
});

// -------- Excluir --------
async function excluirAgendamento(id) {
  if (!confirm('Tem certeza que deseja excluir este agendamento?')) return;

  try {
    const resposta = await fetch(`/api/agendamentos/${id}`, { method: 'DELETE' });
    const dados = await resposta.json();

    if (!resposta.ok) {
      alert(dados.erro || 'Erro ao excluir agendamento.');
      return;
    }

    carregarAgendamentos();
  } catch (erro) {
    alert('Erro ao conectar com o servidor.');
  }
}

// -------- Avaliação --------
function abrirAvaliacao(agendamentoId, clienteId, barbeiroId, clienteNome) {
  document.getElementById('avaliacao-agendamento-id').value = agendamentoId;
  document.getElementById('avaliacao-cliente-id').value = clienteId;
  document.getElementById('avaliacao-barbeiro-id').value = barbeiroId || '';
  document.getElementById('avaliacao-cliente-nome').textContent = `Cliente: ${clienteNome}`;
  document.getElementById('form-avaliacao').reset();
  document.getElementById('avaliacao-erro').textContent = '';
  document.getElementById('modal-avaliacao-fundo').classList.add('aberto');
}
// Mostra o campo de forma de pagamento só quando o status virar "Concluído"
document.getElementById('status').addEventListener('change', function () {
  const campoFormaPagamento = document.getElementById('campo-forma-pagamento');
  campoFormaPagamento.style.display = this.value === 'CONCLUIDO' ? 'block' : 'none';
});
document.getElementById('botao-cancelar-avaliacao').addEventListener('click', () => {
  document.getElementById('modal-avaliacao-fundo').classList.remove('aberto');
});

document.getElementById('form-avaliacao').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const erroEl = document.getElementById('avaliacao-erro');
  const botaoSalvar = document.getElementById('botao-salvar-avaliacao');
  erroEl.textContent = '';
  botaoSalvar.disabled = true;
  botaoSalvar.textContent = 'Salvando...';

  const barbeiroId = document.getElementById('avaliacao-barbeiro-id').value;

 const corpo = {
  cliente_id: Number(selectCliente.value),
  servico_id: Number(selectServico.value),
  barbeiro_id: selectBarbeiro.value
    ? Number(selectBarbeiro.value)
    : null,

  data_hora: `${data}T${hora}:00`,

  status: document.getElementById('status').value,

  observacoes: document
    .getElementById('observacoes')
    .value
    .trim(),

  forma_pagamento: document
    .getElementById('forma_pagamento')
    .value || null
};

  try {
    const resposta = await fetch('/api/marketing/avaliacoes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      erroEl.textContent = dados.erro || 'Erro ao salvar avaliação.';
      botaoSalvar.disabled = false;
      botaoSalvar.textContent = 'Salvar avaliação';
      return;
    }

    document.getElementById('modal-avaliacao-fundo').classList.remove('aberto');
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar avaliação';
  } catch (erro) {
    erroEl.textContent = 'Erro ao conectar com o servidor.';
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar avaliação';
  }
});
// Abre o WhatsApp com uma mensagem de confirmação já escrita,
// pronta pra só clicar em "Enviar"
function enviarWhatsapp(telefone, nomeCliente, nomeServico, dataHoraIso) {
  if (!telefone) {
    alert('Esse cliente não tem telefone cadastrado.');
    return;
  }

  const apenasNumeros = telefone.replace(/\D/g, ''); // remove tudo que não é número
  const data = new Date(dataHoraIso);
  const dataFormatada = data.toLocaleDateString('pt-BR');
  const horaFormatada = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  const mensagem = `Olá, ${nomeCliente}! Confirmando seu horário na Magnatas: ${nomeServico}, dia ${dataFormatada} às ${horaFormatada}. Te esperamos! 💈`;

  const link = `https://wa.me/55${apenasNumeros}?text=${encodeURIComponent(mensagem)}`;
  window.open(link, '_blank');
}

carregarAgendamentos();