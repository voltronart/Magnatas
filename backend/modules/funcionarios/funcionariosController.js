const {
  listarFuncionarios,
  buscarFuncionarioPorId,
  criarFuncionario,
  atualizarFuncionario,
  desativarFuncionario,
  calcularRanking
} = require('./funcionariosService');

async function listar(req, res) {
  try {
    const funcionarios = await listarFuncionarios();
    res.json({ funcionarios });
  } catch (erro) {
    console.error('Erro ao listar funcionários:', erro);
    res.status(500).json({ erro: 'Erro ao buscar funcionários.' });
  }
}

async function ranking(req, res) {
  try {
    const ranking = await calcularRanking();
    res.json({ ranking });
  } catch (erro) {
    console.error('Erro ao calcular ranking:', erro);
    res.status(500).json({ erro: 'Erro ao calcular ranking.' });
  }
}

async function buscarPorId(req, res) {
  try {
    const funcionario = await buscarFuncionarioPorId(req.params.id);
    if (!funcionario) {
      return res.status(404).json({ erro: 'Funcionário não encontrado.' });
    }
    res.json({ funcionario });
  } catch (erro) {
    console.error('Erro ao buscar funcionário:', erro);
    res.status(500).json({ erro: 'Erro ao buscar funcionário.' });
  }
}

const CARGOS_VALIDOS = ['ADMIN_REDE', 'GESTOR_FRANQUIA', 'GERENTE', 'BARBEIRO', 'RECEPCAO', 'CONTADOR'];

// Exige senha com pelo menos 8 caracteres e ao menos 1 número —
// bem mais forte que o mínimo de 4 caracteres que tínhamos antes.
function senhaEhForte(senha) {
  if (!senha || senha.length < 8) return false;
  if (!/\d/.test(senha)) return false; // precisa ter pelo menos um número
  return true;
}

async function criar(req, res) {
  const { nome, email, senha, cargo } = req.body;

  if (!nome || nome.trim() === '') return res.status(400).json({ erro: 'Informe o nome.' });
  if (!email || email.trim() === '') return res.status(400).json({ erro: 'Informe o e-mail.' });
  if (!senhaEhForte(senha)) {
    return res.status(400).json({ erro: 'A senha deve ter pelo menos 8 caracteres e incluir ao menos 1 número.' });
  }
  if (!cargo || !CARGOS_VALIDOS.includes(cargo)) return res.status(400).json({ erro: 'Selecione um cargo válido.' });

  try {
    const funcionario = await criarFuncionario(req.body);
    res.status(201).json({ ok: true, funcionario });
  } catch (erro) {
    if (erro.code === '23505') {
      return res.status(400).json({ erro: 'Já existe um usuário com esse e-mail.' });
    }
    console.error('Erro ao criar funcionário:', erro);
    res.status(500).json({ erro: 'Erro ao criar funcionário.' });
  }
}

async function atualizar(req, res) {
  const { nome, email, cargo } = req.body;

  if (!nome || nome.trim() === '') return res.status(400).json({ erro: 'Informe o nome.' });
  if (!email || email.trim() === '') return res.status(400).json({ erro: 'Informe o e-mail.' });
  if (!cargo || !CARGOS_VALIDOS.includes(cargo)) return res.status(400).json({ erro: 'Selecione um cargo válido.' });

  try {
    const funcionario = await atualizarFuncionario(req.params.id, req.body);
    if (!funcionario) {
      return res.status(404).json({ erro: 'Funcionário não encontrado.' });
    }
    res.json({ ok: true, funcionario });
  } catch (erro) {
    console.error('Erro ao atualizar funcionário:', erro);
    res.status(500).json({ erro: 'Erro ao atualizar funcionário.' });
  }
}

async function desativar(req, res) {
  try {
    const desativou = await desativarFuncionario(req.params.id);
    if (!desativou) {
      return res.status(404).json({ erro: 'Funcionário não encontrado.' });
    }
    res.json({ ok: true });
  } catch (erro) {
    console.error('Erro ao desativar funcionário:', erro);
    res.status(500).json({ erro: 'Erro ao desativar funcionário.' });
  }
}

module.exports = { listar, ranking, buscarPorId, criar, atualizar, desativar };