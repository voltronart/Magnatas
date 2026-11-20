
/* =========================================================
   MAGNATA'S — AGENDA
   Agendamentos, calendário, bloqueios e avaliações
========================================================= */


/* =========================================================
   1. ELEMENTOS DO HTML
========================================================= */

// Agendamentos
const modalFundo = document.getElementById('modal-fundo');
const modalTitulo = document.getElementById('modal-titulo');
const formAgendamento = document.getElementById('form-agendamento');
const modalErro = document.getElementById('modal-erro');
const botaoSalvar = document.getElementById('botao-salvar');

const selectCliente = document.getElementById('cliente_id');
const selectServico = document.getElementById('servico_id');
const selectBarbeiro = document.getElementById('barbeiro_id');

const inputBuscaCliente = document.getElementById('busca-cliente');
const resultadosBuscaCliente = document.getElementById('resultados-busca-cliente');

// Bloqueios
const modalBloqueioFundo = document.getElementById('modal-bloqueio-fundo');
const formBloqueio = document.getElementById('form-bloqueio');
const selectBloqueioBarbeiro = document.getElementById('bloqueio-barbeiro');
const bloqueioErro = document.getElementById('bloqueio-erro');
const botaoSalvarBloqueio = document.getElementById('botao-salvar-bloqueio');

// Avaliações
const formAvaliacao = document.getElementById('form-avaliacao');
const modalAvaliacaoFundo = document.getElementById('modal-avaliacao-fundo');

// Calendário
const gradeAgenda = document.getElementById('agenda-grade');
const periodoAgenda = document.getElementById('agenda-periodo');
const listaVazia = document.getElementById('lista-vazia');


/* =========================================================
   2. ESTADO DA AGENDA
========================================================= */

let agendaDataReferencia = new Date();

let agendamentosCarregados = [];
let bloqueiosCarregados = [];

let barbeirosCarregados = [];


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
   4. UTILITÁRIOS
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

    return data.toLocaleDateString('pt-BR') +
        ' às ' +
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


// Centraliza o tratamento de respostas da API.
async function requisicaoApi(url, opcoes = {}) {
    const resposta = await fetch(url, opcoes);

    if (resposta.status === 401) {
        window.location.href = '/login/';
        throw new Error('Sessão expirada.');
    }

    let dados = {};

    try {
        dados = await resposta.json();
    } catch (erro) {
        console.error('Não foi possível interpretar a resposta da API:', erro);
    }

    if (!resposta.ok) {
        const erro = new Error(
            dados.erro || `Erro na requisição: ${resposta.status}`
        );

        erro.status = resposta.status;
        erro.dados = dados;

        throw erro;
    }

    return dados;
}


/* =========================================================
   5. CARREGAR SERVIÇOS E BARBEIROS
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
            funcionario.cargo === 'BARBEIRO' &&
            funcionario.ativo
        );

        // Serviços
        selectServico.innerHTML =
            '<option value="">Selecione...</option>' +
            servicos.map(servico => `
                <option value="${servico.id}">
                    ${escaparHtml(servico.nome)}
                    (${servico.duracao_minutos}min - ${formatarMoeda(servico.preco)})
                </option>
            `).join('');

        // Barbeiros do agendamento
        selectBarbeiro.innerHTML =
            '<option value="">Selecione...</option>' +
            barbeirosCarregados.map(barbeiro => `
                <option value="${barbeiro.id}">
                    ${escaparHtml(barbeiro.nome)}
                </option>
            `).join('');

        // Barbeiros do bloqueio
        selectBloqueioBarbeiro.innerHTML =
            '<option value="">Selecione...</option>' +
            barbeirosCarregados.map(barbeiro => `
                <option value="${barbeiro.id}">
                    ${escaparHtml(barbeiro.nome)}
                </option>
            `).join('');

    } catch (erro) {
        console.error('Erro ao carregar listas:', erro);
        throw erro;
    }
}


/* =========================================================
   6. BUSCA DE CLIENTES
========================================================= */

