const express = require('express');
const router = express.Router();
const { listar, definir } = require('./metasController');

router.get('/', listar);
router.post('/', definir);

module.exports = router;