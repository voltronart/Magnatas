const pool = require('../../db/pool');


/* =====================================================
   VALIDAR USUÁRIO COM ACESSO À AGENDA
===================================================== */

async function validarUsuarioAgenda(usuario, conexao = pool) {
    try {
        // Verifica se existe um usuário identificado
        if (!usuario || !Number.isInteger(usuario.id)) {
            const erro = new Error('Usuário não identificado.');
            erro.codigo = 'ACESSO_NAO_AUTORIZADO';
            throw erro;
        }

        // Busca os dados atuais do usuário no banco
        const resultado = await conexao.query(
            `SELECT id, nome, cargo, unidade_id, ativo
             FROM usuarios
             WHERE id = $1`,
            [usuario.id]
        );

        const usuarioBanco = resultado.rows[0];

        // Usuário inexistente ou desativado
        if (!usuarioBanco || !usuarioBanco.ativo) {
            const erro = new Error('Usuário sem acesso à agenda.');
            erro.codigo = 'ACESSO_NAO_AUTORIZADO';
            throw erro;
        }

        // Somente esses cargos podem acessar a agenda
        if (!['BARBEIRO', 'ADMIN_REDE'].includes(usuarioBanco.cargo)) {
            const erro = new Error('Cargo sem permissão para acessar a agenda.');
            erro.codigo = 'ACESSO_NAO_AUTORIZADO';
            throw erro;
        }

        // A unidade é obrigatória para limitar o acesso
        if (!usuarioBanco.unidade_id) {
            const erro = new Error('Usuário sem unidade definida.');
            erro.codigo = 'UNIDADE_NAO_DEFINIDA';
            throw erro;
        }

        return usuarioBanco;

    } catch (erro) {
        // Erros esperados de permissão não precisam gerar log interno
        if (
            !['ACESSO_NAO_AUTORIZADO', 'UNIDADE_NAO_DEFINIDA']
                .includes(erro.codigo)
        ) {
            console.error('Erro ao validar usuário da agenda:', erro);
        }

        throw erro;
    }
}


/* =====================================================
   VERIFICAR SE O HORÁRIO ESTÁ BLOQUEADO
===================================================== */



async function verificarBloqueioAgenda(
    conexao,
    barbeiroId,
    dataHora,
    duracaoMinutos,
    unidadeId
) {
    try {
        const resultado = await conexao.query(
            `SELECT
                b.id,
                b.barbeiro_id,
                b.unidade_id,
                b.inicio,
                b.fim
             FROM bloqueios_agenda b
             WHERE b.ativo = TRUE
               AND b.unidade_id = $4
               AND b.barbeiro_id = $1
               AND b.inicio < (
                    $2::timestamp +
                    ($3 * INTERVAL '1 minute')
               )
               AND b.fim > $2::timestamp
             ORDER BY b.inicio ASC`,
            [
                barbeiroId,
                dataHora,
                duracaoMinutos,
                unidadeId
            ]
        );

        if (resultado.rows.length > 0) {
            const erro = new Error(
                'Este horário está bloqueado na agenda.'
            );

            erro.codigo = 'HORARIO_BLOQUEADO';
            erro.bloqueios = resultado.rows;

            throw erro;
        }

        return true;

    } catch (erro) {
        if (erro.codigo !== 'HORARIO_BLOQUEADO') {
            console.error(
                'Erro ao verificar bloqueios da agenda:',
                erro
            );
        }

        throw erro;
    }
}




/* =====================================================
   VERIFICAR CONFLITO ENTRE AGENDAMENTOS
===================================================== */


async function verificarConflitoAgendamento(
    conexao,
    barbeiroId,
    dataHora,
    duracaoMinutos,
    unidadeId,
    agendamentoIdExcluir = null
) {
    try {
    const resultado = await conexao.query(
    `SELECT
        a.id,
        a.data_hora,
        a.barbeiro_id,
        a.status,
        c.nome AS cliente_nome,
        s.nome AS servico_nome,
        s.duracao_minutos
     FROM agendamentos a
     JOIN clientes c ON c.id = a.cliente_id
     JOIN servicos s ON s.id = a.servico_id
     WHERE
        a.unidade_id = $4
        AND (
            a.barbeiro_id = $1
            OR a.barbeiro_id IS NULL
            OR $1::INTEGER IS NULL
        )
        AND a.status IN ('AGENDADO', 'CONFIRMADO')
        AND (
            $5::INTEGER IS NULL
            OR a.id <> $5
        )
        AND a.data_hora < (
            $2::timestamp +
            ($3 * INTERVAL '1 minute')
        )
        AND (
            a.data_hora +
            (s.duracao_minutos * INTERVAL '1 minute')
        ) > $2::timestamp
     ORDER BY a.data_hora ASC`,
    [
        barbeiroId ?? null,
        dataHora,
        duracaoMinutos,
        unidadeId,
        agendamentoIdExcluir
    ]
);


        if (resultado.rows.length > 0) {
            const erro = new Error(
                'Este horário já possui um agendamento conflitante.'
            );

            erro.codigo = 'AGENDAMENTO_CONFLITANTE';
            erro.conflitos = resultado.rows;

            throw erro;
        }

        return true;

    } catch (erro) {
        if (erro.codigo !== 'AGENDAMENTO_CONFLITANTE') {
            console.error(
                'Erro ao verificar conflito entre agendamentos:',
                erro
            );
        }

        throw erro;
    }
}





