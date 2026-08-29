const express = require('express');
const router = express.Router();
const limitadorLogin = require('../../middlewares/limitadorLogin');
const { login, logout, usuarioAtual } = require('./authController');

router.post('/login', limitadorLogin, login);
router.post('/logout', logout);
router.get('/me', usuarioAtual);

module.exports = router;