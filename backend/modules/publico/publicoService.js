const pool = require('../../db/pool');
const { buscarHorarioDoDia } = require('../horarioFuncionamento/horarioFuncionamentoService');

async function listarServicosPublico() {
  const resultado = await pool.query(
    `SELECT id, nome, duracao_minutos, preco
     FROM servicos
     WHERE ativo = true
     ORDER BY nome ASC`
  );
  return resultado.rows;
}

async function listarBarbeirosPublico() {
  const resultado = await pool.query(
    `SELECT id, nome
     FROM usuarios
     WHERE cargo = 'BARBEIRO' AND ativo = true
     ORDER BY nome ASC`
  );
  return resultado.rows;
}

// Gera os horários disponíveis dentro de UM turno específico (ex: só a manhã,
// ou só a tarde), pulando os que colidem com agendamentos já existentes.
function gerarSlotsDoTurno(horaInicioStr, horaFimStr, duracaoMinutos, ano, mes, dia, ocupados) {
  const [horaInicio, minutoInicio] = horaInicioStr.split(':').map(Number);
  const [horaFim, minutoFim] = horaFimStr.split(':').map(Number);
  const INTERVALO_MINUTOS = 30;

  const slots = [];
  const inicioTurno = new Date(ano, mes - 1, dia, horaInicio, minutoInicio);
  const fimTurno = new Date(ano, mes - 1, dia, horaFim, minutoFim);

  let cursor = new Date(inicioTurno);

  while (cursor < fimTurno) {
    const fimSlot = new Date(cursor.getTime() + duracaoMinutos * 60000);

    // O atendimento inteiro precisa caber dentro do turno
    if (fimSlot > fimTurno) break;

    // Não permite horário no passado
    if (cursor >= new Date()) {
      const temColisao = ocupados.some(oc => cursor < oc.fim && fimSlot > oc.inicio);

      if (!temColisao) {
        const horaFormatada = String(cursor.getHours()).padStart(2, '0') + ':' + String(cursor.getMinutes()).padStart(2, '0');
        slots.push(horaFormatada);
      }
    }

    cursor = new Date(cursor.getTime() + INTERVALO_MINUTOS * 60000);
  }

  return slots;
}

// Gera a grade de horários possíveis do dia, respeitando o horário de
// funcionamento configurado — incluindo os DOIS turnos (manhã e tarde,
// com intervalo de almoço no meio), quando existirem.

async function listarHorariosDisponiveis(barbeiroId, data, duracaoMinutos) {
  const [ano, mes, dia] = data.split('-').map(Number);
  const dataObjeto = new Date(ano, mes - 1, dia);
  const diaDaSemana = dataObjeto.getDay();

  const horarioDoDia = await buscarHorarioDoDia(diaDaSemana);

  if (!horarioDoDia || !horarioDoDia.aberto) {
    return [];
  }

  // Busca os agendamentos existentes do barbeiro.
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
    const fim = new Date(
      inicio.getTime() + linha.duracao_minutos * 60000
    );

    return { inicio, fim };
  });

  // Busca os bloqueios ativos do barbeiro para essa data.
  const consultaBloqueios = await pool.query(
    `SELECT b.inicio, b.fim
     FROM bloqueios_agenda b
     JOIN usuarios u
       ON u.id = b.barbeiro_id
      AND u.unidade_id = b.unidade_id
     WHERE b.barbeiro_id = $1
       AND b.ativo = TRUE
       AND b.inicio < ($2::date + INTERVAL '1 day')
       AND b.fim > $2::date`,
    [barbeiroId, data]
  );

  // Adiciona os bloqueios à lista de períodos ocupados.
  for (const bloqueio of consultaBloqueios.rows) {
    ocupados.push({
      inicio: new Date(bloqueio.inicio),
      fim: new Date(bloqueio.fim)
    });
  }

  // Gera os horários da manhã.
  let horarios = gerarSlotsDoTurno(
    horarioDoDia.hora_abertura_manha,
    horarioDoDia.hora_fechamento_manha,
    duracaoMinutos,
    ano,
    mes,
    dia,
    ocupados
  );

  // Gera os horários da tarde, se existir.
  if (
    horarioDoDia.hora_abertura_tarde &&
    horarioDoDia.hora_fechamento_tarde
  ) {
    const horariosTarde = gerarSlotsDoTurno(
      horarioDoDia.hora_abertura_tarde,
      horarioDoDia.hora_fechamento_tarde,
      duracaoMinutos,
      ano,
      mes,
      dia,
      ocupados
    );

    horarios = horarios.concat(horariosTarde);
  }

  return horarios;
}