async function listarAgendamentos(usuario) {
    try {
        // Confirma as permissões e busca os dados atuais no banco.
        const usuarioBanco = await validarUsuarioAgenda(usuario);

        let filtro;
        let parametros;

        // Barbeiro consulta somente a própria agenda.
        if (usuarioBanco.cargo === 'BARBEIRO') {
            filtro = `
                WHERE a.barbeiro_id = $1
                  AND a.unidade_id = $2
                  AND a.status <> 'CANCELADO'
            `;

            parametros = [
                usuarioBanco.id,
                usuarioBanco.unidade_id
            ];

        // Administrador consulta todos os profissionais da própria unidade.
        } else if (usuarioBanco.cargo === 'ADMIN_REDE') {
            filtro = `
                WHERE a.unidade_id = $1
                  AND a.status <> 'CANCELADO'
            `;

            parametros = [usuarioBanco.unidade_id];
        }

        const resultado = await pool.query(
            `SELECT
                a.id,
                a.data_hora,
                a.data_hora_inicio_real,
                a.data_hora_fim_real,
                a.status,
                a.observacoes,
                a.caixa_movimentacao_id,

                c.id AS cliente_id,
                c.nome AS cliente_nome,
                c.telefone AS cliente_telefone,

                s.id AS servico_id,
                s.nome AS servico_nome,
                s.duracao_minutos,
                s.preco,

                u.id AS barbeiro_id,
                u.nome AS barbeiro_nome

            FROM agendamentos a

            JOIN clientes c ON c.id = a.cliente_id
            JOIN servicos s ON s.id = a.servico_id
            LEFT JOIN usuarios u ON u.id = a.barbeiro_id

            ${filtro}

            ORDER BY a.data_hora ASC`,
            parametros
        );

        return resultado.rows;

    } catch (erro) {
        if (
            ![
                'ACESSO_NAO_AUTORIZADO',
                'UNIDADE_NAO_DEFINIDA'
            ].includes(erro.codigo)
        ) {
            console.error('Erro ao listar agendamentos:', erro);
        }

        throw erro;
    }
}




/* =====================================================
   BUSCAR AGENDAMENTO POR ID
===================================================== */

async function buscarAgendamentoPorId(id, usuario) {
    try {
        // Confirma as permissões e busca os dados atuais do usuário.
        const usuarioBanco = await validarUsuarioAgenda(usuario);

        let filtro;
        let parametros;

        // Barbeiro só pode consultar os próprios agendamentos.
        if (usuarioBanco.cargo === 'BARBEIRO') {
            filtro = `
                WHERE a.id = $1
                  AND a.barbeiro_id = $2
                  AND a.unidade_id = $3
                  AND a.status <> 'CANCELADO'
            `;

            parametros = [
                id,
                usuarioBanco.id,
                usuarioBanco.unidade_id
            ];

        // Administrador pode consultar qualquer agendamento da própria unidade.
        } else if (usuarioBanco.cargo === 'ADMIN_REDE') {
            filtro = `
                WHERE a.id = $1
                  AND a.unidade_id = $2
                  AND a.status <> 'CANCELADO'
            `;

            parametros = [
                id,
                usuarioBanco.unidade_id
            ];
        }

        const resultado = await pool.query(
            `SELECT
                a.id,
                a.data_hora,
                a.status,
                a.observacoes,
                a.cliente_id,
                a.servico_id,
                a.barbeiro_id,
                a.caixa_movimentacao_id
             FROM agendamentos a
             ${filtro}`,
            parametros
        );

        return resultado.rows[0] || null;

    } catch (erro) {
        if (
            ![
                'ACESSO_NAO_AUTORIZADO',
                'UNIDADE_NAO_DEFINIDA'
            ].includes(erro.codigo)
        ) {
            console.error('Erro ao buscar agendamento:', erro);
        }

        throw erro;
    }
}


