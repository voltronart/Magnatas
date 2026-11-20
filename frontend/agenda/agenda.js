




/* =========================================================
   MAGNATA'S — AGENDA
   Agendamentos, calendário, bloqueios, avaliações e atendimento

   Observações de integração:
   - O modal principal possui cinco telas internas.
   - Início e finalização usam os endpoints já existentes.
   - A finalização atual do backend recebe somente forma_pagamento
     e registra o serviço. Produtos permanecem desativados até que
     exista uma rota/estrutura de itens de atendimento no backend.
========================================================= */


/* =========================================================
   1. UTILITÁRIOS DE DOM E ELEMENTOS DO HTML
========================================================= */

const $ = id => document.getElementById(id);

function adicionarEvento(elemento, tipo, callback) {
    if (!elemento) {
        console.warn(`Elemento não encontrado para evento '${tipo}'.`);
        return;
    }

    elemento.addEventListener(tipo, callback);
}

// Modal principal
const modalFundo = $('modal-fundo');
const modalTitulo = $('modal-titulo');
const modalStatus = $('modal-status');

// Telas do modal principal
const telaVisualizacao = $('tela-visualizacao');
const telaEdicao = $('tela-edicao');
const telaAndamento = $('tela-andamento');
const telaFinalizacao = $('tela-finalizacao');
const telaConcluido = $('tela-concluido');

const telasModal = {
    visualizacao: telaVisualizacao,
    edicao: telaEdicao,
    andamento: telaAndamento,
    finalizacao: telaFinalizacao,
    concluido: telaConcluido
};

// Formulário de agendamento
const formAgendamento = $('form-agendamento');
const modalErro = $('modal-erro');
const botaoSalvar = $('botao-salvar');
const selectCliente = $('cliente_id');
const selectServico = $('servico_id');
const selectBarbeiro = $('barbeiro_id');
const inputBuscaCliente = $('busca-cliente');
const resultadosBuscaCliente = $('resultados-busca-cliente');
const campoFormaPagamento = $('campo-forma-pagamento');
const selectStatus = $('status');

// Detalhes do agendamento
const detalheCliente = $('detalhe-cliente');
const detalheServico = $('detalhe-servico');
const detalheBarbeiro = $('detalhe-barbeiro');
const detalheData = $('detalhe-data');
const detalheHorario = $('detalhe-horario');
const detalheObservacoes = $('detalhe-observacoes');

// Atendimento
const atendimentoId = $('atendimento-agendamento-id');
const atendimentoCliente = $('atendimento-cliente');
const atendimentoServico = $('atendimento-servico');
const atendimentoInicio = $('atendimento-inicio');
const atendimentoProdutos = $('atendimento-produtos');
const selectProduto = $('atendimento-produto');
const botaoAdicionarProduto = $('botao-adicionar-produto');
const atendimentoItens = $('atendimento-itens');
const atendimentoTotal = $('atendimento-total');
const atendimentoErro = $('atendimento-erro');

// Finalização
const finalizacaoResumo = $('finalizacao-resumo');
const finalizacaoTotal = $('finalizacao-total');
const selectFormaPagamentoAtendimento = $('atendimento-forma-pagamento');
const finalizacaoErro = $('finalizacao-erro');

// Bloqueios
const modalBloqueioFundo = $('modal-bloqueio-fundo');
const formBloqueio = $('form-bloqueio');
const selectBloqueioBarbeiro = $('bloqueio-barbeiro');
const bloqueioErro = $('bloqueio-erro');
const botaoSalvarBloqueio = $('botao-salvar-bloqueio');

// Avaliações
const formAvaliacao = $('form-avaliacao');
const modalAvaliacaoFundo = $('modal-avaliacao-fundo');

// Calendário
const gradeAgenda = $('agenda-grade');
const periodoAgenda = $('agenda-periodo');
const listaVazia = $('lista-vazia');


/* =========================================================
   2. ESTADO DA AGENDA
========================================================= */

let agendaDataReferencia = new Date();
let agendamentosCarregados = [];
let bloqueiosCarregados = [];
let barbeirosCarregados = [];
let agendamentoSelecionadoId = null;
let agendamentoAtual = null;


/* =========================================================
   3. CONFIGURAÇÕES DO CALENDÁRIO
========================================================= */

const AGENDA_HORA_INICIAL = 9;
const AGENDA_HORA_FINAL = 20;
const AGENDA_INTERVALO_MINUTOS = 30;
const AGENDA_ALTURA_INTERVALO = 60;

const AGENDA_PIXELS_POR_MINUTO =
    AGENDA_ALTURA_INTERVALO / AGENDA_INTERVALO_MINUTOS;


/* =========================================================
   4. FUNÇÕES UTILITÁRIAS
========================================================= */

function escaparHtml(texto) {
    const div = document.createElement('div');
    div.textContent = texto ?? '';
    return div.innerHTML;
}

function formatarMoeda(valor) {
    const numero = Number(valor);

    if (!Number.isFinite(numero)) {
        return 'R$ 0,00';
    }

    return numero.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });
}

function formatarDataHora(dataIso) {
    const data = new Date(dataIso);

    if (Number.isNaN(data.getTime())) {
        return 'Data inválida';
    }

    return data.toLocaleDateString('pt-BR') + ' às ' +
        data.toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit'
        });
}

function formatarStatus(status) {
    const nomes = {
        AGENDADO: 'Agendado',
        CONFIRMADO: 'Confirmado',
        CONCLUIDO: 'Concluído',
        CANCELADO: 'Cancelado',
        NAO_COMPARECEU: 'Não compareceu'
    };

    return nomes[status] || status || 'Não definido';
}

// O atendimento em andamento é um estado visual derivado da data real de início.
// Não gravamos nem inventamos um novo status no banco de dados.
function possuiInicioReal(agendamento) {
    return Boolean(
        agendamento && agendamento.data_hora_inicio_real
    );
}

function obterStatusVisual(agendamento) {
    if (
        possuiInicioReal(agendamento) &&
        !['CONCLUIDO', 'CANCELADO'].includes(agendamento.status)
    ) {
        return 'Em andamento';
    }

    return formatarStatus(agendamento?.status);
}

function obterDataLocal(data) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');

    return `${ano}-${mes}-${dia}`;
}

function obterInicioSemana(data) {
    const inicio = new Date(data);
    inicio.setHours(0, 0, 0, 0);
    inicio.setDate(inicio.getDate() - inicio.getDay());
    return inicio;
}

function obterNomeDia(data) {
    return data.toLocaleDateString('pt-BR', {
        weekday: 'short'
    }).replace('.', '');
}

