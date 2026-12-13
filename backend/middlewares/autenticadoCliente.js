
function autenticadoCliente(req, res, next) {
  if (!req.session || !req.session.cliente) {
    return res.status(401).json({
      erro: 'Você precisa estar autenticado como cliente.'
    });
  }

  next();
}

module.exports = autenticadoCliente;