async function criarAgendamento(dados, usuario) {
    const conexao = await pool.connect();

    let transacaoIniciada = false;

    try {
        const {
            cliente_id,
            servico_id,
            barbeiro_id,
            data_hora,
            observacoes
        } = dados;

        await conexao.query('BEGIN');
        transacaoIniciada = true;

        // Valida o usuário diretamente no banco.
        const usuarioBanco = await validarUsuarioAgenda(
            usuario,
            conexao
        );

        // Utiliza a mesma trava do módulo de bloqueios.
        await conexao.query(
            'SELECT pg_advisory_xact_lock($1)',
            [741852]
        );

        // Define quem será o barbeiro do agendamento.
        let barbeiroId;

        if (usuarioBanco.cargo === 'BARBEIRO') {
            // Barbeiro só pode criar agendamentos para si mesmo.
            barbeiroId = usuarioBanco.id;

        } else if (usuarioBanco.cargo === 'ADMIN_REDE') {
            // Administrador precisa escolher um profissional.
            if (
                !Number.isInteger(Number(barbeiro_id)) ||
                Number(barbeiro_id) <= 0
            ) {
                const erro = new Error(
                    'É obrigatório selecionar um barbeiro.'
                );
                erro.codigo = 'BARBEIRO_OBRIGATORIO';
                throw erro;
            }

            barbeiroId = Number(barbeiro_id);
        }

        // Confirma se o barbeiro está ativo e pertence à unidade.
        const consultaBarbeiro = await conexao.query(
            `SELECT id
             FROM usuarios
             WHERE id = $1
               AND cargo = 'BARBEIRO'
               AND ativo = TRUE
               AND unidade_id = $2`,
            [
                barbeiroId,
                usuarioBanco.unidade_id
            ]
        );

        if (consultaBarbeiro.rows.length === 0) {
            const erro = new Error(
                'Barbeiro inválido ou pertencente a outra unidade.'
            );
            erro.codigo = 'BARBEIRO_INVALIDO';
            throw erro;
        }

        // Confirma se o cliente pertence à unidade
        // ou ainda está sem unidade vinculada.
        const consultaCliente = await conexao.query(
            `SELECT id
             FROM clientes
             WHERE id = $1
               AND (unidade_id = $2 OR unidade_id IS NULL)`,
            [
                cliente_id,
                usuarioBanco.unidade_id
            ]
        );

        if (consultaCliente.rows.length === 0) {
            const erro = new Error(
                'Cliente não encontrado ou pertencente a outra unidade.'
            );
            erro.codigo = 'CLIENTE_INVALIDO';
            throw erro;
        }

        // Busca serviço ativo pertencente à unidade
        // ou ainda sem unidade vinculada.
        const consultaServico = await conexao.query(
            `SELECT id, duracao_minutos
             FROM servicos
             WHERE id = $1
               AND ativo = TRUE
               AND (unidade_id = $2 OR unidade_id IS NULL)`,
            [
                servico_id,
                usuarioBanco.unidade_id
            ]
        );

        if (consultaServico.rows.length === 0) {
            const erro = new Error(
                'Serviço não encontrado, inativo ou pertencente a outra unidade.'
            );
            erro.codigo = 'SERVICO_INVALIDO';
            throw erro;
        }

        const duracaoMinutos =
            consultaServico.rows[0].duracao_minutos;

        // Verifica se o período está bloqueado.
        await verificarBloqueioAgenda(
            conexao,
            barbeiroId,
            data_hora,
            duracaoMinutos,
            usuarioBanco.unidade_id
        );

        // Verifica se existe outro agendamento no horário.
        await verificarConflitoAgendamento(
            conexao,
            barbeiroId,
            data_hora,
            duracaoMinutos,
            usuarioBanco.unidade_id
        );

        // Insere o agendamento com a unidade definida pelo backend.
        const resultado = await conexao.query(
            `INSERT INTO agendamentos
                (
                    cliente_id,
                    servico_id,
                    barbeiro_id,
                    data_hora,
                    observacoes,
                    unidade_id
                )
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING
                id,
                cliente_id,
                servico_id,
                barbeiro_id,
                data_hora,
                status,
                observacoes,
                unidade_id`,
            [
                cliente_id,
                servico_id,
                barbeiroId,
                data_hora,
                observacoes || null,
                usuarioBanco.unidade_id
            ]
        );

        await conexao.query('COMMIT');
        transacaoIniciada = false;

        return resultado.rows[0];

    } catch (erro) {
        if (transacaoIniciada) {
            try {
                await conexao.query('ROLLBACK');
            } catch (erroRollback) {
                console.error(
                    'Erro ao desfazer criação de agendamento:',
                    erroRollback
                );
            }
        }

        // Erros esperados não precisam aparecer como falhas internas.
        const errosEsperados = [
            'ACESSO_NAO_AUTORIZADO',
            'UNIDADE_NAO_DEFINIDA',
            'BARBEIRO_OBRIGATORIO',
            'BARBEIRO_INVALIDO',
            'CLIENTE_INVALIDO',
            'SERVICO_INVALIDO',
            'HORARIO_BLOQUEADO',
            'AGENDAMENTO_CONFLITANTE'
        ];

        if (!errosEsperados.includes(erro.codigo)) {
            console.error('Erro ao criar agendamento:', erro);
        }

        throw erro;

    } finally {
        conexao.release();
    }
}






