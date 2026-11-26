/* =========================================================
   MAGNATA'S — AGENDA (versão com logs de depuração)
   Adaptado ao agenda.html atual.
   Para desligar os logs: DEBUG = false (erros continuam).
========================================================= */

/* =========================================================
   0. SISTEMA DE LOGS
========================================================= */

const DEBUG = true;

function _log(nivel, fn, msg, dados) {
    if (!DEBUG && nivel !== 'erro') return;

    const hora = new Date().toLocaleTimeString('pt-BR');
    const metodo = { info: 'log', ok: 'log', aviso: 'warn', erro: 'error' }[nivel];
    const icone = { info: 'ℹ️', ok: '✅', aviso: '⚠️', erro: '❌' }[nivel];
    const texto = `${icone} [AGENDA ${hora}] ${fn}: ${msg}`;

    if (dados !== undefined) {
        console[metodo](texto, dados);
    } else {
        console[metodo](texto);
    }
}

const log = {
    info: (fn, msg, dados) => _log('info', fn, msg, dados),
    ok: (fn, msg, dados) => _log('ok', fn, msg, dados),
    aviso: (fn, msg, dados) => _log('aviso', fn, msg, dados),
    erro: (fn, msg, dados) => _log('erro', fn, msg, dados)
};

// Captura qualquer erro não tratado
window.addEventListener('error', evento => {
    log.erro('window.error', evento.message, {
        arquivo: evento.filename,
        linha: evento.lineno,
        coluna: evento.colno
    });
});

window.addEventListener('unhandledrejection', evento => {
    log.erro('promessa não tratada', evento.reason?.message || evento.reason, evento.reason);
});

log.info('inicio', 'agenda.js carregado.');


/* =========================================================
   1. UTILITÁRIOS DE DOM E ELEMENTOS
========================================================= */

const $ = id => {
    const elemento = document.getElementById(id);
    if (!elemento) {
        log.aviso('$', `Elemento com id "${id}" não existe no HTML.`);
    }
    return elemento;
};

function adicionarEvento(elemento, tipo, callback, nome = '') {
    if (!elemento) {
        log.erro('adicionarEvento', `Não foi possível ligar o evento '${tipo}' ${nome}: elemento não encontrado.`);
        return;
    }
    elemento.addEventListener(tipo, callback);
    log.info('adicionarEvento', `Evento '${tipo}' ligado em #${elemento.id || nome}.`);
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
   1.1 VERIFICAÇÃO DO HTML (roda ao abrir a página)
========================================================= */

function verificarHtml() {
    const idsObrigatorios = [
        'modal-fundo', 'modal-titulo', 'form-agendamento', 'agendamento-id',
        'busca-cliente', 'resultados-busca-cliente', 'cliente_id', 'servico_id',
        'barbeiro_id', 'data', 'hora', 'status', 'campo-forma-pagamento',
        'forma_pagamento', 'observacoes', 'modal-erro', 'botao-cancelar',
        'botao-salvar', 'botao-novo-agendamento', 'botao-novo-bloqueio',
        'modal-bloqueio-fundo', 'form-bloqueio', 'bloqueio-barbeiro',
        'bloqueio-data', 'bloqueio-inicio', 'bloqueio-fim', 'bloqueio-erro',
        'botao-cancelar-bloqueio', 'botao-salvar-bloqueio',
        'modal-avaliacao-fundo', 'form-avaliacao', 'avaliacao-cliente-nome',
        'avaliacao-agendamento-id', 'avaliacao-cliente-id', 'avaliacao-barbeiro-id',
        'avaliacao-nota', 'avaliacao-comentario', 'avaliacao-erro',
        'botao-cancelar-avaliacao', 'botao-salvar-avaliacao',
        'agenda-grade', 'agenda-periodo', 'agenda-semana-anterior',
        'agenda-proxima-semana', 'agenda-hoje', 'lista-vazia'
    ];

    const faltando = [];
    const duplicados = [];

    idsObrigatorios.forEach(id => {
        const quantidade = document.querySelectorAll(`[id="${id}"]`).length;
        if (quantidade === 0) faltando.push(id);
        if (quantidade > 1) duplicados.push(`${id} (${quantidade}x)`);
    });

    if (faltando.length) {
        log.erro('verificarHtml', 'IDs que o JS precisa e NÃO existem no HTML:', faltando);
    }

    if (duplicados.length) {
        log.erro(
            'verificarHtml',
            'IDs DUPLICADOS no HTML (isso quebra o JS — apague o bloco repetido):',
            duplicados
        );
    }

    if (!faltando.length && !duplicados.length) {
        log.ok('verificarHtml', 'Todos os IDs necessários existem e são únicos.');
    }
}

verificarHtml();


/* =========================================================
   2. ESTADO
========================================================= */

let agendaDataReferencia = new Date();
let agendamentosCarregados = [];
let bloqueiosCarregados = [];
let barbeirosCarregados = [];
let agendamentoAtual = null;
let clienteAtual = null;

// Para inspecionar no console: digite agendaDebug()
window.agendaDebug = () => {
    const estado = {
        agendamentoAtual,
        clienteAtual,
        totalAgendamentos: agendamentosCarregados.length,
        totalBloqueios: bloqueiosCarregados.length,
        totalBarbeiros: barbeirosCarregados.length,
        semanaReferencia: agendaDataReferencia,
        agendamentos: agendamentosCarregados,
        bloqueios: bloqueiosCarregados
    };
    console.log('🔍 ESTADO DA AGENDA', estado);
    return estado;
};


/* =========================================================
   3. CONFIGURAÇÕES DO CALENDÁRIO
========================================================= */

const AGENDA_HORA_INICIAL = 9;
const AGENDA_HORA_FINAL = 20;
const AGENDA_INTERVALO_MINUTOS = 30;


function obterPixelsPorMinuto() {
    const altura = parseFloat(
        getComputedStyle(gradeAgenda)
            .getPropertyValue('--agenda-altura-intervalo')
    );

    if (!Number.isFinite(altura) || altura <= 0) {
        throw new Error('Altura dos intervalos da agenda inválida.');
    }

    return altura / AGENDA_INTERVALO_MINUTOS;
}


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
    log.info('abrirModalPrincipal', 'Modal de agendamento aberto.');
}

