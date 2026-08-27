let etapaAtual = 1;

const dadosEscolhidos = {
    servico: null,
    barbeiro: null,
    data: null,
    hora: null
};


const botaoAvancar =
    document.getElementById('botao-avancar');

const botaoVoltar =
    document.getElementById('botao-voltar');

const inputData =
    document.getElementById('data-agendamento');


// =====================================================
// SERVIÇOS
// =====================================================

async function carregarServicos() {

    const container =
        document.getElementById('lista-servicos');

    try {

        const resposta =
            await fetch('/api/publico/servicos');

        if (!resposta.ok) {
            throw new Error('Erro ao carregar serviços');
        }

        const dados =
            await resposta.json();

        container.innerHTML =
            (dados.servicos || []).map(servico => `

                <div
                    class="opcao-selecionavel"

                    data-id="${servico.id}"

                    data-duracao="${servico.duracao_minutos}"

                    data-nome="${escaparHtml(servico.nome)}"

                    data-preco="${servico.preco}"

                    onclick="selecionarServico(this)"
                >

                    <span>
                        ${escaparHtml(servico.nome)}
                    </span>

                    <span class="detalhe">
                        ${servico.duracao_minutos}min
                        ·
                        ${formatarMoeda(servico.preco)}
                    </span>

                </div>

            `).join('');


        if (!dados.servicos || dados.servicos.length === 0) {

            container.innerHTML = `
                <p class="carregando">
                    Nenhum serviço disponível.
                </p>
            `;

        }

    } catch (erro) {

        console.error(erro);

        container.innerHTML = `
            <p class="carregando">
                Erro ao carregar serviços.
            </p>
        `;

    }

}


function selecionarServico(elemento) {

    document
        .querySelectorAll(
            '#lista-servicos .opcao-selecionavel'
        )
        .forEach(el =>
            el.classList.remove('selecionada')
        );


    elemento.classList.add('selecionada');


    dadosEscolhidos.servico = {

        id: elemento.dataset.id,

        duracao:
            Number(elemento.dataset.duracao),

        nome:
            elemento.dataset.nome,

        preco:
            elemento.dataset.preco

    };


    botaoAvancar.disabled = false;

}



// =====================================================
// BARBEIROS
// =====================================================

async function carregarBarbeiros() {

    const container =
        document.getElementById('lista-barbeiros');


    container.innerHTML = `
        <p class="carregando">
            Carregando barbeiros...
        </p>
    `;


    try {

        const resposta =
            await fetch('/api/publico/barbeiros');


        if (!resposta.ok) {
            throw new Error('Erro ao carregar barbeiros');
        }


        const dados =
            await resposta.json();


        const barbeiros =
            dados.barbeiros || [];


        if (barbeiros.length === 0) {

            container.innerHTML = `
                <p class="carregando">
                    Nenhum barbeiro disponível no momento.
                </p>
            `;

            return;

        }


        container.innerHTML =
            barbeiros.map(barbeiro => `

                <div
                    class="opcao-selecionavel"

                    data-id="${barbeiro.id}"

                    data-nome="${escaparHtml(barbeiro.nome)}"

                    onclick="selecionarBarbeiro(this)"
                >

                    <span>
                        ${escaparHtml(barbeiro.nome)}
                    </span>

                </div>

            `).join('');


    } catch (erro) {

        console.error(erro);

        container.innerHTML = `
            <p class="carregando">
                Erro ao carregar barbeiros.
            </p>
        `;

    }

}


function selecionarBarbeiro(elemento) {

    document
        .querySelectorAll(
            '#lista-barbeiros .opcao-selecionavel'
        )
        .forEach(el =>
            el.classList.remove('selecionada')
        );


    elemento.classList.add('selecionada');


    dadosEscolhidos.barbeiro = {

        id: elemento.dataset.id,

        nome: elemento.dataset.nome

    };


    botaoAvancar.disabled = false;

}



// =====================================================
// DATA / HORÁRIOS
// =====================================================

inputData.addEventListener(
    'change',
    carregarHorarios
);


