const express = require('express');
const router = express.Router();
const { login, logout, usuarioAtual } = require("./authController");

router.post('/login', login);
router.post('/logout', logout);
router.get('/me', usuarioAtual);

module.exports = router;