const pool = require('../../db/pool');

const EMAIL_TESTE = 'usuario.teste.automatizado@magnatas.com';
const SENHA_TESTE = 'senhaDeTeste123';

// Cria um usuário administrador só para os testes usarem no login.
// Se já existir (de uma rodada anterior que falhou antes de limpar),
// apaga primeiro para não dar erro de e-mail duplicado.
async function criarUsuarioTeste() {
  await pool.query(`DELETE FROM usuarios WHERE email = $1`, [EMAIL_TESTE]);

  await pool.query(
    `INSERT INTO usuarios (nome, email, senha_hash, cargo)
     VALUES ('Usuário de Teste', $1, crypt($2, gen_salt('bf')), 'ADMIN_REDE')`,
    [EMAIL_TESTE, SENHA_TESTE]
  );
}

// Remove o usuário de teste no final, para não deixar lixo no banco
async function removerUsuarioTeste() {
  await pool.query(`DELETE FROM usuarios WHERE email = $1`, [EMAIL_TESTE]);
}

module.exports = { criarUsuarioTeste, removerUsuarioTeste, EMAIL_TESTE, SENHA_TESTE };