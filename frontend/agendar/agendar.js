let etapaAtual = 1;
const dadosEscolhidos = {
  servico: null,
  barbeiro: null,
  data: null,
  hora: null
};

const botaoAvancar = document.getElementById('botao-avancar');
const botaoVoltar = document.getElementById('botao-voltar');

// -------- Carregar serviços (etapa 1) --------
async function carregarServicos() {
  const resposta = await fetch('/api/publico/servicos');
  const dados = await resposta.json();

  const container = document.getElementById('lista-servicos');
  container.innerHTML = (dados.servicos || []).map(s => `
    <div class="opcao-selecionavel" data-id="${s.id}" data-duracao="${s.duracao_minutos}" data-nome="${escaparHtml(s.nome)}" data-preco="${s.preco}" onclick="selecionarServico(this)">
      <span>${escaparHtml(s.nome)}</span>
      <span class="detalhe">${s.duracao_minutos}min · ${formatarMoeda(s.preco)}</span>
    </div>
  `).join('');
}

function selecionarServico(elemento) {
  document.querySelectorAll('#lista-servicos .opcao-selecionavel').forEach(el => el.classList.remove('selecionada'));
  elemento.classList.add('selecionada');

  dadosEscolhidos.servico = {
    id: elemento.dataset.id,
    duracao: Number(elemento.dataset.duracao),
    nome: elemento.dataset.nome,
    preco: elemento.dataset.preco
  };

  botaoAvancar.disabled = false;
}

// -------- Carregar barbeiros (etapa 2) --------
async function carregarBarbeiros() {
  const resposta = await fetch('/api/publico/barbeiros');
  const dados = await resposta.json();

  const container = document.getElementById('lista-barbeiros');
  container.innerHTML = (dados.barbeiros || []).map(b => `
    <div class="opcao-selecionavel" data-id="${b.id}" data-nome="${escaparHtml(b.nome)}" onclick="selecionarBarbeiro(this)">
      <span>${escaparHtml(b.nome)}</span>
    </div>
  `).join('');

  if ((dados.barbeiros || []).length === 0) {
    container.innerHTML = '<p style="color: var(--cor-texto-muted); font-size: 13px;">Nenhum barbeiro disponível no momento.</p>';
  }
}

function selecionarBarbeiro(elemento) {
  document.querySelectorAll('#lista-barbeiros .opcao-selecionavel').forEach(el => el.classList.remove('selecionada'));
  elemento.classList.add('selecionada');

  dadosEscolhidos.barbeiro = { id: elemento.dataset.id, nome: elemento.dataset.nome };
  botaoAvancar.disabled = false;
}

// -------- Etapa 3: data e horário --------
const inputData = document.getElementById('data-agendamento');

inputData.addEventListener('change', carregarHorarios);

function prepararEtapaData() {
  const hoje = new Date().toISOString().split('T')[0];
  inputData.min = hoje;
  if (!inputData.value) inputData.value = hoje;
  carregarHorarios();
}

async function carregarHorarios() {
  const container = document.getElementById('lista-horarios');
  container.innerHTML = '<p style="color: var(--cor-texto-muted); font-size: 13px;">Carregando horários...</p>';
  botaoAvancar.disabled = true;
  dadosEscolhidos.hora = null;

  const params = new URLSearchParams({
    barbeiro_id: dadosEscolhidos.barbeiro.id,
    data: inputData.value,
    duracao: dadosEscolhidos.servico.duracao
  });

  const resposta = await fetch(`/api/publico/horarios?${params}`);
  const dados = await resposta.json();

  if (!dados.horarios || dados.horarios.length === 0) {
    container.innerHTML = '<p style="color: var(--cor-texto-muted); font-size: 13px;">Nenhum horário disponível nesse dia.</p>';
    return;
  }

  container.innerHTML = dados.horarios.map(h => `
    <div class="opcao-selecionavel" data-hora="${h}" onclick="selecionarHorario(this)">${h}</div>
  `).join('');
}

function selecionarHorario(elemento) {
  document.querySelectorAll('#lista-horarios .opcao-selecionavel').forEach(el => el.classList.remove('selecionada'));
  elemento.classList.add('selecionada');
  dadosEscolhidos.hora = elemento.dataset.hora;
  dadosEscolhidos.data = inputData.value;
  botaoAvancar.disabled = false;
}

