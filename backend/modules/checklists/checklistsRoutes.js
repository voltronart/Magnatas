const express = require('express');
const router = express.Router();
const { listar, alternar } = require('./checklistsController');

router.get('/:tipo', listar);
router.post('/item/:itemId/alternar', alternar);

module.exports = router;