function fecharModalPrincipal() {
    modalFundo?.classList.remove('aberto');
    log.info('fecharModalPrincipal', 'Modal de agendamento fechado.');
}


/* =========================================================
   5. COMUNICAÇÃO COM A API (log de toda requisição)
========================================================= */

let contadorRequisicoes = 0;

async function requisicaoApi(url, opcoes = {}) {
    const numero = ++contadorRequisicoes;
    const metodo = opcoes.method || 'GET';
    const inicio = performance.now();

    let corpoEnviado;
    if (opcoes.body) {
        try {
            corpoEnviado = JSON.parse(opcoes.body);
        } catch {
            corpoEnviado = opcoes.body;
        }
    }

    log.info(`API #${numero}`, `→ ${metodo} ${url}`, corpoEnviado);

    let resposta;

    try {
        resposta = await fetch(url, opcoes);
    } catch (erro) {
        log.erro(`API #${numero}`, `Falha de rede em ${metodo} ${url}`, erro);
        throw new Error('Não foi possível conectar ao servidor. Verifique sua conexão.');
    }

    const duracao = Math.round(performance.now() - inicio);

    if (resposta.status === 401) {
        log.erro(`API #${numero}`, `← 401 em ${metodo} ${url}. Sessão expirada, indo para o login.`);
        window.location.href = '/login/';
        throw new Error('Sessão expirada.');
    }

    let dados = {};
    const textoResposta = await resposta.text();

    if (textoResposta) {
        try {
            dados = JSON.parse(textoResposta);
        } catch (erro) {
            log.erro(
                `API #${numero}`,
                `A resposta de ${metodo} ${url} não é JSON válido. Texto recebido:`,
                textoResposta.slice(0, 500)
            );
            dados = {};
        }
    }

    if (!resposta.ok) {
        log.erro(
            `API #${numero}`,
            `← ${resposta.status} em ${metodo} ${url} (${duracao}ms) — FALHOU`,
            dados
        );

        const erro = new Error(
            dados.erro || dados.mensagem || `Erro na requisição: ${resposta.status}`
        );
        erro.status = resposta.status;
        erro.dados = dados;
        erro.url = url;
        erro.metodo = metodo;
        throw erro;
    }

    log.ok(`API #${numero}`, `← ${resposta.status} em ${metodo} ${url} (${duracao}ms)`, dados);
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
    log.info('carregarListasParaSelects', 'Carregando serviços e funcionários...');

    const [dadosServicos, dadosFuncionarios] = await Promise.all([
        requisicaoApi('/api/servicos'),
        requisicaoApi('/api/funcionarios')
    ]);

    const servicos = dadosServicos.servicos || [];
    const funcionarios = dadosFuncionarios.funcionarios || [];

    if (!servicos.length) {
        log.aviso('carregarListasParaSelects', 'Nenhum serviço retornado pela API.');
    }

    barbeirosCarregados = funcionarios.filter(funcionario =>
        funcionario.cargo === 'BARBEIRO' && funcionario.ativo
    );

    if (!barbeirosCarregados.length) {
        log.aviso(
            'carregarListasParaSelects',
            'Nenhum barbeiro ativo encontrado (cargo "BARBEIRO" e ativo = true).',
            funcionarios
        );
    }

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

    log.ok(
        'carregarListasParaSelects',
        `${servicos.length} serviço(s) e ${barbeirosCarregados.length} barbeiro(s) carregados.`
    );
}


