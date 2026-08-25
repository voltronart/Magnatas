const pool = require('../../db/pool');

async function listarServicos() {
  const resultado = await pool.query(
    `SELECT id, nome, duracao_minutos, preco, comissao_percentual, ativo, criado_em
     FROM servicos
     ORDER BY nome ASC`
  );
  return resultado.rows;
}

async function buscarServicoPorId(id) {
  const resultado = await pool.query(
    `SELECT id, nome, duracao_minutos, preco, comissao_percentual, ativo, criado_em
     FROM servicos
     WHERE id = $1`,
    [id]
  );
  return resultado.rows[0] || null;
}

async function criarServico(dados) {
  const { nome, duracao_minutos, preco, comissao_percentual } = dados;

  const resultado = await pool.query(
    `INSERT INTO servicos (nome, duracao_minutos, preco, comissao_percentual)
     VALUES ($1, $2, $3, $4)
     RETURNING id, nome, duracao_minutos, preco, comissao_percentual, ativo, criado_em`,
    [nome, duracao_minutos, preco, comissao_percentual || 40]
  );

  return resultado.rows[0];
}

async function atualizarServico(id, dados) {
  const { nome, duracao_minutos, preco, comissao_percentual, ativo } = dados;

  const resultado = await pool.query(
    `UPDATE servicos
     SET nome = $1,
         duracao_minutos = $2,
         preco = $3,
         comissao_percentual = $4,
         ativo = $5
     WHERE id = $6
     RETURNING id, nome, duracao_minutos, preco, comissao_percentual, ativo, criado_em`,
    [nome, duracao_minutos, preco, comissao_percentual || 40, ativo !== undefined ? ativo : true, id]
  );

  return resultado.rows[0] || null;
}

async function excluirServico(id) {
  const resultado = await pool.query(
    `DELETE FROM servicos WHERE id = $1 RETURNING id`,
    [id]
  );
  return resultado.rows.length > 0;
}

module.exports = {
  listarServicos,
  buscarServicoPorId,
  criarServico,
  atualizarServico,
  excluirServico
};