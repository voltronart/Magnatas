const pool = require('../../db/pool');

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

module.exports = {
  listarProdutos,
  buscarProdutoPorId,
  criarProduto,
  atualizarProduto,
  ajustarQuantidade,
  excluirProduto
};