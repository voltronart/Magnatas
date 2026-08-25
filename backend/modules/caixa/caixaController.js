const {
  listarMovimentacoes,
  resumoDoDia,
  buscarMovimentacaoPorId,
  criarMovimentacao,
  excluirMovimentacao
} = require('./caixaService');

async function listar(req, res) {
  try {
    const movimentacoes = await listarMovimentacoes();
    res.json({ movimentacoes });
  } catch (erro) {
    console.error('Erro ao listar movimentações:', erro);
    res.status(500).json({ erro: 'Erro ao buscar movimentações.' });
  }
}

async function resumo(req, res) {
  try {
    const dados = await resumoDoDia();
    res.json(dados);
  } catch (erro) {
    console.error('Erro ao calcular resumo:', erro);
    res.status(500).json({ erro: 'Erro ao calcular resumo do caixa.' });
  }
}

async function buscarPorId(req, res) {
  try {
    const movimentacao = await buscarMovimentacaoPorId(req.params.id);
    if (!movimentacao) {
      return res.status(404).json({ erro: 'Movimentação não encontrada.' });
    }
    res.json({ movimentacao });
  } catch (erro) {
    console.error('Erro ao buscar movimentação:', erro);
    res.status(500).json({ erro: 'Erro ao buscar movimentação.' });
  }
}

function validarDados(body) {
  if (!body.tipo || !['ENTRADA', 'SAIDA'].includes(body.tipo)) return 'Informe se é uma entrada ou saída.';
  if (!body.categoria || body.categoria.trim() === '') return 'Informe a categoria.';
  if (body.valor === undefined || isNaN(body.valor) || body.valor <= 0) return 'Informe um valor válido.';
  return null;
}

async function criar(req, res) {
  const erroValidacao = validarDados(req.body);
  if (erroValidacao) {
    return res.status(400).json({ erro: erroValidacao });
  }

  try {
    const movimentacao = await criarMovimentacao(req.body);
    res.status(201).json({ ok: true, movimentacao });
  } catch (erro) {
    console.error('Erro ao criar movimentação:', erro);
    res.status(500).json({ erro: 'Erro ao criar movimentação.' });
  }
}

async function excluir(req, res) {
  try {
    const excluiu = await excluirMovimentacao(req.params.id);
    if (!excluiu) {
      return res.status(404).json({ erro: 'Movimentação não encontrada.' });
    }
    res.json({ ok: true });
  } catch (erro) {
    console.error('Erro ao excluir movimentação:', erro);
    res.status(500).json({ erro: 'Erro ao excluir movimentação.' });
  }
}

module.exports = { listar, resumo, buscarPorId, criar, excluir };