async function atualizarAgendamento(id, dados = {}, usuario) {
    const conexao = await pool.connect();

    let transacaoIniciada = false;

    try {
        await conexao.query('BEGIN');
        transacaoIniciada = true;

        // Valida o usuário diretamente no banco.
        const usuarioBanco = await validarUsuarioAgenda(
            usuario,
            conexao
        );

        // Mesma trava utilizada nas operações de bloqueio e criação.
        await conexao.query(
            'SELECT pg_advisory_xact_lock($1)',
            [741852]
        );

        // Busca o agendamento respeitando as permissões.
        let consultaAtual;

        if (usuarioBanco.cargo === 'BARBEIRO') {
            consultaAtual = await conexao.query(
                `SELECT
                    id,
                    cliente_id,
                    servico_id,
                    barbeiro_id,
                    data_hora,
                    status,
                    observacoes,
                    caixa_movimentacao_id
                 FROM agendamentos
                 WHERE id = $1
                   AND barbeiro_id = $2
                   AND unidade_id = $3
                 FOR UPDATE`,
                [
                    id,
                    usuarioBanco.id,
                    usuarioBanco.unidade_id
                ]
            );

        } else {
            consultaAtual = await conexao.query(
                `SELECT
                    id,
                    cliente_id,
                    servico_id,
                    barbeiro_id,
                    data_hora,
                    status,
                    observacoes,
                    caixa_movimentacao_id
                 FROM agendamentos
                 WHERE id = $1
                   AND unidade_id = $2
                 FOR UPDATE`,
                [
                    id,
                    usuarioBanco.unidade_id
                ]
            );
        }

        // Não revela registros de outros profissionais ou unidades.
        if (consultaAtual.rows.length === 0) {
            await conexao.query('ROLLBACK');
            transacaoIniciada = false;

            return null;
        }

        const agendamentoAtual = consultaAtual.rows[0];

        // Monta o estado final preservando os campos não enviados.
        const clienteId = dados.cliente_id !== undefined
            ? dados.cliente_id
            : agendamentoAtual.cliente_id;

        const servicoId = dados.servico_id !== undefined
            ? dados.servico_id
            : agendamentoAtual.servico_id;

        const dataHora = dados.data_hora !== undefined
            ? dados.data_hora
            : agendamentoAtual.data_hora;

        const observacoes = dados.observacoes !== undefined
            ? dados.observacoes
            : agendamentoAtual.observacoes;

        const novoStatus = dados.status !== undefined
            ? dados.status
            : agendamentoAtual.status;

        // Valida a data e o horário finais.
        if (
            !dataHora ||
            Number.isNaN(new Date(dataHora).getTime())
        ) {
            const erro = new Error(
                'Data e horário do agendamento inválidos.'
            );
            erro.codigo = 'DATA_HORA_INVALIDA';
            throw erro;
        }

        // A finalização possui uma função própria.
        if (novoStatus === 'CONCLUIDO') {
            const erro = new Error(
                'Utilize a função de finalização do atendimento.'
            );
            erro.codigo = 'FINALIZACAO_EXCLUSIVA';
            throw erro;
        }

        // O cancelamento possui uma função própria.
        if (novoStatus === 'CANCELADO') {
            const erro = new Error(
                'Utilize a função específica de cancelamento.'
            );
            erro.codigo = 'CANCELAMENTO_EXCLUSIVO';
            throw erro;
        }

        // Não permite alterar atendimentos concluídos.
        if (agendamentoAtual.status === 'CONCLUIDO') {
            const erro = new Error(
                'Não é possível alterar um atendimento concluído.'
            );
            erro.codigo = 'ATENDIMENTO_CONCLUIDO';
            throw erro;
        }

        // Não permite alterar agendamentos cancelados.
        if (agendamentoAtual.status === 'CANCELADO') {
            const erro = new Error(
                'Não é possível alterar um agendamento cancelado.'
            );
            erro.codigo = 'AGENDAMENTO_CANCELADO';
            throw erro;
        }

        // Aceita somente os status operacionais permitidos.
        const statusPermitidos = [
            'AGENDADO',
            'CONFIRMADO',
            'NAO_COMPARECEU'
        ];

        if (!statusPermitidos.includes(novoStatus)) {
            const erro = new Error(
                'Status de agendamento inválido.'
            );
            erro.codigo = 'STATUS_INVALIDO';
            throw erro;
        }

        // Define o barbeiro responsável.
        let barbeiroId;

        if (usuarioBanco.cargo === 'BARBEIRO') {
            // O barbeiro permanece responsável pelo próprio agendamento.
            barbeiroId = usuarioBanco.id;

        } else {
            // Administrador mantém o barbeiro atual se não enviar outro.
            barbeiroId = dados.barbeiro_id !== undefined
                ? Number(dados.barbeiro_id)
                : agendamentoAtual.barbeiro_id;

            if (
                !Number.isInteger(barbeiroId) ||
                barbeiroId <= 0
            ) {
                const erro = new Error(
                    'Barbeiro inválido.'
                );
                erro.codigo = 'BARBEIRO_INVALIDO';
                throw erro;
            }
        }

        // Confirma se o barbeiro está ativo e pertence à unidade.
        const consultaBarbeiro = await conexao.query(
            `SELECT id
             FROM usuarios
             WHERE id = $1
               AND cargo = 'BARBEIRO'
               AND ativo = TRUE
               AND unidade_id = $2`,
            [
                barbeiroId,
                usuarioBanco.unidade_id
            ]
        );

        if (consultaBarbeiro.rows.length === 0) {
            const erro = new Error(
                'Barbeiro inválido ou pertencente a outra unidade.'
            );
            erro.codigo = 'BARBEIRO_INVALIDO';
            throw erro;
        }

        // Confirma se o cliente pertence à unidade
        // ou ainda não possui unidade vinculada.
        const consultaCliente = await conexao.query(
            `SELECT id
             FROM clientes
             WHERE id = $1
               AND (unidade_id = $2 OR unidade_id IS NULL)`,
            [
                clienteId,
                usuarioBanco.unidade_id
            ]
        );

        if (consultaCliente.rows.length === 0) {
            const erro = new Error(
                'Cliente inválido ou pertencente a outra unidade.'
            );
            erro.codigo = 'CLIENTE_INVALIDO';
            throw erro;
        }

        // Confirma se o serviço está ativo e pertence à unidade.
        const consultaServico = await conexao.query(
            `SELECT id, duracao_minutos
             FROM servicos
             WHERE id = $1
               AND ativo = TRUE
               AND (unidade_id = $2 OR unidade_id IS NULL)`,
            [
                servicoId,
                usuarioBanco.unidade_id
            ]
        );

        if (consultaServico.rows.length === 0) {
            const erro = new Error(
                'Serviço inválido, inativo ou pertencente a outra unidade.'
            );
            erro.codigo = 'SERVICO_INVALIDO';
            throw erro;
        }

        const duracaoMinutos =
            consultaServico.rows[0].duracao_minutos;

        // Verifica bloqueios e conflitos quando o agendamento
        // estiver ocupando a grade operacional.
        if (['AGENDADO', 'CONFIRMADO'].includes(novoStatus)) {

            await verificarBloqueioAgenda(
                conexao,
                barbeiroId,
                dataHora,
                duracaoMinutos,
                usuarioBanco.unidade_id
            );

            await verificarConflitoAgendamento(
                conexao,
                barbeiroId,
                dataHora,
                duracaoMinutos,
                usuarioBanco.unidade_id,
                Number(id)
            );
        }

        // Atualiza somente depois de todas as validações.
        const resultado = await conexao.query(
            `UPDATE agendamentos
             SET
                cliente_id = $1,
                servico_id = $2,
                barbeiro_id = $3,
                data_hora = $4,
                status = $5,
                observacoes = $6
             WHERE id = $7
               AND unidade_id = $8
             RETURNING
                id,
                cliente_id,
                servico_id,
                barbeiro_id,
                data_hora,
                status,
                observacoes,
                caixa_movimentacao_id,
                unidade_id`,
            [
                clienteId,
                servicoId,
                barbeiroId,
                dataHora,
                novoStatus,
                observacoes,
                id,
                usuarioBanco.unidade_id
            ]
        );

        await conexao.query('COMMIT');
        transacaoIniciada = false;

        return resultado.rows[0];

    } catch (erro) {
        if (transacaoIniciada) {
            try {
                await conexao.query('ROLLBACK');
            } catch (erroRollback) {
                console.error(
                    'Erro ao desfazer atualização:',
                    erroRollback
                );
            }
        }

        const errosEsperados = [
            'ACESSO_NAO_AUTORIZADO',
            'UNIDADE_NAO_DEFINIDA',
            'FINALIZACAO_EXCLUSIVA',
            'CANCELAMENTO_EXCLUSIVO',
            'ATENDIMENTO_CONCLUIDO',
            'AGENDAMENTO_CANCELADO',
            'STATUS_INVALIDO',
            'DATA_HORA_INVALIDA',
            'BARBEIRO_INVALIDO',
            'CLIENTE_INVALIDO',
            'SERVICO_INVALIDO',
            'HORARIO_BLOQUEADO',
            'AGENDAMENTO_CONFLITANTE'
        ];

        if (!errosEsperados.includes(erro.codigo)) {
            console.error(
                'Erro ao atualizar agendamento:',
                erro
            );
        }

        throw erro;

    } finally {
        conexao.release();
    }
}





