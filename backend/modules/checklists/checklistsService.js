const pool = require('../../db/pool');

async function listarChecklistDoDia(tipo) {
  const resultado = await pool.query(
    `SELECT
        i.id, i.descricao, i.ordem,
        c.id AS conclusao_id, c.concluido_em
     FROM checklist_itens i
     LEFT JOIN checklist_conclusoes c
        ON c.item_id = i.id AND c.data = CURRENT_DATE
     WHERE i.tipo = $1
     ORDER BY i.ordem ASC`,
    [tipo]
  );

  return resultado.rows.map(item => ({
    id: item.id,
    descricao: item.descricao,
    concluido: item.conclusao_id !== null,
    concluido_em: item.concluido_em
  }));
}

async function alternarItem(itemId, concluidoPor) {
  const jaConcluido = await pool.query(
    `SELECT id FROM checklist_conclusoes WHERE item_id = $1 AND data = CURRENT_DATE`,
    [itemId]
  );

  if (jaConcluido.rows.length > 0) {
    await pool.query(`DELETE FROM checklist_conclusoes WHERE id = $1`, [jaConcluido.rows[0].id]);
    return { concluido: false };
  } else {
    await pool.query(
      `INSERT INTO checklist_conclusoes (item_id, data, concluido_por) VALUES ($1, CURRENT_DATE, $2)`,
      [itemId, concluidoPor || null]
    );
    return { concluido: true };
  }
}

module.exports = { listarChecklistDoDia, alternarItem };