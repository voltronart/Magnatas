
const express = require('express');
const router = express.Router();

const autenticadoCliente = require('../../middlewares/autenticadoCliente');

const {
  listarAgendamentos,
  cancelarAgendamento,
  solicitarRemarcacao
} = require('./areaClienteController');

// Todas as rotas abaixo exigem autenticação de cliente.
router.use(autenticadoCliente);

router.get('/agendamentos', listarAgendamentos);
router.patch('/agendamentos/:id/cancelar', cancelarAgendamento);
router.post('/agendamentos/:id/remarcacao', solicitarRemarcacao);

module.exports = router;
