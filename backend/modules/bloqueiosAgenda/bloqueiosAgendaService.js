
const pool = require('../../db/pool');

async function validarUsuarioAgenda(usuario, conexao = pool) {
    try {
        if (!usuario || !Number.isInteger(usuario.id)) {
            const erro = new Error('Usuário não autorizado.');
            erro.codigo = 'ACESSO_NAO_AUTORIZADO';
            throw erro;
        }

        const resultado = await conexao.query(
            `SELECT id, nome, cargo, unidade_id, ativo
             FROM usuarios
             WHERE id = $1`,
            [usuario.id]
        );

        const usuarioBanco = resultado.rows[0];

        if (
            !usuarioBanco ||
            !usuarioBanco.ativo ||
            !['BARBEIRO', 'ADMIN_REDE'].includes(usuarioBanco.cargo)
        ) {
            const erro = new Error('Usuário não autorizado.');
            erro.codigo = 'ACESSO_NAO_AUTORIZADO';
            throw erro;
        }

        if (!usuarioBanco.unidade_id) {
            const erro = new Error('Usuário sem unidade definida.');
            erro.codigo = 'UNIDADE_NAO_DEFINIDA';
            throw erro;
        }

        return usuarioBanco;

    } catch (erro) {
        if (!['ACESSO_NAO_AUTORIZADO', 'UNIDADE_NAO_DEFINIDA'].includes(erro.codigo)) {
            console.error('Erro ao validar usuário da agenda:', erro);
        }

        throw erro;
    }
}





/* =====================================================
   BUSCAR AGENDAMENTOS CONFLITANTES
===================================================== */

async function buscarAgendamentosConflitantes(
    conexao,
    barbeiroId,
    inicio,
    fim,
    unidadeId
) {
    try {
        const resultado = await conexao.query(
            `SELECT
                a.id,
                a.data_hora,
                a.cliente_id,
                a.barbeiro_id,
                a.servico_id,
                a.status,
                c.nome AS cliente_nome,
                c.telefone AS cliente_telefone,
                s.nome AS servico_nome,
                s.duracao_minutos
             FROM agendamentos a
             JOIN clientes c ON c.id = a.cliente_id
             JOIN servicos s ON s.id = a.servico_id
             WHERE
                (
                    a.barbeiro_id = $1
                )
                AND a.status IN ('AGENDADO', 'CONFIRMADO')
                AND a.data_hora < $3::timestamp
                AND a.unidade_id = $4
                AND (
                    a.data_hora +
                    (s.duracao_minutos * INTERVAL '1 minute')
                ) > $2::timestamp
             ORDER BY a.data_hora ASC`,
            [barbeiroId, inicio, fim,unidadeId]
        );

        return resultado.rows;

    } catch (erro) {
        console.error(
            'Erro ao buscar agendamentos conflitantes:',
            erro
        );

        throw erro;
    }
}


/* =====================================================
   VALIDAR BARBEIRO
===================================================== */


async function validarBarbeiro(conexao, barbeiroId, unidadeId) {
    try {
        const resultado = await conexao.query(
            `SELECT id, nome, cargo, ativo, unidade_id
             FROM usuarios
             WHERE id = $1
               AND unidade_id = $2`,
            [barbeiroId, unidadeId]
        );

        if (resultado.rows.length === 0) {
            const erro = new Error('Barbeiro não encontrado nesta unidade.');
            erro.codigo = 'BARBEIRO_NAO_ENCONTRADO';
            throw erro;
        }

        const barbeiro = resultado.rows[0];

        if (barbeiro.cargo !== 'BARBEIRO' || !barbeiro.ativo) {
            const erro = new Error(
                'O usuário informado não é um barbeiro ativo desta unidade.'
            );

            erro.codigo = 'BARBEIRO_INVALIDO';
            throw erro;
        }

        return barbeiro;

    } catch (erro) {
        if (!['BARBEIRO_NAO_ENCONTRADO', 'BARBEIRO_INVALIDO'].includes(erro.codigo)) {
            console.error('Erro ao validar barbeiro:', erro);
        }

        throw erro;
    }
}



/* =====================================================
   CRIAR BLOQUEIO NA AGENDA
===================================================== */

