const express = require('express');
const router = express.Router();
const { indicadores } = require('./painelController');

router.get('/indicadores', indicadores);

module.exports = router;