function formatarPeriodoSemana(inicio, fim) {
    const opcoes = {
        day: '2-digit',
        month: 'short'
    };

    const dataInicio = inicio.toLocaleDateString('pt-BR', opcoes);
    const dataFim = fim.toLocaleDateString('pt-BR', opcoes);

    return `${dataInicio} — ${dataFim}`;
}

function obterAgendamentoDaResposta(dados) {
    // A API pode encapsular o registro em { agendamento }.
    // O fallback mantém compatibilidade caso o controller retorne o objeto direto.
    return dados?.agendamento || dados;
}

function abrirModalPrincipal() {
    if (!modalFundo) {
        throw new Error('Modal principal não encontrado no HTML.');
    }

    modalFundo.classList.add('aberto');
}

function fecharModalPrincipal() {
    if (modalFundo) {
        modalFundo.classList.remove('aberto');
    }
}

function mostrarTelaModal(nome, titulo, status = '') {
    try {
        const telaSelecionada = telasModal[nome];

        if (!telaSelecionada) {
            throw new Error(`Tela do modal não encontrada: ${nome}`);
        }

        Object.values(telasModal).forEach(tela => {
            if (tela) {
                tela.hidden = true;
            }
        });

        telaSelecionada.hidden = false;

        if (modalTitulo) {
            modalTitulo.textContent = titulo;
        }

        if (modalStatus) {
            modalStatus.textContent = status;
        }

    } catch (erro) {
        console.error('Erro ao trocar tela do modal:', erro);
    }
}


/* =========================================================
   5. COMUNICAÇÃO COM A API
========================================================= */

async function requisicaoApi(url, opcoes = {}) {
    let resposta;

    try {
        resposta = await fetch(url, opcoes);

    } catch (erro) {
        console.error('Falha de comunicação com a API:', erro);
        throw new Error('Não foi possível conectar ao servidor. Verifique sua conexão.');
    }

    if (resposta.status === 401) {
        window.location.href = '/login/';
        throw new Error('Sessão expirada.');
    }

    let dados = {};
    const textoResposta = await resposta.text();

    if (textoResposta) {
        try {
            dados = JSON.parse(textoResposta);
        } catch (erro) {
            console.error('Resposta da API não está em JSON válido:', erro);
            dados = {};
        }
    }

    if (!resposta.ok) {
        const erro = new Error(
            dados.erro || dados.mensagem || `Erro na requisição: ${resposta.status}`
        );

        erro.status = resposta.status;
        erro.dados = dados;
        throw erro;
    }

    return dados;
}


/* =========================================================
   6. CARREGAR SERVIÇOS E BARBEIROS
========================================================= */

async function carregarListasParaSelects() {
    try {
        const [dadosServicos, dadosFuncionarios] = await Promise.all([
            requisicaoApi('/api/servicos'),
            requisicaoApi('/api/funcionarios')
        ]);

        const servicos = dadosServicos.servicos || [];
        const funcionarios = dadosFuncionarios.funcionarios || [];

        barbeirosCarregados = funcionarios.filter(funcionario =>
            funcionario.cargo === 'BARBEIRO' && funcionario.ativo
        );

        if (selectServico) {
            selectServico.innerHTML =
                '<option value="">Selecione...</option>' +
                servicos.map(servico => `
                    <option value="${servico.id}">
                        ${escaparHtml(servico.nome)}
                        (${servico.duracao_minutos}min - ${formatarMoeda(servico.preco)})
                    </option>
                `).join('');
        }

        if (selectBarbeiro) {
            selectBarbeiro.innerHTML =
                '<option value="">Selecione...</option>' +
                barbeirosCarregados.map(barbeiro => `
                    <option value="${barbeiro.id}">
                        ${escaparHtml(barbeiro.nome)}
                    </option>
                `).join('');
        }

        if (selectBloqueioBarbeiro) {
            selectBloqueioBarbeiro.innerHTML =
                '<option value="">Selecione...</option>' +
                barbeirosCarregados.map(barbeiro => `
                    <option value="${barbeiro.id}">
                        ${escaparHtml(barbeiro.nome)}
                    </option>
                `).join('');
        }

    } catch (erro) {
        console.error('Erro ao carregar listas:', erro);
        throw erro;
    }
}


/* =========================================================
   7. BUSCA E SELEÇÃO DE CLIENTES
========================================================= */

async function buscarClientes(termo) {
    try {
        if (!resultadosBuscaCliente) {
            throw new Error('Lista de resultados de clientes não encontrada.');
        }

        resultadosBuscaCliente.innerHTML = '';

        if (!termo.trim()) {
            resultadosBuscaCliente.style.display = 'none';
            return;
        }

        const dados = await requisicaoApi(
            `/api/clientes?busca=${encodeURIComponent(termo)}`
        );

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

        resultadosBuscaCliente
            .querySelectorAll('.resultado-cliente')
            .forEach(botao => {
                botao.addEventListener('click', () => {
                    try {
                        const cliente = clientes.find(
                            item => String(item.id) === botao.dataset.id
                        );

                        if (!cliente) {
                            throw new Error('Cliente não encontrado.');
                        }

                        if (!selectCliente || !inputBuscaCliente) {
                            throw new Error('Campos de seleção de cliente não encontrados.');
                        }

                        selectCliente.innerHTML = `
                            <option value="${cliente.id}">
                                ${escaparHtml(cliente.nome)}
                            </option>
                        `;
                        selectCliente.value = cliente.id;

                        inputBuscaCliente.value =
                            `${cliente.nome} — ${cliente.telefone || 'Sem telefone'}`;

                        resultadosBuscaCliente.innerHTML = '';
                        resultadosBuscaCliente.style.display = 'none';

                    } catch (erro) {
                        console.error('Erro ao selecionar cliente:', erro);
                    }
                });
            });

    } catch (erro) {
        console.error('Erro ao buscar clientes:', erro);

        if (resultadosBuscaCliente) {
            resultadosBuscaCliente.innerHTML = `
                <div class="resultado-cliente-vazio">
                    ${escaparHtml(erro.message || 'Erro ao buscar clientes.')}
                </div>
            `;
            resultadosBuscaCliente.style.display = 'block';
        }
    }
}

adicionarEvento(inputBuscaCliente, 'input', () => {
    try {
        if (selectCliente) {
            selectCliente.innerHTML =
                '<option value="">Escolha um cliente...</option>';
        }

        buscarClientes(inputBuscaCliente.value);

    } catch (erro) {
        console.error('Erro na pesquisa de clientes:', erro);
    }
});


/* =========================================================
   8. CARREGAR AGENDAMENTOS E BLOQUEIOS
========================================================= */

