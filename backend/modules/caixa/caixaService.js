const pool = require('../../db/pool');

// Lista movimentações, mais recentes primeiro
async function listarMovimentacoes() {
  const resultado = await pool.query(
    `SELECT id, tipo, categoria, descricao, valor, forma_pagamento, criado_em
     FROM caixa_movimentacoes
     ORDER BY criado_em DESC`
  );
  return resultado.rows;
}

// Calcula o resumo do dia atual: total de entradas, saídas e o resultado
async function resumoDoDia() {
  const resultado = await pool.query(
    `SELECT
        COALESCE(SUM(valor) FILTER (WHERE tipo = 'ENTRADA'), 0) AS total_entradas,
        COALESCE(SUM(valor) FILTER (WHERE tipo = 'SAIDA'), 0) AS total_saidas
     FROM caixa_movimentacoes
     WHERE criado_em::date = CURRENT_DATE`
  );

  const linha = resultado.rows[0];
  const totalEntradas = Number(linha.total_entradas);
  const totalSaidas = Number(linha.total_saidas);

  return {
    total_entradas: totalEntradas,
    total_saidas: totalSaidas,
    resultado: totalEntradas - totalSaidas
  };
}

async function buscarMovimentacaoPorId(id) {
  const resultado = await pool.query(
    `SELECT id, tipo, categoria, descricao, valor, forma_pagamento, criado_em
     FROM caixa_movimentacoes
     WHERE id = $1`,
    [id]
  );
  return resultado.rows[0] || null;
}

async function criarMovimentacao(dados) {
  const { tipo, categoria, descricao, valor, forma_pagamento } = dados;

  const resultado = await pool.query(
    `INSERT INTO caixa_movimentacoes (tipo, categoria, descricao, valor, forma_pagamento)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, tipo, categoria, descricao, valor, forma_pagamento, criado_em`,
    [tipo, categoria, descricao || null, valor, forma_pagamento || null]
  );

  return resultado.rows[0];
}

async function excluirMovimentacao(id) {
  const resultado = await pool.query(
    `DELETE FROM caixa_movimentacoes WHERE id = $1 RETURNING id`,
    [id]
  );
  return resultado.rows.length > 0;
}

module.exports = {
  listarMovimentacoes,
  resumoDoDia,
  buscarMovimentacaoPorId,
  criarMovimentacao,
  excluirMovimentacao
};