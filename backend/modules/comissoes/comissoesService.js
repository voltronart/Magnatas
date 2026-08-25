const pool = require('../../db/pool');

// Calcula as comissões do mês atual, agrupadas por barbeiro.
// Só considera agendamentos com status CONCLUIDO (ou seja, atendimentos
// que realmente aconteceram), cruzando com o preço e % de comissão
// cadastrados em cada serviço.
async function calcularComissoesDoMes() {
  const resultado = await pool.query(
    `SELECT
        u.id AS barbeiro_id,
        u.nome AS barbeiro_nome,
        COUNT(a.id) AS quantidade_atendimentos,
        COALESCE(SUM(s.preco), 0) AS faturamento,
        COALESCE(SUM(s.preco * s.comissao_percentual / 100), 0) AS total_comissao
     FROM agendamentos a
     JOIN servicos s ON s.id = a.servico_id
     JOIN usuarios u ON u.id = a.barbeiro_id
     WHERE a.status = 'CONCLUIDO'
       AND date_trunc('month', a.data_hora) = date_trunc('month', CURRENT_DATE)
     GROUP BY u.id, u.nome
     ORDER BY total_comissao DESC`
  );

  return resultado.rows.map(linha => ({
    barbeiro_id: linha.barbeiro_id,
    barbeiro_nome: linha.barbeiro_nome,
    quantidade_atendimentos: Number(linha.quantidade_atendimentos),
    faturamento: Number(linha.faturamento),
    total_comissao: Number(linha.total_comissao)
  }));
}

// Detalhe dos atendimentos concluídos de um barbeiro específico no mês atual
async function detalharComissoesPorBarbeiro(barbeiroId) {
  const resultado = await pool.query(
    `SELECT
        a.id, a.data_hora,
        c.nome AS cliente_nome,
        s.nome AS servico_nome, s.preco, s.comissao_percentual,
        (s.preco * s.comissao_percentual / 100) AS valor_comissao
     FROM agendamentos a
     JOIN servicos s ON s.id = a.servico_id
     JOIN clientes c ON c.id = a.cliente_id
     WHERE a.status = 'CONCLUIDO'
       AND a.barbeiro_id = $1
       AND date_trunc('month', a.data_hora) = date_trunc('month', CURRENT_DATE)
     ORDER BY a.data_hora ASC`,
    [barbeiroId]
  );

  return resultado.rows;
}

module.exports = { calcularComissoesDoMes, detalharComissoesPorBarbeiro };