const {
  listarServicosPublico,
  listarBarbeirosPublico,
  listarHorariosDisponiveis,
  criarAgendamentoPublico
} = require('./publicoService');

async function servicos(req, res) {
  try {
    const servicos = await listarServicosPublico();
    res.json({ servicos });
  } catch (erro) {
    console.error('Erro ao listar serviços públicos:', erro);
    res.status(500).json({ erro: 'Erro ao buscar serviços.' });
  }
}

async function barbeiros(req, res) {
  try {
    const barbeiros = await listarBarbeirosPublico();
    res.json({ barbeiros });
  } catch (erro) {
    console.error('Erro ao listar barbeiros:', erro);
    res.status(500).json({ erro: 'Erro ao buscar barbeiros.' });
  }
}

async function horarios(req, res) {
  const { barbeiro_id, data, duracao } = req.query;

  if (!barbeiro_id || !data || !duracao) {
    return res.status(400).json({ erro: 'Informe barbeiro, data e duração do serviço.' });
  }

  try {
    const horarios = await listarHorariosDisponiveis(barbeiro_id, data, Number(duracao));
    res.json({ horarios });
  } catch (erro) {
    console.error('Erro ao calcular horários:', erro);
    res.status(500).json({ erro: 'Erro ao calcular horários disponíveis.' });
  }
}

async function criarAgendamento(req, res) {
  const { nome, telefone, servico_id,barbeiro_id, data, hora ,} = req.body;

  if (!nome || nome.trim() === '') return res.status(400).json({ erro: 'Informe seu nome.' });
  if (!telefone || telefone.trim() === '') return res.status(400).json({ erro: 'Informe seu telefone.' });
  if (!servico_id) return res.status(400).json({ erro: 'Selecione um serviço.' });
  if (!data) return res.status(400).json({ erro: 'Selecione uma data.' });
  if (!hora) return res.status(400).json({ erro: 'Selecione um horário.' });
  if (!barbeiro_id) {
  return res.status(400).json({ erro: 'Selecione um barbeiro.' });
}

  try {
    const agendamento = await criarAgendamentoPublico(req.body);
    res.status(201).json({ ok: true, agendamento });
   } catch (erro) {
    console.error('Erro ao criar agendamento público:', erro);

    const errosConhecidos = {
      BARBEIRO_INVALIDO: 400,
      SERVICO_INVALIDO: 400,
      UNIDADE_NAO_DEFINIDA: 400,
      HORARIO_BLOQUEADO: 409
    };

    const status = errosConhecidos[erro.codigo] || 500;

    return res.status(status).json({
      erro: status === 500
        ? 'Erro ao criar agendamento. Tente novamente.'
        : erro.message
    });
  }
}
module.exports = { servicos, barbeiros, horarios, criarAgendamento };