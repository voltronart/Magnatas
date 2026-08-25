const pool = require('../../db/pool');

async function verificarLogin(email, senha) {
  const resultado = await pool.query(
    `SELECT id, nome, email, cargo, unidade_id, ativo
     FROM usuarios
     WHERE email = $1
       AND senha_hash = crypt($2, senha_hash)`,
    [email, senha]
  );

  if (resultado.rows.length === 0) {
    return null;
  }

  const usuario = resultado.rows[0];

  if (!usuario.ativo) {
    return null;
  }

  return usuario;
}

module.exports = { verificarLogin };