async function excluirAgendamento(id, usuario) {
    const conexao = await pool.connect();

    let transacaoIniciada = false;

    try {
        await conexao.query('BEGIN');
        transacaoIniciada = true;

        // Confere as permissões do usuário no banco
        const usuarioBanco = await validarUsuarioAgenda(
            usuario,
            conexao
        );

        // Usa o mesmo bloqueio das operações de criação e atualização
        // para evitar conflitos durante o cancelamento
        await conexao.query(
            'SELECT pg_advisory_xact_lock($1)',
            [741852]
        );

        let consulta;

        // Barbeiro só pode cancelar os próprios agendamentos
        if (usuarioBanco.cargo === 'BARBEIRO') {
            consulta = await conexao.query(
                `SELECT id, status
                 FROM agendamentos
                 WHERE id = $1
                   AND barbeiro_id = $2
                   AND unidade_id = $3
                 FOR UPDATE`,
                [
                    id,
                    usuarioBanco.id,
                    usuarioBanco.unidade_id
                ]
            );
        } else {
            // ADMIN_REDE pode cancelar qualquer agendamento da unidade
            consulta = await conexao.query(
                `SELECT id, status
                 FROM agendamentos
                 WHERE id = $1
                   AND unidade_id = $2
                 FOR UPDATE`,
                [
                    id,
                    usuarioBanco.unidade_id
                ]
            );
        }

        if (consulta.rows.length === 0) {
            await conexao.query('ROLLBACK');
            transacaoIniciada = false;

            return false;
        }

        const agendamento = consulta.rows[0];

        if (agendamento.status === 'CONCLUIDO') {
            const erro = new Error(
                'Não é possível cancelar um atendimento concluído.'
            );
            erro.codigo = 'ATENDIMENTO_CONCLUIDO';
            throw erro;
        }

        if (agendamento.status === 'CANCELADO') {
            const erro = new Error(
                'Este agendamento já foi cancelado.'
            );
            erro.codigo = 'AGENDAMENTO_CANCELADO';
            throw erro;
        }

        // Cancelamento lógico: preserva o registro no banco
        await conexao.query(
            `UPDATE agendamentos
             SET status = 'CANCELADO'
             WHERE id = $1`,
            [id]
        );

        await conexao.query('COMMIT');
        transacaoIniciada = false;

        return true;

    } catch (erro) {
        if (transacaoIniciada) {
            try {
                await conexao.query('ROLLBACK');
            } catch (erroRollback) {
                console.error(
                    'Erro ao desfazer cancelamento:',
                    erroRollback
                );
            }
        }

        const errosEsperados = [
            'ACESSO_NAO_AUTORIZADO',
            'UNIDADE_NAO_DEFINIDA',
            'ATENDIMENTO_CONCLUIDO',
            'AGENDAMENTO_CANCELADO'
        ];

        if (!errosEsperados.includes(erro.codigo)) {
            console.error('Erro ao cancelar agendamento:', erro);
        }

        throw erro;

    } finally {
        conexao.release();
    }
}