function obterDataLocal() {

    const hoje = new Date();


    const ano =
        hoje.getFullYear();


    const mes =
        String(
            hoje.getMonth() + 1
        ).padStart(2, '0');


    const dia =
        String(
            hoje.getDate()
        ).padStart(2, '0');


    return `${ano}-${mes}-${dia}`;

}


function prepararEtapaData() {

    const hoje =
        obterDataLocal();


    inputData.min = hoje;


    if (!inputData.value) {

        inputData.value = hoje;

    }


    carregarHorarios();

}


async function carregarHorarios() {

    const container =
        document.getElementById('lista-horarios');


    container.innerHTML = `
        <p class="carregando">
            Carregando horários...
        </p>
    `;


    botaoAvancar.disabled = true;

    dadosEscolhidos.hora = null;


    if (
        !dadosEscolhidos.barbeiro ||
        !dadosEscolhidos.servico ||
        !inputData.value
    ) {

        return;

    }


    const params =
        new URLSearchParams({

            barbeiro_id:
                dadosEscolhidos.barbeiro.id,

            data:
                inputData.value,

            duracao:
                dadosEscolhidos.servico.duracao

        });


    try {

        const resposta =
            await fetch(
                `/api/publico/horarios?${params}`
            );


        if (!resposta.ok) {
            throw new Error(
                'Erro ao carregar horários'
            );
        }


        const dados =
            await resposta.json();


        if (
            !dados.horarios ||
            dados.horarios.length === 0
        ) {

            container.innerHTML = `
                <p class="carregando">
                    Nenhum horário disponível nesse dia.
                </p>
            `;

            return;

        }


        container.innerHTML =
            dados.horarios.map(hora => `

                <div
                    class="opcao-selecionavel"

                    data-hora="${hora}"

                    onclick="selecionarHorario(this)"
                >

                    ${hora}

                </div>

            `).join('');


    } catch (erro) {

        console.error(erro);

        container.innerHTML = `
            <p class="carregando">
                Erro ao carregar horários.
            </p>
        `;

    }

}


function selecionarHorario(elemento) {

    document
        .querySelectorAll(
            '#lista-horarios .opcao-selecionavel'
        )
        .forEach(el =>
            el.classList.remove('selecionada')
        );


    elemento.classList.add('selecionada');


    dadosEscolhidos.hora =
        elemento.dataset.hora;


    dadosEscolhidos.data =
        inputData.value;


    botaoAvancar.disabled = false;

}



// =====================================================
// RESUMO
// =====================================================

function prepararEtapaConfirmacao() {

    const resumo =
        document.getElementById(
            'resumo-agendamento'
        );


    const [
        ano,
        mes,
        dia
    ] =
        dadosEscolhidos.data.split('-');


    resumo.innerHTML = `

        <div>

            <strong>
                Serviço:
            </strong>

            ${dadosEscolhidos.servico.nome}

            (${formatarMoeda(
                dadosEscolhidos.servico.preco
            )})

        </div>


        <div>

            <strong>
                Barbeiro:
            </strong>

            ${dadosEscolhidos.barbeiro.nome}

        </div>


        <div>

            <strong>
                Data:
            </strong>

            ${dia}/${mes}/${ano}

            às

            ${dadosEscolhidos.hora}

        </div>

    `;


    botaoAvancar.disabled = false;

    botaoAvancar.textContent =
        'Confirmar agendamento';

}



// =====================================================
// NAVEGAÇÃO
// =====================================================

function irParaEtapa(numero) {

    document
        .querySelectorAll('.etapa-conteudo')
        .forEach(el =>
            el.classList.remove('ativa')
        );


    document
        .getElementById(`etapa-${numero}`)
        .classList.add('ativa');


    document
        .querySelectorAll('.etapa')
        .forEach((el, indice) => {

            el.classList.remove(
                'ativa',
                'concluida'
            );


            if (indice + 1 < numero) {

                el.classList.add('concluida');

            }


            if (indice + 1 === numero) {

                el.classList.add('ativa');

            }

        });


    etapaAtual = numero;


    botaoVoltar.style.visibility =
        numero === 1
            ? 'hidden'
            : 'visible';


    botaoAvancar.textContent =
        numero === 4
            ? 'Confirmar agendamento'
            : 'Avançar';


    botaoAvancar.disabled = true;


    if (numero === 1) {

        botaoAvancar.disabled =
            !dadosEscolhidos.servico;

    }


    if (numero === 2) {

        botaoAvancar.disabled =
            !dadosEscolhidos.barbeiro;

    }


    if (numero === 3) {

        prepararEtapaData();

    }


    if (numero === 4) {

        prepararEtapaConfirmacao();

    }

}


