const request = require('supertest');
const app = require('../server');
const { criarUsuarioTeste, removerUsuarioTeste, encerrarConexaoTeste, EMAIL_TESTE, SENHA_TESTE } = require('./helpers/testUser');

let agent;
let idEntradaCriada;
let idSaidaCriada;

beforeAll(async () => {
  await criarUsuarioTeste();
  agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email: EMAIL_TESTE, senha: SENHA_TESTE });
}, 20000);

afterAll(async () => {
  if (idEntradaCriada) await agent.delete(`/api/caixa/${idEntradaCriada}`);
  if (idSaidaCriada) await agent.delete(`/api/caixa/${idSaidaCriada}`);
  await removerUsuarioTeste();
  await encerrarConexaoTeste();
}, 20000);

describe('Caixa', () => {
  test('lançar uma entrada deve funcionar', async () => {
    const resposta = await agent.post('/api/caixa').send({
      tipo: 'ENTRADA',
      categoria: 'Teste Automatizado',
      valor: 77.5,
      forma_pagamento: 'PIX'
    });

    expect(resposta.status).toBe(201);
    expect(resposta.body.movimentacao.tipo).toBe('ENTRADA');
    idEntradaCriada = resposta.body.movimentacao.id;
  });

  test('lançar uma saída deve funcionar', async () => {
    const resposta = await agent.post('/api/caixa').send({
      tipo: 'SAIDA',
      categoria: 'Teste Automatizado',
      valor: 22.5,
      forma_pagamento: 'DINHEIRO'
    });

    expect(resposta.status).toBe(201);
    idSaidaCriada = resposta.body.movimentacao.id;
  });

  test('lançar movimentação com valor negativo deve dar erro de validação', async () => {
    const resposta = await agent.post('/api/caixa').send({
      tipo: 'ENTRADA',
      categoria: 'Inválido',
      valor: -10
    });

    expect(resposta.status).toBe(400);
  });

  test('o resumo do dia deve refletir as movimentações lançadas', async () => {
    const resposta = await agent.get('/api/caixa/resumo');

    expect(resposta.status).toBe(200);
    expect(typeof resposta.body.total_entradas).toBe('number');
    expect(typeof resposta.body.total_saidas).toBe('number');
    expect(resposta.body.resultado).toBe(resposta.body.total_entradas - resposta.body.total_saidas);
  });

  test('listar movimentações deve incluir as que acabamos de criar', async () => {
    const resposta = await agent.get('/api/caixa');

    expect(resposta.status).toBe(200);
    const entrada = resposta.body.movimentacoes.find(m => m.id === idEntradaCriada);
    const saida = resposta.body.movimentacoes.find(m => m.id === idSaidaCriada);
    expect(entrada).toBeDefined();
    expect(saida).toBeDefined();
  });
});