async function criarBloqueio(dados,usuario) {
    const conexao = await pool.connect();

    let transacaoIniciada = false;

    try {
        await conexao.query('BEGIN');
        transacaoIniciada = true;
        // Valida o usuário autenticado diretamente no banco.
const usuarioBanco = await validarUsuarioAgenda(usuario, conexao);

const { barbeiro_id, inicio, fim } = dados;

// Barbeiro só pode bloquear a própria agenda.
// ADMIN_REDE pode escolher outro barbeiro da unidade.
if (
    usuarioBanco.cargo === 'BARBEIRO' &&
    Number(barbeiro_id) !== usuarioBanco.id
) {
    const erro = new Error(
        'Você só pode bloquear sua própria agenda.'
    );

    erro.codigo = 'ACESSO_NAO_AUTORIZADO';
    throw erro;
}
       

        // Sincroniza operações que alteram a ocupação da agenda.
        // A criação e edição de agendamentos também deverão usar
        // exatamente esta mesma chave de sincronização.
        await conexao.query(
            'SELECT pg_advisory_xact_lock($1)',
            [741852]
        );

        // Confirma que o profissional é um barbeiro ativo.
        const barbeiro = await validarBarbeiro(
            conexao,
            barbeiro_id,
            usuarioBanco.unidade_id
        );

        // Verifica se já existe outro bloqueio sobre o período.
        const bloqueios = await conexao.query(
            `SELECT id
             FROM bloqueios_agenda
             WHERE barbeiro_id = $1
               AND ativo = TRUE
               AND unidade_id = $4
               AND inicio < $3::timestamp
               AND fim > $2::timestamp`,
            [barbeiro_id, inicio, fim, usuarioBanco.unidade_id]
        );

        if (bloqueios.rows.length > 0) {
            const erro = new Error(
                'Já existe um bloqueio neste período.'
            );

            erro.codigo = 'BLOQUEIO_EXISTENTE';
            throw erro;
        }

        // Verifica se existem atendimentos ocupando o período.
       // Busca os agendamentos que coincidem com o bloqueio.
const conflitos = await buscarAgendamentosConflitantes(
    conexao,
    barbeiro_id,
    inicio,
    fim,
    usuarioBanco.unidade_id
);

// Guarda os agendamentos efetivamente cancelados.
let agendamentosCancelados = [];

if (conflitos.length > 0) {

    const idsAgendamentos = conflitos.map(
        agendamento => agendamento.id
    );

    // Cancela somente os agendamentos conflitantes
    // do barbeiro e da unidade correspondentes.
    const cancelamentos = await conexao.query(
        `UPDATE agendamentos
         SET status = 'CANCELADO'
         WHERE id = ANY($1::INTEGER[])
           AND barbeiro_id = $2
           AND unidade_id = $3
           AND status IN ('AGENDADO', 'CONFIRMADO')
         RETURNING id, cliente_id, data_hora, status`,
        [
            idsAgendamentos,
            barbeiro_id,
            usuarioBanco.unidade_id
        ]
    );

    agendamentosCancelados = cancelamentos.rows;
 }

        // Somente cria o bloqueio se não houver conflitos.
      const resultado = await conexao.query(
    `INSERT INTO bloqueios_agenda
        (barbeiro_id, inicio, fim, unidade_id)
     VALUES ($1, $2, $3, $4)
     RETURNING id, barbeiro_id, inicio, fim, ativo, criado_em, unidade_id`,
    [
        barbeiro_id,
        inicio,
        fim,
        usuarioBanco.unidade_id
    ]
 );

        await conexao.query('COMMIT');
        transacaoIniciada = false;

       return {
    bloqueio: resultado.rows[0],
    barbeiro,
    agendamentosCancelados,
    quantidadeCancelada: agendamentosCancelados.length
    };

    } catch (erro) {
        if (transacaoIniciada) {
            try {
                await conexao.query('ROLLBACK');
            } catch (erroRollback) {
                console.error('Erro ao desfazer transação:', erroRollback);
            }
        }

        if (![
    'ACESSO_NAO_AUTORIZADO',
    'UNIDADE_NAO_DEFINIDA',
    'BARBEIRO_NAO_ENCONTRADO',
    'BARBEIRO_INVALIDO',
    'BLOQUEIO_EXISTENTE',
    'AGENDAMENTOS_CONFLITANTES'
].includes(erro.codigo)) {
    console.error('Erro ao criar bloqueio:', erro);
}
        throw erro;

    } finally {
        conexao.release();
    }
}




/* =====================================================
   DESATIVAR BLOQUEIO DA AGENDA
===================================================== */

