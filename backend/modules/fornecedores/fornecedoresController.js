const {
  listarFornecedores,
  buscarFornecedorPorId,
  criarFornecedor,
  atualizarFornecedor,
  excluirFornecedor
} = require('./fornecedoresService');

async function listar(req, res) {
  try {
    const fornecedores = await listarFornecedores();
    res.json({ fornecedores });
  } catch (erro) {
    console.error('Erro ao listar fornecedores:', erro);
    res.status(500).json({ erro: 'Erro ao buscar fornecedores.' });
  }
}

async function buscarPorId(req, res) {
  try {
    const fornecedor = await buscarFornecedorPorId(req.params.id);
    if (!fornecedor) {
      return res.status(404).json({ erro: 'Fornecedor não encontrado.' });
    }
    res.json({ fornecedor });
  } catch (erro) {
    console.error('Erro ao buscar fornecedor:', erro);
    res.status(500).json({ erro: 'Erro ao buscar fornecedor.' });
  }
}

async function criar(req, res) {
  if (!req.body.nome || req.body.nome.trim() === '') {
    return res.status(400).json({ erro: 'O nome do fornecedor é obrigatório.' });
  }

  try {
    const fornecedor = await criarFornecedor(req.body);
    res.status(201).json({ ok: true, fornecedor });
  } catch (erro) {
    console.error('Erro ao criar fornecedor:', erro);
    res.status(500).json({ erro: 'Erro ao criar fornecedor.' });
  }
}

async function atualizar(req, res) {
  if (!req.body.nome || req.body.nome.trim() === '') {
    return res.status(400).json({ erro: 'O nome do fornecedor é obrigatório.' });
  }

  try {
    const fornecedor = await atualizarFornecedor(req.params.id, req.body);
    if (!fornecedor) {
      return res.status(404).json({ erro: 'Fornecedor não encontrado.' });
    }
    res.json({ ok: true, fornecedor });
  } catch (erro) {
    console.error('Erro ao atualizar fornecedor:', erro);
    res.status(500).json({ erro: 'Erro ao atualizar fornecedor.' });
  }
}

async function excluir(req, res) {
  try {
    const excluiu = await excluirFornecedor(req.params.id);
    if (!excluiu) {
      return res.status(404).json({ erro: 'Fornecedor não encontrado.' });
    }
    res.json({ ok: true });
  } catch (erro) {
    console.error('Erro ao excluir fornecedor:', erro);
    res.status(500).json({ erro: 'Erro ao excluir fornecedor.' });
  }
}

module.exports = { listar, buscarPorId, criar, atualizar, excluir };