botaoVoltar.addEventListener(
    'click',
    () => {

        if (etapaAtual > 1) {

            irParaEtapa(
                etapaAtual - 1
            );

        }

    }
);


botaoAvancar.addEventListener(
    'click',
    async () => {

        if (etapaAtual < 4) {

            irParaEtapa(
                etapaAtual + 1
            );


            if (etapaAtual === 2) {

                carregarBarbeiros();

            }

        } else {

            await enviarAgendamento();

        }

    }
);



// =====================================================
// ENVIO
// =====================================================

async function enviarAgendamento() {

    const nome =
        document
            .getElementById('nome-cliente')
            .value
            .trim();


    const telefone =
        document
            .getElementById('telefone-cliente')
            .value
            .trim();


    const mensagemErro =
        document.getElementById(
            'mensagem-erro'
        );


    mensagemErro.textContent = '';


    if (!nome || !telefone) {

        mensagemErro.textContent =
            'Preencha seu nome e telefone.';

        return;

    }


    botaoAvancar.disabled = true;

    botaoAvancar.textContent =
        'Agendando...';


    try {

        const resposta =
            await fetch(
                '/api/publico/agendar',
                {

                    method: 'POST',

                    headers: {
                        'Content-Type':
                            'application/json'
                    },

                    body: JSON.stringify({

                        nome,

                        telefone,

                        servico_id:
                            dadosEscolhidos.servico.id,

                        barbeiro_id:
                            dadosEscolhidos.barbeiro.id,

                        data:
                            dadosEscolhidos.data,

                        hora:
                            dadosEscolhidos.hora

                    })

                }
            );


        const dados =
            await resposta.json();


        if (!resposta.ok) {

            mensagemErro.textContent =
                dados.erro ||
                'Erro ao criar agendamento.';


            botaoAvancar.disabled = false;

            botaoAvancar.textContent =
                'Confirmar agendamento';

            return;

        }


        mostrarSucesso();


    } catch (erro) {

        console.error(erro);


        mensagemErro.textContent =
            'Erro ao conectar com o servidor.';


        botaoAvancar.disabled = false;

        botaoAvancar.textContent =
            'Confirmar agendamento';

    }

}



// =====================================================
// SUCESSO
// =====================================================

function mostrarSucesso() {

    document
        .querySelectorAll('.etapa-conteudo')
        .forEach(el =>
            el.classList.remove('ativa')
        );


    document.querySelector(
        '.etapas'
    ).style.display = 'none';


    document.querySelector(
        '.navegacao-etapas'
    ).style.display = 'none';


    const [
        ano,
        mes,
        dia
    ] =
        dadosEscolhidos.data.split('-');


    document.getElementById(
        'detalhes-sucesso'
    ).textContent =

        `${dadosEscolhidos.servico.nome} com ` +

        `${dadosEscolhidos.barbeiro.nome}, ` +

        `dia ${dia}/${mes}/${ano} ` +

        `às ${dadosEscolhidos.hora}. ` +

        `Te esperamos!`;


    document
        .getElementById('tela-sucesso')
        .classList.add('ativa');

}



// =====================================================
// UTILITÁRIOS
// =====================================================

function formatarMoeda(valor) {

    return Number(valor).toLocaleString(
        'pt-BR',
        {
            style: 'currency',
            currency: 'BRL'
        }
    );

}


function escaparHtml(texto) {

    const div =
        document.createElement('div');

    div.textContent = texto;

    return div.innerHTML;

}



// =====================================================
// INÍCIO
// =====================================================

botaoVoltar.style.visibility = 'hidden';

carregarServicos();