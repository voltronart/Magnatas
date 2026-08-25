const { calcularIndicadores } = require('./painelService');

async function indicadores(req, res) {
  try {
    const dados = await calcularIndicadores();
    res.json(dados);
  } catch (erro) {
    console.error('Erro ao calcular indicadores do painel:', erro);
    res.status(500).json({ erro: 'Erro ao calcular indicadores.' });
  }
}

module.exports = { indicadores };