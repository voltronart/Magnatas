/* =========================================================
   MAGNATA'S — AGENDA
   Adaptado ao agenda.html atual (modal simples de agendamento,
   modal de bloqueio e modal de avaliação).
========================================================= */

/* =========================================================
   1. UTILITÁRIOS DE DOM E ELEMENTOS
========================================================= */

const $ = id => document.getElementById(id);

function adicionarEvento(elemento, tipo, callback) {
    if (!elemento) {
        console.warn(`Elemento não encontrado para evento '${tipo}'.`);
        return;
    }
    elemento.addEventListener(tipo, callback);
}

// Modal de agendamento
const modalFundo = $('modal-fundo');
const modalTitulo = $('modal-titulo');
const formAgendamento = $('form-agendamento');
const modalErro = $('modal-erro');
const botaoSalvar = $('botao-salvar');
const selectCliente = $('cliente_id');
const selectServico = $('servico_id');
const selectBarbeiro = $('barbeiro_id');
const inputBuscaCliente = $('busca-cliente');
const resultadosBuscaCliente = $('resultados-busca-cliente');
const campoFormaPagamento = $('campo-forma-pagamento');
const selectFormaPagamento = $('forma_pagamento');
const selectStatus = $('status');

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
   2. ESTADO
========================================================= */

let agendaDataReferencia = new Date();
let agendamentosCarregados = [];
let bloqueiosCarregados = [];
let barbeirosCarregados = [];
let agendamentoAtual = null;
let clienteAtual = null;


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
    if (!Number.isFinite(numero)) return 'R$ 0,00';
    return numero.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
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

function possuiInicioReal(agendamento) {
    return Boolean(agendamento && agendamento.data_hora_inicio_real);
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
    return data
        .toLocaleDateString('pt-BR', { weekday: 'short' })
        .replace('.', '');
}

function formatarPeriodoSemana(inicio, fim) {
    const opcoes = { day: '2-digit', month: 'short' };
    return `${inicio.toLocaleDateString('pt-BR', opcoes)} — ${fim.toLocaleDateString('pt-BR', opcoes)}`;
}

function obterAgendamentoDaResposta(dados) {
    return dados?.agendamento || dados;
}

function abrirModalPrincipal() {
    if (!modalFundo) {
        throw new Error('Modal de agendamento não encontrado no HTML.');
    }
    modalFundo.classList.add('aberto');
}

function fecharModalPrincipal() {
    modalFundo?.classList.remove('aberto');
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

function enviarJson(metodo, corpo) {
    return {
        method: metodo,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(corpo)
    };
}


/* =========================================================
   6. CARREGAR SERVIÇOS E BARBEIROS
========================================================= */

function montarOpcoesBarbeiros() {
    return '<option value="">Selecione...</option>' +
        barbeirosCarregados.map(barbeiro => `
            <option value="${barbeiro.id}">${escaparHtml(barbeiro.nome)}</option>
        `).join('');
}

async function carregarListasParaSelects() {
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
        selectBarbeiro.innerHTML = montarOpcoesBarbeiros();
    }

    if (selectBloqueioBarbeiro) {
        selectBloqueioBarbeiro.innerHTML = montarOpcoesBarbeiros();
    }
}


/* =========================================================
   7. BUSCA E SELEÇÃO DE CLIENTES
========================================================= */

function definirClienteSelecionado(cliente) {
    clienteAtual = cliente;

    selectCliente.innerHTML = `
        <option value="${cliente.id}">${escaparHtml(cliente.nome)}</option>
    `;
    selectCliente.value = cliente.id;

    inputBuscaCliente.value =
        `${cliente.nome} — ${cliente.telefone || 'Sem telefone'}`;

    resultadosBuscaCliente.innerHTML = '';
    resultadosBuscaCliente.style.display = 'none';
}