async function desativarBloqueio(id, usuario) {
    const conexao = await pool.connect();

    let transacaoIniciada = false;

    try {
        await conexao.query('BEGIN');
        transacaoIniciada = true;

        // Confirma as permissões do usuário diretamente no banco.
        const usuarioBanco = await validarUsuarioAgenda(
            usuario,
            conexao
        );

        // Sincroniza com outras operações da agenda.
        await conexao.query(
            'SELECT pg_advisory_xact_lock($1)',
            [741852]
        );

        // Localiza o bloqueio dentro da unidade autorizada.
        let consulta = `
            SELECT id, barbeiro_id, unidade_id, ativo
            FROM bloqueios_agenda
            WHERE id = $1
              AND unidade_id = $2
        `;

        const parametros = [
            id,
            usuarioBanco.unidade_id
        ];

        // Barbeiro só pode desativar bloqueios próprios.
        if (usuarioBanco.cargo === 'BARBEIRO') {
            parametros.push(usuarioBanco.id);
            consulta += ` AND barbeiro_id = $${parametros.length}`;
        }

        consulta += ' FOR UPDATE';

        const resultado = await conexao.query(
            consulta,
            parametros
        );

        const bloqueio = resultado.rows[0];

        if (!bloqueio) {
            const erro = new Error(
                'Bloqueio não encontrado ou sem permissão para acessá-lo.'
            );

            erro.codigo = 'BLOQUEIO_NAO_ENCONTRADO';
            throw erro;
        }

        if (!bloqueio.ativo) {
            const erro = new Error(
                'Este bloqueio já está desativado.'
            );

            erro.codigo = 'BLOQUEIO_INATIVO';
            throw erro;
        }

        // Desativação lógica: preserva o registro no histórico.
        const atualizado = await conexao.query(
            `UPDATE bloqueios_agenda
             SET ativo = FALSE
             WHERE id = $1
               AND unidade_id = $2
             RETURNING id, barbeiro_id, inicio, fim, ativo, criado_em`,
            [
                bloqueio.id,
                usuarioBanco.unidade_id
            ]
        );

        await conexao.query('COMMIT');
        transacaoIniciada = false;

        return {
            bloqueio: atualizado.rows[0]
        };

    } catch (erro) {
        if (transacaoIniciada) {
            try {
                await conexao.query('ROLLBACK');
            } catch (erroRollback) {
                console.error(
                    'Erro ao desfazer transação de desativação:',
                    erroRollback
                );
            }
        }

        if (![
            'ACESSO_NAO_AUTORIZADO',
            'UNIDADE_NAO_DEFINIDA',
            'BLOQUEIO_NAO_ENCONTRADO',
            'BLOQUEIO_INATIVO'
        ].includes(erro.codigo)) {
            console.error('Erro ao desativar bloqueio:', erro);
        }

        throw erro;

    } finally {
        conexao.release();
    }
}


/* =====================================================
   LISTAR BLOQUEIOS DA AGENDA
===================================================== */

async function listarBloqueios(filtros = {}, usuario) {
    try {
        const usuarioBanco = await validarUsuarioAgenda(usuario);
        if (usuarioBanco.cargo === 'BARBEIRO') {
    filtros.barbeiro_id = usuarioBanco.id;
}
        const { barbeiro_id, ativos } = filtros;

        let consulta = `
            SELECT
                b.id,
                b.barbeiro_id,
                u.nome AS barbeiro_nome,
                b.inicio,
                b.fim,
                b.ativo,
                b.criado_em
            FROM bloqueios_agenda b
            JOIN usuarios u ON u.id = b.barbeiro_id
            WHERE 1 = 1
            AND b.unidade_id = $1
        `;

         const parametros = [usuarioBanco.unidade_id];
        // Filtra por profissional quando informado.
        if (barbeiro_id) {
            parametros.push(barbeiro_id);
            consulta += ` AND b.barbeiro_id = $${parametros.length}`;
        }

        // Permite consultar somente bloqueios ativos.
        if (ativos !== undefined) {
            parametros.push(ativos);
            consulta += ` AND b.ativo = $${parametros.length}`;
        }

        consulta += `
            ORDER BY b.inicio ASC
        `;

        const resultado = await pool.query(
            consulta,
            parametros
        );

        return resultado.rows;

    } catch (erro) {
    if (![
        'ACESSO_NAO_AUTORIZADO',
        'UNIDADE_NAO_DEFINIDA'
    ].includes(erro.codigo)) {
        console.error('Erro ao listar bloqueios da agenda:', erro);
    }

    throw erro;
}
}


module.exports = {
    buscarAgendamentosConflitantes,
    validarBarbeiro,
    criarBloqueio,
    listarBloqueios,
    desativarBloqueio
};
