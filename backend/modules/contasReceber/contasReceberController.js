const {
  listarContas,
  buscarContaPorId,
  criarConta,
  atualizarConta,
  marcarComoRecebida,
  excluirConta
} = require('./contasReceberService');

async function listar(req, res) {
  try {
    const contas = await listarContas();
    res.json({ contas });
  } catch (erro) {
    console.error('Erro ao listar contas a receber:', erro);
    res.status(500).json({ erro: 'Erro ao buscar contas a receber.' });
  }
}

async function buscarPorId(req, res) {
  try {
    const conta = await buscarContaPorId(req.params.id);
    if (!conta) {
      return res.status(404).json({ erro: 'Conta não encontrada.' });
    }
    res.json({ conta });
  } catch (erro) {
    console.error('Erro ao buscar conta:', erro);
    res.status(500).json({ erro: 'Erro ao buscar conta.' });
  }
}

function validarDados(body) {
  if (!body.cliente_nome || body.cliente_nome.trim() === '') return 'Informe o nome do cliente/empresa.';
  if (!body.categoria || body.categoria.trim() === '') return 'Informe a categoria.';
  if (body.valor === undefined || isNaN(body.valor) || body.valor <= 0) return 'Informe um valor válido.';
  if (!body.data_vencimento) return 'Informe a data de vencimento.';
  return null;
}

async function criar(req, res) {
  const erroValidacao = validarDados(req.body);
  if (erroValidacao) {
    return res.status(400).json({ erro: erroValidacao });
  }

  try {
    const conta = await criarConta(req.body);
    res.status(201).json({ ok: true, conta });
  } catch (erro) {
    console.error('Erro ao criar conta:', erro);
    res.status(500).json({ erro: 'Erro ao criar conta.' });
  }
}

async function atualizar(req, res) {
  const erroValidacao = validarDados(req.body);
  if (erroValidacao) {
    return res.status(400).json({ erro: erroValidacao });
  }

  try {
    const conta = await atualizarConta(req.params.id, req.body);
    if (!conta) {
      return res.status(404).json({ erro: 'Conta não encontrada.' });
    }
    res.json({ ok: true, conta });
  } catch (erro) {
    console.error('Erro ao atualizar conta:', erro);
    res.status(500).json({ erro: 'Erro ao atualizar conta.' });
  }
}

async function receber(req, res) {
  try {
    const conta = await marcarComoRecebida(req.params.id);
    if (!conta) {
      return res.status(404).json({ erro: 'Conta não encontrada.' });
    }
    res.json({ ok: true, conta });
  } catch (erro) {
    console.error('Erro ao marcar conta como recebida:', erro);
    res.status(500).json({ erro: 'Erro ao marcar conta como recebida.' });
  }
}

async function excluir(req, res) {
  try {
    const excluiu = await excluirConta(req.params.id);
    if (!excluiu) {
      return res.status(404).json({ erro: 'Conta não encontrada.' });
    }
    res.json({ ok: true });
  } catch (erro) {
    console.error('Erro ao excluir conta:', erro);
    res.status(500).json({ erro: 'Erro ao excluir conta.' });
  }
}

module.exports = { listar, buscarPorId, criar, atualizar, receber, excluir };