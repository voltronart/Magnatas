const pool = require('../../db/pool');

// 5% de comissão para o barbeiro em toda venda de produto
const COMISSAO_PRODUTO_PERCENTUAL = 5;

async function listarProdutos() {
  const resultado = await pool.query(
    `SELECT id, nome, categoria, quantidade_atual, quantidade_minima, quantidade_ideal,
            unidade_medida, preco_custo, preco_venda, criado_em
     FROM estoque_produtos
     ORDER BY nome ASC`
  );

  return resultado.rows.map(produto => ({
    ...produto,
    status_estoque: calcularStatusEstoque(produto)
  }));
}

function calcularStatusEstoque(produto) {
  const atual = Number(produto.quantidade_atual);
  const minima = Number(produto.quantidade_minima);

  if (atual <= 0) return 'ESGOTADO';
  if (atual <= minima) return 'BAIXO';
  return 'OK';
}

async function buscarProdutoPorId(id) {
  const resultado = await pool.query(
    `SELECT id, nome, categoria, quantidade_atual, quantidade_minima, quantidade_ideal,
            unidade_medida, preco_custo, preco_venda
     FROM estoque_produtos
     WHERE id = $1`,
    [id]
  );
  return resultado.rows[0] || null;
}

async function criarProduto(dados) {
  const {
    nome, categoria, quantidade_atual, quantidade_minima,
    quantidade_ideal, unidade_medida, preco_custo, preco_venda
  } = dados;

  const resultado = await pool.query(
    `INSERT INTO estoque_produtos
       (nome, categoria, quantidade_atual, quantidade_minima, quantidade_ideal, unidade_medida, preco_custo, preco_venda)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, nome, categoria, quantidade_atual, quantidade_minima, quantidade_ideal, unidade_medida, preco_custo, preco_venda`,
    [
      nome, categoria || null, quantidade_atual || 0, quantidade_minima || 0,
      quantidade_ideal || 0, unidade_medida || 'UN', preco_custo || null, preco_venda || null
    ]
  );

  return resultado.rows[0];
}

async function atualizarProduto(id, dados) {
  const {
    nome, categoria, quantidade_atual, quantidade_minima,
    quantidade_ideal, unidade_medida, preco_custo, preco_venda
  } = dados;

  const resultado = await pool.query(
    `UPDATE estoque_produtos
     SET nome = $1, categoria = $2, quantidade_atual = $3, quantidade_minima = $4,
         quantidade_ideal = $5, unidade_medida = $6, preco_custo = $7, preco_venda = $8
     WHERE id = $9
     RETURNING id, nome, categoria, quantidade_atual, quantidade_minima, quantidade_ideal, unidade_medida, preco_custo, preco_venda`,
    [
      nome, categoria || null, quantidade_atual || 0, quantidade_minima || 0,
      quantidade_ideal || 0, unidade_medida || 'UN', preco_custo || null, preco_venda || null, id
    ]
  );

  return resultado.rows[0] || null;
}

async function ajustarQuantidade(id, diferenca) {
  const resultado = await pool.query(
    `UPDATE estoque_produtos
     SET quantidade_atual = GREATEST(quantidade_atual + $1, 0)
     WHERE id = $2
     RETURNING id, nome, quantidade_atual, quantidade_minima`,
    [diferenca, id]
  );
  return resultado.rows[0] || null;
}

async function excluirProduto(id) {
  const resultado = await pool.query(
    `DELETE FROM estoque_produtos WHERE id = $1 RETURNING id`,
    [id]
  );
  return resultado.rows.length > 0;
}

// Registra a venda de um produto: baixa o estoque, lança uma ENTRADA
// automática no Caixa, e guarda o registro da venda (usado depois para
// calcular os 5% de comissão do barbeiro que vendeu).
async function registrarVenda(produtoId, dados) {
  const { barbeiro_id, quantidade } = dados;

  const produto = await buscarProdutoPorId(produtoId);
  if (!produto) return null;

  if (!produto.preco_venda) {
    throw new Error('Esse produto não tem preço de venda cadastrado.');
  }

  if (Number(produto.quantidade_atual) < Number(quantidade)) {
    throw new Error('Não há estoque suficiente para essa venda.');
  }

  const valorTotal = Number(produto.preco_venda) * Number(quantidade);

  // 1. Baixa o estoque
  await ajustarQuantidade(produtoId, -Number(quantidade));

  // 2. Lança a entrada automática no Caixa
  const movimentacao = await pool.query(
    `INSERT INTO caixa_movimentacoes (tipo, categoria, descricao, valor, forma_pagamento)
     VALUES ('ENTRADA', 'Venda de Produto', $1, $2, 'OUTROS')
     RETURNING id`,
    [`Venda: ${produto.nome} (${quantidade}x)`, valorTotal]
  );

  // 3. Registra a venda, já ligada à movimentação do Caixa
  const venda = await pool.query(
    `INSERT INTO vendas_produtos (produto_id, barbeiro_id, quantidade, preco_unitario, valor_total, caixa_movimentacao_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, produto_id, barbeiro_id, quantidade, preco_unitario, valor_total`,
    [produtoId, barbeiro_id || null, quantidade, produto.preco_venda, valorTotal, movimentacao.rows[0].id]
  );

  return venda.rows[0];
}

module.exports = {
  listarProdutos,
  buscarProdutoPorId,
  criarProduto,
  atualizarProduto,
  ajustarQuantidade,
  excluirProduto,
  registrarVenda,
  COMISSAO_PRODUTO_PERCENTUAL
};