const pool = require('../../db/pool');

async function listarUnidades() {
  const resultado = await pool.query(
    `SELECT id, nome, endereco, telefone, status, criado_em
     FROM unidades
     ORDER BY nome ASC`
  );
  return resultado.rows;
}

async function buscarUnidadePorId(id) {
  const resultado = await pool.query(
    `SELECT id, nome, endereco, telefone, status
     FROM unidades
     WHERE id = $1`,
    [id]
  );
  return resultado.rows[0] || null;
}

async function criarUnidade(dados) {
  const { nome, endereco, telefone } = dados;

  const resultado = await pool.query(
    `INSERT INTO unidades (nome, endereco, telefone)
     VALUES ($1, $2, $3)
     RETURNING id, nome, endereco, telefone, status`,
    [nome, endereco || null, telefone || null]
  );

  return resultado.rows[0];
}

async function atualizarUnidade(id, dados) {
  const { nome, endereco, telefone, status } = dados;

  const resultado = await pool.query(
    `UPDATE unidades
     SET nome = $1, endereco = $2, telefone = $3, status = $4
     WHERE id = $5
     RETURNING id, nome, endereco, telefone, status`,
    [nome, endereco || null, telefone || null, status || 'ATIVA', id]
  );

  return resultado.rows[0] || null;
}

module.exports = { listarUnidades, buscarUnidadePorId, criarUnidade, atualizarUnidade };