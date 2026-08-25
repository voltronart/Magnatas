const {
  listarFranquias,
  buscarFranquiaComChecklist,
  criarFranquia,
  atualizarEtapa,
  alternarItemChecklist
} = require('./franquiasService');

async function listar(req, res) {
  try {
    const franquias = await listarFranquias();
    res.json({ franquias });
  } catch (erro) {
    console.error('Erro ao listar franquias:', erro);
    res.status(500).json({ erro: 'Erro ao buscar franquias.' });
  }
}

async function buscarPorId(req, res) {
  try {
    const franquia = await buscarFranquiaComChecklist(req.params.id);
    if (!franquia) {
      return res.status(404).json({ erro: 'Franquia não encontrada.' });
    }
    res.json({ franquia });
  } catch (erro) {
    console.error('Erro ao buscar franquia:', erro);
    res.status(500).json({ erro: 'Erro ao buscar franquia.' });
  }
}

async function criar(req, res) {
  const { nome_unidade, franqueado_nome } = req.body;

  if (!nome_unidade || nome_unidade.trim() === '') return res.status(400).json({ erro: 'Informe o nome da unidade.' });
  if (!franqueado_nome || franqueado_nome.trim() === '') return res.status(400).json({ erro: 'Informe o nome do franqueado.' });

  try {
    const franquia = await criarFranquia(req.body);
    res.status(201).json({ ok: true, franquia });
  } catch (erro) {
    console.error('Erro ao criar franquia:', erro);
    res.status(500).json({ erro: 'Erro ao criar franquia.' });
  }
}

async function definirEtapa(req, res) {
  const { etapa } = req.body;

  if (!etapa || etapa < 1 || etapa > 10) {
    return res.status(400).json({ erro: 'Etapa inválida.' });
  }

  try {
    const franquia = await atualizarEtapa(req.params.id, etapa);
    if (!franquia) {
      return res.status(404).json({ erro: 'Franquia não encontrada.' });
    }
    res.json({ ok: true, franquia });
  } catch (erro) {
    console.error('Erro ao atualizar etapa:', erro);
    res.status(500).json({ erro: 'Erro ao atualizar etapa.' });
  }
}

async function alternarItem(req, res) {
  try {
    const item = await alternarItemChecklist(req.params.itemId);
    if (!item) {
      return res.status(404).json({ erro: 'Item não encontrado.' });
    }
    res.json({ ok: true, item });
  } catch (erro) {
    console.error('Erro ao alternar item:', erro);
    res.status(500).json({ erro: 'Erro ao atualizar item.' });
  }
}

module.exports = { listar, buscarPorId, criar, definirEtapa, alternarItem };