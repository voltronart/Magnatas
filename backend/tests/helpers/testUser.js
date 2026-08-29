const pool = require('../../db/pool');

const EMAIL_TESTE = 'usuario.teste.automatizado@magnatas.com';
const SENHA_TESTE = 'senhaDeTeste123';

async function criarUsuarioTeste() {
  await pool.query(`DELETE FROM usuarios WHERE email = $1`, [EMAIL_TESTE]);

  await pool.query(
    `INSERT INTO usuarios (nome, email, senha_hash, cargo)
     VALUES ('Usuário de Teste', $1, crypt($2, gen_salt('bf')), 'ADMIN_REDE')`,
    [EMAIL_TESTE, SENHA_TESTE]
  );
}

async function removerUsuarioTeste() {
  await pool.query(`DELETE FROM usuarios WHERE email = $1`, [EMAIL_TESTE]);
}

// Fecha a conexão com o banco que esse arquivo de teste abriu.
// Importante chamar isso no final de CADA arquivo de teste (no afterAll),
// senão as conexões vão se acumulando e podem esgotar o limite do banco
// depois de vários arquivos rodando em sequência.
async function encerrarConexaoTeste() {
  await pool.end();
}

module.exports = {
  criarUsuarioTeste,
  removerUsuarioTeste,
  encerrarConexaoTeste,
  EMAIL_TESTE,
  SENHA_TESTE
};