async function carregarAgendamentos() {
    try {
        const dados = await requisicaoApi('/api/agendamentos');
        agendamentosCarregados = dados.agendamentos || [];
        atualizarCalendario();

    } catch (erro) {
        console.error('Erro ao carregar agendamentos:', erro);

        if (erro.message !== 'Sessão expirada.' && listaVazia) {
            listaVazia.textContent = 'Erro ao carregar agenda.';
            listaVazia.style.display = 'block';
        }
    }
}

async function carregarBloqueios() {
    try {
        const dados = await requisicaoApi('/api/bloqueios-agenda');
        bloqueiosCarregados = dados.bloqueios || [];
        atualizarCalendario();

    } catch (erro) {
        console.error('Erro ao carregar bloqueios:', erro);

        if (erro.message !== 'Sessão expirada.') {
            console.error('Não foi possível atualizar os bloqueios da agenda.');
        }
    }
}


/* =========================================================
   9. CALENDÁRIO — CABEÇALHO E COLUNAS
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

        const coluna = document.createElement('div');
        coluna.className = 'agenda-cabecalho-dia';

        if (obterDataLocal(data) === hoje) {
            coluna.classList.add('hoje');
        }

        coluna.innerHTML = `
            <span class="agenda-dia-nome">${obterNomeDia(data)}</span>
            <span class="agenda-dia-numero">${data.getDate()}</span>
        `;

        fragmento.appendChild(coluna);
    }

    return fragmento;
}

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

function montarEstruturaAgenda(inicioSemana) {
    try {
        if (!gradeAgenda || !periodoAgenda) {
            throw new Error('Elementos da agenda não encontrados no HTML.');
        }

        const fimSemana = new Date(inicioSemana);
        fimSemana.setDate(inicioSemana.getDate() + 6);

        gradeAgenda.innerHTML = '';
        periodoAgenda.textContent = formatarPeriodoSemana(inicioSemana, fimSemana);
        gradeAgenda.appendChild(criarCabecalhoAgenda(inicioSemana));
        gradeAgenda.appendChild(criarColunaHorarios(AGENDA_HORA_FINAL));
        gradeAgenda.appendChild(criarColunasDias(inicioSemana, AGENDA_HORA_FINAL));

    } catch (erro) {
        console.error('Erro ao montar calendário:', erro);
    }
}


/* =========================================================
   10. CALENDÁRIO — ORGANIZAÇÃO E SOBREPOSIÇÃO
========================================================= */

function organizarAgendamentosPorDia(colunasPorData) {
    const agendamentosPorDia = new Map();

    const agendamentosAtivos = agendamentosCarregados.filter(
        agendamento => agendamento.status !== 'CANCELADO'
    );

    agendamentosAtivos.forEach(agendamento => {
        try {
            const dataHora = new Date(agendamento.data_hora);

            if (Number.isNaN(dataHora.getTime())) {
                throw new Error('Data inválida.');
            }

            const data = obterDataLocal(dataHora);

            if (!colunasPorData.has(data)) {
                return;
            }

            const duracao = Number(agendamento.duracao_minutos);

            if (!Number.isFinite(duracao) || duracao <= 0) {
                throw new Error('Duração inválida.');
            }

            const inicio = dataHora.getHours() * 60 + dataHora.getMinutes();
            const fim = inicio + duracao;
            const abertura = AGENDA_HORA_INICIAL * 60;
            const fechamento = AGENDA_HORA_FINAL * 60;

            if (fim <= abertura || inicio >= fechamento) {
                return;
            }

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

        } catch (erro) {
            console.error('Erro ao organizar agendamento:', erro, agendamento);
        }
    });

    return agendamentosPorDia;
}

function calcularFaixas(eventos) {
    const grupos = [];
    let grupoAtual = [];
    let maiorFim = -Infinity;

    eventos.sort((a, b) => a.inicio - b.inicio);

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

    grupos.forEach(grupo => {
        const finaisDasFaixas = [];

        grupo.forEach(evento => {
            let faixa = finaisDasFaixas.findIndex(
                fim => fim <= evento.inicio
            );

            if (faixa === -1) {
                faixa = finaisDasFaixas.length;
                finaisDasFaixas.push(evento.fim);
            } else {
                finaisDasFaixas[faixa] = evento.fim;
            }

            evento.faixa = faixa;
        });

        grupo.forEach(evento => {
            evento.quantidadeFaixas = finaisDasFaixas.length;
        });
    });

    return grupos;
}


/* =========================================================
   11. CALENDÁRIO — CARDS DE AGENDAMENTO
========================================================= */

function criarCardAgendamento(evento) {
    const agendamento = evento.dados;
    const card = document.createElement('div');

    card.className = `agenda-card ${agendamento.status || ''}`;

    if (evento.duracao <= 30) {
        card.classList.add('curto');
    }

    if (possuiInicioReal(agendamento)) {
        card.classList.add('em-andamento');
    }

    const abertura = AGENDA_HORA_INICIAL * 60;
    const fechamento = AGENDA_HORA_FINAL * 60;
    const inicioVisivel = Math.max(evento.inicio, abertura);
    const fimVisivel = Math.min(evento.fim, fechamento);

    card.style.top =
        `${(inicioVisivel - abertura) * AGENDA_PIXELS_POR_MINUTO}px`;

    card.style.height =
        `${(fimVisivel - inicioVisivel) * AGENDA_PIXELS_POR_MINUTO}px`;

    card.style.left =
        `${(evento.faixa / evento.quantidadeFaixas) * 100}%`;

    card.style.width =
        `calc(${100 / evento.quantidadeFaixas}% - 4px)`;

    const cliente = escaparHtml(agendamento.cliente_nome || 'Cliente');
    const servico = escaparHtml(agendamento.servico_nome || 'Serviço não definido');
    const barbeiro = escaparHtml(agendamento.barbeiro_nome || 'Barbeiro não definido');
    const status = escaparHtml(obterStatusVisual(agendamento));

    card.title = `${cliente} | ${servico} | ${barbeiro} | ${status}`;

    card.innerHTML = `
        <div class="agenda-card-nome">${cliente}</div>
        <div class="agenda-card-servico">${servico}</div>
        <div class="agenda-card-barbeiro">${barbeiro}</div>
        <div class="agenda-card-status">${status}</div>
    `;

    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');

    card.addEventListener('click', () => {
        abrirVisualizacao(agendamento.id);
    });

    card.addEventListener('keydown', eventoTeclado => {
        if (
            eventoTeclado.key === 'Enter' ||
            eventoTeclado.key === ' '
        ) {
            eventoTeclado.preventDefault();
            abrirVisualizacao(agendamento.id);
        }
    });

    return card;
}

