const pool = require('../../db/pool');

const COMISSAO_PRODUTO_PERCENTUAL = 5;

// Calcula as comissões do mês atual, agrupadas por barbeiro — somando
// tanto os serviços prestados (agendamentos concluídos) quanto os
// produtos vendidos (com 5% de comissão fixa).
async function calcularComissoesDoMes() {
  const comissaoServicos = await pool.query(
    `SELECT
        u.id AS barbeiro_id,
        u.nome AS barbeiro_nome,
        COUNT(a.id) AS quantidade_atendimentos,
        COALESCE(SUM(s.preco), 0) AS faturamento_servicos,
        COALESCE(SUM(s.preco * s.comissao_percentual / 100), 0) AS comissao_servicos
     FROM agendamentos a
     JOIN servicos s ON s.id = a.servico_id
     JOIN usuarios u ON u.id = a.barbeiro_id
     WHERE a.status = 'CONCLUIDO'
       AND date_trunc('month', a.data_hora) = date_trunc('month', CURRENT_DATE)
     GROUP BY u.id, u.nome`
  );

  const comissaoProdutos = await pool.query(
    `SELECT
        u.id AS barbeiro_id,
        u.nome AS barbeiro_nome,
        COUNT(v.id) AS quantidade_vendas,
        COALESCE(SUM(v.valor_total), 0) AS faturamento_produtos,
        COALESCE(SUM(v.valor_total * $1 / 100), 0) AS comissao_produtos
     FROM vendas_produtos v
     JOIN usuarios u ON u.id = v.barbeiro_id
     WHERE date_trunc('month', v.criado_em) = date_trunc('month', CURRENT_DATE)
     GROUP BY u.id, u.nome`,
    [COMISSAO_PRODUTO_PERCENTUAL]
  );

  // Junta os dois resultados por barbeiro
  const mapa = {};

  comissaoServicos.rows.forEach(linha => {
    mapa[linha.barbeiro_id] = {
      barbeiro_id: linha.barbeiro_id,
      barbeiro_nome: linha.barbeiro_nome,
      quantidade_atendimentos: Number(linha.quantidade_atendimentos),
      faturamento_servicos: Number(linha.faturamento_servicos),
      comissao_servicos: Number(linha.comissao_servicos),
      quantidade_vendas: 0,
      faturamento_produtos: 0,
      comissao_produtos: 0
    };
  });

  comissaoProdutos.rows.forEach(linha => {
    if (!mapa[linha.barbeiro_id]) {
      mapa[linha.barbeiro_id] = {
        barbeiro_id: linha.barbeiro_id,
        barbeiro_nome: linha.barbeiro_nome,
        quantidade_atendimentos: 0,
        faturamento_servicos: 0,
        comissao_servicos: 0,
        quantidade_vendas: 0,
        faturamento_produtos: 0,
        comissao_produtos: 0
      };
    }
    mapa[linha.barbeiro_id].quantidade_vendas = Number(linha.quantidade_vendas);
    mapa[linha.barbeiro_id].faturamento_produtos = Number(linha.faturamento_produtos);
    mapa[linha.barbeiro_id].comissao_produtos = Number(linha.comissao_produtos);
  });

  const resultado = Object.values(mapa).map(item => ({
    ...item,
    faturamento: item.faturamento_servicos + item.faturamento_produtos,
    total_comissao: item.comissao_servicos + item.comissao_produtos
  }));

  return resultado.sort((a, b) => b.total_comissao - a.total_comissao);
}

async function detalharComissoesPorBarbeiro(barbeiroId) {
  const atendimentos = await pool.query(
    `SELECT
        a.id, a.data_hora, 'SERVICO' AS tipo,
        c.nome AS cliente_nome,
        s.nome AS descricao, s.preco AS valor, s.comissao_percentual,
        (s.preco * s.comissao_percentual / 100) AS valor_comissao
     FROM agendamentos a
     JOIN servicos s ON s.id = a.servico_id
     JOIN clientes c ON c.id = a.cliente_id
     WHERE a.status = 'CONCLUIDO'
       AND a.barbeiro_id = $1
       AND date_trunc('month', a.data_hora) = date_trunc('month', CURRENT_DATE)`,
    [barbeiroId]
  );

  const vendas = await pool.query(
    `SELECT
        v.id, v.criado_em AS data_hora, 'PRODUTO' AS tipo,
        NULL AS cliente_nome,
        p.nome AS descricao, v.valor_total AS valor, $2 AS comissao_percentual,
        (v.valor_total * $2 / 100) AS valor_comissao
     FROM vendas_produtos v
     JOIN estoque_produtos p ON p.id = v.produto_id
     WHERE v.barbeiro_id = $1
       AND date_trunc('month', v.criado_em) = date_trunc('month', CURRENT_DATE)`,
    [barbeiroId, COMISSAO_PRODUTO_PERCENTUAL]
  );

  const todos = [...atendimentos.rows, ...vendas.rows];
  todos.sort((a, b) => new Date(a.data_hora) - new Date(b.data_hora));

  return todos;
}

module.exports = { calcularComissoesDoMes, detalharComissoesPorBarbeiro };