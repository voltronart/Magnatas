const request = require('supertest');
const app = require('../server');
const { criarUsuarioTeste, removerUsuarioTeste, encerrarConexaoTeste, EMAIL_TESTE, SENHA_TESTE } = require('./helpers/testUser');

let agent;
let idContaCriada;
let idMovimentacaoGerada;

const NOME_FORNECEDOR_TESTE = `Fornecedor Teste ${Date.now()}`;

beforeAll(async () => {
  await criarUsuarioTeste();
  agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email: EMAIL_TESTE, senha: SENHA_TESTE });
}, 20000);

afterAll(async () => {
  if (idContaCriada) await agent.delete(`/api/contas-pagar/${idContaCriada}`);
  if (idMovimentacaoGerada) await agent.delete(`/api/caixa/${idMovimentacaoGerada}`);
  await removerUsuarioTeste();
  await encerrarConexaoTeste();
}, 20000);

describe('Contas a Pagar', () => {
  test('criar uma conta a pagar deve funcionar', async () => {
    const resposta = await agent.post('/api/contas-pagar').send({
      fornecedor: NOME_FORNECEDOR_TESTE,
      categoria: 'Teste Automatizado',
      valor: 150,
      data_vencimento: new Date().toISOString().split('T')[0]
    });

    expect(resposta.status).toBe(201);
    expect(resposta.body.conta.status).toBe('PENDENTE');

    idContaCriada = resposta.body.conta.id;
  });

  test('a lista deve mostrar o status visual calculado (vencendo hoje, atrasada, etc)', async () => {
    const resposta = await agent.get('/api/contas-pagar');

    expect(resposta.status).toBe(200);
    const encontrada = resposta.body.contas.find(c => c.id === idContaCriada);
    expect(encontrada).toBeDefined();
    expect(encontrada.status_visual).toBeDefined();
  });

  test('marcar como paga deve gerar uma saída automática no Caixa', async () => {
    const caixaAntes = await agent.get('/api/caixa');
    const quantidadeAntes = caixaAntes.body.movimentacoes.length;

    const respostaPagar = await agent.post(`/api/contas-pagar/${idContaCriada}/pagar`);

    expect(respostaPagar.status).toBe(200);
    expect(respostaPagar.body.conta.status).toBe('PAGO');

    const caixaDepois = await agent.get('/api/caixa');
    expect(caixaDepois.body.movimentacoes.length).toBe(quantidadeAntes + 1);

    const movimentacaoGerada = caixaDepois.body.movimentacoes.find(
      m => m.descricao && m.descricao.includes(NOME_FORNECEDOR_TESTE)
    );
    expect(movimentacaoGerada).toBeDefined();
    expect(movimentacaoGerada.tipo).toBe('SAIDA');
    expect(Number(movimentacaoGerada.valor)).toBe(150);

    idMovimentacaoGerada = movimentacaoGerada.id;
  });

  test('pagar uma conta já paga de novo não deve duplicar a saída no Caixa', async () => {
    const caixaAntes = await agent.get('/api/caixa');
    const quantidadeAntes = caixaAntes.body.movimentacoes.length;

    await agent.post(`/api/contas-pagar/${idContaCriada}/pagar`);

    const caixaDepois = await agent.get('/api/caixa');
    expect(caixaDepois.body.movimentacoes.length).toBe(quantidadeAntes);
  });
});