function renderizarAgendamentos(colunasPorData) {
    try {
        const agendamentosPorDia =
            organizarAgendamentosPorDia(colunasPorData);

        agendamentosPorDia.forEach((eventos, data) => {
            const coluna = colunasPorData.get(data);
            const grupos = calcularFaixas(eventos);

            grupos.forEach(grupo => {
                grupo.forEach(evento => {
                    coluna.appendChild(criarCardAgendamento(evento));
                });
            });
        });

    } catch (erro) {
        console.error('Erro ao renderizar agendamentos:', erro);
    }
}


/* =========================================================
   12. CALENDÁRIO — BLOQUEIOS
========================================================= */

function renderizarBloqueios(colunasPorData) {
    try {
        bloqueiosCarregados.forEach(bloqueio => {
            try {
                if (bloqueio.ativo === false) {
                    return;
                }

                const inicio = new Date(bloqueio.inicio);
                const fim = new Date(bloqueio.fim);

                if (
                    Number.isNaN(inicio.getTime()) ||
                    Number.isNaN(fim.getTime())
                ) {
                    throw new Error('Data do bloqueio inválida.');
                }

                const dataInicio = obterDataLocal(inicio);
                const dataFim = obterDataLocal(fim);

                // Esta versão representa bloqueios que começam e terminam no mesmo dia.
                if (dataInicio !== dataFim) {
                    console.error(
                        'Bloqueio atravessando dias não pode ser renderizado nesta versão:',
                        bloqueio
                    );
                    return;
                }

                const coluna = colunasPorData.get(dataInicio);

                if (!coluna) {
                    return;
                }

                const abertura = AGENDA_HORA_INICIAL * 60;
                const fechamento = AGENDA_HORA_FINAL * 60;
                const inicioMinutos = inicio.getHours() * 60 + inicio.getMinutes();
                const fimMinutos = fim.getHours() * 60 + fim.getMinutes();
                const inicioVisivel = Math.max(inicioMinutos, abertura);
                const fimVisivel = Math.min(fimMinutos, fechamento);

                if (fimVisivel <= inicioVisivel) {
                    return;
                }

                const bloco = document.createElement('div');
                bloco.className = 'agenda-bloqueio';

                bloco.style.top =
                    `${(inicioVisivel - abertura) * AGENDA_PIXELS_POR_MINUTO}px`;

                bloco.style.height =
                    `${(fimVisivel - inicioVisivel) * AGENDA_PIXELS_POR_MINUTO}px`;

                const barbeiro = escaparHtml(
                    bloqueio.barbeiro_nome || 'Barbeiro'
                );

                const horaInicio = inicio.toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit'
                });

                const horaFim = fim.toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit'
                });

                bloco.innerHTML = `
                    <strong>HORÁRIO BLOQUEADO</strong>
                    <span>${barbeiro}</span>
                    <span>${horaInicio} — ${horaFim}</span>
                    <small>Clique para desativar</small>
                `;

                bloco.title =
                    `Bloqueio de ${barbeiro}: ${horaInicio} às ${horaFim}`;

                bloco.addEventListener('click', () => {
                    desativarBloqueio(bloqueio.id);
                });

                coluna.appendChild(bloco);

            } catch (erro) {
                console.error('Erro ao renderizar bloqueio:', erro, bloqueio);
            }
        });

    } catch (erro) {
        console.error('Erro ao renderizar bloqueios:', erro);
    }
}

function atualizarMensagemAgendaVazia() {
    if (!listaVazia) {
        return;
    }

    const possuiAgendamentos = agendamentosCarregados.some(
        agendamento => agendamento.status !== 'CANCELADO'
    );

    const possuiBloqueios = bloqueiosCarregados.some(
        bloqueio => bloqueio.ativo !== false
    );

    if (possuiAgendamentos || possuiBloqueios) {
        listaVazia.style.display = 'none';
        return;
    }

    listaVazia.textContent = 'Nenhum agendamento nesta semana.';
    listaVazia.style.display = 'block';
}

function atualizarCalendario() {
    try {
        const inicioSemana = obterInicioSemana(agendaDataReferencia);
        montarEstruturaAgenda(inicioSemana);

        const colunas = document.querySelectorAll(
            '#agenda-grade .agenda-coluna-dia'
        );

        if (colunas.length !== 7) {
            throw new Error('A grade não possui as sete colunas esperadas.');
        }

        const colunasPorData = new Map();

        colunas.forEach(coluna => {
            colunasPorData.set(coluna.dataset.data, coluna);
        });

        renderizarBloqueios(colunasPorData);
        renderizarAgendamentos(colunasPorData);
        atualizarMensagemAgendaVazia();

    } catch (erro) {
        console.error('Erro ao atualizar calendário:', erro);
    }
}


/* =========================================================
   13. NAVEGAÇÃO SEMANAL
========================================================= */

adicionarEvento($('agenda-semana-anterior'), 'click', () => {
    try {
        agendaDataReferencia.setDate(agendaDataReferencia.getDate() - 7);
        atualizarCalendario();
    } catch (erro) {
        console.error('Erro ao voltar semana:', erro);
    }
});

adicionarEvento($('agenda-proxima-semana'), 'click', () => {
    try {
        agendaDataReferencia.setDate(agendaDataReferencia.getDate() + 7);
        atualizarCalendario();
    } catch (erro) {
        console.error('Erro ao avançar semana:', erro);
    }
});

adicionarEvento($('agenda-hoje'), 'click', () => {
    try {
        agendaDataReferencia = new Date();
        atualizarCalendario();
    } catch (erro) {
        console.error('Erro ao retornar para hoje:', erro);
    }
});


/* =========================================================
   14. VISUALIZAÇÃO DO AGENDAMENTO
========================================================= */

