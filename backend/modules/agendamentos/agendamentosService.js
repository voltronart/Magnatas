const pool = require('../../db/pool');

async function listarAgendamentos() {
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

    ORDER BY a.data_hora ASC`
  );

  return resultado.rows;
}

async function buscarAgendamentoPorId(id) {
  const resultado = await pool.query(
    `SELECT
        a.id, a.data_hora, a.status, a.observacoes,
        a.cliente_id, a.servico_id, a.barbeiro_id, a.caixa_movimentacao_id
     FROM agendamentos a
     WHERE a.id = $1`,
    [id]
  );
  return resultado.rows[0] || null;
}

async function criarAgendamento(dados) {
  const { cliente_id, servico_id, barbeiro_id, data_hora, observacoes } = dados;

  const resultado = await pool.query(
    `INSERT INTO agendamentos (cliente_id, servico_id, barbeiro_id, data_hora, observacoes)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, cliente_id, servico_id, barbeiro_id, data_hora, status, observacoes`,
    [cliente_id, servico_id, barbeiro_id || null, data_hora, observacoes || null]
  );

  return resultado.rows[0];
}

async function atualizarAgendamento(id, dados) {
  const { cliente_id, servico_id, barbeiro_id, data_hora, status, observacoes, forma_pagamento } = dados;

  const situacaoAtual = await pool.query(
    `SELECT status, caixa_movimentacao_id FROM agendamentos WHERE id = $1`,
    [id]
  );

  if (situacaoAtual.rows.length === 0) {
    return null;
  }

  const jaTinhaLancamentoNoCaixa = situacaoAtual.rows[0].caixa_movimentacao_id !== null;

  const resultado = await pool.query(
    `UPDATE agendamentos
     SET cliente_id = $1, servico_id = $2, barbeiro_id = $3, data_hora = $4, status = $5, observacoes = $6
     WHERE id = $7
     RETURNING id, cliente_id, servico_id, barbeiro_id, data_hora, status, observacoes, caixa_movimentacao_id`,
    [cliente_id, servico_id, barbeiro_id || null, data_hora, status || 'AGENDADO', observacoes || null, id]
  );

  let agendamentoAtualizado = resultado.rows[0];

  if (status === 'CONCLUIDO' && !jaTinhaLancamentoNoCaixa) {
    const infoServico = await pool.query(`SELECT nome, preco FROM servicos WHERE id = $1`, [servico_id]);
    const infoCliente = await pool.query(`SELECT nome FROM clientes WHERE id = $1`, [cliente_id]);

    const movimentacao = await pool.query(
      `INSERT INTO caixa_movimentacoes (tipo, categoria, descricao, valor, forma_pagamento)
       VALUES ('ENTRADA', $1, $2, $3, $4)
       RETURNING id`,
      [
        infoServico.rows[0].nome,
        `Atendimento: ${infoCliente.rows[0].nome}`,
        infoServico.rows[0].preco,
        forma_pagamento || 'OUTROS'
      ]
    );

    await pool.query(
      `UPDATE agendamentos SET caixa_movimentacao_id = $1 WHERE id = $2`,
      [movimentacao.rows[0].id, id]
    );

    agendamentoAtualizado.caixa_movimentacao_id = movimentacao.rows[0].id;
  }

  return agendamentoAtualizado;
}

async function excluirAgendamento(id) {
  const resultado = await pool.query(
    `DELETE FROM agendamentos WHERE id = $1 RETURNING id`,
    [id]
  );
  return resultado.rows.length > 0;
}

/* =====================================================
   INICIAR ATENDIMENTO
===================================================== */

async function iniciarAtendimento(id) {
  const conexao = await pool.connect();

  try {
    await conexao.query('BEGIN');

    // Bloqueia o registro enquanto verificamos o atendimento.
    const consulta = await conexao.query(
      `SELECT id, status, data_hora_inicio_real
       FROM agendamentos
       WHERE id = $1
       FOR UPDATE`,
      [id]
    );

    if (consulta.rows.length === 0) {
      const erro = new Error('Agendamento não encontrado.');
      erro.codigo = 'NAO_ENCONTRADO';
      throw erro;
    }

    const agendamento = consulta.rows[0];

    if (agendamento.data_hora_inicio_real) {
      const erro = new Error('Este atendimento já foi iniciado.');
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

    // Registra o horário real de início.
    const resultado = await conexao.query(
      `UPDATE agendamentos
       SET data_hora_inicio_real =
           NOW() AT TIME ZONE 'America/Sao_Paulo'
       WHERE id = $1
       RETURNING id, status, data_hora, data_hora_inicio_real`,
      [id]
    );

    await conexao.query('COMMIT');

    return resultado.rows[0];

  } catch (erro) {
    await conexao.query('ROLLBACK');
    throw erro;

  } finally {
    conexao.release();
  }
}


/* =====================================================
   FINALIZAR ATENDIMENTO
===================================================== */

async function finalizarAtendimento(id, forma_pagamento) {
  const conexao = await pool.connect();

  try {
    await conexao.query('BEGIN');

    // Bloqueia o agendamento para impedir finalizações simultâneas.
    const consulta = await conexao.query(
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
       FOR UPDATE OF a`,
      [id]
    );

    if (consulta.rows.length === 0) {
      const erro = new Error('Agendamento não encontrado.');
      erro.codigo = 'NAO_ENCONTRADO';
      throw erro;
    }

    const agendamento = consulta.rows[0];

    if (agendamento.status === 'CONCLUIDO') {
      const erro = new Error('Este atendimento já foi finalizado.');
      erro.codigo = 'JA_FINALIZADO';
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
      const erro = new Error('Este atendimento já possui horário de término.');
      erro.codigo = 'JA_FINALIZADO';
      throw erro;
    }

    if (!forma_pagamento) {
      const erro = new Error('Informe a forma de pagamento.');
      erro.codigo = 'PAGAMENTO_OBRIGATORIO';
      throw erro;
    }

    // Registra a entrada no caixa somente se ainda não existir.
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

    // Finaliza o atendimento e associa o lançamento do caixa.
    const resultado = await conexao.query(
      `UPDATE agendamentos
       SET
         data_hora_fim_real = NOW() AT TIME ZONE 'America/Sao_Paulo',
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

    return resultado.rows[0];

  } catch (erro) {
    await conexao.query('ROLLBACK');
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
  finalizarAtendimento
};