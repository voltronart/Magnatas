const pool = require('../../db/pool');

// Busca as 3 metas (diária, semanal, mensal) e calcula o progresso de cada
// uma, comparando com o total de ENTRADAS do Caixa no período correspondente.
async function listarMetasComProgresso() {
  const metas = await pool.query(
    `SELECT tipo, valor_meta FROM metas`
  );

  const mapaMetas = {};
  metas.rows.forEach(m => { mapaMetas[m.tipo] = Number(m.valor_meta); });

  const [realizadoDiario, realizadoSemanal, realizadoMensal] = await Promise.all([
    calcularRealizado("CURRENT_DATE"),
    calcularRealizado("date_trunc('week', CURRENT_DATE)"),
    calcularRealizado("date_trunc('month', CURRENT_DATE)")
  ]);

  return [
    montarResultado('DIARIA', 'Meta diária', mapaMetas.DIARIA, realizadoDiario),
    montarResultado('SEMANAL', 'Meta semanal', mapaMetas.SEMANAL, realizadoSemanal),
    montarResultado('MENSAL', 'Meta mensal', mapaMetas.MENSAL, realizadoMensal)
  ];
}

async function calcularRealizado(condicaoDataSql) {
  const resultado = await pool.query(
    `SELECT COALESCE(SUM(valor), 0) AS total
     FROM caixa_movimentacoes
     WHERE tipo = 'ENTRADA'
       AND criado_em >= ${condicaoDataSql}`
  );
  return Number(resultado.rows[0].total);
}

function montarResultado(tipo, rotulo, valorMeta, realizado) {
  const meta = valorMeta || 0;
  const falta = Math.max(meta - realizado, 0);
  const progresso = meta > 0 ? Math.min(Math.round((realizado / meta) * 100), 100) : 0;

  return {
    tipo,
    rotulo,
    valor_meta: meta,
    realizado,
    falta,
    progresso
  };
}

// Define (cria ou atualiza) o valor de uma meta
async function definirMeta(tipo, valorMeta) {
  const resultado = await pool.query(
    `INSERT INTO metas (tipo, valor_meta, atualizado_em)
     VALUES ($1, $2, NOW())
     ON CONFLICT (tipo)
     DO UPDATE SET valor_meta = $2, atualizado_em = NOW()
     RETURNING tipo, valor_meta`,
    [tipo, valorMeta]
  );
  return resultado.rows[0];
}

module.exports = { listarMetasComProgresso, definirMeta };