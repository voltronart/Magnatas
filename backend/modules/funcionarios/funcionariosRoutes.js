const express = require('express');
const router = express.Router();
const permissao = require('../../middlewares/permissao');
const {
  listar,
  ranking,
  buscarPorId,
  criar,
  atualizar,
  desativar
} = require('./funcionariosController');

// Apenas Admin da Rede e Gestor da Franquia podem criar, editar ou
// desativar funcionários. Qualquer pessoa logada pode apenas visualizar.
const SOMENTE_GESTAO = permissao('ADMIN_REDE', 'GESTOR_FRANQUIA');

// /ranking precisa vir antes de /:id, senão o Express confunde "ranking" com um id
router.get('/ranking', ranking);
router.get('/', listar);
router.get('/:id', buscarPorId);
router.post('/', SOMENTE_GESTAO, criar);
router.put('/:id', SOMENTE_GESTAO, atualizar);
router.delete('/:id', SOMENTE_GESTAO, desativar);

module.exports = router;