async function buscarClientes(termo) {
    try {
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

        resultadosBuscaCliente.innerHTML = `
            <div class="resultado-cliente-vazio">
                ${escaparHtml(erro.message || 'Erro ao buscar clientes.')}
            </div>
        `;

        resultadosBuscaCliente.style.display = 'block';
    }
}


// Pesquisa de clientes
inputBuscaCliente.addEventListener('input', () => {
    try {
        selectCliente.innerHTML =
            '<option value="">Escolha um cliente...</option>';

        buscarClientes(inputBuscaCliente.value);

    } catch (erro) {
        console.error('Erro na pesquisa de clientes:', erro);
    }
});


/* =========================================================
   7. CARREGAR AGENDAMENTOS
========================================================= */

async function carregarAgendamentos() {
    try {
        const dados = await requisicaoApi('/api/agendamentos');

        agendamentosCarregados = dados.agendamentos || [];

        atualizarCalendario();

    } catch (erro) {
        console.error('Erro ao carregar agendamentos:', erro);

        if (erro.message !== 'Sessão expirada.') {
            listaVazia.textContent = 'Erro ao carregar agenda.';
            listaVazia.style.display = 'block';
        }
    }
}


/* =========================================================
   8. CARREGAR BLOQUEIOS
========================================================= */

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
   9. CRIAR CABEÇALHO DO CALENDÁRIO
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
   10. CRIAR COLUNA DE HORÁRIOS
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
   11. CRIAR COLUNAS DOS DIAS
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
   12. MONTAR ESTRUTURA DA AGENDA
========================================================= */

function montarEstruturaAgenda(inicioSemana) {
    try {
        if (!gradeAgenda || !periodoAgenda) {
            throw new Error('Elementos da agenda não encontrados no HTML.');
        }

        const fimSemana = new Date(inicioSemana);

        fimSemana.setDate(inicioSemana.getDate() + 6);

        gradeAgenda.innerHTML = '';

        periodoAgenda.textContent = formatarPeriodoSemana(
            inicioSemana,
            fimSemana
        );

        gradeAgenda.appendChild(criarCabecalhoAgenda(inicioSemana));

        gradeAgenda.appendChild(
            criarColunaHorarios(AGENDA_HORA_FINAL)
        );

        gradeAgenda.appendChild(
            criarColunasDias(inicioSemana, AGENDA_HORA_FINAL)
        );

    } catch (erro) {
        console.error('Erro ao montar calendário:', erro);
    }
}


/* =========================================================
   13. ORGANIZAR AGENDAMENTOS POR DIA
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

            const inicio =
                dataHora.getHours() * 60 +
                dataHora.getMinutes();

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


/* =========================================================
   14. CALCULAR FAIXAS DE SOBREPOSIÇÃO
========================================================= */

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
   15. CRIAR CARD DE AGENDAMENTO
========================================================= */

function criarCardAgendamento(evento) {
    const agendamento = evento.dados;

    const card = document.createElement('div');

    card.className = `agenda-card ${agendamento.status || ''}`;

    if (evento.duracao <= 30) {
        card.classList.add('curto');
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
        abrirEdicao(agendamento.id);
    });

    card.addEventListener('keydown', eventoTeclado => {
        if (
            eventoTeclado.key === 'Enter' ||
            eventoTeclado.key === ' '
        ) {
            eventoTeclado.preventDefault();
            abrirEdicao(agendamento.id);
        }
    });

    return card;
}


/* =========================================================
   16. RENDERIZAR AGENDAMENTOS
========================================================= */

function renderizarAgendamentos(colunasPorData) {
    try {
        const agendamentosPorDia =
            organizarAgendamentosPorDia(colunasPorData);

        agendamentosPorDia.forEach((eventos, data) => {
            const coluna = colunasPorData.get(data);

            const grupos = calcularFaixas(eventos);

            grupos.forEach(grupo => {
                grupo.forEach(evento => {
                    coluna.appendChild(
                        criarCardAgendamento(evento)
                    );
                });
            });
        });

    } catch (erro) {
        console.error('Erro ao renderizar agendamentos:', erro);
    }
}


