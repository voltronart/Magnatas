const {
  listarAgendamentos,
  buscarAgendamentoPorId,
  criarAgendamento,
  atualizarAgendamento,
  excluirAgendamento,
  iniciarAtendimento,
  finalizarAtendimento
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

/* =====================================================
   INICIAR ATENDIMENTO
===================================================== */

async function iniciar(req, res) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      ok: false,
      codigo: 'ID_INVALIDO',
      erro: 'ID do agendamento inválido.'
    });
  }

  try {
    const agendamento = await iniciarAtendimento(id);

    return res.json({
      ok: true,
      mensagem: 'Atendimento iniciado com sucesso.',
      agendamento
    });

  } catch (erro) {
    console.error('[ERRO AO INICIAR ATENDIMENTO]', erro);

    const errosConhecidos = {
      NAO_ENCONTRADO: 404,
      JA_INICIADO: 409,
      STATUS_INVALIDO: 409
    };

    return res.status(errosConhecidos[erro.codigo] || 500).json({
      ok: false,
      codigo: erro.codigo || 'ERRO_INTERNO',
      erro: erro.codigo
        ? erro.message
        : 'Erro interno ao iniciar atendimento.'
    });
  }
}


/* =====================================================
   FINALIZAR ATENDIMENTO
===================================================== */

async function finalizar(req, res) {
  const id = Number(req.params.id);
  const { forma_pagamento } = req.body;

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      ok: false,
      codigo: 'ID_INVALIDO',
      erro: 'ID do agendamento inválido.'
    });
  }

  if (!forma_pagamento) {
    return res.status(400).json({
      ok: false,
      codigo: 'PAGAMENTO_OBRIGATORIO',
      erro: 'Selecione a forma de pagamento.'
    });
  }

  try {
    const agendamento = await finalizarAtendimento(
      id,
      forma_pagamento
    );

    return res.json({
      ok: true,
      mensagem: 'Atendimento finalizado com sucesso.',
      agendamento
    });

  } catch (erro) {
    console.error('[ERRO AO FINALIZAR ATENDIMENTO]', erro);

    const errosConhecidos = {
      NAO_ENCONTRADO: 404,
      JA_FINALIZADO: 409,
      NAO_INICIADO: 409,
      PAGAMENTO_OBRIGATORIO: 400
    };

    return res.status(errosConhecidos[erro.codigo] || 500).json({
      ok: false,
      codigo: erro.codigo || 'ERRO_INTERNO',
      erro: erro.codigo
        ? erro.message
        : 'Erro interno ao finalizar atendimento.'
    });
  }
}

module.exports = { listar, buscarPorId, criar, atualizar, excluir, iniciar, finalizar };