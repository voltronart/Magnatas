const express = require('express');
const router = express.Router();
const { alertas } = require('./inteligenciaController');

router.get('/alertas', alertas);

module.exports = router;