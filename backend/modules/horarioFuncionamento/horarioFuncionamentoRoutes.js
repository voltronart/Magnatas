const express = require('express');
const router = express.Router();
const { listar, atualizar } = require('./horarioFuncionamentoController');

router.get('/', listar);
router.put('/:dia', atualizar);

module.exports = router;