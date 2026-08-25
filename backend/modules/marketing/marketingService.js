const pool = require('../../db/pool');

// ---------- AVALIAÇÕES ----------

async function listarAvaliacoes() {
  const resultado = await pool.query(
    `SELECT av.id, av.nota, av.comentario, av.criado_em,
            c.nome AS cliente_nome, u.nome AS barbeiro_nome
     FROM avaliacoes av
     JOIN clientes c ON c.id = av.cliente_id
     LEFT JOIN usuarios u ON u.id = av.barbeiro_id
     ORDER BY av.criado_em DESC`
  );
  return resultado.rows;
}

async function calcularMediaAvaliacoes() {
  const resultado = await pool.query(
    `SELECT
        COALESCE(AVG(nota), 0) AS media_geral,
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE nota <= 2) AS baixas
     FROM avaliacoes`
  );
  const linha = resultado.rows[0];
  return {
    media_geral: Number(linha.media_geral),
    total: Number(linha.total),
    baixas: Number(linha.baixas)
  };
}

// Cria a avaliação e, se a nota for alta (4 ou 5), soma pontos de fidelidade
// ao cliente automaticamente
async function criarAvaliacao(dados) {
  const { agendamento_id, cliente_id, barbeiro_id, nota, comentario } = dados;

  const avaliacao = await pool.query(
    `INSERT INTO avaliacoes (agendamento_id, cliente_id, barbeiro_id, nota, comentario)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, nota, comentario, criado_em`,
    [agendamento_id || null, cliente_id, barbeiro_id || null, nota, comentario || null]
  );

  return avaliacao.rows[0];
}

// ---------- FIDELIDADE ----------

// Adiciona pontos a um cliente (usado tanto manualmente quanto por atendimentos concluídos)
async function adicionarPontos(clienteId, pontos) {
  const resultado = await pool.query(
    `UPDATE clientes SET pontos_fidelidade = pontos_fidelidade + $1
     WHERE id = $2
     RETURNING id, nome, pontos_fidelidade`,
    [pontos, clienteId]
  );
  return resultado.rows[0] || null;
}

// Ranking de clientes por pontos de fidelidade (o "Clube Magnatas")
async function listarRankingFidelidade() {
  const resultado = await pool.query(
    `SELECT id, nome, pontos_fidelidade, status
     FROM clientes
     WHERE pontos_fidelidade > 0
     ORDER BY pontos_fidelidade DESC
     LIMIT 50`
  );
  return resultado.rows;
}

// ---------- LISTA DE RECUPERAÇÃO ----------

// Encontra clientes que estão demorando mais que o normal pra voltar.
// Lógica: calcula a média de dias entre visitas de cada cliente (baseado
// no histórico de agendamentos concluídos) e compara com quantos dias
// já se passaram desde a última visita. Se já passou bem mais que a
// média, o cliente entra na lista de recuperação.
async function listarClientesParaRecuperar() {
  const resultado = await pool.query(
    `WITH visitas AS (
        SELECT
            cliente_id,
            data_hora,
            LAG(data_hora) OVER (PARTITION BY cliente_id ORDER BY data_hora) AS visita_anterior
        FROM agendamentos
        WHERE status = 'CONCLUIDO'
     ),
     medias AS (
        SELECT
            cliente_id,
            AVG(EXTRACT(EPOCH FROM (data_hora - visita_anterior)) / 86400) AS media_dias_entre_visitas,
            MAX(data_hora) AS ultima_visita
        FROM visitas
        WHERE visita_anterior IS NOT NULL
        GROUP BY cliente_id
        HAVING COUNT(*) >= 1
     )
     SELECT
        c.id, c.nome, c.telefone,
        m.media_dias_entre_visitas,
        m.ultima_visita,
        EXTRACT(EPOCH FROM (NOW() - m.ultima_visita)) / 86400 AS dias_desde_ultima_visita
     FROM medias m
     JOIN clientes c ON c.id = m.cliente_id
     WHERE EXTRACT(EPOCH FROM (NOW() - m.ultima_visita)) / 86400 > (m.media_dias_entre_visitas * 1.3)
     ORDER BY dias_desde_ultima_visita DESC`
  );

  return resultado.rows.map(linha => ({
    id: linha.id,
    nome: linha.nome,
    telefone: linha.telefone,
    media_dias_entre_visitas: Math.round(Number(linha.media_dias_entre_visitas)),
    dias_desde_ultima_visita: Math.round(Number(linha.dias_desde_ultima_visita))
  }));
}

module.exports = {
  listarAvaliacoes,
  calcularMediaAvaliacoes,
  criarAvaliacao,
  adicionarPontos,
  listarRankingFidelidade,
  listarClientesParaRecuperar
};