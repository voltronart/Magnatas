const request = require('supertest');
const app = require('../server');
const { criarUsuarioTeste, removerUsuarioTeste, encerrarConexaoTeste, EMAIL_TESTE, SENHA_TESTE } = require('./helpers/testUser');

let agent;
let idClienteCriado;
let idServicoCriado;
let idAgendamentoCriado;
let idMovimentacaoGerada; // a entrada no Caixa criada automaticamente ao concluir

beforeAll(async () => {
  await criarUsuarioTeste();
  agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email: EMAIL_TESTE, senha: SENHA_TESTE });

  const respostaCliente = await agent.post('/api/clientes').send({ nome: 'Cliente Teste Agenda' });
  idClienteCriado = respostaCliente.body.cliente.id;

  const respostaServico = await agent
    .post('/api/servicos')
    .send({ nome: 'Serviço Teste Agenda', duracao_minutos: 30, preco: 50, comissao_percentual: 40 });
  idServicoCriado = respostaServico.body.servico.id;
}, 20000);

afterAll(async () => {
  if (idAgendamentoCriado) await agent.delete(`/api/agendamentos/${idAgendamentoCriado}`);
  if (idMovimentacaoGerada) await agent.delete(`/api/caixa/${idMovimentacaoGerada}`);
  if (idServicoCriado) await agent.delete(`/api/servicos/${idServicoCriado}`);
  if (idClienteCriado) await agent.delete(`/api/clientes/${idClienteCriado}`);
  await removerUsuarioTeste();
  await encerrarConexaoTeste();
}, 20000);

describe('Agenda', () => {
  test('criar um agendamento novo deve funcionar', async () => {
    const amanha = new Date();
    amanha.setDate(amanha.getDate() + 1);
    const dataHora = amanha.toISOString().slice(0, 16);

    const resposta = await agent.post('/api/agendamentos').send({
      cliente_id: idClienteCriado,
      servico_id: idServicoCriado,
      data_hora: dataHora,
      observacoes: 'Agendamento de teste automatizado'
    });

    expect(resposta.status).toBe(201);
    expect(resposta.body.agendamento.status).toBe('AGENDADO');

    idAgendamentoCriado = resposta.body.agendamento.id;
  });

  test('criar agendamento sem cliente deve dar erro de validação', async () => {
    const resposta = await agent.post('/api/agendamentos').send({
      servico_id: idServicoCriado,
      data_hora: new Date().toISOString()
    });

    expect(resposta.status).toBe(400);
  });

  test('listar agendamentos deve incluir o que criamos, com nome do cliente e serviço', async () => {
    const resposta = await agent.get('/api/agendamentos');

    expect(resposta.status).toBe(200);
    const encontrado = resposta.body.agendamentos.find(a => a.id === idAgendamentoCriado);
    expect(encontrado).toBeDefined();
    expect(encontrado.cliente_nome).toBe('Cliente Teste Agenda');
    expect(encontrado.servico_nome).toBe('Serviço Teste Agenda');
  });

  test('marcar como CONCLUIDO sem forma de pagamento deve dar erro de validação', async () => {
    const resposta = await agent.put(`/api/agendamentos/${idAgendamentoCriado}`).send({
      cliente_id: idClienteCriado,
      servico_id: idServicoCriado,
      data_hora: new Date().toISOString(),
      status: 'CONCLUIDO'
      // propositalmente sem forma_pagamento
    });

    expect(resposta.status).toBe(400);
  });

  test('marcar como CONCLUIDO com forma de pagamento deve funcionar e lançar no Caixa', async () => {
    const caixaAntes = await agent.get('/api/caixa');
    const quantidadeAntes = caixaAntes.body.movimentacoes.length;

    const resposta = await agent.put(`/api/agendamentos/${idAgendamentoCriado}`).send({
      cliente_id: idClienteCriado,
      servico_id: idServicoCriado,
      data_hora: new Date().toISOString(),
      status: 'CONCLUIDO',
      forma_pagamento: 'PIX'
    });

    expect(resposta.status).toBe(200);
    expect(resposta.body.agendamento.status).toBe('CONCLUIDO');
    expect(resposta.body.agendamento.caixa_movimentacao_id).not.toBeNull();

    // Confere se realmente apareceu uma entrada nova no Caixa
    const caixaDepois = await agent.get('/api/caixa');
    expect(caixaDepois.body.movimentacoes.length).toBe(quantidadeAntes + 1);

    const movimentacaoGerada = caixaDepois.body.movimentacoes.find(
      m => m.descricao && m.descricao.includes('Cliente Teste Agenda')
    );
    expect(movimentacaoGerada).toBeDefined();
    expect(movimentacaoGerada.tipo).toBe('ENTRADA');
    expect(Number(movimentacaoGerada.valor)).toBe(50); // preço do serviço de teste

    idMovimentacaoGerada = movimentacaoGerada.id;
  });

  test('salvar de novo um agendamento já concluído não deve duplicar o lançamento no Caixa', async () => {
    const caixaAntes = await agent.get('/api/caixa');
    const quantidadeAntes = caixaAntes.body.movimentacoes.length;

    await agent.put(`/api/agendamentos/${idAgendamentoCriado}`).send({
      cliente_id: idClienteCriado,
      servico_id: idServicoCriado,
      data_hora: new Date().toISOString(),
      status: 'CONCLUIDO',
      forma_pagamento: 'PIX'
    });

    const caixaDepois = await agent.get('/api/caixa');
    expect(caixaDepois.body.movimentacoes.length).toBe(quantidadeAntes); // não mudou
  });

  test('excluir o agendamento deve funcionar', async () => {
    const resposta = await agent.delete(`/api/agendamentos/${idAgendamentoCriado}`);

    expect(resposta.status).toBe(200);
    idAgendamentoCriado = null;
  });
});