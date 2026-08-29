const request = require('supertest');
const app = require('../server');
const { criarUsuarioTeste, removerUsuarioTeste, encerrarConexaoTeste, EMAIL_TESTE, SENHA_TESTE } = require('./helpers/testUser');

let agent;
let idServicoCriado;

beforeAll(async () => {
  await criarUsuarioTeste();
  agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email: EMAIL_TESTE, senha: SENHA_TESTE });
}, 20000);

afterAll(async () => {
  if (idServicoCriado) {
    await agent.delete(`/api/servicos/${idServicoCriado}`);
  }
  await removerUsuarioTeste();
  await encerrarConexaoTeste();
}, 20000);

describe('Serviços', () => {
  test('criar um serviço novo deve funcionar', async () => {
    const resposta = await agent
      .post('/api/servicos')
      .send({ nome: 'Corte Teste Automatizado', duracao_minutos: 30, preco: 40, comissao_percentual: 40 });

    expect(resposta.status).toBe(201);
    expect(resposta.body.servico.nome).toBe('Corte Teste Automatizado');
    expect(Number(resposta.body.servico.preco)).toBe(40);

    idServicoCriado = resposta.body.servico.id;
  });

  test('criar serviço sem duração deve dar erro de validação', async () => {
    const resposta = await agent.post('/api/servicos').send({ nome: 'Sem duração', preco: 10 });

    expect(resposta.status).toBe(400);
  });

  test('criar serviço com preço negativo deve dar erro de validação', async () => {
    const resposta = await agent
      .post('/api/servicos')
      .send({ nome: 'Preço inválido', duracao_minutos: 30, preco: -10 });

    expect(resposta.status).toBe(400);
  });

  test('editar o serviço deve atualizar o preço', async () => {
    const resposta = await agent
      .put(`/api/servicos/${idServicoCriado}`)
      .send({ nome: 'Corte Teste Automatizado', duracao_minutos: 30, preco: 55, comissao_percentual: 40 });

    expect(resposta.status).toBe(200);
    expect(Number(resposta.body.servico.preco)).toBe(55);
  });

  test('excluir o serviço deve funcionar', async () => {
    const resposta = await agent.delete(`/api/servicos/${idServicoCriado}`);

    expect(resposta.status).toBe(200);
    idServicoCriado = null;
  });
});