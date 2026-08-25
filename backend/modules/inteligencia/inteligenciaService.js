const pool = require('../../db/pool');

// Analisa os dados do sistema e gera uma lista de alertas/insights
// automáticos, no estilo do que o documento original descreve:
// "Barbeiro X está com taxa de retorno Y% abaixo da média" etc.
async function gerarAlertas() {
  const [
    ticketPorBarbeiro,
    taxaNoShowPorBarbeiro,
    variacaoDespesas,
    correlacaoServicoRetorno
  ] = await Promise.all([
    analisarTicketMedioPorBarbeiro(),
    analisarTaxaNoShowPorBarbeiro(),
    analisarVariacaoDespesas(),
    analisarCorrelacaoServicoComRetorno()
  ]);

  const alertas = [
    ...ticketPorBarbeiro,
    ...taxaNoShowPorBarbeiro,
    ...variacaoDespesas,
    ...correlacaoServicoRetorno
  ];

  return alertas;
}

// Compara o ticket médio de cada barbeiro com a média geral da unidade.
// Se algum estiver 15% ou mais abaixo da média, gera um alerta.
async function analisarTicketMedioPorBarbeiro() {
  const resultado = await pool.query(
    `SELECT u.nome, AVG(s.preco) AS ticket_medio, COUNT(*) AS quantidade
     FROM agendamentos a
     JOIN servicos s ON s.id = a.servico_id
     JOIN usuarios u ON u.id = a.barbeiro_id
     WHERE a.status = 'CONCLUIDO'
       AND date_trunc('month', a.data_hora) = date_trunc('month', CURRENT_DATE)
     GROUP BY u.id, u.nome
     HAVING COUNT(*) >= 3`
  );

  if (resultado.rows.length < 2) return []; // precisa de pelo menos 2 barbeiros pra comparar

  const tickets = resultado.rows.map(r => Number(r.ticket_medio));
  const mediaGeral = tickets.reduce((soma, t) => soma + t, 0) / tickets.length;

  const alertas = [];
  resultado.rows.forEach(linha => {
    const ticketBarbeiro = Number(linha.ticket_medio);
    const diferencaPercentual = Math.round(((ticketBarbeiro - mediaGeral) / mediaGeral) * 100);

    if (diferencaPercentual <= -15) {
      alertas.push({
        tipo: 'atencao',
        icone: '⚠️',
        mensagem: `${linha.nome} está com ticket médio ${Math.abs(diferencaPercentual)}% abaixo da média da unidade este mês.`
      });
    }
  });

  return alertas;
}

// Compara a taxa de cancelamento/não-comparecimento de cada barbeiro
// com a média. Se estiver bem acima, gera um alerta.
async function analisarTaxaNoShowPorBarbeiro() {
  const resultado = await pool.query(
    `SELECT u.nome,
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE a.status IN ('CANCELADO', 'NAO_COMPARECEU')) AS problemas
     FROM agendamentos a
     JOIN usuarios u ON u.id = a.barbeiro_id
     WHERE date_trunc('month', a.data_hora) = date_trunc('month', CURRENT_DATE)
     GROUP BY u.id, u.nome
     HAVING COUNT(*) >= 5`
  );

  if (resultado.rows.length === 0) return [];

  const alertas = [];
  resultado.rows.forEach(linha => {
    const taxa = (Number(linha.problemas) / Number(linha.total)) * 100;
    if (taxa >= 25) {
      alertas.push({
        tipo: 'critico',
        icone: '🚨',
        mensagem: `${linha.nome} tem ${Math.round(taxa)}% dos agendamentos deste mês cancelados ou sem comparecimento.`
      });
    }
  });

  return alertas;
}

// Compara as despesas do mês atual com o mês passado. Se subiu muito, alerta.
async function analisarVariacaoDespesas() {
  const resultado = await pool.query(
    `SELECT
        COALESCE(SUM(valor) FILTER (WHERE criado_em >= date_trunc('month', CURRENT_DATE)), 0) AS mes_atual,
        COALESCE(SUM(valor) FILTER (WHERE criado_em >= date_trunc('month', CURRENT_DATE) - INTERVAL '1 month' AND criado_em < date_trunc('month', CURRENT_DATE)), 0) AS mes_passado
     FROM caixa_movimentacoes
     WHERE tipo = 'SAIDA'`
  );

  const linha = resultado.rows[0];
  const mesAtual = Number(linha.mes_atual);
  const mesPassado = Number(linha.mes_passado);

  if (mesPassado === 0) return [];

  const variacao = Math.round(((mesAtual - mesPassado) / mesPassado) * 100);

  if (variacao >= 20) {
    return [{
      tipo: 'critico',
      icone: '🚨',
      mensagem: `As despesas da unidade aumentaram ${variacao}% neste mês em relação ao mês passado.`
    }];
  }

  return [];
}

// Insight informativo: compara a taxa de retorno em 30 dias de clientes
// que fizeram cada serviço, destacando o serviço com melhor retorno.
async function analisarCorrelacaoServicoComRetorno() {
  const resultado = await pool.query(
    `WITH atendimentos AS (
        SELECT a.cliente_id, a.servico_id, a.data_hora,
            EXISTS (
              SELECT 1 FROM agendamentos a2
              WHERE a2.cliente_id = a.cliente_id
                AND a2.status = 'CONCLUIDO'
                AND a2.data_hora > a.data_hora
                AND a2.data_hora <= a.data_hora + INTERVAL '30 days'
            ) AS retornou
        FROM agendamentos a
        WHERE a.status = 'CONCLUIDO'
     )
     SELECT s.nome,
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE at.retornou) AS retornaram
     FROM atendimentos at
     JOIN servicos s ON s.id = at.servico_id
     GROUP BY s.id, s.nome
     HAVING COUNT(*) >= 5
     ORDER BY (COUNT(*) FILTER (WHERE at.retornou))::float / COUNT(*) DESC
     LIMIT 1`
  );

  if (resultado.rows.length === 0) return [];

  const linha = resultado.rows[0];
  const taxaRetorno = Math.round((Number(linha.retornaram) / Number(linha.total)) * 100);

  if (taxaRetorno < 40) return []; // só mostra se for um insight positivo relevante

  return [{
    tipo: 'positivo',
    icone: '📈',
    mensagem: `Clientes que fazem "${linha.nome}" têm ${taxaRetorno}% de chance de retornar em até 30 dias — o melhor índice entre os serviços.`
  }];
}

module.exports = { gerarAlertas };