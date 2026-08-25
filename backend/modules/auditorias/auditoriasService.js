const pool = require('../../db/pool');

// Lista as auditorias mais recentes, agrupadas por data (cada auditoria
// tem várias áreas avaliadas no mesmo dia)
async function listarAuditorias() {
  const resultado = await pool.query(
    `SELECT id, data_auditoria, area, nota, observacoes, criado_em
     FROM auditorias
     ORDER BY data_auditoria DESC, area ASC`
  );

  const porData = {};
  resultado.rows.forEach(linha => {
    const chave = linha.data_auditoria.toISOString().split('T')[0];
    if (!porData[chave]) porData[chave] = { data: chave, areas: [] };
    porData[chave].areas.push({
      id: linha.id,
      area: linha.area,
      nota: Number(linha.nota),
      observacoes: linha.observacoes
    });
  });

  return Object.values(porData).map(grupo => ({
    ...grupo,
    nota_geral: Number((grupo.areas.reduce((soma, a) => soma + a.nota, 0) / grupo.areas.length).toFixed(1))
  }));
}

// Cria várias notas de área de uma vez (uma auditoria completa)
async function criarAuditoria(data, areas, avaliadoPor) {
  const dataAuditoria = data || new Date().toISOString().split('T')[0];

  for (const item of areas) {
    await pool.query(
      `INSERT INTO auditorias (data_auditoria, area, nota, observacoes, avaliado_por)
       VALUES ($1, $2, $3, $4, $5)`,
      [dataAuditoria, item.area, item.nota, item.observacoes || null, avaliadoPor || null]
    );
  }
}

module.exports = { listarAuditorias, criarAuditoria };