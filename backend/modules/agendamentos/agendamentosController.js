const {
  listarAgendamentos,
  buscarAgendamentoPorId,
  criarAgendamento,
  atualizarAgendamento,
  excluirAgendamento
} = require('./agendamentosService');

async function listar(req, res) {
  try {
    const agendamentos = await listarAgendamentos();
    res.json({ agendamentos });
  } catch (erro) {
    console.error('Erro ao listar agendamentos:', erro);
    res.status(500).json({ erro: 'Erro ao buscar agendamentos.' });
  }
}

async function buscarPorId(req, res) {
  try {
    const agendamento = await buscarAgendamentoPorId(req.params.id);
    if (!agendamento) {
      return res.status(404).json({ erro: 'Agendamento não encontrado.' });
    }
    res.json({ agendamento });
  } catch (erro) {
    console.error('Erro ao buscar agendamento:', erro);
    res.status(500).json({ erro: 'Erro ao buscar agendamento.' });
  }
}

function validarDados(body) {
  if (!body.cliente_id) return 'Selecione um cliente.';
  if (!body.servico_id) return 'Selecione um serviço.';
  if (!body.data_hora) return 'Informe a data e hora.';

  // Se está marcando como concluído, a forma de pagamento é obrigatória,
  // já que ela vai junto no lançamento automático do Caixa.
  if (body.status === 'CONCLUIDO' && !body.forma_pagamento) {
    return 'Selecione a forma de pagamento para concluir o atendimento.';
  }

  return null;
}

async function criar(req, res) {
  const erroValidacao = validarDados(req.body);
  if (erroValidacao) {
    return res.status(400).json({ erro: erroValidacao });
  }

  try {
    const agendamento = await criarAgendamento(req.body);
    res.status(201).json({ ok: true, agendamento });
  } catch (erro) {
    console.error('Erro ao criar agendamento:', erro);
    res.status(500).json({ erro: 'Erro ao criar agendamento.' });
  }
}

async function atualizar(req, res) {
  const erroValidacao = validarDados(req.body);
  if (erroValidacao) {
    return res.status(400).json({ erro: erroValidacao });
  }

  try {
    const agendamento = await atualizarAgendamento(req.params.id, req.body);
    if (!agendamento) {
      return res.status(404).json({ erro: 'Agendamento não encontrado.' });
    }
    res.json({ ok: true, agendamento });
  } catch (erro) {
    console.error('Erro ao atualizar agendamento:', erro);
    res.status(500).json({ erro: 'Erro ao atualizar agendamento.' });
  }
}

async function excluir(req, res) {
  try {
    const excluiu = await excluirAgendamento(req.params.id);
    if (!excluiu) {
      return res.status(404).json({ erro: 'Agendamento não encontrado.' });
    }
    res.json({ ok: true });
  } catch (erro) {
    console.error('Erro ao excluir agendamento:', erro);
    res.status(500).json({ erro: 'Erro ao excluir agendamento.' });
  }
}

module.exports = { listar, buscarPorId, criar, atualizar, excluir };