async function buscarClientes(termo) {
    try {
        if (!resultadosBuscaCliente) return;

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
                <div class="resultado-cliente-vazio">Nenhum cliente encontrado.</div>
            `;
            resultadosBuscaCliente.style.display = 'block';
            return;
        }

        resultadosBuscaCliente.innerHTML = clientes.map(cliente => `
            <button type="button" class="resultado-cliente" data-id="${cliente.id}">
                <span class="resultado-cliente-nome">${escaparHtml(cliente.nome)}</span>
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
                    const cliente = clientes.find(
                        item => String(item.id) === botao.dataset.id
                    );
                    if (cliente) definirClienteSelecionado(cliente);
                });
            });

    } catch (erro) {
        console.error('Erro ao buscar clientes:', erro);
        resultadosBuscaCliente.innerHTML = `
            <div class="resultado-cliente-vazio">
                ${escaparHtml(erro.message || 'Erro ao buscar clientes.')}
            </div>
        `;
        resultadosBuscaCliente.style.display = 'block';
    }
}

adicionarEvento(inputBuscaCliente, 'input', () => {
    clienteAtual = null;
    if (selectCliente) {
        selectCliente.innerHTML = '<option value="">Escolha um cliente...</option>';
    }
    buscarClientes(inputBuscaCliente.value);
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
        ((horaFinal - AGENDA_HORA_INICIAL) * 60) / AGENDA_INTERVALO_MINUTOS;

    for (let i = 0; i < 7; i++) {
        const data = new Date(inicioSemana);
        data.setDate(inicioSemana.getDate() + i);

        const coluna = document.createElement('div');
        coluna.className = 'agenda-coluna-dia';
        coluna.dataset.data = obterDataLocal(data);

        for (let j = 0; j < quantidadeIntervalos; j++) {
            const slot = document.createElement('div');
            slot.className = 'agenda-slot';
            if (j % 2 !== 0) slot.classList.add('meia-hora');
            coluna.appendChild(slot);
        }

        fragmento.appendChild(coluna);
    }

    return fragmento;
}

function montarEstruturaAgenda(inicioSemana) {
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
}


/* =========================================================
   10. CALENDÁRIO — ORGANIZAÇÃO E SOBREPOSIÇÃO
========================================================= */

function organizarAgendamentosPorDia(colunasPorData) {
    const agendamentosPorDia = new Map();

    agendamentosCarregados
        .filter(agendamento => agendamento.status !== 'CANCELADO')
        .forEach(agendamento => {
            try {
                const dataHora = new Date(agendamento.data_hora);
                if (Number.isNaN(dataHora.getTime())) throw new Error('Data inválida.');

                const data = obterDataLocal(dataHora);
                if (!colunasPorData.has(data)) return;

                const duracao = Number(agendamento.duracao_minutos);
                if (!Number.isFinite(duracao) || duracao <= 0) {
                    throw new Error('Duração inválida.');
                }

                const inicio = dataHora.getHours() * 60 + dataHora.getMinutes();
                const fim = inicio + duracao;
                const abertura = AGENDA_HORA_INICIAL * 60;
                const fechamento = AGENDA_HORA_FINAL * 60;

                if (fim <= abertura || inicio >= fechamento) return;

                if (!agendamentosPorDia.has(data)) {
                    agendamentosPorDia.set(data, []);
                }

                agendamentosPorDia.get(data).push({
                    dados: agendamento,
                    inicio,
                    fim,
                    duracao,
                    faixa: 0,
                    quantidadeFaixas: 1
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
            if (grupoAtual.length > 0) grupos.push(grupoAtual);
            grupoAtual = [evento];
            maiorFim = evento.fim;
        } else {
            grupoAtual.push(evento);
            maiorFim = Math.max(maiorFim, evento.fim);
        }
    });

    if (grupoAtual.length > 0) grupos.push(grupoAtual);

    grupos.forEach(grupo => {
        const finaisDasFaixas = [];

        grupo.forEach(evento => {
            let faixa = finaisDasFaixas.findIndex(fim => fim <= evento.inicio);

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

    if (evento.duracao <= 30) card.classList.add('curto');
    if (possuiInicioReal(agendamento)) card.classList.add('em-andamento');

    const abertura = AGENDA_HORA_INICIAL * 60;
    const fechamento = AGENDA_HORA_FINAL * 60;
    const inicioVisivel = Math.max(evento.inicio, abertura);
    const fimVisivel = Math.min(evento.fim, fechamento);

    card.style.top = `${(inicioVisivel - abertura) * AGENDA_PIXELS_POR_MINUTO}px`;
    card.style.height = `${(fimVisivel - inicioVisivel) * AGENDA_PIXELS_POR_MINUTO}px`;
    card.style.left = `${(evento.faixa / evento.quantidadeFaixas) * 100}%`;
    card.style.width = `calc(${100 / evento.quantidadeFaixas}% - 4px)`;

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

    card.addEventListener('click', () => abrirEdicao(agendamento.id));

    card.addEventListener('keydown', eventoTeclado => {
        if (eventoTeclado.key === 'Enter' || eventoTeclado.key === ' ') {
            eventoTeclado.preventDefault();
            abrirEdicao(agendamento.id);
        }
    });

    return card;
}

function renderizarAgendamentos(colunasPorData) {
    const agendamentosPorDia = organizarAgendamentosPorDia(colunasPorData);

    agendamentosPorDia.forEach((eventos, data) => {
        const coluna = colunasPorData.get(data);
        const grupos = calcularFaixas(eventos);

        grupos.forEach(grupo => {
            grupo.forEach(evento => {
                coluna.appendChild(criarCardAgendamento(evento));
            });
        });
    });
}


/* =========================================================
   12. CALENDÁRIO — BLOQUEIOS
========================================================= */

function renderizarBloqueios(colunasPorData) {
    bloqueiosCarregados.forEach(bloqueio => {
        try {
            if (bloqueio.ativo === false) return;

            const inicio = new Date(bloqueio.inicio);
            const fim = new Date(bloqueio.fim);

            if (Number.isNaN(inicio.getTime()) || Number.isNaN(fim.getTime())) {
                throw new Error('Data do bloqueio inválida.');
            }

            const dataInicio = obterDataLocal(inicio);

            if (dataInicio !== obterDataLocal(fim)) {
                console.error('Bloqueio atravessando dias não é suportado:', bloqueio);
                return;
            }

            const coluna = colunasPorData.get(dataInicio);
            if (!coluna) return;

            const abertura = AGENDA_HORA_INICIAL * 60;
            const fechamento = AGENDA_HORA_FINAL * 60;
            const inicioMin = inicio.getHours() * 60 + inicio.getMinutes();
            const fimMin = fim.getHours() * 60 + fim.getMinutes();
            const inicioVisivel = Math.max(inicioMin, abertura);
            const fimVisivel = Math.min(fimMin, fechamento);

            if (fimVisivel <= inicioVisivel) return;

            const bloco = document.createElement('div');
            bloco.className = 'agenda-bloqueio';
            bloco.style.top = `${(inicioVisivel - abertura) * AGENDA_PIXELS_POR_MINUTO}px`;
            bloco.style.height = `${(fimVisivel - inicioVisivel) * AGENDA_PIXELS_POR_MINUTO}px`;

            const barbeiro = escaparHtml(bloqueio.barbeiro_nome || 'Barbeiro');
            const formato = { hour: '2-digit', minute: '2-digit' };
            const horaInicio = inicio.toLocaleTimeString('pt-BR', formato);
            const horaFim = fim.toLocaleTimeString('pt-BR', formato);

            bloco.innerHTML = `
                <strong>HORÁRIO BLOQUEADO</strong>
                <span>${barbeiro}</span>
                <span>${horaInicio} — ${horaFim}</span>
                <small>Clique para desativar</small>
            `;

            bloco.title = `Bloqueio de ${barbeiro}: ${horaInicio} às ${horaFim}`;
            bloco.addEventListener('click', () => desativarBloqueio(bloqueio.id));

            coluna.appendChild(bloco);

        } catch (erro) {
            console.error('Erro ao renderizar bloqueio:', erro, bloqueio);
        }
    });
}

function atualizarMensagemAgendaVazia() {
    if (!listaVazia) return;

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

    listaVazia.textContent =
        'Nenhum agendamento ainda. Clique em "+ Novo agendamento" para começar.';
    listaVazia.style.display = 'block';
}

function atualizarCalendario() {
    try {
        const inicioSemana = obterInicioSemana(agendaDataReferencia);
        montarEstruturaAgenda(inicioSemana);

        const colunas = document.querySelectorAll('#agenda-grade .agenda-coluna-dia');

        if (colunas.length !== 7) {
            throw new Error('A grade não possui as sete colunas esperadas.');
        }

        const colunasPorData = new Map();
        colunas.forEach(coluna => colunasPorData.set(coluna.dataset.data, coluna));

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
    agendaDataReferencia.setDate(agendaDataReferencia.getDate() - 7);
    atualizarCalendario();
});

adicionarEvento($('agenda-proxima-semana'), 'click', () => {
    agendaDataReferencia.setDate(agendaDataReferencia.getDate() + 7);
    atualizarCalendario();
});

adicionarEvento($('agenda-hoje'), 'click', () => {
    agendaDataReferencia = new Date();
    atualizarCalendario();
});


/* =========================================================
   14. BOTÕES EXTRAS DO MODAL (criados via JS)
   O HTML só tem "Cancelar" (fechar) e "Salvar". Os botões
   "Cancelar agendamento" e "WhatsApp" são adicionados aqui,
   só aparecendo ao editar um agendamento existente.
========================================================= */

let botaoCancelarAgendamento = null;
let botaoWhatsapp = null;

function criarBotoesExtras() {
    const acoes = formAgendamento?.querySelector('.modal-acoes');
    if (!acoes) return;

    botaoWhatsapp = document.createElement('button');
    botaoWhatsapp.type = 'button';
    botaoWhatsapp.className = 'botao-secundario';
    botaoWhatsapp.id = 'botao-whatsapp';
    botaoWhatsapp.textContent = 'WhatsApp';
    botaoWhatsapp.hidden = true;

    botaoCancelarAgendamento = document.createElement('button');
    botaoCancelarAgendamento.type = 'button';
    botaoCancelarAgendamento.className = 'botao-secundario';
    botaoCancelarAgendamento.id = 'botao-cancelar-agendamento';
    botaoCancelarAgendamento.textContent = 'Cancelar agendamento';
    botaoCancelarAgendamento.hidden = true;

    acoes.prepend(botaoCancelarAgendamento);
    acoes.prepend(botaoWhatsapp);

    botaoCancelarAgendamento.addEventListener('click', async () => {
        try {
            const id = $('agendamento-id')?.value;
            if (!id) return;

            const cancelado = await excluirAgendamento(id);
            if (!cancelado) return;

            fecharModalPrincipal();
            agendamentoAtual = null;
            await carregarAgendamentos();

        } catch (erro) {
            console.error('Erro ao cancelar agendamento:', erro);
            if (erro.message !== 'Sessão expirada.') {
                alert(erro.message || 'Não foi possível cancelar o agendamento.');
            }
        }
    });

    botaoWhatsapp.addEventListener('click', () => {
        if (!agendamentoAtual || !clienteAtual) return;

        enviarWhatsapp(
            clienteAtual.telefone,
            clienteAtual.nome,
            agendamentoAtual.servico_nome || 'serviço',
            agendamentoAtual.data_hora
        );
    });
}

function mostrarBotoesExtras(visivel) {
    if (botaoCancelarAgendamento) botaoCancelarAgendamento.hidden = !visivel;
    if (botaoWhatsapp) botaoWhatsapp.hidden = !visivel;
}

criarBotoesExtras();


/* =========================================================
   15. NOVO AGENDAMENTO
========================================================= */

adicionarEvento($('botao-novo-agendamento'), 'click', async () => {
    try {
        if (!formAgendamento) {
            throw new Error('Formulário de agendamento não encontrado.');
        }

        formAgendamento.reset();
        agendamentoAtual = null;
        clienteAtual = null;

        inputBuscaCliente.value = '';
        selectCliente.innerHTML = '<option value="">Escolha um cliente...</option>';
        resultadosBuscaCliente.innerHTML = '';
        resultadosBuscaCliente.style.display = 'none';

        $('agendamento-id').value = '';
        modalErro.textContent = '';
        campoFormaPagamento.style.display = 'none';
        mostrarBotoesExtras(false);

        await carregarListasParaSelects();

        // Concluir só faz sentido para agendamento já existente
        const opcaoConcluido = selectStatus.querySelector('option[value="CONCLUIDO"]');
        if (opcaoConcluido) opcaoConcluido.disabled = true;

        modalTitulo.textContent = 'Novo agendamento';
        abrirModalPrincipal();

    } catch (erro) {
        console.error('Erro ao abrir novo agendamento:', erro);
        if (erro.message !== 'Sessão expirada.') {
            alert('Não foi possível carregar os dados do agendamento.');
        }
    }
});


/* =========================================================
   16. EDIÇÃO (clique no card da agenda)
========================================================= */

async function abrirEdicao(id) {
    try {
        await carregarListasParaSelects();

        const dados = await requisicaoApi(`/api/agendamentos/${id}`);
        const agendamento = obterAgendamentoDaResposta(dados);

        if (!agendamento || !agendamento.id) {
            throw new Error('Agendamento não encontrado.');
        }

        if (['CONCLUIDO', 'CANCELADO'].includes(agendamento.status)) {
            alert(
                `Este agendamento está ${formatarStatus(agendamento.status).toLowerCase()} ` +
                'e não pode ser editado.'
            );
            return;
        }

        const dataHora = new Date(agendamento.data_hora);
        if (Number.isNaN(dataHora.getTime())) {
            throw new Error('Data do agendamento inválida.');
        }

        const dadosCliente = await requisicaoApi(
            `/api/clientes/${agendamento.cliente_id}`
        );
        const cliente = dadosCliente.cliente;

        if (!cliente) throw new Error('Cliente não encontrado.');

        formAgendamento.reset();
        definirClienteSelecionado(cliente);

        $('agendamento-id').value = agendamento.id;
        selectServico.value = agendamento.servico_id;
        selectBarbeiro.value = agendamento.barbeiro_id || '';
        $('data').value = obterDataLocal(dataHora);
        $('hora').value = dataHora.toTimeString().slice(0, 5);
        selectStatus.value = agendamento.status;
        selectFormaPagamento.value = agendamento.forma_pagamento || '';
        $('observacoes').value = agendamento.observacoes || '';

        const opcaoConcluido = selectStatus.querySelector('option[value="CONCLUIDO"]');
        if (opcaoConcluido) opcaoConcluido.disabled = false;

        campoFormaPagamento.style.display = 'none';
        agendamentoAtual = agendamento;
        modalErro.textContent = '';
        mostrarBotoesExtras(true);

        modalTitulo.textContent = possuiInicioReal(agendamento)
            ? 'Editar agendamento (em andamento)'
            : 'Editar agendamento';

        abrirModalPrincipal();

    } catch (erro) {
        console.error('Erro ao abrir agendamento para edição:', erro);
        if (erro.message !== 'Sessão expirada.') {
            alert(erro.message || 'Erro ao carregar agendamento.');
        }
    }
}


/* =========================================================
   17. FECHAR MODAL
========================================================= */

adicionarEvento($('botao-cancelar'), 'click', fecharModalPrincipal);


/* =========================================================
   18. CANCELAR AGENDAMENTO (DELETE)
========================================================= */

async function excluirAgendamento(id, pedirConfirmacao = true) {
    if (!id) throw new Error('ID do agendamento não informado.');

    if (
        pedirConfirmacao &&
        !confirm('Tem certeza que deseja cancelar este agendamento?')
    ) {
        return false;
    }

    await requisicaoApi(`/api/agendamentos/${id}`, { method: 'DELETE' });
    return true;
}


/* =========================================================
   19. STATUS "CONCLUÍDO" MOSTRA FORMA DE PAGAMENTO
========================================================= */

adicionarEvento(selectStatus, 'change', () => {
    campoFormaPagamento.style.display =
        selectStatus.value === 'CONCLUIDO' ? 'block' : 'none';
});


/* =========================================================
   20. SALVAR AGENDAMENTO (criar, editar ou concluir)
========================================================= */

async function concluirAtendimento(id, corpoEdicao, formaPagamento) {
    // 1) aplica edições feitas no formulário (mantendo o status atual)
    await requisicaoApi(
        `/api/agendamentos/${id}`,
        enviarJson('PATCH', { ...corpoEdicao, status: agendamentoAtual.status })
    );

    // 2) garante que o atendimento foi iniciado
    if (!possuiInicioReal(agendamentoAtual)) {
        await requisicaoApi(`/api/agendamentos/${id}/iniciar`, { method: 'PATCH' });
    }

    // 3) finaliza com a forma de pagamento
    await requisicaoApi(
        `/api/agendamentos/${id}/finalizar`,
        enviarJson('PATCH', { forma_pagamento: formaPagamento })
    );
}

adicionarEvento(formAgendamento, 'submit', async evento => {
    evento.preventDefault();
    modalErro.textContent = '';

    const id = $('agendamento-id').value;
    const status = selectStatus.value;

    try {
        botaoSalvar.disabled = true;
        botaoSalvar.textContent = 'Salvando...';

        const data = $('data').value;
        const hora = $('hora').value;
        const clienteId = Number(selectCliente.value);
        const servicoId = Number(selectServico.value);

        if (!clienteId || !servicoId || !data || !hora || !status) {
            modalErro.textContent = 'Preencha todos os campos obrigatórios.';
            return;
        }

        const corpo = {
            cliente_id: clienteId,
            servico_id: servicoId,
            barbeiro_id: selectBarbeiro.value ? Number(selectBarbeiro.value) : null,
            data_hora: `${data}T${hora}:00`,
            status,
            observacoes: $('observacoes').value.trim()
        };

        // ---- Conclusão do atendimento ----
        if (status === 'CONCLUIDO') {
            if (!id || !agendamentoAtual) {
                modalErro.textContent =
                    'Salve o agendamento primeiro para poder concluí-lo.';
                return;
            }

            const formaPagamento = selectFormaPagamento.value;

            if (!formaPagamento) {
                modalErro.textContent = 'Selecione a forma de pagamento.';
                return;
            }

            await concluirAtendimento(id, corpo, formaPagamento);

            const concluido = agendamentoAtual;

            fecharModalPrincipal();
            agendamentoAtual = null;
            await carregarAgendamentos();

            // Oferece a avaliação logo após concluir
            abrirAvaliacao(
                concluido.id,
                concluido.cliente_id,
                concluido.barbeiro_id,
                concluido.cliente_nome || clienteAtual?.nome || 'Cliente'
            );
            return;
        }

        // ---- Criar / editar normal ----
        await requisicaoApi(
            id ? `/api/agendamentos/${id}` : '/api/agendamentos',
            enviarJson(id ? 'PATCH' : 'POST', corpo)
        );

        fecharModalPrincipal();
        agendamentoAtual = null;
        await carregarAgendamentos();

    } catch (erro) {
        console.error('Erro ao salvar agendamento:', erro);
        modalErro.textContent = erro.message || 'Erro ao salvar agendamento.';

    } finally {
        botaoSalvar.disabled = false;
        botaoSalvar.textContent = 'Salvar';
    }
});


/* =========================================================
   21. BLOQUEIOS — ABRIR, FECHAR E CRIAR
========================================================= */

adicionarEvento($('botao-novo-bloqueio'), 'click', async () => {
    try {
        formBloqueio?.reset();
        if (bloqueioErro) bloqueioErro.textContent = '';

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
    bloqueioErro.textContent = '';

    const data = $('bloqueio-data').value;
    const horaInicio = $('bloqueio-inicio').value;
    const horaFim = $('bloqueio-fim').value;
    const barbeiroId = Number(selectBloqueioBarbeiro.value);

    if (!data || !horaInicio || !horaFim || !barbeiroId) {
        bloqueioErro.textContent = 'Preencha todos os campos.';
        return;
    }

    if (horaFim <= horaInicio) {
        bloqueioErro.textContent = 'O horário final deve ser posterior ao inicial.';
        return;
    }

    try {
        botaoSalvarBloqueio.disabled = true;
        botaoSalvarBloqueio.textContent = 'Salvando...';

        await requisicaoApi(
            '/api/bloqueios-agenda',
            enviarJson('POST', {
                barbeiro_id: barbeiroId,
                inicio: `${data}T${horaInicio}:00`,
                fim: `${data}T${horaFim}:00`
            })
        );

        modalBloqueioFundo.classList.remove('aberto');
        formBloqueio.reset();
        await carregarBloqueios();
        alert('Horário bloqueado com sucesso!');

    } catch (erro) {
        console.error('Erro ao criar bloqueio:', erro);
        bloqueioErro.textContent = erro.message || 'Não foi possível criar o bloqueio.';

    } finally {
        botaoSalvarBloqueio.disabled = false;
        botaoSalvarBloqueio.textContent = 'Bloquear horário';
    }
});


/* =========================================================
   22. DESATIVAR BLOQUEIO
========================================================= */

async function desativarBloqueio(id) {
    if (!confirm('Deseja realmente desativar este bloqueio?')) return;

    try {
        await requisicaoApi(`/api/bloqueios-agenda/${id}`, { method: 'DELETE' });
        await carregarBloqueios();
    } catch (erro) {
        console.error('Erro ao desativar bloqueio:', erro);
        if (erro.message !== 'Sessão expirada.') {
            alert(erro.message || 'Não foi possível desativar o bloqueio.');
        }
    }
}


/* =========================================================
   23. AVALIAÇÕES
========================================================= */

function abrirAvaliacao(agendamentoId, clienteId, barbeiroId, clienteNome) {
    try {
        if (!formAvaliacao) return;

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
    erroEl.textContent = '';

    const agendamentoId = $('avaliacao-agendamento-id').value;
    const clienteId = $('avaliacao-cliente-id').value;
    const barbeiroId = $('avaliacao-barbeiro-id').value;
    const nota = $('avaliacao-nota').value;
    const comentario = $('avaliacao-comentario').value.trim();

    if (!agendamentoId || !clienteId || !nota) {
        erroEl.textContent = 'Não foi possível identificar os dados da avaliação.';
        return;
    }

    try {
        botao.disabled = true;
        botao.textContent = 'Salvando...';

        await requisicaoApi(
            '/api/marketing/avaliacoes',
            enviarJson('POST', {
                agendamento_id: Number(agendamentoId),
                cliente_id: Number(clienteId),
                barbeiro_id: barbeiroId ? Number(barbeiroId) : null,
                nota: Number(nota),
                comentario
            })
        );

        modalAvaliacaoFundo.classList.remove('aberto');
        formAvaliacao.reset();
        alert('Avaliação registrada com sucesso!');

    } catch (erro) {
        console.error('Erro ao salvar avaliação:', erro);
        erroEl.textContent = erro.message || 'Não foi possível salvar a avaliação.';

    } finally {
        botao.disabled = false;
        botao.textContent = 'Salvar avaliação';
    }
});


/* =========================================================
   24. WHATSAPP
========================================================= */

function enviarWhatsapp(telefone, nomeCliente, nomeServico, dataHoraIso) {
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

        window.open(
            `https://wa.me/55${apenasNumeros}?text=${encodeURIComponent(mensagem)}`,
            '_blank',
            'noopener,noreferrer'
        );

    } catch (erro) {
        console.error('Erro ao preparar mensagem do WhatsApp:', erro);
        alert('Não foi possível preparar a mensagem.');
    }
}


/* =========================================================
   25. INICIALIZAÇÃO
========================================================= */

async function inicializarAgenda() {
    try {
        atualizarCalendario();
        await Promise.all([carregarAgendamentos(), carregarBloqueios()]);
    } catch (erro) {
        console.error('Erro ao inicializar agenda:', erro);
    }
}

inicializarAgenda();