const { listarChecklistDoDia, alternarItem } = require('./checklistsService');

async function listar(req, res) {
  const { tipo } = req.params;

  if (!['ABERTURA', 'FECHAMENTO'].includes(tipo)) {
    return res.status(400).json({ erro: 'Tipo de checklist inválido.' });
  }

  try {
    const itens = await listarChecklistDoDia(tipo);
    res.json({ itens });
  } catch (erro) {
    console.error('Erro ao listar checklist:', erro);
    res.status(500).json({ erro: 'Erro ao buscar checklist.' });
  }
}

async function alternar(req, res) {
  const usuarioId = req.session.usuario ? req.session.usuario.id : null;

  try {
    const resultado = await alternarItem(req.params.itemId, usuarioId);
    res.json({ ok: true, ...resultado });
  } catch (erro) {
    console.error('Erro ao alternar item do checklist:', erro);
    res.status(500).json({ erro: 'Erro ao atualizar item.' });
  }
}

module.exports = { listar, alternar };