const corpoTabela = document.getElementById('corpo-tabela-agenda');
const listaVazia = document.getElementById('lista-vazia');
const tabela = document.getElementById('tabela-agenda');

const modalFundo = document.getElementById('modal-fundo');
const modalTitulo = document.getElementById('modal-titulo');
const formAgendamento = document.getElementById('form-agendamento');
const modalErro = document.getElementById('modal-erro');
const botaoSalvar = document.getElementById('botao-salvar');
const selectCliente = document.getElementById('cliente_id');
// Elementos da busca inteligente de clientes
const inputBuscaCliente = document.getElementById('busca-cliente');
const resultadosBuscaCliente = document.getElementById('resultados-busca-cliente');
const selectServico = document.getElementById('servico_id');
const selectBarbeiro = document.getElementById('barbeiro_id');
let agendaDataReferencia = new Date();
let agendamentosCarregados = [];

// -------- Carregar clientes e serviços para os selects --------
// -------- Carregar serviços e barbeiros para os selects --------
async function carregarListasParaSelects() {
    try {
        const [respServicos, respFuncionarios] = await Promise.all([
            fetch('/api/servicos'),
            fetch('/api/funcionarios')
        ]);

        if (!respServicos.ok || !respFuncionarios.ok) {
            throw new Error('Erro ao carregar serviços ou funcionários.');
        }

        const dadosServicos = await respServicos.json();
        const dadosFuncionarios = await respFuncionarios.json();

        // Mantém o cliente selecionado vazio inicialmente.
        selectCliente.innerHTML = '<option value="">Escolha um cliente...</option>';

        // Carrega os serviços.
        selectServico.innerHTML = '<option value="">Selecione...</option>' +
            (dadosServicos.servicos || []).map(servico =>
                `<option value="${servico.id}">
                    ${escaparHtml(servico.nome)}
                    (${servico.duracao_minutos}min - ${formatarMoeda(servico.preco)})
                </option>`
            ).join('');

        // Carrega somente funcionários ativos que são barbeiros.
        const barbeiros = (dadosFuncionarios.funcionarios || [])
            .filter(funcionario =>
                funcionario.cargo === 'BARBEIRO' && funcionario.ativo
            );

        selectBarbeiro.innerHTML = '<option value="">Selecione...</option>' +
            barbeiros.map(barbeiro =>
                `<option value="${barbeiro.id}">
                    ${escaparHtml(barbeiro.nome)}
                </option>`
            ).join('');

    } catch (erro) {
        console.error('Erro ao carregar listas:', erro);
        throw erro;
    }
}

// -------- Buscar clientes por nome ou telefone --------
async function buscarClientes(termo) {
    try {
        resultadosBuscaCliente.innerHTML = '';

        if (!termo.trim()) {
            resultadosBuscaCliente.style.display = 'none';
            return;
        }

        const resposta = await fetch(
            `/api/clientes?busca=${encodeURIComponent(termo)}`
        );

        if (resposta.status === 401) {
            window.location.href = '/login/';
            return;
        }

        if (!resposta.ok) {
            throw new Error(`Erro HTTP: ${resposta.status}`);
        }

        const dados = await resposta.json();
        const clientes = dados.clientes || [];

        if (clientes.length === 0) {
            resultadosBuscaCliente.innerHTML = `
                <div class="resultado-cliente-vazio">
                    Nenhum cliente encontrado.
                </div>
            `;

            resultadosBuscaCliente.style.display = 'block';
            return;
        }

        resultadosBuscaCliente.innerHTML = clientes.map(cliente => `
            <button
                type="button"
                class="resultado-cliente"
                data-id="${cliente.id}"
            >
                <span class="resultado-cliente-nome">
                    ${escaparHtml(cliente.nome)}
                </span>

                <span class="resultado-cliente-telefone">
                    ${escaparHtml(cliente.telefone || 'Sem telefone cadastrado')}
                </span>
            </button>
        `).join('');

        resultadosBuscaCliente.style.display = 'block';

        // Adiciona o evento de seleção em cada resultado.
        resultadosBuscaCliente
            .querySelectorAll('.resultado-cliente')
            .forEach(botao => {

                botao.addEventListener('click', () => {
                    try {
                        const clienteSelecionado = clientes.find(
                            cliente => String(cliente.id) === botao.dataset.id
                        );

                        if (!clienteSelecionado) {
                            throw new Error('Cliente selecionado não encontrado.');
                        }

                        // Guarda o ID real do cliente no select interno.
                        selectCliente.innerHTML = `
                            <option value="${clienteSelecionado.id}">
                                ${escaparHtml(clienteSelecionado.nome)}
                            </option>
                        `;

                        selectCliente.value = clienteSelecionado.id;

                        // Exibe nome e telefone no campo de pesquisa.
                        inputBuscaCliente.value =
                            `${clienteSelecionado.nome} — ${clienteSelecionado.telefone || 'Sem telefone'}`;

                        // Fecha os resultados.
                        resultadosBuscaCliente.innerHTML = '';
                        resultadosBuscaCliente.style.display = 'none';

                    } catch (erro) {
                        console.error('Erro ao selecionar cliente:', erro);
                    }
                });
            });

    } catch (erro) {
        console.error('Erro ao buscar clientes:', erro);

        resultadosBuscaCliente.innerHTML = `
            <div class="resultado-cliente-vazio">
                Erro ao buscar clientes. Tente novamente.
            </div>
        `;

        resultadosBuscaCliente.style.display = 'block';
    }
}