function preencherDetalhesAgendamento(agendamento) {
    if (!agendamento) {
        throw new Error('Agendamento não encontrado.');
    }

    const dataHora = new Date(agendamento.data_hora);

    if (Number.isNaN(dataHora.getTime())) {
        throw new Error('Data do agendamento inválida.');
    }

    if (detalheCliente) {
        detalheCliente.textContent = agendamento.cliente_nome || 'Não informado';
    }

    if (detalheServico) {
        detalheServico.textContent = agendamento.servico_nome || 'Não informado';
    }

    if (detalheBarbeiro) {
        detalheBarbeiro.textContent = agendamento.barbeiro_nome || 'Não informado';
    }

    if (detalheData) {
        detalheData.textContent = dataHora.toLocaleDateString('pt-BR');
    }

    if (detalheHorario) {
        detalheHorario.textContent = dataHora.toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    if (detalheObservacoes) {
        detalheObservacoes.textContent =
            agendamento.observacoes || 'Nenhuma observação';
    }

    const iniciado = possuiInicioReal(agendamento);
    const encerrado = ['CONCLUIDO', 'CANCELADO'].includes(agendamento.status);
    const podeIniciar = ['AGENDADO', 'CONFIRMADO'].includes(agendamento.status);

    const botaoIniciar = $('botao-iniciar-atendimento');
    const botaoEditar = $('botao-abrir-edicao');
    const botaoReagendar = $('botao-reagendar');
    const botaoCancelar = $('botao-cancelar-agendamento');

    if (botaoIniciar) {
        botaoIniciar.hidden = encerrado || (!podeIniciar && !iniciado);
        botaoIniciar.textContent = iniciado
            ? 'Continuar atendimento'
            : 'Iniciar atendimento';
    }

    if (botaoEditar) {
        botaoEditar.hidden = encerrado;
    }

    if (botaoReagendar) {
        botaoReagendar.hidden = encerrado;
    }

    if (botaoCancelar) {
        botaoCancelar.hidden = encerrado;
    }
}

async function abrirVisualizacao(id) {
    try {
        agendamentoSelecionadoId = id;

        const dados = await requisicaoApi(`/api/agendamentos/${id}`);
        const agendamento = obterAgendamentoDaResposta(dados);

        if (!agendamento || !agendamento.id) {
            throw new Error('A API não retornou um agendamento válido.');
        }

        agendamentoAtual = agendamento;
        preencherDetalhesAgendamento(agendamento);

        mostrarTelaModal(
            'visualizacao',
            'Detalhes do agendamento',
            obterStatusVisual(agendamento)
        );

        abrirModalPrincipal();

    } catch (erro) {
        console.error('Erro ao abrir visualização do agendamento:', erro);

        if (erro.message !== 'Sessão expirada.') {
            alert(erro.message || 'Não foi possível carregar os detalhes do agendamento.');
        }
    }
}


/* =========================================================
   15. CRIAR NOVO AGENDAMENTO
========================================================= */

adicionarEvento($('botao-novo-agendamento'), 'click', async () => {
    try {
        if (!formAgendamento) {
            throw new Error('Formulário de agendamento não encontrado.');
        }

        formAgendamento.reset();
        agendamentoSelecionadoId = null;
        agendamentoAtual = null;

        if (inputBuscaCliente) {
            inputBuscaCliente.value = '';
        }

        if (selectCliente) {
            selectCliente.innerHTML =
                '<option value="">Escolha um cliente...</option>';
        }

        if (resultadosBuscaCliente) {
            resultadosBuscaCliente.innerHTML = '';
            resultadosBuscaCliente.style.display = 'none';
        }

        const campoId = $('agendamento-id');
        if (campoId) {
            campoId.value = '';
        }

        if (modalErro) {
            modalErro.textContent = '';
        }

        if (campoFormaPagamento) {
            campoFormaPagamento.style.display = 'none';
        }

        await carregarListasParaSelects();

        mostrarTelaModal('edicao', 'Novo agendamento');
        abrirModalPrincipal();

    } catch (erro) {
        console.error('Erro ao abrir novo agendamento:', erro);

        if (erro.message !== 'Sessão expirada.') {
            alert('Não foi possível carregar os dados do agendamento.');
        }
    }
});


/* =========================================================
   16. EDIÇÃO E REAGENDAMENTO
========================================================= */

async function abrirEdicao(id, focarDataHora = false) {
    try {
        await carregarListasParaSelects();

        const dados = await requisicaoApi(`/api/agendamentos/${id}`);
        const agendamento = obterAgendamentoDaResposta(dados);

        if (!agendamento || !agendamento.id) {
            throw new Error('Agendamento não encontrado.');
        }

        if (['CONCLUIDO', 'CANCELADO'].includes(agendamento.status)) {
            throw new Error('Agendamentos concluídos ou cancelados não podem ser editados.');
        }

        const dataHora = new Date(agendamento.data_hora);

        if (Number.isNaN(dataHora.getTime())) {
            throw new Error('Data do agendamento inválida.');
        }

        const dadosCliente = await requisicaoApi(
            `/api/clientes/${agendamento.cliente_id}`
        );

        const cliente = dadosCliente.cliente;

        if (!cliente) {
            throw new Error('Cliente não encontrado.');
        }

        if (!selectCliente || !selectServico || !selectBarbeiro) {
            throw new Error('Os campos do formulário de agendamento não foram encontrados.');
        }

        selectCliente.innerHTML = `
            <option value="${cliente.id}">
                ${escaparHtml(cliente.nome)}
            </option>
        `;
        selectCliente.value = cliente.id;

        if (inputBuscaCliente) {
            inputBuscaCliente.value =
                `${cliente.nome} — ${cliente.telefone || 'Sem telefone'}`;
        }

        if (resultadosBuscaCliente) {
            resultadosBuscaCliente.innerHTML = '';
            resultadosBuscaCliente.style.display = 'none';
        }

        const campoId = $('agendamento-id');
        if (campoId) {
            campoId.value = agendamento.id;
        }

        selectServico.value = agendamento.servico_id;
        selectBarbeiro.value = agendamento.barbeiro_id || '';

        $('data').value = obterDataLocal(dataHora);
        $('hora').value = dataHora.toTimeString().slice(0, 5);

        if (selectStatus) {
            selectStatus.value = agendamento.status;
        }

        const selectFormaPagamentoEdicao = $('forma_pagamento');
        if (selectFormaPagamentoEdicao) {
            selectFormaPagamentoEdicao.value = agendamento.forma_pagamento || '';
        }

        const campoObservacoes = $('observacoes');
        if (campoObservacoes) {
            campoObservacoes.value = agendamento.observacoes || '';
        }

        if (campoFormaPagamento) {
            campoFormaPagamento.style.display =
                agendamento.status === 'CONCLUIDO' ? 'block' : 'none';
        }

        agendamentoSelecionadoId = agendamento.id;
        agendamentoAtual = agendamento;

        if (modalErro) {
            modalErro.textContent = '';
        }

        mostrarTelaModal('edicao', 'Editar agendamento', formatarStatus(agendamento.status));
        abrirModalPrincipal();

        if (focarDataHora) {
            $('data')?.focus();
        }

    } catch (erro) {
        console.error('Erro ao abrir agendamento para edição:', erro);

        if (erro.message !== 'Sessão expirada.') {
            alert(erro.message || 'Erro ao carregar agendamento.');
        }
    }
}

adicionarEvento($('botao-abrir-edicao'), 'click', () => {
    try {
        if (!agendamentoSelecionadoId) {
            throw new Error('Nenhum agendamento foi selecionado.');
        }

        abrirEdicao(agendamentoSelecionadoId);

    } catch (erro) {
        console.error('Erro ao abrir edição:', erro);
        alert(erro.message || 'Não foi possível abrir a edição.');
    }
});

// Reagendamento direto: abre o mesmo formulário já preenchido e posiciona no campo de data.
adicionarEvento($('botao-reagendar'), 'click', () => {
    try {
        if (!agendamentoSelecionadoId) {
            throw new Error('Nenhum agendamento foi selecionado.');
        }

        abrirEdicao(agendamentoSelecionadoId, true);

    } catch (erro) {
        console.error('Erro ao abrir reagendamento:', erro);
        alert(erro.message || 'Não foi possível abrir o reagendamento.');
    }
});


/* =========================================================
   17. FECHAR MODAL PRINCIPAL E TELAS
========================================================= */

adicionarEvento($('botao-fechar-detalhes'), 'click', fecharModalPrincipal);
adicionarEvento($('botao-cancelar'), 'click', fecharModalPrincipal);
adicionarEvento($('botao-fechar-atendimento'), 'click', fecharModalPrincipal);
adicionarEvento($('botao-fechar-concluido'), 'click', async () => {
    fecharModalPrincipal();
    await carregarAgendamentos();
});


/* =========================================================
   18. CANCELAR AGENDAMENTO — FLUXO EXCLUSIVO DELETE
========================================================= */

async function excluirAgendamento(id, pedirConfirmacao = true) {
    if (!id) {
        throw new Error('ID do agendamento não informado.');
    }

    if (
        pedirConfirmacao &&
        !confirm('Tem certeza que deseja cancelar este agendamento?')
    ) {
        return false;
    }

    await requisicaoApi(`/api/agendamentos/${id}`, {
        method: 'DELETE'
    });

    return true;
}

adicionarEvento($('botao-cancelar-agendamento'), 'click', async () => {
    try {
        if (!agendamentoSelecionadoId) {
            throw new Error('Nenhum agendamento foi selecionado.');
        }

        const cancelado = await excluirAgendamento(agendamentoSelecionadoId);

        if (!cancelado) {
            return;
        }

        fecharModalPrincipal();
        agendamentoSelecionadoId = null;
        agendamentoAtual = null;
        await carregarAgendamentos();

    } catch (erro) {
        console.error('Erro ao cancelar agendamento:', erro);

        if (erro.message !== 'Sessão expirada.') {
            alert(erro.message || 'Não foi possível cancelar o agendamento.');
        }
    }
});


/* =========================================================
   19. SALVAR AGENDAMENTO
========================================================= */

adicionarEvento(formAgendamento, 'submit', async evento => {
    evento.preventDefault();

    if (modalErro) {
        modalErro.textContent = '';
    }

    const id = $('agendamento-id')?.value;
    const status = selectStatus?.value;

    try {
        if (botaoSalvar) {
            botaoSalvar.disabled = true;
            botaoSalvar.textContent = 'Salvando...';
        }

        // Cancelamento continua usando o endpoint DELETE exclusivo.
        if (status === 'CANCELADO') {
            if (!id) {
                if (modalErro) {
                    modalErro.textContent =
                        'Não é possível criar um agendamento cancelado.';
                }
                return;
            }

            const cancelado = await excluirAgendamento(id);

            if (!cancelado) {
                return;
            }

            fecharModalPrincipal();
            await carregarAgendamentos();
            return;
        }

        // Conclusão continua proibida pelo formulário comum.
        if (status === 'CONCLUIDO') {
            if (modalErro) {
                modalErro.textContent =
                    'Para concluir, utilize o fluxo de finalização do atendimento.';
            }
            return;
        }

        const data = $('data')?.value;
        const hora = $('hora')?.value;
        const clienteId = Number(selectCliente?.value);
        const servicoId = Number(selectServico?.value);

        if (!clienteId || !servicoId || !data || !hora || !status) {
            if (modalErro) {
                modalErro.textContent =
                    'Preencha todos os campos obrigatórios.';
            }
            return;
        }

        const corpo = {
            cliente_id: clienteId,
            servico_id: servicoId,
            barbeiro_id: selectBarbeiro?.value
                ? Number(selectBarbeiro.value)
                : null,
            data_hora: `${data}T${hora}:00`,
            status,
            observacoes: $('observacoes')?.value.trim() || ''
        };

        await requisicaoApi(
            id ? `/api/agendamentos/${id}` : '/api/agendamentos',
            {
                method: id ? 'PATCH' : 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(corpo)
            }
        );

        fecharModalPrincipal();
        agendamentoSelecionadoId = null;
        agendamentoAtual = null;
        await carregarAgendamentos();

    } catch (erro) {
        console.error('Erro ao salvar agendamento:', erro);

        if (modalErro) {
            modalErro.textContent =
                erro.message || 'Erro ao salvar agendamento.';
        }

    } finally {
        if (botaoSalvar) {
            botaoSalvar.disabled = false;
            botaoSalvar.textContent = 'Salvar';
        }
    }
});


/* =========================================================
   20. INICIAR E RETOMAR ATENDIMENTO
========================================================= */

function preencherTelaAndamento(agendamento) {
    if (!agendamento) {
        throw new Error('Não há dados do agendamento para abrir o atendimento.');
    }

    agendamentoAtual = agendamento;
    agendamentoSelecionadoId = agendamento.id;

    if (atendimentoId) {
        atendimentoId.value = agendamento.id;
    }

    if (atendimentoCliente) {
        atendimentoCliente.textContent = agendamento.cliente_nome || 'Não informado';
    }

    if (atendimentoServico) {
        atendimentoServico.textContent = agendamento.servico_nome || 'Não informado';
    }

    if (atendimentoInicio) {
        atendimentoInicio.textContent = agendamento.data_hora_inicio_real
            ? formatarDataHora(agendamento.data_hora_inicio_real)
            : 'Horário de início não retornado pela API';
    }

    if (atendimentoItens) {
        atendimentoItens.innerHTML = `
            <div class="atendimento-item">
                <span>${escaparHtml(agendamento.servico_nome || 'Serviço agendado')}</span>
                <small>Valor do serviço cadastrado será registrado pelo servidor</small>
            </div>
        `;
    }

    const avisoProdutos =
        'A inclusão de produtos ainda não está conectada ao backend. ' +
        'Nenhum produto será cobrado ou registrado por esta tela.';

    if (atendimentoErro) {
        atendimentoErro.textContent = avisoProdutos;
    }

    // Não simulamos inclusão de produtos: a API atual não recebe esses itens.
    if (selectProduto) {
        selectProduto.disabled = true;
    }

    if (botaoAdicionarProduto) {
        botaoAdicionarProduto.disabled = true;
        botaoAdicionarProduto.title = avisoProdutos;
    }

    if (atendimentoTotal) {
        atendimentoTotal.textContent =
            'O valor do serviço será calculado e registrado pelo servidor.';
    }

    mostrarTelaModal(
        'andamento',
        'Atendimento em andamento',
        'Em andamento'
    );

    abrirModalPrincipal();
}

async function abrirAndamento(id) {
    try {
        const dados = await requisicaoApi(`/api/agendamentos/${id}`);
        const agendamento = obterAgendamentoDaResposta(dados);

        if (!agendamento || !agendamento.id) {
            throw new Error('Agendamento não encontrado.');
        }

        if (!possuiInicioReal(agendamento)) {
            throw new Error('O atendimento ainda não foi iniciado.');
        }

        preencherTelaAndamento(agendamento);

    } catch (erro) {
        console.error('Erro ao abrir atendimento em andamento:', erro);

        if (erro.message !== 'Sessão expirada.') {
            alert(erro.message || 'Não foi possível abrir o atendimento.');
        }
    }
}

adicionarEvento($('botao-iniciar-atendimento'), 'click', async () => {
    try {
        if (!agendamentoSelecionadoId) {
            throw new Error('Nenhum agendamento foi selecionado.');
        }

        // Se já existe início real, apenas retomamos a tela. Não chamamos iniciar novamente.
        if (agendamentoAtual && possuiInicioReal(agendamentoAtual)) {
            await abrirAndamento(agendamentoSelecionadoId);
            return;
        }

        await requisicaoApi(
            `/api/agendamentos/${agendamentoSelecionadoId}/iniciar`,
            { method: 'PATCH' }
        );

        await abrirAndamento(agendamentoSelecionadoId);
        await carregarAgendamentos();

    } catch (erro) {
        console.error('Erro ao iniciar atendimento:', erro);

        if (erro.message !== 'Sessão expirada.') {
            alert(erro.message || 'Não foi possível iniciar o atendimento.');
        }
    }
});

// Mantém explícito o motivo de a inclusão de produtos estar indisponível.
adicionarEvento(botaoAdicionarProduto, 'click', () => {
    try {
        if (atendimentoErro) {
            atendimentoErro.textContent =
                'A inclusão de produtos depende de uma rota e de registros próprios no backend. ' +
                'O fluxo atual finaliza apenas o serviço.';
        }
    } catch (erro) {
        console.error('Erro ao informar indisponibilidade de produtos:', erro);
    }
});


/* =========================================================
   21. PREPARAR FINALIZAÇÃO DO ATENDIMENTO
========================================================= */

adicionarEvento($('botao-ir-finalizacao'), 'click', () => {
    try {
        const id = atendimentoId?.value || agendamentoSelecionadoId;

        if (!id) {
            throw new Error('Não foi possível identificar o atendimento.');
        }

        if (finalizacaoResumo) {
            const cliente = agendamentoAtual?.cliente_nome || 'Cliente';
            const servico = agendamentoAtual?.servico_nome || 'Serviço';
            finalizacaoResumo.textContent = `${cliente} — ${servico}`;
        }

        if (finalizacaoTotal) {
            finalizacaoTotal.textContent =
                'O servidor registrará o preço cadastrado do serviço. Produtos não estão incluídos.';
        }

        if (finalizacaoErro) {
            finalizacaoErro.textContent = '';
        }

        mostrarTelaModal('finalizacao', 'Finalizar atendimento', '');

    } catch (erro) {
        console.error('Erro ao preparar finalização:', erro);

        if (atendimentoErro) {
            atendimentoErro.textContent = erro.message;
        }
    }
});

adicionarEvento($('botao-voltar-andamento'), 'click', () => {
    try {
        if (!agendamentoAtual) {
            throw new Error('Dados do atendimento não encontrados.');
        }

        preencherTelaAndamento(agendamentoAtual);

    } catch (erro) {
        console.error('Erro ao voltar para o atendimento:', erro);

        if (finalizacaoErro) {
            finalizacaoErro.textContent = erro.message;
        }
    }
});


/* =========================================================
   22. FINALIZAR ATENDIMENTO
========================================================= */

adicionarEvento($('botao-confirmar-finalizacao'), 'click', async () => {
    const botao = $('botao-confirmar-finalizacao');

    if (finalizacaoErro) {
        finalizacaoErro.textContent = '';
    }

    try {
        const id = atendimentoId?.value || agendamentoSelecionadoId;
        const formaPagamento = selectFormaPagamentoAtendimento?.value;

        if (!id) {
            throw new Error('Não foi possível identificar o atendimento.');
        }

        if (!formaPagamento) {
            throw new Error('Selecione a forma de pagamento.');
        }

        if (botao) {
            botao.disabled = true;
            botao.textContent = 'Finalizando...';
        }

        // O backend atual espera somente forma_pagamento e registra o serviço.
        await requisicaoApi(`/api/agendamentos/${id}/finalizar`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                forma_pagamento: formaPagamento
            })
        });

        if ($('concluido-total')) {
            $('concluido-total').textContent =
                'Atendimento finalizado. O serviço foi registrado no caixa.';
        }

        mostrarTelaModal('concluido', 'Atendimento concluído', 'Concluído');

        agendamentoAtual = null;
        agendamentoSelecionadoId = null;
        await carregarAgendamentos();

    } catch (erro) {
        console.error('Erro ao finalizar atendimento:', erro);

        if (finalizacaoErro) {
            finalizacaoErro.textContent =
                erro.message || 'Não foi possível finalizar o atendimento.';
        }

    } finally {
        if (botao) {
            botao.disabled = false;
            botao.textContent = 'Confirmar finalização';
        }
    }
});


