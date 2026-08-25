const express = require('express');
const router = express.Router();
const {
  avaliacoes,
  criarAvaliacaoController,
  fidelidade,
  adicionarPontosController,
  recuperacao
} = require('./marketingController');

router.get('/avaliacoes', avaliacoes);
router.post('/avaliacoes', criarAvaliacaoController);
router.get('/fidelidade', fidelidade);
router.post('/fidelidade/:clienteId/pontos', adicionarPontosController);
router.get('/recuperacao', recuperacao);

module.exports = router;