// -------- Evento de digitação na busca de clientes --------
inputBuscaCliente.addEventListener('input', () => {
    try {
        // Ao modificar a pesquisa, exige uma nova seleção.
        selectCliente.innerHTML = '<option value="">Escolha um cliente...</option>';

        buscarClientes(inputBuscaCliente.value);

    } catch (erro) {
        console.error('Erro ao pesquisar cliente:', erro);
    }
});

// -------- Carregar agendamentos --------

async function carregarAgendamentos() {
  try {
    const resposta = await fetch('/api/agendamentos');

    if (resposta.status === 401) {
      window.location.href = '/login/';
      return;
    }

    if (!resposta.ok) {
      throw new Error(`Erro HTTP: ${resposta.status}`);
    }
const dados = await resposta.json();

agendamentosCarregados = dados.agendamentos || [];

renderizarAgendamentos(agendamentosCarregados);
      
  } catch (erro) {
    console.error('Erro ao carregar agendamentos:', erro);

    listaVazia.textContent = 'Erro ao carregar agenda.';
    listaVazia.style.display = 'block';
  }
}




/* =========================================================
   CALENDÁRIO — CONFIGURAÇÕES
========================================================= */

const AGENDA_HORA_INICIAL = 9;
const AGENDA_HORA_FINAL = 20;

const AGENDA_INTERVALO_MINUTOS = 30;
const AGENDA_ALTURA_INTERVALO = 60;


/* =========================================================
   CALENDÁRIO — UTILITÁRIOS DE DATA
========================================================= */

// Retorna a data no formato YYYY-MM-DD usando o horário local.
function obterDataLocal(data) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');

  return `${ano}-${mes}-${dia}`;
}


// Retorna o domingo da semana correspondente.
function obterInicioSemana(data) {
  const inicio = new Date(data);

  inicio.setHours(0, 0, 0, 0);
  inicio.setDate(inicio.getDate() - inicio.getDay());

  return inicio;
}


// Formata o nome do dia.
function obterNomeDia(data) {
  return data.toLocaleDateString('pt-BR', {
    weekday: 'short'
  }).replace('.', '');
}


// Formata o período da semana.
function formatarPeriodoSemana(inicio, fim) {
  const opcoes = {
    day: '2-digit',
    month: 'short'
  };

  const dataInicio = inicio.toLocaleDateString('pt-BR', opcoes);
  const dataFim = fim.toLocaleDateString('pt-BR', opcoes);

  return `${dataInicio} — ${dataFim}`;
}


/* =========================================================
   CALENDÁRIO — CRIAR CABEÇALHO
========================================================= */

function criarCabecalhoAgenda(inicioSemana) {
  const fragmento = document.createDocumentFragment();

  const celulaHorario = document.createElement('div');
  celulaHorario.className = 'agenda-cabecalho-horarios';
  celulaHorario.textContent = 'HORÁRIO';

  fragmento.appendChild(celulaHorario);

  const hoje = obterDataLocal(new Date());

  for (let i = 0; i < 7; i++) {
    const data = new Date(inicioSemana);

    data.setDate(inicioSemana.getDate() + i);

    const dataFormatada = obterDataLocal(data);

    const coluna = document.createElement('div');

    coluna.className = 'agenda-cabecalho-dia';

    if (dataFormatada === hoje) {
      coluna.classList.add('hoje');
    }

    coluna.innerHTML = `
      <span class="agenda-dia-nome">
        ${obterNomeDia(data)}
      </span>

      <span class="agenda-dia-numero">
        ${data.getDate()}
      </span>
    `;

    fragmento.appendChild(coluna);
  }

  return fragmento;
}


