const request = require('supertest');
const app = require('../server');
const { criarUsuarioTeste, removerUsuarioTeste, encerrarConexaoTeste, EMAIL_TESTE, SENHA_TESTE } = require('./helpers/testUser');

beforeAll(async () => {
  await criarUsuarioTeste();
});

afterAll(async () => {
  await removerUsuarioTeste();
  await encerrarConexaoTeste();
});

describe('Autenticação', () => {
  test('login com e-mail e senha corretos deve funcionar', async () => {
    const resposta = await request(app)
      .post('/api/auth/login')
      .send({ email: EMAIL_TESTE, senha: SENHA_TESTE });

    expect(resposta.status).toBe(200);
    expect(resposta.body.ok).toBe(true);
    expect(resposta.body.usuario.email).toBe(EMAIL_TESTE);
  });

  test('login com senha errada deve ser recusado', async () => {
    const resposta = await request(app)
      .post('/api/auth/login')
      .send({ email: EMAIL_TESTE, senha: 'senhaErrada' });

    expect(resposta.status).toBe(401);
    expect(resposta.body.erro).toBeDefined();
  });

  test('login sem preencher e-mail deve dar erro de validação', async () => {
    const resposta = await request(app)
      .post('/api/auth/login')
      .send({ senha: SENHA_TESTE });

    expect(resposta.status).toBe(400);
  });

  test('acessar uma rota protegida sem estar logado deve ser bloqueado (401)', async () => {
    const resposta = await request(app).get('/api/clientes');

    expect(resposta.status).toBe(401);
  });

  test('depois do login, a mesma sessão consegue acessar rota protegida', async () => {
    const agent = request.agent(app);

    await agent
      .post('/api/auth/login')
      .send({ email: EMAIL_TESTE, senha: SENHA_TESTE });

    const resposta = await agent.get('/api/clientes');

    expect(resposta.status).toBe(200);
  });
});