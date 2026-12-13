
const clienteAuthService = require('./clienteAuthService');

async function solicitarCodigo(req, res) {
  try {
    const { telefone } = req.body;

    if (!telefone) {
      return res.status(400).json({
        erro: 'Informe seu telefone.'
      });
    }

    const resultado = await clienteAuthService.solicitarCodigo(telefone);

    return res.json(resultado);

  } catch (erro) {
    console.error('Erro ao solicitar código:', erro);

    return res.status(erro.status || 500).json({
      erro: erro.message || 'Não foi possível solicitar o código.'
    });
  }
}


async function verificarCodigo(req, res) {
  try {
    const { telefone, codigo } = req.body;

    if (!telefone || !codigo) {
      return res.status(400).json({
        erro: 'Informe o telefone e o código.'
      });
    }

    const resultado = await clienteAuthService.verificarCodigo(
      telefone,
      codigo
    );

    req.session.regenerate((erro) => {
      if (erro) {
        console.error('Erro ao regenerar sessão:', erro);

        return res.status(500).json({
          erro: 'Não foi possível iniciar sua sessão.'
        });
      }

      req.session.cliente = {
        id: resultado.clienteId
      };

      req.session.save((erro) => {
        if (erro) {
          console.error('Erro ao salvar sessão do cliente:', erro);

          return res.status(500).json({
            erro: 'Não foi possível iniciar sua sessão.'
          });
        }

        return res.json({
          ok: true,
          autenticado: true
        });
      });
    });

  } catch (erro) {
    console.error('Erro ao verificar código:', erro);

    return res.status(erro.status || 500).json({
      erro: erro.message || 'Não foi possível verificar o código.'
    });
  }
}




function sair(req, res) {
  if (!req.session) {
    return res.json({ ok: true });
  }

  delete req.session.cliente;

  req.session.save((erro) => {
    if (erro) {
      console.error('Erro ao encerrar sessão do cliente:', erro);

      return res.status(500).json({
        erro: 'Não foi possível encerrar a sessão.'
      });
    }

    return res.json({ ok: true });
  });
}

module.exports = {
  solicitarCodigo,
  verificarCodigo,
  sair
};