/* =========================================================
   CALENDÁRIO — CRIAR HORÁRIOS
========================================================= */

function criarColunaHorarios(horaFinal) {
  const coluna = document.createElement('div');

  coluna.className = 'agenda-coluna-horarios';

  for (
    let minutos = AGENDA_HORA_INICIAL * 60;
    minutos < horaFinal * 60;
    minutos += AGENDA_INTERVALO_MINUTOS
  ) {
    const hora = Math.floor(minutos / 60);
    const minuto = minutos % 60;

    const elemento = document.createElement('div');

    elemento.className = 'agenda-horario';

    elemento.textContent =
      `${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}`;

    coluna.appendChild(elemento);
  }

  return coluna;
}


/* =========================================================
   CALENDÁRIO — CRIAR COLUNAS DOS DIAS
========================================================= */

function criarColunasDias(inicioSemana, horaFinal) {
  const fragmento = document.createDocumentFragment();

  const quantidadeIntervalos =
    ((horaFinal - AGENDA_HORA_INICIAL) * 60) /
    AGENDA_INTERVALO_MINUTOS;

  for (let i = 0; i < 7; i++) {
    const data = new Date(inicioSemana);

    data.setDate(inicioSemana.getDate() + i);

    const coluna = document.createElement('div');

    coluna.className = 'agenda-coluna-dia';

    coluna.dataset.data = obterDataLocal(data);

    for (let j = 0; j < quantidadeIntervalos; j++) {
      const slot = document.createElement('div');

      slot.className = 'agenda-slot';

      if (j % 2 !== 0) {
        slot.classList.add('meia-hora');
      }

      coluna.appendChild(slot);
    }

    fragmento.appendChild(coluna);
  }

  return fragmento;
}


/* =========================================================
   CALENDÁRIO — MONTAR GRADE
========================================================= */

function montarEstruturaAgenda(inicioSemana, horaFinal = AGENDA_HORA_FINAL) {
  try {
    const grade = document.getElementById('agenda-grade');
    const periodo = document.getElementById('agenda-periodo');

    if (!grade || !periodo) {
      throw new Error('Elementos da agenda não encontrados no HTML.');
    }

    const fimSemana = new Date(inicioSemana);

    fimSemana.setDate(inicioSemana.getDate() + 6);

    grade.innerHTML = '';

    periodo.textContent = formatarPeriodoSemana(
      inicioSemana,
      fimSemana
    );

    grade.appendChild(criarCabecalhoAgenda(inicioSemana));

    grade.appendChild(criarColunaHorarios(horaFinal));

    grade.appendChild(criarColunasDias(inicioSemana, horaFinal));

  } catch (erro) {
    console.error('Erro ao montar estrutura da agenda:', erro);
  }
}



