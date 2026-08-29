const pool = require('../../db/pool');

async function listarAgendamentos() {
  const resultado = await pool.query(
    `SELECT
        a.id, a.data_hora, a.status, a.observacoes,
        c.id AS cliente_id, c.nome AS cliente_nome, c.telefone AS cliente_telefone,
        s.id AS servico_id, s.nome AS servico_nome, s.duracao_minutos, s.preco,
        u.id AS barbeiro_id, u.nome AS barbeiro_nome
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

module.exports = {
  listarAgendamentos,
  buscarAgendamentoPorId,
  criarAgendamento,
  atualizarAgendamento,
  excluirAgendamento
};