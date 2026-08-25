// Bloqueia o acesso a uma rota se o cargo da pessoa logada não estiver
// na lista de cargos permitidos. Use assim numa rota:
//
//   router.delete('/:id', permissao('ADMIN_REDE', 'GESTOR_FRANQUIA'), excluir);
//
// Precisa vir DEPOIS do middleware "autenticado" na rota, porque depende
// de req.session.usuario já existir.
function permissao(...cargosPermitidos) {
  return function (req, res, next) {
    if (!req.session || !req.session.usuario) {
      return res.status(401).json({ erro: 'Você precisa estar logado para acessar isso.' });
    }

    if (!cargosPermitidos.includes(req.session.usuario.cargo)) {
      return res.status(403).json({ erro: 'Você não tem permissão para fazer isso.' });
    }

    next();
  };
}

module.exports = permissao;