/* =========================================================
   23. BLOQUEIOS — ABRIR, FECHAR E CRIAR
========================================================= */

adicionarEvento($('botao-novo-bloqueio'), 'click', async () => {
    try {
        if (formBloqueio) {
            formBloqueio.reset();
        }

        if (bloqueioErro) {
            bloqueioErro.textContent = '';
        }

        await carregarListasParaSelects();

        modalBloqueioFundo?.classList.add('aberto');

    } catch (erro) {
        console.error('Erro ao abrir modal de bloqueio:', erro);

        if (erro.message !== 'Sessão expirada.') {
            alert('Não foi possível carregar os barbeiros.');
        }
    }
});

adicionarEvento($('botao-cancelar-bloqueio'), 'click', () => {
    modalBloqueioFundo?.classList.remove('aberto');
});

adicionarEvento(formBloqueio, 'submit', async evento => {
    evento.preventDefault();

    if (bloqueioErro) {
        bloqueioErro.textContent = '';
    }

    const data = $('bloqueio-data')?.value;
    const horaInicio = $('bloqueio-inicio')?.value;
    const horaFim = $('bloqueio-fim')?.value;
    const barbeiroId = Number(selectBloqueioBarbeiro?.value);

    if (!data || !horaInicio || !horaFim || !barbeiroId) {
        if (bloqueioErro) {
            bloqueioErro.textContent = 'Preencha todos os campos.';
        }
        return;
    }

    if (horaFim <= horaInicio) {
        if (bloqueioErro) {
            bloqueioErro.textContent =
                'O horário final deve ser posterior ao inicial.';
        }
        return;
    }

    try {
        if (botaoSalvarBloqueio) {
            botaoSalvarBloqueio.disabled = true;
            botaoSalvarBloqueio.textContent = 'Salvando...';
        }

        await requisicaoApi('/api/bloqueios-agenda', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                barbeiro_id: barbeiroId,
                inicio: `${data}T${horaInicio}:00`,
                fim: `${data}T${horaFim}:00`
            })
        });

        modalBloqueioFundo?.classList.remove('aberto');
        formBloqueio.reset();
        await carregarBloqueios();
        alert('Horário bloqueado com sucesso!');

    } catch (erro) {
        console.error('Erro ao criar bloqueio:', erro);

        if (bloqueioErro) {
            bloqueioErro.textContent =
                erro.message || 'Não foi possível criar o bloqueio.';
        }

    } finally {
        if (botaoSalvarBloqueio) {
            botaoSalvarBloqueio.disabled = false;
            botaoSalvarBloqueio.textContent = 'Bloquear horário';
        }
    }
});


