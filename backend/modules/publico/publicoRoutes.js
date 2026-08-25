const express = require('express');
const router = express.Router();
const { servicos, barbeiros, horarios, criarAgendamento } = require('./publicoController');

// Todas essas rotas são PÚBLICAS: não exigem login.
router.get('/servicos', servicos);
router.get('/barbeiros', barbeiros);
router.get('/horarios', horarios);
router.post('/agendar', criarAgendamento);

module.exports = router;