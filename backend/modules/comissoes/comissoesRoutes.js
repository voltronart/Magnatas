const express = require('express');
const router = express.Router();
const { listar, detalhar } = require('./comissoesController');

router.get('/', listar);
router.get('/:barbeiroId/detalhe', detalhar);

module.exports = router;