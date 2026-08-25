const { listarMetasComProgresso, definirMeta } = require('./metasService');

async function listar(req, res) {
  try {
    const metas = await listarMetasComProgresso();
    res.json({ metas });
  } catch (erro) {
    console.error('Erro ao listar metas:', erro);
    res.status(500).json({ erro: 'Erro ao buscar metas.' });
  }
}

async function definir(req, res) {
  const { tipo, valor_meta } = req.body;

  if (!tipo || !['DIARIA', 'SEMANAL', 'MENSAL'].includes(tipo)) {
    return res.status(400).json({ erro: 'Tipo de meta inválido.' });
  }
  if (valor_meta === undefined || isNaN(valor_meta) || valor_meta <= 0) {
    return res.status(400).json({ erro: 'Informe um valor de meta válido.' });
  }

  try {
    const meta = await definirMeta(tipo, valor_meta);
    res.json({ ok: true, meta });
  } catch (erro) {
    console.error('Erro ao definir meta:', erro);
    res.status(500).json({ erro: 'Erro ao definir meta.' });
  }
}

module.exports = { listar, definir };