/* =========================================================
   7. BUSCA E SELEÇÃO DE CLIENTES
========================================================= */

function definirClienteSelecionado(cliente) {
    log.info('definirClienteSelecionado', 'Cliente selecionado.', cliente);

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

        log.info('buscarClientes', `Buscando clientes por "${termo}"...`);

        const dados = await requisicaoApi(
            `/api/clientes?busca=${encodeURIComponent(termo)}`
        );

        const clientes = dados.clientes || [];
        log.info('buscarClientes', `${clientes.length} cliente(s) encontrado(s).`);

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

                    if (!cliente) {
                        log.erro('buscarClientes', `Cliente id ${botao.dataset.id} não está na lista.`);
                        return;
                    }

                    definirClienteSelecionado(cliente);
                });
            });

    } catch (erro) {
        log.erro('buscarClientes', 'Erro ao buscar clientes.', erro);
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
}, 'busca-cliente');


/* =========================================================
   8. CARREGAR AGENDAMENTOS E BLOQUEIOS
========================================================= */

async function carregarAgendamentos() {
    try {
        log.info('carregarAgendamentos', 'Buscando agendamentos...');
        const dados = await requisicaoApi('/api/agendamentos');
        agendamentosCarregados = dados.agendamentos || [];

        log.ok('carregarAgendamentos', `${agendamentosCarregados.length} agendamento(s) carregado(s).`);

        if (!dados.agendamentos) {
            log.aviso(
                'carregarAgendamentos',
                'A resposta não tem a chave "agendamentos". Chaves recebidas:',
                Object.keys(dados)
            );
        }

        atualizarCalendario();
    } catch (erro) {
        log.erro('carregarAgendamentos', 'Erro ao carregar agendamentos.', erro);
        if (erro.message !== 'Sessão expirada.' && listaVazia) {
            listaVazia.textContent = 'Erro ao carregar agenda.';
            listaVazia.style.display = 'block';
        }
    }
}