/* =====================================================
   INICIAR ATENDIMENTO
===================================================== */



async function iniciarAtendimento(id, usuario) {
    const conexao = await pool.connect();

    let transacaoIniciada = false;

    try {
        await conexao.query('BEGIN');
        transacaoIniciada = true;

        // Confere os dados e as permissões do usuário no banco
        const usuarioBanco = await validarUsuarioAgenda(
            usuario,
            conexao
        );

        let consulta;

        // Barbeiro só pode iniciar os próprios atendimentos
        if (usuarioBanco.cargo === 'BARBEIRO') {
            consulta = await conexao.query(
                `SELECT id, status, data_hora_inicio_real
                 FROM agendamentos
                 WHERE id = $1
                   AND barbeiro_id = $2
                   AND unidade_id = $3
                 FOR UPDATE`,
                [
                    id,
                    usuarioBanco.id,
                    usuarioBanco.unidade_id
                ]
            );
        } else {
            // ADMIN_REDE pode iniciar qualquer atendimento da própria unidade
            consulta = await conexao.query(
                `SELECT id, status, data_hora_inicio_real
                 FROM agendamentos
                 WHERE id = $1
                   AND unidade_id = $2
                 FOR UPDATE`,
                [
                    id,
                    usuarioBanco.unidade_id
                ]
            );
        }

        if (consulta.rows.length === 0) {
            const erro = new Error('Agendamento não encontrado.');
            erro.codigo = 'NAO_ENCONTRADO';
            throw erro;
        }

        const agendamento = consulta.rows[0];

        if (agendamento.data_hora_inicio_real) {
            const erro = new Error(
                'Este atendimento já foi iniciado.'
            );
            erro.codigo = 'JA_INICIADO';
            throw erro;
        }

        if (!['AGENDADO', 'CONFIRMADO'].includes(agendamento.status)) {
            const erro = new Error(
                'Não é possível iniciar um atendimento com este status.'
            );
            erro.codigo = 'STATUS_INVALIDO';
            throw erro;
        }

        const resultado = await conexao.query(
            `UPDATE agendamentos
             SET data_hora_inicio_real =
                 NOW() AT TIME ZONE 'America/Sao_Paulo'
             WHERE id = $1
             RETURNING
                id,
                status,
                data_hora,
                data_hora_inicio_real`,
            [id]
        );

        await conexao.query('COMMIT');
        transacaoIniciada = false;

        return resultado.rows[0];

    } catch (erro) {
        if (transacaoIniciada) {
            try {
                await conexao.query('ROLLBACK');
            } catch (erroRollback) {
                console.error(
                    'Erro ao desfazer início do atendimento:',
                    erroRollback
                );
            }
        }

        const errosEsperados = [
            'ACESSO_NAO_AUTORIZADO',
            'UNIDADE_NAO_DEFINIDA',
            'NAO_ENCONTRADO',
            'JA_INICIADO',
            'STATUS_INVALIDO'
        ];

        if (!errosEsperados.includes(erro.codigo)) {
            console.error('Erro ao iniciar atendimento:', erro);
        }

        throw erro;

    } finally {
        conexao.release();
    }
}



