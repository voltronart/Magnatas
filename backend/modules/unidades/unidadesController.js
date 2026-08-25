const { listarUnidades, buscarUnidadePorId, criarUnidade, atualizarUnidade } = require('./unidadesService');

async function listar(req, res) {
  try {
    const unidades = await listarUnidades();
    res.json({ unidades });
  } catch (erro) {
    console.error('Erro ao listar unidades:', erro);
    res.status(500).json({ erro: 'Erro ao buscar unidades.' });
  }
}

async function buscarPorId(req, res) {
  try {
    const unidade = await buscarUnidadePorId(req.params.id);
    if (!unidade) {
      return res.status(404).json({ erro: 'Unidade não encontrada.' });
    }
    res.json({ unidade });
  } catch (erro) {
    console.error('Erro ao buscar unidade:', erro);
    res.status(500).json({ erro: 'Erro ao buscar unidade.' });
  }
}

async function criar(req, res) {
  if (!req.body.nome || req.body.nome.trim() === '') {
    return res.status(400).json({ erro: 'Informe o nome da unidade.' });
  }

  try {
    const unidade = await criarUnidade(req.body);
    res.status(201).json({ ok: true, unidade });
  } catch (erro) {
    console.error('Erro ao criar unidade:', erro);
    res.status(500).json({ erro: 'Erro ao criar unidade.' });
  }
}

async function atualizar(req, res) {
  if (!req.body.nome || req.body.nome.trim() === '') {
    return res.status(400).json({ erro: 'Informe o nome da unidade.' });
  }

  try {
    const unidade = await atualizarUnidade(req.params.id, req.body);
    if (!unidade) {
      return res.status(404).json({ erro: 'Unidade não encontrada.' });
    }
    res.json({ ok: true, unidade });
  } catch (erro) {
    console.error('Erro ao atualizar unidade:', erro);
    res.status(500).json({ erro: 'Erro ao atualizar unidade.' });
  }
}

module.exports = { listar, buscarPorId, criar, atualizar };