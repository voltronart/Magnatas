require('dotenv').config();
const { Pool, types } = require('pg');

// Por padrão, o driver do Postgres converte colunas TIMESTAMP em objetos
// Date do JavaScript, e depois, quando esse valor é exibido no navegador
// (com funções como new Date(...).getHours() ou toLocaleTimeString),
// o JavaScript aplica o fuso horário de quem está vendo a tela — isso
// desloca o horário guardado (ex: 08:00 pode virar 05:00 ou 11:00,
// dependendo do fuso).
//
// Aqui a gente desliga essa conversão automática: o Postgres passa a
// devolver o horário como TEXTO PURO (ex: "2026-08-30T08:00:00"), sem
// nenhuma interpretação de fuso horário embutida. Isso garante que o
// horário digitado é exatamente o horário mostrado em qualquer tela,
// não importa o fuso de quem está acessando.
types.setTypeParser(1114, valor => valor.replace(' ', 'T')); // 1114 = tipo "timestamp" do Postgres

if (!process.env.DATABASE_URL) {
  console.error('ERRO: variável DATABASE_URL não encontrada. Crie um arquivo .env baseado no .env.example');
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

module.exports = pool;