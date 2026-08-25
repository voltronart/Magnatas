const pool = require('../../db/pool');

async function listarContas() {
  const resultado = await pool.query(
    `SELECT id, cliente_nome, categoria, valor, data_vencimento, status, data_recebimento, criado_em
     FROM contas_receber
     ORDER BY data_vencimento ASC`
  );

  return resultado.rows.map(conta => ({
    ...conta,
    status_visual: calcularStatusVisual(conta)
  }));
}

function calcularStatusVisual(conta) {
  if (conta.status === 'RECEBIDO') return 'RECEBIDO';

  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const vencimento = new Date(conta.data_vencimento);
  vencimento.setHours(0, 0, 0, 0);

  const diffDias = Math.round((vencimento - hoje) / (1000 * 60 * 60 * 24));

  if (diffDias < 0) return 'ATRASADA';
  if (diffDias === 0) return 'VENCE_HOJE';
  if (diffDias <= 3) return 'VENCE_EM_BREVE';
  return 'PENDENTE';
}

async function buscarContaPorId(id) {
  const resultado = await pool.query(
    `SELECT id, cliente_nome, categoria, valor, data_vencimento, status, data_recebimento
     FROM contas_receber
     WHERE id = $1`,
    [id]
  );
  return resultado.rows[0] || null;
}

async function criarConta(dados) {
  const { cliente_nome, categoria, valor, data_vencimento } = dados;

  const resultado = await pool.query(
    `INSERT INTO contas_receber (cliente_nome, categoria, valor, data_vencimento)
     VALUES ($1, $2, $3, $4)
     RETURNING id, cliente_nome, categoria, valor, data_vencimento, status`,
    [cliente_nome, categoria, valor, data_vencimento]
  );

  return resultado.rows[0];
}

async function atualizarConta(id, dados) {
  const { cliente_nome, categoria, valor, data_vencimento } = dados;

  const resultado = await pool.query(
    `UPDATE contas_receber
     SET cliente_nome = $1, categoria = $2, valor = $3, data_vencimento = $4
     WHERE id = $5
     RETURNING id, cliente_nome, categoria, valor, data_vencimento, status`,
    [cliente_nome, categoria, valor, data_vencimento, id]
  );

  return resultado.rows[0] || null;
}

// Marca a conta como recebida E cria automaticamente uma ENTRADA no Caixa
async function marcarComoRecebida(id) {
  const conta = await buscarContaPorId(id);
  if (!conta) return null;

  if (conta.status === 'RECEBIDO') {
    return conta;
  }

  const movimentacao = await pool.query(
    `INSERT INTO caixa_movimentacoes (tipo, categoria, descricao, valor, forma_pagamento)
     VALUES ('ENTRADA', $1, $2, $3, 'OUTROS')
     RETURNING id`,
    [conta.categoria, `Recebimento: ${conta.cliente_nome}`, conta.valor]
  );

  const movimentacaoId = movimentacao.rows[0].id;

  const resultado = await pool.query(
    `UPDATE contas_receber
     SET status = 'RECEBIDO', data_recebimento = CURRENT_DATE, caixa_movimentacao_id = $1
     WHERE id = $2
     RETURNING id, cliente_nome, categoria, valor, data_vencimento, status, data_recebimento`,
    [movimentacaoId, id]
  );

  return resultado.rows[0];
}

async function excluirConta(id) {
  const resultado = await pool.query(
    `DELETE FROM contas_receber WHERE id = $1 RETURNING id`,
    [id]
  );
  return resultado.rows.length > 0;
}

module.exports = {
  listarContas,
  buscarContaPorId,
  criarConta,
  atualizarConta,
  marcarComoRecebida,
  excluirConta
};