async function carregarBloqueios() {
    try {
        log.info('carregarBloqueios', 'Buscando bloqueios...');
        const dados = await requisicaoApi('/api/bloqueios-agenda');
        bloqueiosCarregados = dados.bloqueios || [];

        log.ok('carregarBloqueios', `${bloqueiosCarregados.length} bloqueio(s) carregado(s).`);

        if (!dados.bloqueios) {
            log.aviso(
                'carregarBloqueios',
                'A resposta não tem a chave "bloqueios". Chaves recebidas:',
                Object.keys(dados)
            );
        }

        atualizarCalendario();
    } catch (erro) {
        log.erro('carregarBloqueios', 'Erro ao carregar bloqueios.', erro);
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

    log.info(
        'montarEstruturaAgenda',
        `Grade montada: ${obterDataLocal(inicioSemana)} até ${obterDataLocal(fimSemana)}.`
    );
}


/* =========================================================
   10. CALENDÁRIO — ORGANIZAÇÃO E SOBREPOSIÇÃO
========================================================= */

function organizarAgendamentosPorDia(colunasPorData) {
    const agendamentosPorDia = new Map();
    let ignoradosForaDaSemana = 0;
    let ignoradosForaDoHorario = 0;

    agendamentosCarregados
        .filter(agendamento => agendamento.status !== 'CANCELADO')
        .forEach(agendamento => {
            try {
                const dataHora = new Date(agendamento.data_hora);
                if (Number.isNaN(dataHora.getTime())) {
                    throw new Error(`Data inválida: "${agendamento.data_hora}"`);
                }

                const data = obterDataLocal(dataHora);
                if (!colunasPorData.has(data)) {
                    ignoradosForaDaSemana++;
                    return;
                }

                const duracao = Number(agendamento.duracao_minutos);
                if (!Number.isFinite(duracao) || duracao <= 0) {
                    throw new Error(`Duração inválida: "${agendamento.duracao_minutos}"`);
                }

                const inicio = dataHora.getHours() * 60 + dataHora.getMinutes();
                const fim = inicio + duracao;
                const abertura = AGENDA_HORA_INICIAL * 60;
                const fechamento = AGENDA_HORA_FINAL * 60;

                if (fim <= abertura || inicio >= fechamento) {
                    ignoradosForaDoHorario++;
                    log.aviso(
                        'organizarAgendamentosPorDia',
                        `Agendamento #${agendamento.id} fora do horário da grade (${AGENDA_HORA_INICIAL}h–${AGENDA_HORA_FINAL}h).`
                    );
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
                    faixa: 0,
                    quantidadeFaixas: 1
                });

            } catch (erro) {
                log.erro(
                    'organizarAgendamentosPorDia',
                    `Agendamento #${agendamento.id} ignorado: ${erro.message}`,
                    agendamento
                );
            }
        });

    log.info(
        'organizarAgendamentosPorDia',
        `Fora da semana atual: ${ignoradosForaDaSemana}. Fora do horário: ${ignoradosForaDoHorario}.`
    );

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

    const pixelsPorMinuto = obterPixelsPorMinuto();

    card.style.top =
    `${(inicioVisivel - abertura) * pixelsPorMinuto}px`;

    card.style.height =
    `${(fimVisivel - inicioVisivel) * pixelsPorMinuto}px`;

    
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

    card.addEventListener('click', () => {
        log.info('card', `Clique no agendamento #${agendamento.id}.`);
        abrirEdicao(agendamento.id);
    });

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
    let totalCards = 0;

    agendamentosPorDia.forEach((eventos, data) => {
        const coluna = colunasPorData.get(data);
        const grupos = calcularFaixas(eventos);

        grupos.forEach(grupo => {
            grupo.forEach(evento => {
                coluna.appendChild(criarCardAgendamento(evento));
                totalCards++;
            });
        });
    });

    log.info('renderizarAgendamentos', `${totalCards} card(s) desenhado(s) na semana.`);
}


/* =========================================================
   12. CALENDÁRIO — BLOQUEIOS
========================================================= */

function renderizarBloqueios(colunasPorData) {
    let totalDesenhados = 0;

    bloqueiosCarregados.forEach(bloqueio => {
        try {
            if (bloqueio.ativo === false) return;

            const inicio = new Date(bloqueio.inicio);
            const fim = new Date(bloqueio.fim);

            if (Number.isNaN(inicio.getTime()) || Number.isNaN(fim.getTime())) {
                throw new Error(`Data do bloqueio inválida: ${bloqueio.inicio} / ${bloqueio.fim}`);
            }

            const dataInicio = obterDataLocal(inicio);

            if (dataInicio !== obterDataLocal(fim)) {
                log.erro('renderizarBloqueios', `Bloqueio #${bloqueio.id} atravessa dias e não é suportado.`, bloqueio);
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
           const pixelsPorMinuto = obterPixelsPorMinuto();

            bloco.style.top =
              `${(inicioVisivel - abertura) * pixelsPorMinuto}px`;

              bloco.style.height =
              `${(fimVisivel - inicioVisivel) * pixelsPorMinuto}px`;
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
            bloco.addEventListener('click', () => {
                log.info('bloqueio', `Clique no bloqueio #${bloqueio.id}.`);
                desativarBloqueio(bloqueio.id);
            });

            coluna.appendChild(bloco);
            totalDesenhados++;

        } catch (erro) {
            log.erro('renderizarBloqueios', `Bloqueio #${bloqueio.id} ignorado: ${erro.message}`, bloqueio);
        }
    });

    log.info('renderizarBloqueios', `${totalDesenhados} bloqueio(s) desenhado(s) na semana.`);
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
        log.info('atualizarCalendario', 'Redesenhando calendário...');

        const inicioSemana = obterInicioSemana(agendaDataReferencia);
        montarEstruturaAgenda(inicioSemana);

        const colunas = document.querySelectorAll('#agenda-grade .agenda-coluna-dia');

        if (colunas.length !== 7) {
            throw new Error(`A grade tem ${colunas.length} colunas de dia, esperado 7.`);
        }

        const colunasPorData = new Map();
        colunas.forEach(coluna => colunasPorData.set(coluna.dataset.data, coluna));

        renderizarBloqueios(colunasPorData);
        renderizarAgendamentos(colunasPorData);
        atualizarMensagemAgendaVazia();

    } catch (erro) {
        log.erro('atualizarCalendario', 'Erro ao atualizar calendário.', erro);
    }
}


