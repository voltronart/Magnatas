const pool = require('../../db/pool');

// Lista contas, calculando também um "status visual" baseado na data de vencimento:
// ATRASADA (venceu e não foi paga), VENCE_HOJE, VENCE_EM_BREVE (até 3 dias), PAGO, PENDENTE (sem urgência)
async function listarContas() {
  const resultado = await pool.query(
    `SELECT id, fornecedor, categoria, valor, data_vencimento, recorrencia, status, data_pagamento, criado_em
     FROM contas_pagar
     ORDER BY data_vencimento ASC`
  );

  return resultado.rows.map(conta => ({
    ...conta,
    status_visual: calcularStatusVisual(conta)
  }));
}

function calcularStatusVisual(conta) {
  if (conta.status === 'PAGO') return 'PAGO';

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
    `SELECT id, fornecedor, categoria, valor, data_vencimento, recorrencia, status, data_pagamento
     FROM contas_pagar
     WHERE id = $1`,
    [id]
  );
  return resultado.rows[0] || null;
}

async function criarConta(dados) {
  const { fornecedor, categoria, valor, data_vencimento, recorrencia } = dados;

  const resultado = await pool.query(
    `INSERT INTO contas_pagar (fornecedor, categoria, valor, data_vencimento, recorrencia)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, fornecedor, categoria, valor, data_vencimento, recorrencia, status`,
    [fornecedor, categoria, valor, data_vencimento, recorrencia || 'NENHUMA']
  );

  return resultado.rows[0];
}

async function atualizarConta(id, dados) {
  const { fornecedor, categoria, valor, data_vencimento, recorrencia } = dados;

  const resultado = await pool.query(
    `UPDATE contas_pagar
     SET fornecedor = $1, categoria = $2, valor = $3, data_vencimento = $4, recorrencia = $5
     WHERE id = $6
     RETURNING id, fornecedor, categoria, valor, data_vencimento, recorrencia, status`,
    [fornecedor, categoria, valor, data_vencimento, recorrencia || 'NENHUMA', id]
  );

  return resultado.rows[0] || null;
}

// Marca a conta como paga E cria automaticamente uma saída no Caixa
async function marcarComoPaga(id) {
  const conta = await buscarContaPorId(id);
  if (!conta) return null;

  if (conta.status === 'PAGO') {
    return conta; // já estava paga, não duplica
  }

  // Cria a saída no caixa
  const movimentacao = await pool.query(
    `INSERT INTO caixa_movimentacoes (tipo, categoria, descricao, valor, forma_pagamento)
     VALUES ('SAIDA', $1, $2, $3, 'OUTROS')
     RETURNING id`,
    [conta.categoria, `Pagamento: ${conta.fornecedor}`, conta.valor]
  );

  const movimentacaoId = movimentacao.rows[0].id;

  // Atualiza a conta, marcando como paga e ligando com a movimentação criada
  const resultado = await pool.query(
    `UPDATE contas_pagar
     SET status = 'PAGO', data_pagamento = CURRENT_DATE, caixa_movimentacao_id = $1
     WHERE id = $2
     RETURNING id, fornecedor, categoria, valor, data_vencimento, recorrencia, status, data_pagamento`,
    [movimentacaoId, id]
  );

  return resultado.rows[0];
}

async function excluirConta(id) {
  const resultado = await pool.query(
    `DELETE FROM contas_pagar WHERE id = $1 RETURNING id`,
    [id]
  );
  return resultado.rows.length > 0;
}

module.exports = {
  listarContas,
  buscarContaPorId,
  criarConta,
  atualizarConta,
  marcarComoPaga,
  excluirConta
};