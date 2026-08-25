// Script simples só para testar se a conexão com o Supabase está funcionando.
// Rode com: node backend/db/testConnection.js
const pool = require('./pool');

async function testar() {
  try {
    const resultado = await pool.query('SELECT NOW()');
    console.log('✅ Conectado com sucesso ao banco!');
    console.log('Hora do servidor do banco:', resultado.rows[0].now);
  } catch (erro) {
    console.error('❌ Falha ao conectar no banco:');
    console.error(erro.message);
  } finally {
    await pool.end();
  }
}

testar();
