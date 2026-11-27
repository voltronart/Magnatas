const {
  listarAgendamentos,
  buscarAgendamentoPorId,
  criarAgendamento,
  atualizarAgendamento,
  iniciarAtendimento,
  finalizarAtendimento,
  excluirAgendamento
} = require('./agendamentosService');


async function listar(req, res) {
    try {
        const agendamentos = await listarAgendamentos(
            req.session.usuario
        );

        return res.json({ agendamentos });

    } catch (erro) {
        console.error('Erro ao listar agendamentos:', erro);

        // Erros de autorização e unidade não configurada.
        if (
            erro.codigo === 'ACESSO_NAO_AUTORIZADO' ||
            erro.codigo === 'UNIDADE_NAO_DEFINIDA'
        ) {
            return res.status(403).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message
            });
        }

        return res.status(500).json({
            ok: false,
            erro: 'Erro ao buscar agendamentos.'
        });
    }
}



async function buscarPorId(req, res) {
    try {
        const agendamento = await buscarAgendamentoPorId(
            req.params.id,
            req.session.usuario
        );

        if (!agendamento) {
            return res.status(404).json({
                erro: 'Agendamento não encontrado.'
            });
        }

        return res.json({ agendamento });

    } catch (erro) {
        // Usuário sem permissão
        if (erro.codigo === 'ACESSO_NAO_AUTORIZADO') {
            return res.status(403).json({
                erro: erro.message
            });
        }

        // Usuário sem unidade vinculada
        if (erro.codigo === 'UNIDADE_NAO_DEFINIDA') {
            return res.status(403).json({
                erro: erro.message
            });
        }

        console.error('Erro ao buscar agendamento:', erro);

        return res.status(500).json({
            erro: 'Erro ao buscar agendamento.'
        });
    }
}





function validarDados(body, parcial = false) {
    try {
        if (
            !body ||
            typeof body !== 'object' ||
            Array.isArray(body)
        ) {
            return 'Informe dados válidos.';
        }

        // Não permite PATCH sem nenhum campo.
        if (parcial && Object.keys(body).length === 0) {
            return 'Informe pelo menos um campo para atualizar.';
        }

        // Aceita somente os campos previstos.
        const camposPermitidos = [
            'cliente_id',
            'servico_id',
            'barbeiro_id',
            'data_hora',
            'status',
            'observacoes',
            'valor_total'
        ];

        const campoDesconhecido = Object.keys(body).find(
            campo => !camposPermitidos.includes(campo)
        );

        if (campoDesconhecido) {
            return `Campo não permitido: ${campoDesconhecido}.`;
        }

        // Cliente: obrigatório na criação, validado se enviado no PATCH.
        if (!parcial || body.cliente_id !== undefined) {
            const clienteId = Number(body.cliente_id);

            if (
                !body.cliente_id ||
                !Number.isInteger(clienteId) ||
                clienteId <= 0
            ) {
                return 'Informe um cliente válido.';
            }
        }

        // Serviço: obrigatório na criação, validado se enviado no PATCH.
        if (!parcial || body.servico_id !== undefined) {
            const servicoId = Number(body.servico_id);

            if (
                !body.servico_id ||
                !Number.isInteger(servicoId) ||
                servicoId <= 0
            ) {
                return 'Informe um serviço válido.';
            }
        }

        // Barbeiro: validado somente quando enviado.
        if (body.barbeiro_id !== undefined) {
            const barbeiroId = Number(body.barbeiro_id);

            if (
                !body.barbeiro_id ||
                !Number.isInteger(barbeiroId) ||
                barbeiroId <= 0
            ) {
                return 'Informe um barbeiro válido.';
            }
        }

        // Data e horário: obrigatórios na criação.
        if (!parcial || body.data_hora !== undefined) {
            if (!body.data_hora) {
                return 'Informe a data e hora.';
            }

            const dataHora = new Date(body.data_hora);

            if (Number.isNaN(dataHora.getTime())) {
                return 'Informe uma data e hora válidas.';
            }
        }

        // Valida o status quando enviado.
        if (body.status !== undefined) {
            const statusPermitidos = [
                'AGENDADO',
                'CONFIRMADO',
                'NAO_COMPARECEU'
            ];

            if (!statusPermitidos.includes(body.status)) {
                return 'Informe um status válido.';
            }
        }

        // Observações aceitam texto ou null para apagar.
        if (
            body.observacoes !== undefined &&
            body.observacoes !== null &&
            typeof body.observacoes !== 'string'
        ) {
            return 'As observações devem ser um texto válido.';
        }

        // Valor total: obrigatório na criação e validado quando enviado no PATCH.
if (body.valor_total !== undefined) {
    const valor = String(body.valor_total ?? '').trim();

    if (!/^\d+(\.\d{1,2})?$/.test(valor)) {
        return 'Informe um valor total válido.';
    }

    const numero = Number(valor);

    if (!Number.isFinite(numero) || numero < 0 || numero > 99999999.99) {
        return 'O valor total deve estar entre 0 e 99.999.999,99.';
    }
}

        return null;

    } catch (erro) {
        console.error('Erro ao validar dados do agendamento:', erro);
        return 'Não foi possível validar os dados informados.';
    }
}






