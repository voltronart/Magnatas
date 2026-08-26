const { verificarLogin } = require('./authService');

async function login(req, res) {
  const { email, senha } = req.body;

  if (!email || !senha) {
    return res.status(400).json({ erro: 'Informe e-mail e senha.' });
  }

  try {
    const usuario = await verificarLogin(email, senha);

    if (!usuario) {
      return res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
    }

    req.session.usuario = {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      cargo: usuario.cargo,
      unidade_id: usuario.unidade_id
    };

    return res.json({ ok: true, usuario: req.session.usuario });
  } catch (erro) {
    console.error('Erro no login:', erro);
    return res.status(500).json({ erro: 'Erro interno ao tentar fazer login.' });
  }
}

function logout(req, res) {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
}

function usuarioAtual(req, res) {
  if (!req.session.usuario) {
    return res.status(401).json({ erro: 'Não autenticado.' });
  }
  return res.json({ usuario: req.session.usuario });
}

module.exports = { login, logout, usuarioAtual };
