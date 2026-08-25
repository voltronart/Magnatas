const pool = require('../../db/pool');

// Lista os serviços disponíveis (só os ativos) para o cliente escolher
async function listarServicosPublico() {
  const resultado = await pool.query(
    `SELECT id, nome, duracao_minutos, preco
     FROM servicos
     WHERE ativo = true
     ORDER BY nome ASC`
  );
  return resultado.rows;
}

// Lista os barbeiros (usuários com cargo BARBEIRO) disponíveis para escolha
async function listarBarbeirosPublico() {
  const resultado = await pool.query(
    `SELECT id, nome
     FROM usuarios
     WHERE cargo = 'BARBEIRO' AND ativo = true
     ORDER BY nome ASC`
  );
  return resultado.rows;
}

// Gera os horários possíveis do dia (grade de 30 em 30 min, das 9h às 19h)
// e remove os que já colidem com algum agendamento existente do barbeiro.
async function listarHorariosDisponiveis(barbeiroId, data, duracaoMinutos) {
  const HORA_ABERTURA = 9;
  const HORA_FECHAMENTO = 19;
  const INTERVALO_MINUTOS = 30;

  // Busca agendamentos já existentes daquele barbeiro, naquele dia
  const resultado = await pool.query(
    `SELECT a.data_hora, s.duracao_minutos
     FROM agendamentos a
     JOIN servicos s ON s.id = a.servico_id
     WHERE a.barbeiro_id = $1
       AND a.data_hora::date = $2
       AND a.status NOT IN ('CANCELADO', 'NAO_COMPARECEU')`,
    [barbeiroId, data]
  );

  const ocupados = resultado.rows.map(linha => {
    const inicio = new Date(linha.data_hora);
    const fim = new Date(inicio.getTime() + linha.duracao_minutos * 60000);
    return { inicio, fim };
  });

  const horariosDisponiveis = [];
  const [ano, mes, dia] = data.split('-').map(Number);

  for (let hora = HORA_ABERTURA; hora < HORA_FECHAMENTO; hora++) {
    for (let minuto = 0; minuto < 60; minuto += INTERVALO_MINUTOS) {
      const inicioSlot = new Date(ano, mes - 1, dia, hora, minuto);
      const fimSlot = new Date(inicioSlot.getTime() + duracaoMinutos * 60000);

      // Não permite passar do horário de fechamento
      if (fimSlot.getHours() > HORA_FECHAMENTO || (fimSlot.getHours() === HORA_FECHAMENTO && fimSlot.getMinutes() > 0)) {
        continue;
      }

      // Não permite horário no passado (se for hoje)
      if (inicioSlot < new Date()) {
        continue;
      }

      const temColisao = ocupados.some(oc => inicioSlot < oc.fim && fimSlot > oc.inicio);

      if (!temColisao) {
        const horaFormatada = String(inicioSlot.getHours()).padStart(2, '0') + ':' + String(inicioSlot.getMinutes()).padStart(2, '0');
        horariosDisponiveis.push(horaFormatada);
      }
    }
  }

  return horariosDisponiveis;
}

// Cria (ou reaproveita) o cliente pelo telefone, e cria o agendamento
async function criarAgendamentoPublico(dados) {
  const { nome, telefone, servico_id, barbeiro_id, data, hora } = dados;

  // Procura cliente existente por telefone
  let clienteId;
  const clienteExistente = await pool.query(
    `SELECT id FROM clientes WHERE telefone = $1 LIMIT 1`,
    [telefone]
  );

  if (clienteExistente.rows.length > 0) {
    clienteId = clienteExistente.rows[0].id;
  } else {
    const novoCliente = await pool.query(
      `INSERT INTO clientes (nome, telefone, status) VALUES ($1, $2, 'NOVO') RETURNING id`,
      [nome, telefone]
    );
    clienteId = novoCliente.rows[0].id;
  }

  const dataHora = `${data}T${hora}:00`;

  const agendamento = await pool.query(
    `INSERT INTO agendamentos (cliente_id, servico_id, barbeiro_id, data_hora, status)
     VALUES ($1, $2, $3, $4, 'AGENDADO')
     RETURNING id, data_hora`,
    [clienteId, servico_id, barbeiro_id || null, dataHora]
  );

  return agendamento.rows[0];
}

module.exports = {
  listarServicosPublico,
  listarBarbeirosPublico,
  listarHorariosDisponiveis,
  criarAgendamentoPublico
};