/* =====================================================
   VALIDAR ID DO AGENDAMENTO
===================================================== */

function validarIdAgendamento(id) {
    const agendamentoId = Number(id);

    if (!Number.isInteger(agendamentoId) || agendamentoId <= 0) {
        return null;
    }

    return agendamentoId;
}



async function criar(req, res) {
    const erroValidacao = validarDados(req.body);

    if (erroValidacao) {
        return res.status(400).json({
            erro: erroValidacao
        });
    }

    try {
        const agendamento = await criarAgendamento(
            req.body,
            req.session.usuario
        );

        return res.status(201).json({
            ok: true,
            agendamento
        });

    } catch (erro) {

        // Usuário sem autorização ou sem unidade.
        if (
            erro.codigo === 'ACESSO_NAO_AUTORIZADO' ||
            erro.codigo === 'UNIDADE_NAO_DEFINIDA'
        ) {
            return res.status(403).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message
            });
        }

        // Dados inválidos para a criação.
        const errosValidacao = [
            'BARBEIRO_OBRIGATORIO',
            'BARBEIRO_INVALIDO',
            'CLIENTE_INVALIDO',
            'SERVICO_INVALIDO',
            'DATA_HORA_INVALIDA',
            'VALOR_TOTAL_INVALIDO'
        ];

        if (errosValidacao.includes(erro.codigo)) {
            return res.status(400).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message
            });
        }

        // Horário bloqueado.
        if (erro.codigo === 'HORARIO_BLOQUEADO') {
            return res.status(409).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message,
                bloqueios: erro.bloqueios
            });
        }

        // Conflito com outro agendamento.
        if (erro.codigo === 'AGENDAMENTO_CONFLITANTE') {
            return res.status(409).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message,
                conflitos: erro.conflitos
            });
        }

        console.error('Erro ao criar agendamento:', erro);

        return res.status(500).json({
            ok: false,
            erro: 'Erro ao criar agendamento.'
        });
    }
}






async function atualizar(req, res) {
    const erroValidacao = validarDados(req.body,true);

    if (erroValidacao) {
        return res.status(400).json({
            ok: false,
            erro: erroValidacao
        });
    }

    const id = validarIdAgendamento(req.params.id);

    if (!id) {
        return res.status(400).json({
            ok: false,
            codigo: 'ID_INVALIDO',
            erro: 'ID do agendamento inválido.'
        });
    }

    try {
        const agendamento = await atualizarAgendamento(
            id,
            req.body,
            req.session.usuario
        );

        if (!agendamento) {
            return res.status(404).json({
                ok: false,
                erro: 'Agendamento não encontrado.'
            });
        }

        return res.json({
            ok: true,
            agendamento
        });

    } catch (erro) {

        // Erros de autorização e unidade
        if (
            erro.codigo === 'ACESSO_NAO_AUTORIZADO' ||
            erro.codigo === 'UNIDADE_NAO_DEFINIDA'
        ) {
            return res.status(403).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message
            });
        }

        // Erros de dados enviados
           const errosDeValidacao = [
              'STATUS_INVALIDO',
              'DATA_HORA_INVALIDA',
              'BARBEIRO_OBRIGATORIO',
              'BARBEIRO_INVALIDO',
              'CLIENTE_INVALIDO',
              'SERVICO_INVALIDO',
                'VALOR_TOTAL_INVALIDO'
                 ];

        if (errosDeValidacao.includes(erro.codigo)) {
            return res.status(400).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message
            });
        }

        // Erros relacionados ao estado do agendamento
        const errosDeConflito = [
            'FINALIZACAO_EXCLUSIVA',
            'CANCELAMENTO_EXCLUSIVO',
            'ATENDIMENTO_CONCLUIDO',
            'AGENDAMENTO_CANCELADO',
            'HORARIO_BLOQUEADO',
            'AGENDAMENTO_CONFLITANTE'
        ];

        if (errosDeConflito.includes(erro.codigo)) {
            return res.status(409).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message,
                bloqueios: erro.bloqueios,
                conflitos: erro.conflitos
            });
        }

        // Erros inesperados
        console.error('Erro ao atualizar agendamento:', erro);

        return res.status(500).json({
            ok: false,
            erro: 'Erro interno ao atualizar agendamento.'
        });
    }
}



/* =====================================================
   CANCELAR AGENDAMENTO
===================================================== */