/* =========================================================
   17. RENDERIZAR BLOQUEIOS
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

                // Esta primeira versão representa bloqueios de um único dia.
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

                const inicioMinutos =
                    inicio.getHours() * 60 + inicio.getMinutes();

                const fimMinutos =
                    fim.getHours() * 60 + fim.getMinutes();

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


/* =========================================================
   18. ATUALIZAR MENSAGEM DE AGENDA VAZIA
========================================================= */

function atualizarMensagemAgendaVazia() {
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


/* =========================================================
   19. ATUALIZAR CALENDÁRIO
========================================================= */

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
   20. NAVEGAÇÃO SEMANAL
========================================================= */

document.getElementById('agenda-semana-anterior')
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


document.getElementById('agenda-proxima-semana')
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


document.getElementById('agenda-hoje')
    .addEventListener('click', () => {
        try {
            agendaDataReferencia = new Date();

            atualizarCalendario();

        } catch (erro) {
            console.error('Erro ao retornar para hoje:', erro);
        }
    });


/* =========================================================
   21. ABRIR MODAL DE NOVO AGENDAMENTO
========================================================= */

document.getElementById('botao-novo-agendamento')
    .addEventListener('click', async () => {
        try {
            formAgendamento.reset();

            inputBuscaCliente.value = '';

            selectCliente.innerHTML =
                '<option value="">Escolha um cliente...</option>';

            resultadosBuscaCliente.innerHTML = '';
            resultadosBuscaCliente.style.display = 'none';

            document.getElementById('agendamento-id').value = '';

            modalTitulo.textContent = 'Novo agendamento';
            modalErro.textContent = '';

            await carregarListasParaSelects();

            modalFundo.classList.add('aberto');

        } catch (erro) {
            console.error('Erro ao abrir novo agendamento:', erro);

            if (erro.message !== 'Sessão expirada.') {
                alert('Não foi possível carregar os dados do agendamento.');
            }
        }
    });


/* =========================================================
   22. ABRIR MODAL DE EDIÇÃO
========================================================= */

async function abrirEdicao(id) {
    try {
        await carregarListasParaSelects();

        const dados = await requisicaoApi(`/api/agendamentos/${id}`);

        const agendamento = dados.agendamento;

        if (!agendamento) {
            throw new Error('Agendamento não encontrado.');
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

        document.getElementById('agendamento-id').value = agendamento.id;

        selectServico.value = agendamento.servico_id;
        selectBarbeiro.value = agendamento.barbeiro_id || '';

        document.getElementById('data').value =
            obterDataLocal(dataHora);

        document.getElementById('hora').value =
            dataHora.toTimeString().slice(0, 5);

        document.getElementById('status').value = agendamento.status;

        document.getElementById('forma_pagamento').value =
            agendamento.forma_pagamento || '';

        document.getElementById('observacoes').value =
            agendamento.observacoes || '';

        const campoFormaPagamento =
            document.getElementById('campo-forma-pagamento');

        campoFormaPagamento.style.display =
            agendamento.status === 'CONCLUIDO' ? 'block' : 'none';

        modalTitulo.textContent = 'Editar agendamento';
        modalErro.textContent = '';

        modalFundo.classList.add('aberto');

    } catch (erro) {
        console.error('Erro ao abrir agendamento:', erro);

        if (erro.message !== 'Sessão expirada.') {
            alert(erro.message || 'Erro ao carregar agendamento.');
        }
    }
}


/* =========================================================
   23. FECHAR MODAL DE AGENDAMENTO
========================================================= */

document.getElementById('botao-cancelar')
    .addEventListener('click', () => {
        modalFundo.classList.remove('aberto');
    });



/* =========================================================
   24. SALVAR AGENDAMENTO
========================================================= */

formAgendamento.addEventListener('submit', async evento => {
    evento.preventDefault();

    modalErro.textContent = '';

    const id = document.getElementById('agendamento-id').value;
    const status = document.getElementById('status').value;

    try {
        botaoSalvar.disabled = true;
        botaoSalvar.textContent = 'Salvando...';

        // CANCELAMENTO: fluxo exclusivo DELETE
        if (status === 'CANCELADO') {

            if (!id) {
                modalErro.textContent =
                    'Não é possível criar um agendamento cancelado.';

                return;
            }

            const confirmar = confirm(
                'Deseja realmente cancelar este agendamento?'
            );

            if (!confirmar) return;

            await requisicaoApi(`/api/agendamentos/${id}`, {
                method: 'DELETE'
            });

            modalFundo.classList.remove('aberto');

            await carregarAgendamentos();

            return;
        }

        // FINALIZAÇÃO: fluxo exclusivo de atendimento
        if (status === 'CONCLUIDO') {
            modalErro.textContent =
                'Para concluir, utilize o fluxo de finalização do atendimento.';

            return;
        }

        // VALIDAÇÃO DOS CAMPOS NORMAIS
        const data = document.getElementById('data').value;
        const hora = document.getElementById('hora').value;

        const clienteId = Number(selectCliente.value);
        const servicoId = Number(selectServico.value);

        if (!clienteId || !servicoId || !data || !hora) {
            modalErro.textContent =
                'Preencha todos os campos obrigatórios.';

            return;
        }

        const corpo = {
            cliente_id: clienteId,
            servico_id: servicoId,

            barbeiro_id: selectBarbeiro.value
                ? Number(selectBarbeiro.value)
                : null,

            data_hora: `${data}T${hora}:00`,

            status,

            observacoes:
                document.getElementById('observacoes').value.trim()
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

        modalFundo.classList.remove('aberto');

        await carregarAgendamentos();

    } catch (erro) {
        console.error('Erro ao salvar agendamento:', erro);

        modalErro.textContent =
            erro.message || 'Erro ao salvar agendamento.';

    } finally {
        botaoSalvar.disabled = false;
        botaoSalvar.textContent = 'Salvar';
    }
});



/* =========================================================
   25. EXCLUIR AGENDAMENTO
========================================================= */

async function excluirAgendamento(id) {
    if (!confirm('Tem certeza que deseja excluir este agendamento?')) {
        return;
    }

    try {
        await requisicaoApi(`/api/agendamentos/${id}`, {
            method: 'DELETE'
        });

        await carregarAgendamentos();

    } catch (erro) {
        console.error('Erro ao excluir agendamento:', erro);

        if (erro.message !== 'Sessão expirada.') {
            alert(erro.message || 'Erro ao excluir agendamento.');
        }
    }
}


/* =========================================================
   26. ABRIR MODAL DE BLOQUEIO
========================================================= */

document.getElementById('botao-novo-bloqueio')
    .addEventListener('click', async () => {
        try {
            formBloqueio.reset();

            bloqueioErro.textContent = '';

            await carregarListasParaSelects();

            modalBloqueioFundo.classList.add('aberto');

        } catch (erro) {
            console.error('Erro ao abrir modal de bloqueio:', erro);

            if (erro.message !== 'Sessão expirada.') {
                alert('Não foi possível carregar os barbeiros.');
            }
        }
    });


/* =========================================================
   27. FECHAR MODAL DE BLOQUEIO
========================================================= */

document.getElementById('botao-cancelar-bloqueio')
    .addEventListener('click', () => {
        modalBloqueioFundo.classList.remove('aberto');
    });


/* =========================================================
   28. CRIAR BLOQUEIO
========================================================= */

formBloqueio.addEventListener('submit', async evento => {
    evento.preventDefault();

    bloqueioErro.textContent = '';

    const data = document.getElementById('bloqueio-data').value;
    const horaInicio = document.getElementById('bloqueio-inicio').value;
    const horaFim = document.getElementById('bloqueio-fim').value;

    const barbeiroId = Number(selectBloqueioBarbeiro.value);

    if (!data || !horaInicio || !horaFim || !barbeiroId) {
        bloqueioErro.textContent = 'Preencha todos os campos.';
        return;
    }

    if (horaFim <= horaInicio) {
        bloqueioErro.textContent =
            'O horário final deve ser posterior ao inicial.';

        return;
    }

    try {
        botaoSalvarBloqueio.disabled = true;
        botaoSalvarBloqueio.textContent = 'Salvando...';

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

        modalBloqueioFundo.classList.remove('aberto');

        formBloqueio.reset();

        await carregarBloqueios();

        alert('Horário bloqueado com sucesso!');

    } catch (erro) {
        console.error('Erro ao criar bloqueio:', erro);

        bloqueioErro.textContent =
            erro.message || 'Não foi possível criar o bloqueio.';

    } finally {
        botaoSalvarBloqueio.disabled = false;
        botaoSalvarBloqueio.textContent = 'Bloquear horário';
    }
});


/* =========================================================
   29. DESATIVAR BLOQUEIO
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
   30. ABRIR MODAL DE AVALIAÇÃO
========================================================= */

function abrirAvaliacao(
    agendamentoId,
    clienteId,
    barbeiroId,
    clienteNome
) {
    try {
        formAvaliacao.reset();

        document.getElementById('avaliacao-agendamento-id').value =
            agendamentoId;

        document.getElementById('avaliacao-cliente-id').value =
            clienteId;

        document.getElementById('avaliacao-barbeiro-id').value =
            barbeiroId || '';

        document.getElementById('avaliacao-cliente-nome').textContent =
            `Cliente: ${clienteNome}`;

        document.getElementById('avaliacao-erro').textContent = '';

        modalAvaliacaoFundo.classList.add('aberto');

    } catch (erro) {
        console.error('Erro ao abrir avaliação:', erro);
    }
}


/* =========================================================
   31. FECHAR MODAL DE AVALIAÇÃO
========================================================= */

document.getElementById('botao-cancelar-avaliacao')
    .addEventListener('click', () => {
        modalAvaliacaoFundo.classList.remove('aberto');
    });


/* =========================================================
   32. SALVAR AVALIAÇÃO
========================================================= */

formAvaliacao.addEventListener('submit', async evento => {
    evento.preventDefault();

    const erroEl = document.getElementById('avaliacao-erro');

    const botao = document.getElementById('botao-salvar-avaliacao');

    erroEl.textContent = '';

    const agendamentoId =
        document.getElementById('avaliacao-agendamento-id').value;

    const clienteId =
        document.getElementById('avaliacao-cliente-id').value;

    const barbeiroId =
        document.getElementById('avaliacao-barbeiro-id').value;

    const nota =
        document.getElementById('avaliacao-nota').value;

    const comentario =
        document.getElementById('avaliacao-comentario').value.trim();

    if (!agendamentoId || !clienteId || !nota) {
        erroEl.textContent =
            'Não foi possível identificar os dados da avaliação.';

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
        botao.disabled = true;
        botao.textContent = 'Salvando...';

        await requisicaoApi('/api/marketing/avaliacoes', {
            method: 'POST',

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify(corpo)
        });

        modalAvaliacaoFundo.classList.remove('aberto');

        formAvaliacao.reset();

        alert('Avaliação registrada com sucesso!');

    } catch (erro) {
        console.error('Erro ao salvar avaliação:', erro);

        erroEl.textContent =
            erro.message || 'Não foi possível salvar a avaliação.';

    } finally {
        botao.disabled = false;
        botao.textContent = 'Salvar avaliação';
    }
});


/* =========================================================
   33. EXIBIR FORMA DE PAGAMENTO
========================================================= */

document.getElementById('status')
    .addEventListener('change', function () {
        try {
            const campoFormaPagamento =
                document.getElementById('campo-forma-pagamento');

            campoFormaPagamento.style.display =
                this.value === 'CONCLUIDO' ? 'block' : 'none';

        } catch (erro) {
            console.error('Erro ao atualizar forma de pagamento:', erro);
        }
    });


/* =========================================================
   34. WHATSAPP — CONFIRMAÇÃO DE AGENDAMENTO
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

        window.open(link, '_blank');

    } catch (erro) {
        console.error('Erro ao preparar mensagem do WhatsApp:', erro);

        alert('Não foi possível preparar a mensagem.');
    }
}


/* =========================================================
   35. INICIALIZAÇÃO DA AGENDA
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
