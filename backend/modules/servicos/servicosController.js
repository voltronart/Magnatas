const {
  listarServicos,
  buscarServicoPorId,
  criarServico,
  atualizarServico,
  excluirServico
} = require('./servicosService');

async function listar(req, res) {
  try {
    const servicos = await listarServicos();
    res.json({ servicos });
  } catch (erro) {
    console.error('Erro ao listar serviços:', erro);
    res.status(500).json({ erro: 'Erro ao buscar serviços.' });
  }
}

async function buscarPorId(req, res) {
  try {
    const servico = await buscarServicoPorId(req.params.id);
    if (!servico) {
      return res.status(404).json({ erro: 'Serviço não encontrado.' });
    }
    res.json({ servico });
  } catch (erro) {
    console.error('Erro ao buscar serviço:', erro);
    res.status(500).json({ erro: 'Erro ao buscar serviço.' });
  }
}

function validarDados(body) {
  const { nome, duracao_minutos, preco } = body;

  if (!nome || nome.trim() === '') return 'O nome do serviço é obrigatório.';
  if (!duracao_minutos || isNaN(duracao_minutos) || duracao_minutos <= 0) return 'Informe uma duração válida (em minutos).';
  if (preco === undefined || isNaN(preco) || preco < 0) return 'Informe um preço válido.';

  return null;
}

async function criar(req, res) {
  const erroValidacao = validarDados(req.body);
  if (erroValidacao) {
    return res.status(400).json({ erro: erroValidacao });
  }

  try {
    const servico = await criarServico(req.body);
    res.status(201).json({ ok: true, servico });
  } catch (erro) {
    console.error('Erro ao criar serviço:', erro);
    res.status(500).json({ erro: 'Erro ao criar serviço.' });
  }
}

async function atualizar(req, res) {
  const erroValidacao = validarDados(req.body);
  if (erroValidacao) {
    return res.status(400).json({ erro: erroValidacao });
  }

  try {
    const servico = await atualizarServico(req.params.id, req.body);
    if (!servico) {
      return res.status(404).json({ erro: 'Serviço não encontrado.' });
    }
    res.json({ ok: true, servico });
  } catch (erro) {
    console.error('Erro ao atualizar serviço:', erro);
    res.status(500).json({ erro: 'Erro ao atualizar serviço.' });
  }
}

async function excluir(req, res) {
  try {
    const excluiu = await excluirServico(req.params.id);
    if (!excluiu) {
      return res.status(404).json({ erro: 'Serviço não encontrado.' });
    }
    res.json({ ok: true });
  } catch (erro) {
    console.error('Erro ao excluir serviço:', erro);
    res.status(500).json({ erro: 'Erro ao excluir serviço.' });
  }
}

module.exports = { listar, buscarPorId, criar, atualizar, excluir };