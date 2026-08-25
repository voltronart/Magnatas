const express = require('express');
const router = express.Router();
const {
  listar,
  buscarPorId,
  criar,
  atualizar,
  excluir
} = require('./fornecedoresController');

router.get('/', listar);
router.get('/:id', buscarPorId);
router.post('/', criar);
router.put('/:id', atualizar);
router.delete('/:id', excluir);

module.exports = router;