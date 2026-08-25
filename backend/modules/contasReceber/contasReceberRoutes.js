const express = require('express');
const router = express.Router();
const {
  listar,
  buscarPorId,
  criar,
  atualizar,
  receber,
  excluir
} = require('./contasReceberController');

router.get('/', listar);
router.get('/:id', buscarPorId);
router.post('/', criar);
router.put('/:id', atualizar);
router.post('/:id/receber', receber);
router.delete('/:id', excluir);

module.exports = router;