/* =========================================================
   24. DESATIVAR BLOQUEIO
========================================================= */

async function desativarBloqueio(id) {
    if (!confirm('Deseja realmente desativar este bloqueio?')) {
        return;
    }

    try {
        await requisicaoApi(`/api/bloqueios-agenda/${id}`, {
            method: 'DELETE'
        });

        await carregarBloqueios();

    } catch (erro) {
        console.error('Erro ao desativar bloqueio:', erro);

        if (erro.message !== 'Sessão expirada.') {
            alert(erro.message || 'Não foi possível desativar o bloqueio.');
        }
    }
}


/* =========================================================
   25. AVALIAÇÕES — ABRIR, FECHAR E SALVAR
========================================================= */

function abrirAvaliacao(
    agendamentoId,
    clienteId,
    barbeiroId,
    clienteNome
) {
    try {
        if (!formAvaliacao) {
            throw new Error('Formulário de avaliação não encontrado.');
        }

        formAvaliacao.reset();

        $('avaliacao-agendamento-id').value = agendamentoId;
        $('avaliacao-cliente-id').value = clienteId;
        $('avaliacao-barbeiro-id').value = barbeiroId || '';
        $('avaliacao-cliente-nome').textContent = `Cliente: ${clienteNome}`;
        $('avaliacao-erro').textContent = '';

        modalAvaliacaoFundo?.classList.add('aberto');

    } catch (erro) {
        console.error('Erro ao abrir avaliação:', erro);
    }
}

