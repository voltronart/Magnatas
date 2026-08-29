const request = require('supertest');
const app = require('../server');
const { criarUsuarioTeste, removerUsuarioTeste, encerrarConexaoTeste, EMAIL_TESTE, SENHA_TESTE } = require('./helpers/testUser');

let agent;
let idClienteCriado;

beforeAll(async () => {
  await criarUsuarioTeste();
  agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email: EMAIL_TESTE, senha: SENHA_TESTE });
}, 20000);

afterAll(async () => {
  if (idClienteCriado) {
    await agent.delete(`/api/clientes/${idClienteCriado}`);
  }
  await removerUsuarioTeste();
  await encerrarConexaoTeste();
}, 20000);

describe('Clientes', () => {
  test('criar um cliente novo deve funcionar', async () => {
    const resposta = await agent
      .post('/api/clientes')
      .send({ nome: 'Cliente de Teste Automatizado', telefone: '11999990000' });

    expect(resposta.status).toBe(201);
    expect(resposta.body.cliente.nome).toBe('Cliente de Teste Automatizado');

    idClienteCriado = resposta.body.cliente.id;
  });

  test('criar um cliente sem nome deve dar erro de validação', async () => {
    const resposta = await agent.post('/api/clientes').send({ telefone: '11999990000' });

    expect(resposta.status).toBe(400);
  });

  test('listar clientes deve incluir o cliente recém-criado', async () => {
    const resposta = await agent.get('/api/clientes');

    expect(resposta.status).toBe(200);
    const encontrado = resposta.body.clientes.find(c => c.id === idClienteCriado);
    expect(encontrado).toBeDefined();
  });

  test('editar o cliente deve atualizar os dados', async () => {
    const resposta = await agent
      .put(`/api/clientes/${idClienteCriado}`)
      .send({ nome: 'Cliente Editado pelo Teste', status: 'ATIVO' });

    expect(resposta.status).toBe(200);
    expect(resposta.body.cliente.nome).toBe('Cliente Editado pelo Teste');
    expect(resposta.body.cliente.status).toBe('ATIVO');
  });

  test('excluir o cliente deve funcionar', async () => {
    const resposta = await agent.delete(`/api/clientes/${idClienteCriado}`);

    expect(resposta.status).toBe(200);
    idClienteCriado = null;
  });

  test('buscar um cliente que não existe mais deve retornar 404', async () => {
    const resposta = await agent.get('/api/clientes/999999999');

    expect(resposta.status).toBe(404);
  });
});