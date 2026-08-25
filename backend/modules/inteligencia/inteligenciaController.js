const { gerarAlertas } = require('./inteligenciaService');

async function alertas(req, res) {
  try {
    const alertas = await gerarAlertas();
    res.json({ alertas });
  } catch (erro) {
    console.error('Erro ao gerar alertas:', erro);
    res.status(500).json({ erro: 'Erro ao gerar alertas.' });
  }
}

module.exports = { alertas };