/* =========================================================
   13. NAVEGAÇÃO SEMANAL
========================================================= */

adicionarEvento($('agenda-semana-anterior'), 'click', () => {
    agendaDataReferencia.setDate(agendaDataReferencia.getDate() - 7);
    log.info('navegação', 'Semana anterior.');
    atualizarCalendario();
}, 'semana-anterior');

adicionarEvento($('agenda-proxima-semana'), 'click', () => {
    agendaDataReferencia.setDate(agendaDataReferencia.getDate() + 7);
    log.info('navegação', 'Próxima semana.');
    atualizarCalendario();
}, 'proxima-semana');

adicionarEvento($('agenda-hoje'), 'click', () => {
    agendaDataReferencia = new Date();
    log.info('navegação', 'Voltou para hoje.');
    atualizarCalendario();
}, 'hoje');


/* =========================================================
   14. BOTÕES EXTRAS DO MODAL (criados via JS)
========================================================= */

let botaoCancelarAgendamento = null;
let botaoWhatsapp = null;

function criarBotoesExtras() {
    const acoes = formAgendamento?.querySelector('.modal-acoes');

    if (!acoes) {
        log.erro('criarBotoesExtras', 'Não achei ".modal-acoes" dentro de #form-agendamento.');
        return;
    }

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
            log.info('cancelarAgendamento', `Clique em cancelar. id=${id}`);
            if (!id) return;

            const cancelado = await excluirAgendamento(id);
            if (!cancelado) {
                log.info('cancelarAgendamento', 'Usuário desistiu de cancelar.');
                return;
            }

            fecharModalPrincipal();
            agendamentoAtual = null;
            await carregarAgendamentos();

        } catch (erro) {
            log.erro('cancelarAgendamento', 'Erro ao cancelar agendamento.', erro);
            if (erro.message !== 'Sessão expirada.') {
                alert(erro.message || 'Não foi possível cancelar o agendamento.');
            }
        }
    });

    botaoWhatsapp.addEventListener('click', () => {
        log.info('whatsapp', 'Clique em WhatsApp.', { agendamentoAtual, clienteAtual });

        if (!agendamentoAtual || !clienteAtual) {
            log.erro('whatsapp', 'Sem agendamento ou cliente carregado.');
            return;
        }

        enviarWhatsapp(
            clienteAtual.telefone,
            clienteAtual.nome,
            agendamentoAtual.servico_nome || 'serviço',
            agendamentoAtual.data_hora
        );
    });

    log.ok('criarBotoesExtras', 'Botões "WhatsApp" e "Cancelar agendamento" criados.');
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
        log.info('novoAgendamento', 'Abrindo formulário de novo agendamento.');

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

        const opcaoConcluido = selectStatus.querySelector('option[value="CONCLUIDO"]');
        if (opcaoConcluido) opcaoConcluido.disabled = true;

        modalTitulo.textContent = 'Novo agendamento';
        abrirModalPrincipal();

    } catch (erro) {
        log.erro('novoAgendamento', 'Erro ao abrir novo agendamento.', erro);
        if (erro.message !== 'Sessão expirada.') {
            alert('Não foi possível carregar os dados do agendamento.');
        }
    }
}, 'botao-novo-agendamento');


/* =========================================================
   16. EDIÇÃO (clique no card da agenda)
========================================================= */