/* =====================================================
   FINALIZAR ATENDIMENTO
===================================================== */



async function finalizarAtendimento(id, forma_pagamento, usuario) {
    const conexao = await pool.connect();

    let transacaoIniciada = false;

    try {
        await conexao.query('BEGIN');
        transacaoIniciada = true;

        // Confere as permissões do usuário diretamente no banco
        const usuarioBanco = await validarUsuarioAgenda(
            usuario,
            conexao
        );

        let consulta;

        // Barbeiro só pode finalizar os próprios atendimentos
        if (usuarioBanco.cargo === 'BARBEIRO') {
            consulta = await conexao.query(
                `SELECT
                    a.id,
                    a.status,
                    a.data_hora_inicio_real,
                    a.data_hora_fim_real,
                    a.caixa_movimentacao_id,
                    a.cliente_id,
                    a.servico_id,
                    s.nome AS servico_nome,
                    s.preco,
                    c.nome AS cliente_nome
                 FROM agendamentos a
                 JOIN servicos s ON s.id = a.servico_id
                 JOIN clientes c ON c.id = a.cliente_id
                 WHERE a.id = $1
                   AND a.barbeiro_id = $2
                   AND a.unidade_id = $3
                 FOR UPDATE OF a`,
                [
                    id,
                    usuarioBanco.id,
                    usuarioBanco.unidade_id
                ]
            );
        } else {
            // ADMIN_REDE pode finalizar qualquer atendimento da própria unidade
            consulta = await conexao.query(
                `SELECT
                    a.id,
                    a.status,
                    a.data_hora_inicio_real,
                    a.data_hora_fim_real,
                    a.caixa_movimentacao_id,
                    a.cliente_id,
                    a.servico_id,
                    s.nome AS servico_nome,
                    s.preco,
                    c.nome AS cliente_nome
                 FROM agendamentos a
                 JOIN servicos s ON s.id = a.servico_id
                 JOIN clientes c ON c.id = a.cliente_id
                 WHERE a.id = $1
                   AND a.unidade_id = $2
                 FOR UPDATE OF a`,
                [
                    id,
                    usuarioBanco.unidade_id
                ]
            );
        }

        if (consulta.rows.length === 0) {
            const erro = new Error('Agendamento não encontrado.');
            erro.codigo = 'NAO_ENCONTRADO';
            throw erro;
        }

        const agendamento = consulta.rows[0];

        if (agendamento.status === 'CONCLUIDO') {
            const erro = new Error(
                'Este atendimento já foi finalizado.'
            );
            erro.codigo = 'JA_FINALIZADO';
            throw erro;
        }

        if (!['AGENDADO', 'CONFIRMADO'].includes(agendamento.status)) {
            const erro = new Error(
                'Não é possível finalizar um atendimento com este status.'
            );
            erro.codigo = 'STATUS_INVALIDO';
            throw erro;
        }

        if (!agendamento.data_hora_inicio_real) {
            const erro = new Error(
                'É necessário iniciar o atendimento antes de finalizá-lo.'
            );
            erro.codigo = 'NAO_INICIADO';
            throw erro;
        }

        if (agendamento.data_hora_fim_real) {
            const erro = new Error(
                'Este atendimento já possui horário de término.'
            );
            erro.codigo = 'JA_FINALIZADO';
            throw erro;
        }

        if (!forma_pagamento) {
            const erro = new Error(
                'Informe a forma de pagamento.'
            );
            erro.codigo = 'PAGAMENTO_OBRIGATORIO';
            throw erro;
        }

        // Recupera a movimentação existente ou cria uma nova
        let movimentacaoId = agendamento.caixa_movimentacao_id;

        if (!movimentacaoId) {
            const movimentacao = await conexao.query(
                `INSERT INTO caixa_movimentacoes
                    (tipo, categoria, descricao, valor, forma_pagamento)
                 VALUES ('ENTRADA', $1, $2, $3, $4)
                 RETURNING id`,
                [
                    agendamento.servico_nome,
                    `Atendimento: ${agendamento.cliente_nome}`,
                    agendamento.preco,
                    forma_pagamento
                ]
            );

            movimentacaoId = movimentacao.rows[0].id;
        }

        // Finaliza o atendimento e associa a movimentação
        const resultado = await conexao.query(
            `UPDATE agendamentos
             SET
                data_hora_fim_real =
                    NOW() AT TIME ZONE 'America/Sao_Paulo',
                status = 'CONCLUIDO',
                caixa_movimentacao_id = $2
             WHERE id = $1
             RETURNING
                id,
                status,
                data_hora_inicio_real,
                data_hora_fim_real,
                caixa_movimentacao_id`,
            [id, movimentacaoId]
        );

        await conexao.query('COMMIT');
        transacaoIniciada = false;

        return resultado.rows[0];

    } catch (erro) {
        if (transacaoIniciada) {
            try {
                await conexao.query('ROLLBACK');
            } catch (erroRollback) {
                console.error(
                    'Erro ao desfazer finalização do atendimento:',
                    erroRollback
                );
            }
        }

        const errosEsperados = [
            'ACESSO_NAO_AUTORIZADO',
            'UNIDADE_NAO_DEFINIDA',
            'NAO_ENCONTRADO',
            'JA_FINALIZADO',
            'STATUS_INVALIDO',
            'NAO_INICIADO',
            'PAGAMENTO_OBRIGATORIO'
        ];

        if (!errosEsperados.includes(erro.codigo)) {
            console.error('Erro ao finalizar atendimento:', erro);
        }

        throw erro;

    } finally {
        conexao.release();
    }
}




module.exports = {
  listarAgendamentos,
  buscarAgendamentoPorId,
  criarAgendamento,
  atualizarAgendamento,
  excluirAgendamento,
  iniciarAtendimento,
  finalizarAtendimento,
  verificarBloqueioAgenda
};