const express = require('express');
const router = express.Router();
const {
  listar,
  buscarPorId,
  criar,
  atualizar,
  pagar,
  excluir
} = require('./contasPagarController');

router.get('/', listar);
router.get('/:id', buscarPorId);
router.post('/', criar);
router.put('/:id', atualizar);
router.post('/:id/pagar', pagar);
router.delete('/:id', excluir);

module.exports = router;