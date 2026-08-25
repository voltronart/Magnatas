const express = require('express');
const router = express.Router();
const {
  listar,
  resumo,
  buscarPorId,
  criar,
  excluir
} = require('./caixaController');

// Atenção: a rota /resumo precisa vir ANTES de /:id,
// senão o Express vai achar que "resumo" é um id.
router.get('/resumo', resumo);
router.get('/', listar);
router.get('/:id', buscarPorId);
router.post('/', criar);
router.delete('/:id', excluir);

module.exports = router;