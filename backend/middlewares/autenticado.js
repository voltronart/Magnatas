// Bloqueia o acesso a uma rota se a pessoa não estiver logada.
// Deve ser usado em TODAS as rotas de dados do sistema, exceto login e
// as rotas públicas de agendamento (/api/auth e /api/publico).
function autenticado(req, res, next) {
  if (!req.session || !req.session.usuario) {
    return res.status(401).json({ erro: 'Você precisa estar logado para acessar isso.' });
  }
  next();
}

module.exports = autenticado;