async function criarAgendamentoPublico(dados) {
  const {
    nome,
    telefone,
    servico_id,
    barbeiro_id,
    data,
    hora
  } = dados;

  const barbeiroId = Number(barbeiro_id);

  if (!Number.isInteger(barbeiroId) || barbeiroId <= 0) {
    const erro = new Error('Barbeiro inválido.');
    erro.codigo = 'BARBEIRO_INVALIDO';
    throw erro;
  }

  const conexao = await pool.connect();

  try {
    // 1. Inicia a transação.
    await conexao.query('BEGIN');

    // 2. Adquire a mesma trava usada pela agenda interna.
    await conexao.query(
      'SELECT pg_advisory_xact_lock(741852)'
    );

    // 3. Busca o barbeiro e sua unidade.
    const consultaBarbeiro = await conexao.query(
      `SELECT id, unidade_id
       FROM usuarios
       WHERE id = $1
         AND cargo = 'BARBEIRO'
         AND ativo = TRUE`,
      [barbeiroId]
    );

    if (consultaBarbeiro.rows.length === 0) {
      const erro = new Error(
        'Barbeiro inexistente ou inativo.'
      );
      erro.codigo = 'BARBEIRO_INVALIDO';
      throw erro;
    }

    const barbeiro = consultaBarbeiro.rows[0];

    if (!barbeiro.unidade_id) {
      const erro = new Error(
        'O barbeiro não possui unidade cadastrada.'
      );
      erro.codigo = 'UNIDADE_NAO_DEFINIDA';
      throw erro;
    }

    const unidadeId = barbeiro.unidade_id;

    // 4. Busca o serviço e sua duração.
    const consultaServico = await conexao.query(
      `SELECT id, preco, duracao_minutos
       FROM servicos
       WHERE id = $1
         AND ativo = TRUE`,
      [servico_id]
    );

    if (consultaServico.rows.length === 0) {
      const erro = new Error(
        'Serviço inexistente ou inativo.'
      );
      erro.codigo = 'SERVICO_INVALIDO';
      throw erro;
    }

    const servico = consultaServico.rows[0];

    // 5. Monta a data e o horário.
    const dataHora = `${data}T${hora}:00`;

    // 6. Verifica se o período está bloqueado.
    const bloqueio = await conexao.query(
      `SELECT id
       FROM bloqueios_agenda
       WHERE barbeiro_id = $1
         AND unidade_id = $2
         AND ativo = TRUE
         AND inicio < (
           $3::timestamp + ($4 * INTERVAL '1 minute')
         )
         AND fim > $3::timestamp
       LIMIT 1`,
      [
        barbeiroId,
        unidadeId,
        dataHora,
        servico.duracao_minutos
      ]
    );

    if (bloqueio.rows.length > 0) {
      const erro = new Error(
        'Este horário não está disponível para agendamento.'
      );
      erro.codigo = 'HORARIO_BLOQUEADO';
      throw erro;
    }

    // 7. Procura o cliente pelo telefone.
    let clienteId;

    const clienteExistente = await conexao.query(
      `SELECT id
       FROM clientes
       WHERE telefone = $1
       LIMIT 1`,
      [telefone]
    );

    if (clienteExistente.rows.length > 0) {
      clienteId = clienteExistente.rows[0].id;
    } else {
      // 8. Cria o cliente se ainda não existir.
      const novoCliente = await conexao.query(
        `INSERT INTO clientes (
           nome,
           telefone,
           status
         )
         VALUES ($1, $2, 'NOVO')
         RETURNING id`,
        [nome, telefone]
      );

      clienteId = novoCliente.rows[0].id;
    }

    // 9. Cria o agendamento.
    const agendamento = await conexao.query(
      `INSERT INTO agendamentos (
         cliente_id,
         servico_id,
         barbeiro_id,
         unidade_id,
         data_hora,
         status,
         valor_total
       )
       VALUES ($1, $2, $3, $4, $5, 'AGENDADO', $6)
       RETURNING id, data_hora, barbeiro_id, unidade_id, valor_total`,
      [
        clienteId,
        servico_id,
        barbeiro.id,
        unidadeId,
        dataHora,
        servico.preco
      ]
    );

    // 10. Confirma a operação.
    await conexao.query('COMMIT');

    return agendamento.rows[0];

  } catch (erro) {
    // Se algo falhar, desfaz todas as alterações.
    await conexao.query('ROLLBACK');
    throw erro;

  } finally {
    // Sempre devolve a conexão ao pool.
    conexao.release();
  }
}



module.exports = {
  listarServicosPublico,
  listarBarbeirosPublico,
  listarHorariosDisponiveis,
  criarAgendamentoPublico
};