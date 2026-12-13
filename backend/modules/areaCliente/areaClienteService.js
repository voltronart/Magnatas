
const pool = require('../../db/pool');

/* =====================================================
   LISTAR AGENDAMENTOS DO CLIENTE
===================================================== */

async function listarAgendamentos(clienteId) {
  if (!Number.isInteger(clienteId) || clienteId <= 0) {
    const erro = new Error('Cliente não identificado.');
    erro.status = 401;
    throw erro;
  }

  const resultado = await pool.query(
    `SELECT
        a.id,
        a.data_hora,
        a.status,
        s.nome AS servico_nome,
        u.nome AS barbeiro_nome

     FROM agendamentos a

     JOIN servicos s
       ON s.id = a.servico_id

     LEFT JOIN usuarios u
       ON u.id = a.barbeiro_id

     WHERE a.cliente_id = $1

     ORDER BY a.data_hora DESC`,
    [clienteId]
  );

  return resultado.rows;
}

/* =====================================================
   CANCELAR AGENDAMENTO
===================================================== */

async function cancelarAgendamento() {
  throw new Error('Cancelamento ainda não implementado.');
}

/* =====================================================
   SOLICITAR REMARCAÇÃO
===================================================== */

async function solicitarRemarcacao() {
  throw new Error('Remarcação ainda não implementada.');
}

module.exports = {
  listarAgendamentos,
  cancelarAgendamento,
  solicitarRemarcacao
};