adicionarEvento($('botao-cancelar-avaliacao'), 'click', () => {
    modalAvaliacaoFundo?.classList.remove('aberto');
});

adicionarEvento(formAvaliacao, 'submit', async evento => {
    evento.preventDefault();

    const erroEl = $('avaliacao-erro');
    const botao = $('botao-salvar-avaliacao');

    if (erroEl) {
        erroEl.textContent = '';
    }

    const agendamentoId = $('avaliacao-agendamento-id')?.value;
    const clienteId = $('avaliacao-cliente-id')?.value;
    const barbeiroId = $('avaliacao-barbeiro-id')?.value;
    const nota = $('avaliacao-nota')?.value;
    const comentario = $('avaliacao-comentario')?.value.trim() || '';

    if (!agendamentoId || !clienteId || !nota) {
        if (erroEl) {
            erroEl.textContent =
                'Não foi possível identificar os dados da avaliação.';
        }
        return;
    }

    const corpo = {
        agendamento_id: Number(agendamentoId),
        cliente_id: Number(clienteId),
        barbeiro_id: barbeiroId ? Number(barbeiroId) : null,
        nota: Number(nota),
        comentario
    };

    try {
        if (botao) {
            botao.disabled = true;
            botao.textContent = 'Salvando...';
        }

        await requisicaoApi('/api/marketing/avaliacoes', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(corpo)
        });

        modalAvaliacaoFundo?.classList.remove('aberto');
        formAvaliacao.reset();
        alert('Avaliação registrada com sucesso!');

    } catch (erro) {
        console.error('Erro ao salvar avaliação:', erro);

        if (erroEl) {
            erroEl.textContent =
                erro.message || 'Não foi possível salvar a avaliação.';
        }

    } finally {
        if (botao) {
            botao.disabled = false;
            botao.textContent = 'Salvar avaliação';
        }
    }
});


/* =========================================================
   26. FORMA DE PAGAMENTO NO FORMULÁRIO DE EDIÇÃO
========================================================= */

adicionarEvento(selectStatus, 'change', () => {
    try {
        if (campoFormaPagamento) {
            // Mantido para compatibilidade com o HTML atual.
            // O formulário comum não finaliza atendimentos.
            campoFormaPagamento.style.display =
                selectStatus.value === 'CONCLUIDO' ? 'block' : 'none';
        }
    } catch (erro) {
        console.error('Erro ao atualizar forma de pagamento:', erro);
    }
});


/* =========================================================
   27. WHATSAPP — CONFIRMAÇÃO DE AGENDAMENTO
========================================================= */

function enviarWhatsapp(
    telefone,
    nomeCliente,
    nomeServico,
    dataHoraIso
) {
    try {
        if (!telefone) {
            alert('Esse cliente não tem telefone cadastrado.');
            return;
        }

        const apenasNumeros = telefone.replace(/\D/g, '');
        const data = new Date(dataHoraIso);

        if (Number.isNaN(data.getTime())) {
            throw new Error('Data do agendamento inválida.');
        }

        const dataFormatada = data.toLocaleDateString('pt-BR');
        const horaFormatada = data.toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit'
        });

        const mensagem =
            `Olá, ${nomeCliente}! Confirmando seu horário na Magnatas: ` +
            `${nomeServico}, dia ${dataFormatada} às ${horaFormatada}. ` +
            'Te esperamos! 💈';

        const link =
            `https://wa.me/55${apenasNumeros}?text=${encodeURIComponent(mensagem)}`;

        window.open(link, '_blank', 'noopener,noreferrer');

    } catch (erro) {
        console.error('Erro ao preparar mensagem do WhatsApp:', erro);
        alert('Não foi possível preparar a mensagem.');
    }
}


/* =========================================================
   28. INICIALIZAÇÃO DA AGENDA
========================================================= */

async function inicializarAgenda() {
    try {
        atualizarCalendario();

        await Promise.all([
            carregarAgendamentos(),
            carregarBloqueios()
        ]);

    } catch (erro) {
        console.error('Erro ao inicializar agenda:', erro);
    }
}

inicializarAgenda();




