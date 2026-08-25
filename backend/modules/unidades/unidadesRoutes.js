const express = require('express');
const router = express.Router();
const { listar, buscarPorId, criar, atualizar } = require('./unidadesController');

router.get('/', listar);
router.get('/:id', buscarPorId);
router.post('/', criar);
router.put('/:id', atualizar);
module.exports = router; 