const {
  listarAvaliacoes,
  calcularMediaAvaliacoes,
  criarAvaliacao,
  adicionarPontos,
  listarRankingFidelidade,
  listarClientesParaRecuperar
} = require('./marketingService');

// -------- Avaliações --------
async function avaliacoes(req, res) {
  try {
    const [lista, media] = await Promise.all([listarAvaliacoes(), calcularMediaAvaliacoes()]);
    res.json({ avaliacoes: lista, resumo: media });
  } catch (erro) {
    console.error('Erro ao listar avaliações:', erro);
    res.status(500).json({ erro: 'Erro ao buscar avaliações.' });
  }
}

async function criarAvaliacaoController(req, res) {
  const { cliente_id, nota } = req.body;

  if (!cliente_id) return res.status(400).json({ erro: 'Selecione um cliente.' });
  if (!nota || nota < 1 || nota > 5) return res.status(400).json({ erro: 'A nota deve ser de 1 a 5.' });

  try {
    const avaliacao = await criarAvaliacao(req.body);

    // Nota alta (4 ou 5) gera pontos de fidelidade automaticamente
    if (nota >= 4) {
      await adicionarPontos(cliente_id, 10);
    }

    res.status(201).json({ ok: true, avaliacao });
  } catch (erro) {
    console.error('Erro ao criar avaliação:', erro);
    res.status(500).json({ erro: 'Erro ao criar avaliação.' });
  }
}

// -------- Fidelidade --------
async function fidelidade(req, res) {
  try {
    const ranking = await listarRankingFidelidade();
    res.json({ ranking });
  } catch (erro) {
    console.error('Erro ao listar fidelidade:', erro);
    res.status(500).json({ erro: 'Erro ao buscar ranking de fidelidade.' });
  }
}

async function adicionarPontosController(req, res) {
  const { pontos } = req.body;

  if (pontos === undefined || isNaN(pontos)) {
    return res.status(400).json({ erro: 'Informe a quantidade de pontos.' });
  }

  try {
    const cliente = await adicionarPontos(req.params.clienteId, Number(pontos));
    if (!cliente) {
      return res.status(404).json({ erro: 'Cliente não encontrado.' });
    }
    res.json({ ok: true, cliente });
  } catch (erro) {
    console.error('Erro ao adicionar pontos:', erro);
    res.status(500).json({ erro: 'Erro ao adicionar pontos.' });
  }
}

// -------- Recuperação --------
async function recuperacao(req, res) {
  try {
    const clientes = await listarClientesParaRecuperar();
    res.json({ clientes });
  } catch (erro) {
    console.error('Erro ao calcular lista de recuperação:', erro);
    res.status(500).json({ erro: 'Erro ao calcular lista de recuperação.' });
  }
}

module.exports = {
  avaliacoes,
  criarAvaliacaoController,
  fidelidade,
  adicionarPontosController,
  recuperacao
};