function renderizarAgendamentos(agendamentos) {
    try {
        const colunasDias = document.querySelectorAll(
            '#agenda-grade .agenda-coluna-dia'
        );

        if (colunasDias.length !== 7) {
            throw new Error(
                'A grade precisa ter exatamente 7 colunas de dias.'
            );
        }

        // Mapeia cada coluna pela sua data.
        const colunasPorData = new Map();

        colunasDias.forEach(coluna => {
            colunasPorData.set(coluna.dataset.data, coluna);

            // Remove somente os cards anteriores.
            coluna.querySelectorAll('.agenda-card').forEach(card => {
                card.remove();
            });
        });

        // Ignora agendamentos cancelados.
        const agendamentosAtivos = agendamentos.filter(agendamento =>
            agendamento.status !== 'CANCELADO'
        );

        // Organiza os atendimentos por dia.
        const agendamentosPorDia = new Map();

        agendamentosAtivos.forEach(agendamento => {
            const dataHora = new Date(agendamento.data_hora);

            if (Number.isNaN(dataHora.getTime())) {
                console.error(
                    'Data inválida no agendamento:',
                    agendamento
                );
                return;
            }

            const data = obterDataLocal(dataHora);

            // Só desenha os dias da semana atualmente exibida.
            if (!colunasPorData.has(data)) {
                return;
            }

            const duracao = Number(agendamento.duracao_minutos);

            if (!Number.isFinite(duracao) || duracao <= 0) {
                console.error(
                    'Duração inválida no agendamento:',
                    agendamento
                );
                return;
            }

            const inicio =
                dataHora.getHours() * 60 +
                dataHora.getMinutes();

            const fim = inicio + duracao;

            if (!agendamentosPorDia.has(data)) {
                agendamentosPorDia.set(data, []);
            }

            agendamentosPorDia.get(data).push({
                dados: agendamento,
                inicio,
                fim,
                duracao,
                faixa: 0
            });
        });

        // Desenha os cards de cada dia.
        agendamentosPorDia.forEach((eventos, data) => {
            const coluna = colunasPorData.get(data);

            eventos.sort((a, b) => a.inicio - b.inicio);

            /*
             * Separa os eventos em grupos de sobreposição.
             * Eventos que não acontecem simultaneamente
             * podem aproveitar a largura inteira da coluna.
             */

            const grupos = [];
            let grupoAtual = [];
            let maiorFim = -Infinity;

            eventos.forEach(evento => {
                if (grupoAtual.length === 0 || evento.inicio >= maiorFim) {
                    if (grupoAtual.length > 0) {
                        grupos.push(grupoAtual);
                    }

                    grupoAtual = [evento];
                    maiorFim = evento.fim;

                } else {
                    grupoAtual.push(evento);
                    maiorFim = Math.max(maiorFim, evento.fim);
                }
            });

            if (grupoAtual.length > 0) {
                grupos.push(grupoAtual);
            }

            // Calcula as faixas lado a lado.
            grupos.forEach(grupo => {
                const finaisDasFaixas = [];

                grupo.forEach(evento => {
                    let faixaDisponivel = finaisDasFaixas.findIndex(
                        fimFaixa => fimFaixa <= evento.inicio
                    );

                    if (faixaDisponivel === -1) {
                        faixaDisponivel = finaisDasFaixas.length;
                        finaisDasFaixas.push(evento.fim);

                    } else {
                        finaisDasFaixas[faixaDisponivel] = evento.fim;
                    }

                    evento.faixa = faixaDisponivel;
                });

                const quantidadeFaixas = finaisDasFaixas.length;

                // Cria os cards.
                grupo.forEach(evento => {
                    const agendamento = evento.dados;

                    const card = document.createElement('div');

                    card.className = `agenda-card ${agendamento.status || ''}`;

                    if (evento.duracao <= 30) {
                        card.classList.add('curto');
                    }

                    // Posição vertical: 2px por minuto desde 09:00.
                    const minutosDesdeAbertura = evento.inicio - 540;

                    card.style.top = `${minutosDesdeAbertura * 2}px`;

                    // Altura baseada na duração real.
                    card.style.height = `${evento.duracao * 2}px`;

                    // Distribuição horizontal dos simultâneos.
                    card.style.left =
                        `${(evento.faixa / quantidadeFaixas) * 100}%`;

                    card.style.width =
                        `calc(${100 / quantidadeFaixas}% - 4px)`;

                    const cliente = escaparHtml(
                        agendamento.cliente_nome || 'Cliente'
                    );

                    const servico = escaparHtml(
                        agendamento.servico_nome || 'Serviço não definido'
                    );

                    const barbeiro = escaparHtml(
                        agendamento.barbeiro_nome || 'Barbeiro não definido'
                    );

                    const status = escaparHtml(
                        formatarStatus(agendamento.status)
                    );

                    card.title =
                        `${cliente} | ${servico} | ${barbeiro} | ${status}`;

                    card.innerHTML = `
                        <div class="agenda-card-nome">
                            ${cliente}
                        </div>

                        <div class="agenda-card-servico">
                            ${servico}
                        </div>

                        <div class="agenda-card-barbeiro">
                            ${barbeiro}
                        </div>

                        <div class="agenda-card-status">
                            ${status}
                        </div>
                    `;

                    // Abre o modal de edição ao clicar no card.
card.addEventListener('click', () => {
    try {
        abrirEdicao(agendamento.id);
    } catch (erro) {
        console.error('Erro ao abrir edição do agendamento:', erro);
    }
});

// Permite acessar o card pelo teclado.
card.setAttribute('role', 'button');
card.setAttribute('tabindex', '0');

card.addEventListener('keydown', evento => {
    if (evento.key === 'Enter' || evento.key === ' ') {
        evento.preventDefault();
        abrirEdicao(agendamento.id);
    }
});

                    coluna.appendChild(card);
                });
            });
        });

        // Controla a mensagem de agenda vazia.
        const possuiAgendamentosNaSemana = agendamentosAtivos.some(
            agendamento => {
                const dataHora = new Date(agendamento.data_hora);

                if (Number.isNaN(dataHora.getTime())) {
                    return false;
                }

                return colunasPorData.has(obterDataLocal(dataHora));
            }
        );

        if (listaVazia) {
            listaVazia.style.display =
                possuiAgendamentosNaSemana ? 'none' : 'block';
        }

    } catch (erro) {
        console.error('Erro ao renderizar agendamentos:', erro);
    }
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



/* =========================================================
   CALENDÁRIO — ATUALIZAR VISUALIZAÇÃO
========================================================= */

function atualizarCalendario() {
  try {
    const inicioSemana = obterInicioSemana(agendaDataReferencia);

    montarEstruturaAgenda(inicioSemana, AGENDA_HORA_FINAL);

    renderizarAgendamentos(agendamentosCarregados);

  } catch (erro) {
    console.error('Erro ao atualizar calendário:', erro);
  }
}


/* =========================================================
   CALENDÁRIO — NAVEGAÇÃO
========================================================= */

document
  .getElementById('agenda-semana-anterior')
  .addEventListener('click', () => {
    try {
      agendaDataReferencia.setDate(
        agendaDataReferencia.getDate() - 7
      );

      atualizarCalendario();

    } catch (erro) {
      console.error('Erro ao voltar semana:', erro);
    }
  });


document
  .getElementById('agenda-proxima-semana')
  .addEventListener('click', () => {
    try {
      agendaDataReferencia.setDate(
        agendaDataReferencia.getDate() + 7
      );

      atualizarCalendario();

    } catch (erro) {
      console.error('Erro ao avançar semana:', erro);
    }
  });


document
  .getElementById('agenda-hoje')
  .addEventListener('click', () => {
    try {
      agendaDataReferencia = new Date();

      atualizarCalendario();

    } catch (erro) {
      console.error('Erro ao retornar para hoje:', erro);
    }
  });




// -------- Modal: novo --------
document.getElementById('botao-novo-agendamento').addEventListener('click', async () => {
  formAgendamento.reset();
  inputBuscaCliente.value = '';
  selectCliente.innerHTML = '<option value="">Escolha um cliente...</option>';
  resultadosBuscaCliente.innerHTML = '';
  resultadosBuscaCliente.style.display = 'none';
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

        if (resposta.status === 401) {
            window.location.href = '/login/';
            return;
        }

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(dados.erro || 'Erro ao carregar agendamento.');
        }

        const a = dados.agendamento;
        const dataHora = new Date(a.data_hora);

        if (Number.isNaN(dataHora.getTime())) {
            throw new Error('Data do agendamento inválida.');
        }

        // Busca os dados completos do cliente.
        const respostaCliente = await fetch(`/api/clientes/${a.cliente_id}`);

        if (respostaCliente.status === 401) {
            window.location.href = '/login/';
            return;
        }

        if (!respostaCliente.ok) {
            throw new Error('Não foi possível carregar os dados do cliente.');
        }

        const dadosCliente = await respostaCliente.json();
        const cliente = dadosCliente.cliente;

        if (!cliente) {
            throw new Error('Cliente não encontrado.');
        }

        // Preenche o select interno com o cliente atual.
        selectCliente.innerHTML = `
            <option value="${cliente.id}">
                ${escaparHtml(cliente.nome)}
            </option>
        `;

        selectCliente.value = cliente.id;

        // Preenche o campo visual de pesquisa.
        inputBuscaCliente.value =
            `${cliente.nome} — ${cliente.telefone || 'Sem telefone'}`;

        resultadosBuscaCliente.innerHTML = '';
        resultadosBuscaCliente.style.display = 'none';

        // Preenche os demais campos.
        document.getElementById('agendamento-id').value = a.id;
        selectServico.value = a.servico_id;
        selectBarbeiro.value = a.barbeiro_id || '';

        // Usa a data local para evitar mudança de dia por conversão UTC.
        document.getElementById('data').value = obterDataLocal(dataHora);

        document.getElementById('hora').value =
            dataHora.toTimeString().slice(0, 5);

        document.getElementById('status').value = a.status;
        document.getElementById('forma_pagamento').value = '';
        document.getElementById('observacoes').value = a.observacoes || '';

        modalTitulo.textContent = 'Editar agendamento';
        modalErro.textContent = '';
        modalFundo.classList.add('aberto');

    } catch (erro) {
        console.error('Erro ao abrir agendamento para edição:', erro);
        alert(erro.message || 'Erro ao carregar dados do agendamento.');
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
atualizarCalendario();
carregarAgendamentos();