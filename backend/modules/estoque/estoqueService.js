const {
  listarProdutos,
  buscarProdutoPorId,
  criarProduto,
  atualizarProduto,
  ajustarQuantidade,
  excluirProduto,
  registrarVenda
} = require('./estoqueService');

async function listar(req, res) {
  try {
    const produtos = await listarProdutos();
    res.json({ produtos });
  } catch (erro) {
    console.error('Erro ao listar produtos:', erro);
    res.status(500).json({ erro: 'Erro ao buscar produtos.' });
  }
}

async function buscarPorId(req, res) {
  try {
    const produto = await buscarProdutoPorId(req.params.id);
    if (!produto) {
      return res.status(404).json({ erro: 'Produto não encontrado.' });
    }
    res.json({ produto });
  } catch (erro) {
    console.error('Erro ao buscar produto:', erro);
    res.status(500).json({ erro: 'Erro ao buscar produto.' });
  }
}

function validarDados(body) {
  if (!body.nome || body.nome.trim() === '') return 'Informe o nome do produto.';
  return null;
}

async function criar(req, res) {
  const erroValidacao = validarDados(req.body);
  if (erroValidacao) {
    return res.status(400).json({ erro: erroValidacao });
  }

  try {
    const produto = await criarProduto(req.body);
    res.status(201).json({ ok: true, produto });
  } catch (erro) {
    console.error('Erro ao criar produto:', erro);
    res.status(500).json({ erro: 'Erro ao criar produto.' });
  }
}

async function atualizar(req, res) {
  const erroValidacao = validarDados(req.body);
  if (erroValidacao) {
    return res.status(400).json({ erro: erroValidacao });
  }

  try {
    const produto = await atualizarProduto(req.params.id, req.body);
    if (!produto) {
      return res.status(404).json({ erro: 'Produto não encontrado.' });
    }
    res.json({ ok: true, produto });
  } catch (erro) {
    console.error('Erro ao atualizar produto:', erro);
    res.status(500).json({ erro: 'Erro ao atualizar produto.' });
  }
}

async function ajustar(req, res) {
  const { diferenca } = req.body;

  if (diferenca === undefined || isNaN(diferenca)) {
    return res.status(400).json({ erro: 'Informe a quantidade a ajustar.' });
  }

  try {
    const produto = await ajustarQuantidade(req.params.id, Number(diferenca));
    if (!produto) {
      return res.status(404).json({ erro: 'Produto não encontrado.' });
    }
    res.json({ ok: true, produto });
  } catch (erro) {
    console.error('Erro ao ajustar quantidade:', erro);
    res.status(500).json({ erro: 'Erro ao ajustar quantidade.' });
  }
}

async function excluir(req, res) {
  try {
    const excluiu = await excluirProduto(req.params.id);
    if (!excluiu) {
      return res.status(404).json({ erro: 'Produto não encontrado.' });
    }
    res.json({ ok: true });
  } catch (erro) {
    console.error('Erro ao excluir produto:', erro);
    res.status(500).json({ erro: 'Erro ao excluir produto.' });
  }
}

async function vender(req, res) {
  const { barbeiro_id, quantidade } = req.body;

  if (!barbeiro_id) return res.status(400).json({ erro: 'Selecione o barbeiro que vendeu.' });
  if (!quantidade || quantidade <= 0) return res.status(400).json({ erro: 'Informe uma quantidade válida.' });

  try {
    const venda = await registrarVenda(req.params.id, req.body);
    if (!venda) {
      return res.status(404).json({ erro: 'Produto não encontrado.' });
    }
    res.status(201).json({ ok: true, venda });
  } catch (erro) {
    console.error('Erro ao registrar venda:', erro);
    res.status(400).json({ erro: erro.message || 'Erro ao registrar venda.' });
  }
}

module.exports = { listar, buscarPorId, criar, atualizar, ajustar, excluir, vender };