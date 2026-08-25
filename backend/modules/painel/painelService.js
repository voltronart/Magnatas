const pool = require('../../db/pool');

// Calcula os indicadores principais do painel: faturamento (dia/semana/mês),
// clientes, ticket médio, ocupação, cancelamentos, no-show, comissões,
// despesas e lucro estimado — tudo cruzando Caixa + Agenda + Clientes.
async function calcularIndicadores() {
  const [faturamento, clientes, agendamentosHoje, comissoesDoMes, despesasDoMes] = await Promise.all([
    calcularFaturamento(),
    calcularClientes(),
    calcularAgendamentosHoje(),
    calcularComissoesDoMes(),
    calcularDespesasDoMes()
  ]);

  const lucroEstimadoMes = faturamento.mes - comissoesDoMes - despesasDoMes;

  return {
    faturamento,
    clientes,
    agendamentos_hoje: agendamentosHoje,
    comissoes_mes: comissoesDoMes,
    despesas_mes: despesasDoMes,
    lucro_estimado_mes: lucroEstimadoMes
  };
}

async function calcularFaturamento() {
  const resultado = await pool.query(
    `SELECT
        COALESCE(SUM(valor) FILTER (WHERE tipo = 'ENTRADA' AND criado_em::date = CURRENT_DATE), 0) AS dia,
        COALESCE(SUM(valor) FILTER (WHERE tipo = 'ENTRADA' AND criado_em >= date_trunc('week', CURRENT_DATE)), 0) AS semana,
        COALESCE(SUM(valor) FILTER (WHERE tipo = 'ENTRADA' AND criado_em >= date_trunc('month', CURRENT_DATE)), 0) AS mes,
        COALESCE(SUM(valor) FILTER (WHERE tipo = 'ENTRADA' AND criado_em::date = CURRENT_DATE - INTERVAL '7 days'), 0) AS mesmo_dia_semana_passada,
        COALESCE(SUM(valor) FILTER (WHERE tipo = 'ENTRADA' AND criado_em >= date_trunc('week', CURRENT_DATE) - INTERVAL '7 days' AND criado_em < date_trunc('week', CURRENT_DATE)), 0) AS semana_passada,
        COALESCE(SUM(valor) FILTER (WHERE tipo = 'ENTRADA' AND criado_em >= date_trunc('month', CURRENT_DATE) - INTERVAL '1 month' AND criado_em < date_trunc('month', CURRENT_DATE)), 0) AS mes_passado
     FROM caixa_movimentacoes`
  );

  const linha = resultado.rows[0];
  return {
    dia: Number(linha.dia),
    semana: Number(linha.semana),
    mes: Number(linha.mes),
    comparativo_dia: calcularVariacao(Number(linha.dia), Number(linha.mesmo_dia_semana_passada)),
    comparativo_semana: calcularVariacao(Number(linha.semana), Number(linha.semana_passada)),
    comparativo_mes: calcularVariacao(Number(linha.mes), Number(linha.mes_passado))
  };
}

function calcularVariacao(atual, anterior) {
  if (anterior === 0) return atual > 0 ? 100 : 0;
  return Math.round(((atual - anterior) / anterior) * 100);
}

async function calcularClientes() {
  const resultado = await pool.query(
    `SELECT
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE criado_em::date = CURRENT_DATE) AS novos_hoje,
        COUNT(*) FILTER (WHERE status = 'ATIVO' OR status = 'VIP') AS recorrentes
     FROM clientes`
  );
  const linha = resultado.rows[0];
  return {
    total: Number(linha.total),
    novos_hoje: Number(linha.novos_hoje),
    recorrentes: Number(linha.recorrentes)
  };
}

async function calcularAgendamentosHoje() {
  const resultado = await pool.query(
    `SELECT
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE status = 'CANCELADO') AS cancelamentos,
        COUNT(*) FILTER (WHERE status = 'NAO_COMPARECEU') AS no_show,
        COALESCE(AVG(s.preco), 0) AS ticket_medio
     FROM agendamentos a
     LEFT JOIN servicos s ON s.id = a.servico_id
     WHERE a.data_hora::date = CURRENT_DATE`
  );
  const linha = resultado.rows[0];
  return {
    total: Number(linha.total),
    cancelamentos: Number(linha.cancelamentos),
    no_show: Number(linha.no_show),
    ticket_medio: Number(linha.ticket_medio)
  };
}

async function calcularComissoesDoMes() {
  const resultado = await pool.query(
    `SELECT COALESCE(SUM(s.preco * s.comissao_percentual / 100), 0) AS total
     FROM agendamentos a
     JOIN servicos s ON s.id = a.servico_id
     WHERE a.status = 'CONCLUIDO'
       AND date_trunc('month', a.data_hora) = date_trunc('month', CURRENT_DATE)`
  );
  return Number(resultado.rows[0].total);
}

async function calcularDespesasDoMes() {
  const resultado = await pool.query(
    `SELECT COALESCE(SUM(valor), 0) AS total
     FROM caixa_movimentacoes
     WHERE tipo = 'SAIDA'
       AND criado_em >= date_trunc('month', CURRENT_DATE)`
  );
  return Number(resultado.rows[0].total);
}

module.exports = { calcularIndicadores };