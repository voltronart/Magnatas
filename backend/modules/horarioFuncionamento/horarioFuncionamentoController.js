const { listarHorarios, atualizarHorario } = require('./horarioFuncionamentoService');

async function listar(req, res) {
  try {
    const horarios = await listarHorarios();
    res.json({ horarios });
  } catch (erro) {
    console.error('Erro ao listar horário de funcionamento:', erro);
    res.status(500).json({ erro: 'Erro ao buscar horário de funcionamento.' });
  }
}

async function atualizar(req, res) {
  const { aberto, hora_abertura_manha, hora_fechamento_manha, hora_abertura_tarde, hora_fechamento_tarde } = req.body;
  const diaSemana = Number(req.params.dia);
d
  if (isNaN(diaSemana) || diaSemana < 0 || diaSemana > 6) {
    return res.status(400).json({ erro: 'Dia da semana inválido.' });
  }
  if (aberto === undefined) {
    return res.status(400).json({ erro: 'Informe se o dia está aberto ou fechado.' });
  }
  if (aberto && (!hora_abertura_manha || !hora_fechamento_manha)) {
    return res.status(400).json({ erro: 'Informe pelo menos o primeiro turno (manhã).' });
  }
  // O segundo turno (tarde) é opcional — só valida se um dos dois campos foi preenchido
  if (aberto && (hora_abertura_tarde && !hora_fechamento_tarde)) {
    return res.status(400).json({ erro: 'Informe o horário de fechamento do segundo turno.' });
  }
  if (aberto && (!hora_abertura_tarde && hora_fechamento_tarde)) {
    return res.status(400).json({ erro: 'Informe o horário de abertura do segundo turno.' });
  }

  try {
    const horario = await atualizarHorario(diaSemana, req.body);
    if (!horario) {
      return res.status(404).json({ erro: 'Dia não encontrado.' });
    }
    res.json({ ok: true, horario });
  } catch (erro) {
    console.error('Erro ao atualizar horário:', erro);
    res.status(500).json({ erro: 'Erro ao atualizar horário.' });
  }
}

module.exports = { listar, atualizar };