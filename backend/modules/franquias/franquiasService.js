const pool = require('../../db/pool');

// Itens padrão do checklist de implantação (seção 27 do manual),
// inseridos automaticamente sempre que uma nova franquia é criada.
const ITENS_PADRAO_CHECKLIST = [
  { categoria: '90_DIAS', descricao: 'Contrato assinado', ordem: 1 },
  { categoria: '90_DIAS', descricao: 'Local aprovado', ordem: 2 },
  { categoria: '90_DIAS', descricao: 'Projeto aprovado', ordem: 3 },
  { categoria: '90_DIAS', descricao: 'Orçamento definido', ordem: 4 },
  { categoria: '90_DIAS', descricao: 'Fornecedores definidos', ordem: 5 },
  { categoria: '60_DIAS', descricao: 'Obra em andamento', ordem: 1 },
  { categoria: '60_DIAS', descricao: 'Mobiliário encomendado', ordem: 2 },
  { categoria: '60_DIAS', descricao: 'Equipamentos encomendados', ordem: 3 },
  { categoria: '60_DIAS', descricao: 'Comunicação visual definida', ordem: 4 },
  { categoria: '30_DIAS', descricao: 'Contratação da equipe', ordem: 1 },
  { categoria: '30_DIAS', descricao: 'Treinamento agendado', ordem: 2 },
  { categoria: '30_DIAS', descricao: 'Marketing de lançamento preparado', ordem: 3 },
  { categoria: '30_DIAS', descricao: 'Sistema configurado', ordem: 4 },
  { categoria: '30_DIAS', descricao: 'Estoque inicial comprado', ordem: 5 },
  { categoria: '7_DIAS', descricao: 'Teste operacional realizado', ordem: 1 },
  { categoria: '7_DIAS', descricao: 'Teste de caixa realizado', ordem: 2 },
  { categoria: '7_DIAS', descricao: 'Teste de agenda realizado', ordem: 3 },
  { categoria: '7_DIAS', descricao: 'Simulação de atendimento feita', ordem: 4 },
  { categoria: 'INAUGURACAO', descricao: 'Unidade pronta', ordem: 1 },
  { categoria: 'INAUGURACAO', descricao: 'Equipe pronta', ordem: 2 },
  { categoria: 'INAUGURACAO', descricao: 'Marketing ativo', ordem: 3 },
  { categoria: 'INAUGURACAO', descricao: 'Agenda aberta', ordem: 4 }
];

async function listarFranquias() {
  const resultado = await pool.query(
    `SELECT id, nome_unidade, franqueado_nome, franqueado_contato, etapa_atual, criado_em
     FROM franquias
     ORDER BY criado_em DESC`
  );
  return resultado.rows;
}

async function buscarFranquiaComChecklist(id) {
  const franquia = await pool.query(
    `SELECT id, nome_unidade, franqueado_nome, franqueado_contato, etapa_atual, unidade_id
     FROM franquias WHERE id = $1`,
    [id]
  );

  if (franquia.rows.length === 0) return null;

  const itens = await pool.query(
    `SELECT id, categoria, descricao, concluido, ordem
     FROM franquia_checklist
     WHERE franquia_id = $1
     ORDER BY categoria, ordem ASC`,
    [id]
  );

  return { ...franquia.rows[0], checklist: itens.rows };
}

// Cria a franquia E já popula o checklist padrão de implantação
async function criarFranquia(dados) {
  const { nome_unidade, franqueado_nome, franqueado_contato } = dados;

  const franquia = await pool.query(
    `INSERT INTO franquias (nome_unidade, franqueado_nome, franqueado_contato)
     VALUES ($1, $2, $3)
     RETURNING id, nome_unidade, franqueado_nome, franqueado_contato, etapa_atual`,
    [nome_unidade, franqueado_nome, franqueado_contato || null]
  );

  const franquiaId = franquia.rows[0].id;

  // Insere todos os itens padrão do checklist de uma vez
  const valores = ITENS_PADRAO_CHECKLIST
    .map((_, indice) => `($1, $${indice * 3 + 2}, $${indice * 3 + 3}, $${indice * 3 + 4})`)
    .join(', ');

  const parametros = [franquiaId];
  ITENS_PADRAO_CHECKLIST.forEach(item => {
    parametros.push(item.categoria, item.descricao, item.ordem);
  });

  await pool.query(
    `INSERT INTO franquia_checklist (franquia_id, categoria, descricao, ordem) VALUES ${valores}`,
    parametros
  );

  return franquia.rows[0];
}

async function atualizarEtapa(id, etapa) {
  const resultado = await pool.query(
    `UPDATE franquias SET etapa_atual = $1 WHERE id = $2
     RETURNING id, nome_unidade, franqueado_nome, etapa_atual`,
    [etapa, id]
  );
  return resultado.rows[0] || null;
}

async function alternarItemChecklist(itemId) {
  const resultado = await pool.query(
    `UPDATE franquia_checklist SET concluido = NOT concluido WHERE id = $1
     RETURNING id, concluido`,
    [itemId]
  );
  return resultado.rows[0] || null;
}

module.exports = {
  listarFranquias,
  buscarFranquiaComChecklist,
  criarFranquia,
  atualizarEtapa,
  alternarItemChecklist
};