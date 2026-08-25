const pool = require('../../db/pool');

// Lista todos os funcionários (usuários com cargo diferente de ADMIN_REDE,
// já que o dono da rede não é "funcionário" no sentido operacional)
async function listarFuncionarios() {
  const resultado = await pool.query(
    `SELECT id, nome, email, cargo, data_entrada, horario_trabalho, meta_individual, ativo, criado_em
     FROM usuarios
     ORDER BY nome ASC`
  );
  return resultado.rows;
}

async function buscarFuncionarioPorId(id) {
  const resultado = await pool.query(
    `SELECT id, nome, email, cargo, data_entrada, horario_trabalho, meta_individual, ativo
     FROM usuarios
     WHERE id = $1`,
    [id]
  );
  return resultado.rows[0] || null;
}

// Cria um funcionário novo (usuário do sistema, com senha temporária)
async function criarFuncionario(dados) {
  const { nome, email, senha, cargo, data_entrada, horario_trabalho, meta_individual } = dados;

  const resultado = await pool.query(
    `INSERT INTO usuarios (nome, email, senha_hash, cargo, data_entrada, horario_trabalho, meta_individual)
     VALUES ($1, $2, crypt($3, gen_salt('bf')), $4, $5, $6, $7)
     RETURNING id, nome, email, cargo, data_entrada, horario_trabalho, meta_individual, ativo`,
    [nome, email, senha, cargo, data_entrada || null, horario_trabalho || null, meta_individual || null]
  );

  return resultado.rows[0];
}

async function atualizarFuncionario(id, dados) {
  const { nome, email, cargo, data_entrada, horario_trabalho, meta_individual, ativo } = dados;

  const resultado = await pool.query(
    `UPDATE usuarios
     SET nome = $1, email = $2, cargo = $3, data_entrada = $4,
         horario_trabalho = $5, meta_individual = $6, ativo = $7
     WHERE id = $8
     RETURNING id, nome, email, cargo, data_entrada, horario_trabalho, meta_individual, ativo`,
    [nome, email, cargo, data_entrada || null, horario_trabalho || null, meta_individual || null, ativo !== undefined ? ativo : true, id]
  );

  return resultado.rows[0] || null;
}

// "Excluir" um funcionário na prática é desativar (nunca apagamos o histórico,
// já que ele pode ter agendamentos, comissões etc. ligados ao seu nome)
async function desativarFuncionario(id) {
  const resultado = await pool.query(
    `UPDATE usuarios SET ativo = false WHERE id = $1 RETURNING id`,
    [id]
  );
  return resultado.rows.length > 0;
}

// Indicadores de desempenho de cada barbeiro no mês atual, com ranking
// (ordenado do que mais faturou pro que menos faturou)
async function calcularRanking() {
  const resultado = await pool.query(
    `SELECT
        u.id, u.nome,
        COUNT(a.id) AS quantidade_atendimentos,
        COUNT(DISTINCT a.cliente_id) AS clientes_distintos,
        COALESCE(SUM(s.preco), 0) AS faturamento,
        COALESCE(AVG(s.preco), 0) AS ticket_medio,
        COUNT(a.id) FILTER (WHERE a.status = 'CANCELADO') AS cancelamentos,
        COUNT(a.id) FILTER (WHERE a.status = 'NAO_COMPARECEU') AS no_shows
     FROM usuarios u
     LEFT JOIN agendamentos a ON a.barbeiro_id = u.id
        AND date_trunc('month', a.data_hora) = date_trunc('month', CURRENT_DATE)
     LEFT JOIN servicos s ON s.id = a.servico_id AND a.status = 'CONCLUIDO'
     WHERE u.cargo = 'BARBEIRO' AND u.ativo = true
     GROUP BY u.id, u.nome
     ORDER BY faturamento DESC`
  );

  return resultado.rows.map(linha => ({
    id: linha.id,
    nome: linha.nome,
    quantidade_atendimentos: Number(linha.quantidade_atendimentos),
    clientes_distintos: Number(linha.clientes_distintos),
    faturamento: Number(linha.faturamento),
    ticket_medio: Number(linha.ticket_medio),
    cancelamentos: Number(linha.cancelamentos),
    no_shows: Number(linha.no_shows)
  }));
}

module.exports = {
  listarFuncionarios,
  buscarFuncionarioPorId,
  criarFuncionario,
  atualizarFuncionario,
  desativarFuncionario,
  calcularRanking
};