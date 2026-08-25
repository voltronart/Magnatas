const express = require('express');
const router = express.Router();
const permissao = require('../../middlewares/permissao');
const {
  listar,
  buscarPorId,
  criar,
  definirEtapa,
  alternarItem
} = require('./franquiasController');

// Só o Admin da Rede pode criar novas franquias — é uma decisão estratégica
// do dono da marca, não de qualquer gestor de unidade.
const SOMENTE_ADMIN = permissao('ADMIN_REDE');

router.get('/', listar);
router.get('/:id', buscarPorId);
router.post('/', SOMENTE_ADMIN, criar);
router.put('/:id/etapa', definirEtapa);
router.post('/checklist/:itemId/alternar', alternarItem);

module.exports = router;