// -------- Etapa 4: resumo --------
function prepararEtapaConfirmacao() {
  const resumo = document.getElementById('resumo-agendamento');
  const [ano, mes, dia] = dadosEscolhidos.data.split('-');
  resumo.innerHTML = `
    <div><strong>Serviço:</strong> ${dadosEscolhidos.servico.nome} (${formatarMoeda(dadosEscolhidos.servico.preco)})</div>
    <div><strong>Barbeiro:</strong> ${dadosEscolhidos.barbeiro.nome}</div>
    <div><strong>Data:</strong> ${dia}/${mes}/${ano} às ${dadosEscolhidos.hora}</div>
  `;
  botaoAvancar.disabled = false;
  botaoAvancar.textContent = 'Confirmar agendamento';
}

// -------- Navegação entre etapas --------
function irParaEtapa(numero) {
  document.querySelectorAll('.etapa-conteudo').forEach(el => el.classList.remove('ativa'));
  document.getElementById(`etapa-${numero}`).classList.add('ativa');

  document.querySelectorAll('.etapa').forEach((el, indice) => {
    el.classList.remove('ativa', 'concluida');
    if (indice + 1 < numero) el.classList.add('concluida');
    if (indice + 1 === numero) el.classList.add('ativa');
  });

  etapaAtual = numero;
  botaoVoltar.style.visibility = numero === 1 ? 'hidden' : 'visible';
  botaoAvancar.textContent = numero === 4 ? 'Confirmar agendamento' : 'Avançar';
  botaoAvancar.disabled = true;

  if (numero === 1) botaoAvancar.disabled = !dadosEscolhidos.servico;
  if (numero === 2) botaoAvancar.disabled = !dadosEscolhidos.barbeiro;
  if (numero === 3) { prepararEtapaData(); }
  if (numero === 4) prepararEtapaConfirmacao();
}

botaoVoltar.addEventListener('click', () => {
  if (etapaAtual > 1) irParaEtapa(etapaAtual - 1);
});

botaoAvancar.addEventListener('click', async () => {
  if (etapaAtual < 4) {
    irParaEtapa(etapaAtual + 1);
    if (etapaAtual === 2) carregarBarbeiros();
  } else {
    await enviarAgendamento();
  }
});

// -------- Envio final --------
async function enviarAgendamento() {
  const nome = document.getElementById('nome-cliente').value.trim();
  const telefone = document.getElementById('telefone-cliente').value.trim();
  const mensagemErro = document.getElementById('mensagem-erro');

  mensagemErro.textContent = '';

  if (!nome || !telefone) {
    mensagemErro.textContent = 'Preencha seu nome e telefone.';
    return;
  }

  botaoAvancar.disabled = true;
  botaoAvancar.textContent = 'Agendando...';

  try {
    const resposta = await fetch('/api/publico/agendar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nome,
        telefone,
        servico_id: dadosEscolhidos.servico.id,
        barbeiro_id: dadosEscolhidos.barbeiro.id,
        data: dadosEscolhidos.data,
        hora: dadosEscolhidos.hora
      })
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      mensagemErro.textContent = dados.erro || 'Erro ao criar agendamento.';
      botaoAvancar.disabled = false;
      botaoAvancar.textContent = 'Confirmar agendamento';
      return;
    }

    mostrarSucesso();
  } catch (erro) {
    mensagemErro.textContent = 'Erro ao conectar com o servidor.';
    botaoAvancar.disabled = false;
    botaoAvancar.textContent = 'Confirmar agendamento';
  }
}

function mostrarSucesso() {
  document.querySelectorAll('.etapa-conteudo').forEach(el => el.classList.remove('ativa'));
  document.querySelector('.etapas').style.display = 'none';
  document.querySelector('.navegacao-etapas').style.display = 'none';

  const [ano, mes, dia] = dadosEscolhidos.data.split('-');
  document.getElementById('detalhes-sucesso').textContent =
    `${dadosEscolhidos.servico.nome} com ${dadosEscolhidos.barbeiro.nome}, dia ${dia}/${mes}/${ano} às ${dadosEscolhidos.hora}. Te esperamos!`;

  document.getElementById('tela-sucesso').classList.add('ativa');
}

function formatarMoeda(valor) {
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function escaparHtml(texto) {
  const div = document.createElement('div');
  div.textContent = texto;
  return div.innerHTML;
}

// Início
carregarServicos();