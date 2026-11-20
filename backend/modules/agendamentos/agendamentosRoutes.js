const express = require('express');
const router = express.Router();
const {
  listar,
  buscarPorId,
  criar,
  atualizar,
  excluir,
  iniciar,
  finalizar
} = require('./agendamentosController');

router.get('/', listar);
router.get('/:id', buscarPorId);
router.post('/', criar);
router.patch('/:id', atualizar);
router.delete('/:id', excluir);
router.patch('/:id/iniciar', iniciar);
router.patch('/:id/finalizar', finalizar);

module.exports = router;