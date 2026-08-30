const pool = require('../../db/pool');

async function listarHorarios() {
  const resultado = await pool.query(
    `SELECT dia_semana, aberto, hora_abertura_manha, hora_fechamento_manha,
            hora_abertura_tarde, hora_fechamento_tarde
     FROM horario_funcionamento
     ORDER BY dia_semana ASC`
  );
  return resultado.rows;
}

async function atualizarHorario(diaSemana, dados) {
  const {
    aberto, hora_abertura_manha, hora_fechamento_manha,
    hora_abertura_tarde, hora_fechamento_tarde
  } = dados;

  const resultado = await pool.query(
    `UPDATE horario_funcionamento
     SET aberto = $1, hora_abertura_manha = $2, hora_fechamento_manha = $3,
         hora_abertura_tarde = $4, hora_fechamento_tarde = $5
     WHERE dia_semana = $6
     RETURNING dia_semana, aberto, hora_abertura_manha, hora_fechamento_manha,
               hora_abertura_tarde, hora_fechamento_tarde`,
    [
      aberto, hora_abertura_manha, hora_fechamento_manha,
      hora_abertura_tarde || null, hora_fechamento_tarde || null, diaSemana
    ]
  );

  return resultado.rows[0] || null;
}

async function buscarHorarioDoDia(diaSemana) {
  const resultado = await pool.query(
    `SELECT dia_semana, aberto, hora_abertura_manha, hora_fechamento_manha,
            hora_abertura_tarde, hora_fechamento_tarde
     FROM horario_funcionamento
     WHERE dia_semana = $1`,
    [diaSemana]
  );
  return resultado.rows[0] || null;
}

module.exports = { listarHorarios, atualizarHorario, buscarHorarioDoDia };