async function abrirEdicao(id) {
    try {
        log.info('abrirEdicao', `Abrindo agendamento #${id} para edição.`);

        await carregarListasParaSelects();

        const dados = await requisicaoApi(`/api/agendamentos/${id}`);
        const agendamento = obterAgendamentoDaResposta(dados);

        log.info('abrirEdicao', 'Agendamento recebido da API:', agendamento);

        if (!agendamento || !agendamento.id) {
            throw new Error('Agendamento não encontrado.');
        }

        if (['CONCLUIDO', 'CANCELADO'].includes(agendamento.status)) {
            log.aviso('abrirEdicao', `Agendamento #${id} está ${agendamento.status}, não pode editar.`);
            alert(
                `Este agendamento está ${formatarStatus(agendamento.status).toLowerCase()} ` +
                'e não pode ser editado.'
            );
            return;
        }

        const dataHora = new Date(agendamento.data_hora);
        if (Number.isNaN(dataHora.getTime())) {
            throw new Error(`Data do agendamento inválida: "${agendamento.data_hora}"`);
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
        log.ok('abrirEdicao', `Agendamento #${id} carregado no formulário.`);

    } catch (erro) {
        log.erro('abrirEdicao', `Erro ao abrir agendamento #${id}.`, erro);
        if (erro.message !== 'Sessão expirada.') {
            alert(erro.message || 'Erro ao carregar agendamento.');
        }
    }
}


/* =========================================================
   17. FECHAR MODAL
========================================================= */

adicionarEvento($('botao-cancelar'), 'click', fecharModalPrincipal, 'botao-cancelar');


/* =========================================================
   18. CANCELAR AGENDAMENTO (DELETE)
========================================================= */

async function excluirAgendamento(id, pedirConfirmacao = true) {
    log.info('excluirAgendamento', `Cancelando agendamento #${id}.`);

    if (!id) throw new Error('ID do agendamento não informado.');

    if (
        pedirConfirmacao &&
        !confirm('Tem certeza que deseja cancelar este agendamento?')
    ) {
        return false;
    }

    await requisicaoApi(`/api/agendamentos/${id}`, { method: 'DELETE' });
    log.ok('excluirAgendamento', `Agendamento #${id} cancelado.`);
    return true;
}


/* =========================================================
   19. STATUS "CONCLUÍDO" MOSTRA FORMA DE PAGAMENTO
========================================================= */

adicionarEvento(selectStatus, 'change', () => {
    log.info('status', `Status alterado para ${selectStatus.value}.`);
    campoFormaPagamento.style.display =
        selectStatus.value === 'CONCLUIDO' ? 'block' : 'none';
}, 'status');


/* =========================================================
   20. SALVAR AGENDAMENTO (criar, editar ou concluir)
========================================================= */

async function concluirAtendimento(id, formaPagamento) {
    log.info('concluirAtendimento', `Iniciando conclusão do agendamento #${id}.`, {
        formaPagamento,
        jaIniciado: possuiInicioReal(agendamentoAtual),
        data_hora_inicio_real: agendamentoAtual?.data_hora_inicio_real
    });

    // PASSO 1: iniciar (se ainda não iniciou)
    if (!possuiInicioReal(agendamentoAtual)) {
        try {
            log.info('concluirAtendimento', '[1/2] Chamando /iniciar...');
            await requisicaoApi(`/api/agendamentos/${id}/iniciar`, {
                method: 'PATCH'
            });
            log.ok('concluirAtendimento', '[1/2] /iniciar OK.');
        }catch (erro) {
    if (erro.dados?.codigo === 'JA_INICIADO') {
        log.aviso('concluirAtendimento', '[1/2] Já estava iniciado, seguindo para /finalizar.');
    } else {
        log.erro(
            'concluirAtendimento',
            `[1/2] FALHOU no /iniciar (status ${erro.status}): ${erro.message}`,
            erro.dados
        );
        erro.message = `Falha ao INICIAR o atendimento: ${erro.message}`;
        throw erro;
    }
}
    } else {
        log.info('concluirAtendimento', '[1/2] Atendimento já iniciado, pulando /iniciar.');
    }

    // PASSO 2: finalizar
    try {
        log.info('concluirAtendimento', '[2/2] Chamando /finalizar...');
        await requisicaoApi(
            `/api/agendamentos/${id}/finalizar`,
            enviarJson('PATCH', { forma_pagamento: formaPagamento })
        );
        log.ok('concluirAtendimento', '[2/2] /finalizar OK. Atendimento concluído.');
    } catch (erro) {
        log.erro(
            'concluirAtendimento',
            `[2/2] FALHOU no /finalizar (status ${erro.status}): ${erro.message}`,
            erro.dados
        );
        erro.message = `Falha ao FINALIZAR o atendimento: ${erro.message}`;
        throw erro;
    }
}

adicionarEvento(formAgendamento, 'submit', async evento => {
    evento.preventDefault();
    modalErro.textContent = '';

    const id = $('agendamento-id').value;
    const status = selectStatus.value;

    log.info('salvarAgendamento', 'Formulário enviado.', { id, status });

    try {
        botaoSalvar.disabled = true;
        botaoSalvar.textContent = 'Salvando...';

        const data = $('data').value;
        const hora = $('hora').value;
        const clienteId = Number(selectCliente.value);
        const servicoId = Number(selectServico.value);

        if (!clienteId || !servicoId || !data || !hora || !status) {
            log.aviso('salvarAgendamento', 'Campos obrigatórios faltando.', {
                clienteId, servicoId, data, hora, status
            });
            modalErro.textContent = 'Preencha todos os campos obrigatórios.';
            return;
        }

       const corpo = {
    cliente_id: clienteId,
    servico_id: servicoId,
    data_hora: `${data}T${hora}:00`,
    status,
    observacoes: $('observacoes').value.trim()
};

if (selectBarbeiro.value) {
    corpo.barbeiro_id = Number(selectBarbeiro.value);
}

        // ---- Conclusão do atendimento ----
        if (status === 'CONCLUIDO') {
            log.info('salvarAgendamento', 'Fluxo: CONCLUIR atendimento.');

            if (!id || !agendamentoAtual) {
                log.aviso('salvarAgendamento', 'Tentou concluir sem agendamento existente.');
                modalErro.textContent =
                    'Salve o agendamento primeiro para poder concluí-lo.';
                return;
            }

            const formaPagamento = selectFormaPagamento.value;

            if (!formaPagamento) {
                log.aviso('salvarAgendamento', 'Forma de pagamento não selecionada.');
                modalErro.textContent = 'Selecione a forma de pagamento.';
                return;
            }

            await concluirAtendimento(id, formaPagamento);

            const concluido = agendamentoAtual;

            fecharModalPrincipal();
            agendamentoAtual = null;
            await carregarAgendamentos();

            abrirAvaliacao(
                concluido.id,
                concluido.cliente_id,
                concluido.barbeiro_id,
                concluido.cliente_nome || clienteAtual?.nome || 'Cliente'
            );
            return;
        }

        // ---- Criar / editar normal ----
        log.info('salvarAgendamento', id ? `Fluxo: EDITAR #${id}.` : 'Fluxo: CRIAR novo.', corpo);

        await requisicaoApi(
            id ? `/api/agendamentos/${id}` : '/api/agendamentos',
            enviarJson(id ? 'PATCH' : 'POST', corpo)
        );

        log.ok('salvarAgendamento', 'Agendamento salvo com sucesso.');

        fecharModalPrincipal();
        agendamentoAtual = null;
        await carregarAgendamentos();

    } catch (erro) {
        log.erro('salvarAgendamento', 'Erro ao salvar agendamento.', erro);
        modalErro.textContent = erro.message || 'Erro ao salvar agendamento.';

    } finally {
        botaoSalvar.disabled = false;
        botaoSalvar.textContent = 'Salvar';
    }
}, 'form-agendamento');


/* =========================================================
   21. BLOQUEIOS — ABRIR, FECHAR E CRIAR
========================================================= */

adicionarEvento($('botao-novo-bloqueio'), 'click', async () => {
    try {
        log.info('novoBloqueio', 'Abrindo modal de bloqueio.');

        formBloqueio?.reset();
        if (bloqueioErro) bloqueioErro.textContent = '';

        await carregarListasParaSelects();
        modalBloqueioFundo?.classList.add('aberto');

    } catch (erro) {
        log.erro('novoBloqueio', 'Erro ao abrir modal de bloqueio.', erro);
        if (erro.message !== 'Sessão expirada.') {
            alert('Não foi possível carregar os barbeiros.');
        }
    }
}, 'botao-novo-bloqueio');

adicionarEvento($('botao-cancelar-bloqueio'), 'click', () => {
    log.info('bloqueio', 'Modal de bloqueio fechado.');
    modalBloqueioFundo?.classList.remove('aberto');
}, 'botao-cancelar-bloqueio');

adicionarEvento(formBloqueio, 'submit', async evento => {
    evento.preventDefault();
    bloqueioErro.textContent = '';

    const data = $('bloqueio-data').value;
    const horaInicio = $('bloqueio-inicio').value;
    const horaFim = $('bloqueio-fim').value;
    const barbeiroId = Number(selectBloqueioBarbeiro.value);

    log.info('criarBloqueio', 'Formulário de bloqueio enviado.', {
        data, horaInicio, horaFim, barbeiroId
    });

    if (!data || !horaInicio || !horaFim || !barbeiroId) {
        log.aviso('criarBloqueio', 'Campos faltando.');
        bloqueioErro.textContent = 'Preencha todos os campos.';
        return;
    }

    if (horaFim <= horaInicio) {
        log.aviso('criarBloqueio', 'Horário final menor ou igual ao inicial.');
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

// Atualiza os agendamentos para remover os cards cancelados.
await carregarAgendamentos();

// Atualiza os bloqueios para desenhar o novo bloqueio.
await carregarBloqueios();

log.ok('criarBloqueio', 'Bloqueio criado e agenda atualizada.');
alert('Horário bloqueado com sucesso!');

    } catch (erro) {
        log.erro('criarBloqueio', 'Erro ao criar bloqueio.', erro);
        bloqueioErro.textContent = erro.message || 'Não foi possível criar o bloqueio.';

    } finally {
        botaoSalvarBloqueio.disabled = false;
        botaoSalvarBloqueio.textContent = 'Bloquear horário';
    }
}, 'form-bloqueio');


/* =========================================================
   22. DESATIVAR BLOQUEIO
========================================================= */

async function desativarBloqueio(id) {
    log.info('desativarBloqueio', `Pedido para desativar bloqueio #${id}.`);

    if (!confirm('Deseja realmente desativar este bloqueio?')) {
        log.info('desativarBloqueio', 'Usuário desistiu.');
        return;
    }

    try {
        await requisicaoApi(`/api/bloqueios-agenda/${id}`, { method: 'DELETE' });
        log.ok('desativarBloqueio', `Bloqueio #${id} desativado.`);
        await carregarBloqueios();
    } catch (erro) {
        log.erro('desativarBloqueio', `Erro ao desativar bloqueio #${id}.`, erro);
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
        log.info('abrirAvaliacao', 'Abrindo avaliação.', {
            agendamentoId, clienteId, barbeiroId, clienteNome
        });

        if (!formAvaliacao) return;

        formAvaliacao.reset();

        $('avaliacao-agendamento-id').value = agendamentoId;
        $('avaliacao-cliente-id').value = clienteId;
        $('avaliacao-barbeiro-id').value = barbeiroId || '';
        $('avaliacao-cliente-nome').textContent = `Cliente: ${clienteNome}`;
        $('avaliacao-erro').textContent = '';

        modalAvaliacaoFundo?.classList.add('aberto');

    } catch (erro) {
        log.erro('abrirAvaliacao', 'Erro ao abrir avaliação.', erro);
    }
}

adicionarEvento($('botao-cancelar-avaliacao'), 'click', () => {
    log.info('avaliação', 'Modal de avaliação fechado sem salvar.');
    modalAvaliacaoFundo?.classList.remove('aberto');
}, 'botao-cancelar-avaliacao');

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

    log.info('salvarAvaliacao', 'Formulário de avaliação enviado.', {
        agendamentoId, clienteId, barbeiroId, nota, comentario
    });

    if (!agendamentoId || !clienteId || !nota) {
        log.aviso('salvarAvaliacao', 'Dados da avaliação incompletos.');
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
        log.ok('salvarAvaliacao', 'Avaliação registrada.');
        alert('Avaliação registrada com sucesso!');

    } catch (erro) {
        log.erro('salvarAvaliacao', 'Erro ao salvar avaliação.', erro);
        erroEl.textContent = erro.message || 'Não foi possível salvar a avaliação.';

    } finally {
        botao.disabled = false;
        botao.textContent = 'Salvar avaliação';
    }
}, 'form-avaliacao');


/* =========================================================
   24. WHATSAPP
========================================================= */

function enviarWhatsapp(telefone, nomeCliente, nomeServico, dataHoraIso) {
    try {
        log.info('enviarWhatsapp', 'Preparando mensagem.', {
            telefone, nomeCliente, nomeServico, dataHoraIso
        });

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

        log.ok('enviarWhatsapp', 'WhatsApp aberto.');

    } catch (erro) {
        log.erro('enviarWhatsapp', 'Erro ao preparar mensagem do WhatsApp.', erro);
        alert('Não foi possível preparar a mensagem.');
    }
}


/* =========================================================
   25. INICIALIZAÇÃO
========================================================= */

async function inicializarAgenda() {
    try {
        log.info('inicializarAgenda', 'Iniciando agenda...');
        atualizarCalendario();
        await Promise.all([carregarAgendamentos(), carregarBloqueios()]);
        log.ok('inicializarAgenda', 'Agenda pronta. Digite agendaDebug() para ver o estado.');
    } catch (erro) {
        log.erro('inicializarAgenda', 'Erro ao inicializar agenda.', erro);
    }
}


inicializarAgenda();