const { listarAuditorias, criarAuditoria } = require('./auditoriasService');

async function listar(req, res) {
  try {
    const auditorias = await listarAuditorias();
    res.json({ auditorias });
  } catch (erro) {
    console.error('Erro ao listar auditorias:', erro);
    res.status(500).json({ erro: 'Erro ao buscar auditorias.' });
  }
}

async function criar(req, res) {
  const { data, areas } = req.body;

  if (!areas || !Array.isArray(areas) || areas.length === 0) {
    return res.status(400).json({ erro: 'Informe ao menos uma área avaliada.' });
  }

  const areaInvalida = areas.find(a => !a.area || a.nota === undefined || isNaN(a.nota) || a.nota < 0 || a.nota > 10);
  if (areaInvalida) {
    return res.status(400).json({ erro: 'Cada área precisa de um nome e uma nota entre 0 e 10.' });
  }

  try {
    const usuarioId = req.session.usuario ? req.session.usuario.id : null;
    await criarAuditoria(data, areas, usuarioId);
    res.status(201).json({ ok: true });
  } catch (erro) {
    console.error('Erro ao criar auditoria:', erro);
    res.status(500).json({ erro: 'Erro ao criar auditoria.' });
  }
}

module.exports = { listar, criar };