
const express = require('express');
const router = express.Router();

const {
    criar,
    listar,
      desativar
} = require('./bloqueiosAgendaController');

/* =====================================================
   LISTAR BLOQUEIOS
===================================================== */

// GET /bloqueios-agenda
// GET /bloqueios-agenda?ativos=true
// GET /bloqueios-agenda?barbeiro_id=1
router.get('/', listar);


/* =====================================================
   CRIAR BLOQUEIO
===================================================== */

// POST /bloqueios-agenda
router.post('/', criar);


/* =====================================================
   DESATIVAR BLOQUEIO
===================================================== */

// DELETE /bloqueios-agenda/:id
router.delete('/:id', desativar);

module.exports = router;