async function excluir(req, res) {
    const id = validarIdAgendamento(req.params.id);

    if (!id) {
        return res.status(400).json({
            ok: false,
            codigo: 'ID_INVALIDO',
            erro: 'ID do agendamento inválido.'
        });
    }

    try {
        const cancelou = await excluirAgendamento(
            id,
            req.session.usuario
        );

        if (!cancelou) {
            return res.status(404).json({
                ok: false,
                codigo: 'AGENDAMENTO_NAO_ENCONTRADO',
                erro: 'Agendamento não encontrado.'
            });
        }

        return res.json({
            ok: true,
            mensagem: 'Agendamento cancelado com sucesso.'
        });

    } catch (erro) {

        // Verifica autorização e unidade
        if (
            erro.codigo === 'ACESSO_NAO_AUTORIZADO' ||
            erro.codigo === 'UNIDADE_NAO_DEFINIDA'
        ) {
            return res.status(403).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message
            });
        }

        // Atendimento concluído ou já cancelado
        if (
            erro.codigo === 'ATENDIMENTO_CONCLUIDO' ||
            erro.codigo === 'AGENDAMENTO_CANCELADO'
        ) {
            return res.status(409).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message
            });
        }

        // Erros inesperados
        console.error('Erro ao cancelar agendamento:', erro);

        return res.status(500).json({
            ok: false,
            codigo: 'ERRO_INTERNO',
            erro: 'Erro interno ao cancelar agendamento.'
        });
    }
}



/* =====================================================
   INICIAR ATENDIMENTO
===================================================== */


async function iniciar(req, res) {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            ok: false,
            codigo: 'ID_INVALIDO',
            erro: 'ID do agendamento inválido.'
        });
    }

    try {
        const agendamento = await iniciarAtendimento(
            id,
            req.session.usuario
        );

        return res.json({
            ok: true,
            mensagem: 'Atendimento iniciado com sucesso.',
            agendamento
        });

    } catch (erro) {

        // Usuário sem permissão ou unidade não definida
        if (
            erro.codigo === 'ACESSO_NAO_AUTORIZADO' ||
            erro.codigo === 'UNIDADE_NAO_DEFINIDA'
        ) {
            return res.status(403).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message
            });
        }

        // Agendamento não encontrado ou fora do acesso permitido
        if (erro.codigo === 'NAO_ENCONTRADO') {
            return res.status(404).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message
            });
        }

        // Atendimento já iniciado ou status inválido
        if (
            erro.codigo === 'JA_INICIADO' ||
            erro.codigo === 'STATUS_INVALIDO'
        ) {
            return res.status(409).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message
            });
        }

        // Erros inesperados
        console.error('[ERRO AO INICIAR ATENDIMENTO]', erro);

        return res.status(500).json({
            ok: false,
            codigo: 'ERRO_INTERNO',
            erro: 'Erro interno ao iniciar atendimento.'
        });
    }
}


/* =====================================================
   FINALIZAR ATENDIMENTO
===================================================== */


async function finalizar(req, res) {
    const id = Number(req.params.id);
    const { forma_pagamento } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            ok: false,
            codigo: 'ID_INVALIDO',
            erro: 'ID do agendamento inválido.'
        });
    }

    if (!forma_pagamento) {
        return res.status(400).json({
            ok: false,
            codigo: 'PAGAMENTO_OBRIGATORIO',
            erro: 'Selecione a forma de pagamento.'
        });
    }

    try {
        const agendamento = await finalizarAtendimento(
            id,
            forma_pagamento,
            req.session.usuario
        );

        return res.json({
            ok: true,
            mensagem: 'Atendimento finalizado com sucesso.',
            agendamento
        });

    } catch (erro) {

        // Verifica autorização e unidade
        if (
            erro.codigo === 'ACESSO_NAO_AUTORIZADO' ||
            erro.codigo === 'UNIDADE_NAO_DEFINIDA'
        ) {
            return res.status(403).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message
            });
        }

        // Agendamento não encontrado ou fora do acesso permitido
        if (erro.codigo === 'NAO_ENCONTRADO') {
            return res.status(404).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message
            });
        }

        // Erros de estado do atendimento
        const errosDeConflito = [
            'JA_FINALIZADO',
            'NAO_INICIADO',
            'STATUS_INVALIDO'
        ];

        if (errosDeConflito.includes(erro.codigo)) {
            return res.status(409).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message
            });
        }

        // Erro relacionado ao pagamento
        if (erro.codigo === 'PAGAMENTO_OBRIGATORIO') {
            return res.status(400).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message
            });
        }

        // Erros inesperados
        console.error('[ERRO AO FINALIZAR ATENDIMENTO]', erro);

        return res.status(500).json({
            ok: false,
            codigo: 'ERRO_INTERNO',
            erro: 'Erro interno ao finalizar atendimento.'
        });
    }
}


module.exports = { listar, buscarPorId, criar, atualizar, excluir, iniciar, finalizar };