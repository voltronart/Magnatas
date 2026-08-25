const express = require('express');
const router = express.Router();
const {
  listar,
  buscarPorId,
  criar,
  atualizar,
  ajustar,
  excluir
} = require('./estoqueController');

router.get('/', listar);
router.get('/:id', buscarPorId);
router.post('/', criar);
router.put('/:id', atualizar);
router.post('/:id/ajustar', ajustar);
router.delete('/:id', excluir);

module.exports = router;