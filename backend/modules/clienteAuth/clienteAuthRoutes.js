const express = require("express");
const router = express.Router();

const {
  solicitarCodigo,
  verificarCodigo,
  sair,
} = require("./clienteAuthController");

// Solicitar código de verificação
router.post("/solicitar-codigo", solicitarCodigo);

// Validar código e autenticar cliente
router.post("/verificar-codigo", verificarCodigo);

// Encerrar sessão do cliente
router.post("/sair", sair);

module.exports = router;
