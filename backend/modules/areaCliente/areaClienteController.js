
const areaClienteService = require('./areaClienteService');

async function listarAgendamentos(req, res) {
  try {
    const clienteId = req.session.cliente.id;

    const agendamentos = await areaClienteService.listarAgendamentos(clienteId);

    return res.json({ agendamentos });
  } catch (erro) {
    console.error('Erro ao listar agendamentos do cliente:', erro);

    return res.status(500).json({
      erro: 'Erro ao buscar seus agendamentos.'
    });
  }
}

async function cancelarAgendamento(req, res) {
  try {
    const clienteId = req.session.cliente.id;
    const agendamentoId = req.params.id;

    await areaClienteService.cancelarAgendamento(clienteId, agendamentoId);

    return res.json({ ok: true });
  } catch (erro) {
    console.error('Erro ao cancelar agendamento do cliente:', erro);

    return res.status(erro.status || 500).json({
      erro: erro.message || 'Erro ao cancelar agendamento.'
    });
  }
}

async function solicitarRemarcacao(req, res) {
  try {
    const clienteId = req.session.cliente.id;
    const agendamentoId = req.params.id;

    const resultado = await areaClienteService.solicitarRemarcacao(
      clienteId,
      agendamentoId,
      req.body
    );

    return res.status(201).json(resultado);
  } catch (erro) {
    console.error('Erro ao solicitar remarcação:', erro);

    return res.status(erro.status || 500).json({
      erro: erro.message || 'Erro ao solicitar remarcação.'
    });
  }
}

module.exports = {
  listarAgendamentos,
  cancelarAgendamento,
  solicitarRemarcacao
};
