const pool = require('../../db/pool');

async function listarFornecedores() {
  const resultado = await pool.query(
    `SELECT id, nome, contato, telefone, produtos_fornecidos, condicoes_pagamento, ultima_compra, criado_em
     FROM fornecedores
     ORDER BY nome ASC`
  );
  return resultado.rows;
}

async function buscarFornecedorPorId(id) {
  const resultado = await pool.query(
    `SELECT id, nome, contato, telefone, produtos_fornecidos, condicoes_pagamento, ultima_compra
     FROM fornecedores
     WHERE id = $1`,
    [id]
  );
  return resultado.rows[0] || null;
}

async function criarFornecedor(dados) {
  const { nome, contato, telefone, produtos_fornecidos, condicoes_pagamento } = dados;

  const resultado = await pool.query(
    `INSERT INTO fornecedores (nome, contato, telefone, produtos_fornecidos, condicoes_pagamento)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, nome, contato, telefone, produtos_fornecidos, condicoes_pagamento, ultima_compra`,
    [nome, contato || null, telefone || null, produtos_fornecidos || null, condicoes_pagamento || null]
  );

  return resultado.rows[0];
}

async function atualizarFornecedor(id, dados) {
  const { nome, contato, telefone, produtos_fornecidos, condicoes_pagamento } = dados;

  const resultado = await pool.query(
    `UPDATE fornecedores
     SET nome = $1, contato = $2, telefone = $3, produtos_fornecidos = $4, condicoes_pagamento = $5
     WHERE id = $6
     RETURNING id, nome, contato, telefone, produtos_fornecidos, condicoes_pagamento, ultima_compra`,
    [nome, contato || null, telefone || null, produtos_fornecidos || null, condicoes_pagamento || null, id]
  );

  return resultado.rows[0] || null;
}

async function excluirFornecedor(id) {
  const resultado = await pool.query(
    `DELETE FROM fornecedores WHERE id = $1 RETURNING id`,
    [id]
  );
  return resultado.rows.length > 0;
}

module.exports = {
  listarFornecedores,
  buscarFornecedorPorId,
  criarFornecedor,
  atualizarFornecedor,
  excluirFornecedor
};