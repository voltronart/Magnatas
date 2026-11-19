const {
  listarClientes,
  buscarClientePorId,
  criarCliente,
  atualizarCliente,
  excluirCliente
} = require('./clientesService');


async function listar(req, res) {
  try {
    const busca = typeof req.query.busca === 'string'
      ? req.query.busca.trim()
      : '';

    const clientes = await listarClientes(busca);

    res.json({ clientes });

  } catch (erro) {
    console.error('Erro ao listar clientes:', erro);

    res.status(500).json({
      erro: 'Erro ao buscar clientes.'
    });
  }
}


async function buscarPorId(req, res) {
  try {
    const cliente = await buscarClientePorId(req.params.id);
    if (!cliente) {
      return res.status(404).json({ erro: 'Cliente não encontrado.' });
    }
    res.json({ cliente });
  } catch (erro) {
    console.error('Erro ao buscar cliente:', erro);
    res.status(500).json({ erro: 'Erro ao buscar cliente.' });
  }
}

async function criar(req, res) {
  const { nome } = req.body;

  if (!nome || nome.trim() === '') {
    return res.status(400).json({ erro: 'O nome do cliente é obrigatório.' });
  }

  try {
    const cliente = await criarCliente(req.body);
    res.status(201).json({ ok: true, cliente });
  } catch (erro) {
    console.error('Erro ao criar cliente:', erro);
    res.status(500).json({ erro: 'Erro ao criar cliente.' });
  }
}

async function atualizar(req, res) {
  const { nome } = req.body;

  if (!nome || nome.trim() === '') {
    return res.status(400).json({ erro: 'O nome do cliente é obrigatório.' });
  }

  try {
    const cliente = await atualizarCliente(req.params.id, req.body);
    if (!cliente) {
      return res.status(404).json({ erro: 'Cliente não encontrado.' });
    }
    res.json({ ok: true, cliente });
  } catch (erro) {
    console.error('Erro ao atualizar cliente:', erro);
    res.status(500).json({ erro: 'Erro ao atualizar cliente.' });
  }
}

async function excluir(req, res) {
  try {
    const excluiu = await excluirCliente(req.params.id);
    if (!excluiu) {
      return res.status(404).json({ erro: 'Cliente não encontrado.' });
    }
    res.json({ ok: true });
  } catch (erro) {
    console.error('Erro ao excluir cliente:', erro);
    res.status(500).json({ erro: 'Erro ao excluir cliente.' });
  }
}

module.exports = { listar, buscarPorId, criar, atualizar, excluir };