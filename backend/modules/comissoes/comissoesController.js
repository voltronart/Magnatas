const { calcularComissoesDoMes, detalharComissoesPorBarbeiro } = require('./comissoesService');

async function listar(req, res) {
  try {
    const comissoes = await calcularComissoesDoMes();
    res.json({ comissoes });
  } catch (erro) {
    console.error('Erro ao calcular comissões:', erro);
    res.status(500).json({ erro: 'Erro ao calcular comissões.' });
  }
}

async function detalhar(req, res) {
  try {
    const atendimentos = await detalharComissoesPorBarbeiro(req.params.barbeiroId);
    res.json({ atendimentos });
  } catch (erro) {
    console.error('Erro ao detalhar comissões:', erro);
    res.status(500).json({ erro: 'Erro ao detalhar comissões.' });
  }
}

module.exports = { listar, detalhar };