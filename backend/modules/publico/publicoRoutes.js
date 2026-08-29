const express = require('express');
const router = express.Router();
const { limitadorAgendamentoPublico, limitadorConsultaPublica } = require('../../middlewares/limitadorPublico');
const { servicos, barbeiros, horarios, criarAgendamento } = require('./publicoController');

// Todas essas rotas são PÚBLICAS: não exigem login.
router.get('/servicos', limitadorConsultaPublica, servicos);
router.get('/barbeiros', limitadorConsultaPublica, barbeiros);
router.get('/horarios', limitadorConsultaPublica, horarios);
router.post('/agendar', limitadorAgendamentoPublico, criarAgendamento);

module.exports = router;