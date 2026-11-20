
const {
    criarBloqueio,
    listarBloqueios,
    desativarBloqueio
} = require('./bloqueiosAgendaService');

/* =====================================================
   CRIAR BLOQUEIO
===================================================== */

async function criar(req, res) {
    const { barbeiro_id, inicio, fim } = req.body;

    // Validação dos campos obrigatórios.
    if (!barbeiro_id || !inicio || !fim) {
        return res.status(400).json({
            ok: false,
            codigo: 'DADOS_OBRIGATORIOS',
            erro: 'Informe o barbeiro, o início e o fim do bloqueio.'
        });
    }

    const barbeiroId = Number(barbeiro_id);

    if (!Number.isInteger(barbeiroId) || barbeiroId <= 0) {
        return res.status(400).json({
            ok: false,
            codigo: 'BARBEIRO_INVALIDO',
            erro: 'Informe um barbeiro válido.'
        });
    }

    // Valida as datas antes de acessar o banco.
    const dataInicio = new Date(inicio);
    const dataFim = new Date(fim);

    if (
        Number.isNaN(dataInicio.getTime()) ||
        Number.isNaN(dataFim.getTime()) ||
        dataFim <= dataInicio
    ) {
        return res.status(400).json({
            ok: false,
            codigo: 'PERIODO_INVALIDO',
            erro: 'O período informado é inválido.'
        });
    }

    try {
      const resultado = await criarBloqueio({
    barbeiro_id: barbeiroId,
    inicio,
    fim
    }, req.session.usuario);

        return res.status(201).json({
            ok: true,
            mensagem: 'Bloqueio criado com sucesso.',
            ...resultado
        });

    } catch (erro) {

        // Conflitos que exigem uma decisão do barbeiro.
        if (erro.codigo === 'AGENDAMENTOS_CONFLITANTES') {
            return res.status(409).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message,
                conflitos: erro.conflitos
            });
        }

        if (erro.codigo === 'BLOQUEIO_EXISTENTE') {
            return res.status(409).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message
            });
        }

        if (erro.codigo === 'BARBEIRO_NAO_ENCONTRADO') {
            return res.status(404).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message
            });
        }

        if (erro.codigo === 'BARBEIRO_INVALIDO') {
            return res.status(400).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message
            });
        }

       if (
    erro.codigo === 'ACESSO_NAO_AUTORIZADO' ||
    erro.codigo === 'UNIDADE_NAO_DEFINIDA'
) {
    return res.status(403).json({
        ok: false,
        codigo: erro.codigo,
        erro: erro.message
    });
}
       
        return res.status(500).json({
            ok: false,
            codigo: 'ERRO_INTERNO',
            erro: 'Erro interno ao criar bloqueio.'
        });
    }
}


/* =====================================================
   LISTAR BLOQUEIOS
===================================================== */

async function listar(req, res) {
    try {
        const filtros = {};

        // Filtro opcional por barbeiro.
        if (req.query.barbeiro_id !== undefined) {
            const barbeiroId = Number(req.query.barbeiro_id);

            if (!Number.isInteger(barbeiroId) || barbeiroId <= 0) {
                return res.status(400).json({
                    ok: false,
                    codigo: 'BARBEIRO_INVALIDO',
                    erro: 'Informe um barbeiro válido.'
                });
            }

            filtros.barbeiro_id = barbeiroId;
        }

        // Filtro opcional para consultar somente ativos ou inativos.
        if (req.query.ativos !== undefined) {
            if (!['true', 'false'].includes(req.query.ativos)) {
                return res.status(400).json({
                    ok: false,
                    codigo: 'FILTRO_INVALIDO',
                    erro: 'O filtro ativos deve ser true ou false.'
                });
            }

            filtros.ativos = req.query.ativos === 'true';
        }
const bloqueios = await listarBloqueios(
    filtros,
    req.session.usuario
);

        return res.json({
            ok: true,
            total: bloqueios.length,
            bloqueios
        });

    } catch (erro) {
if (
    erro.codigo === 'ACESSO_NAO_AUTORIZADO' ||
    erro.codigo === 'UNIDADE_NAO_DEFINIDA'
) {
    return res.status(403).json({
        ok: false,
        codigo: erro.codigo,
        erro: erro.message
    });
}


        return res.status(500).json({
            ok: false,
            codigo: 'ERRO_INTERNO',
            erro: 'Erro interno ao listar bloqueios.'
        });
    }
}



/* =====================================================
   DESATIVAR BLOQUEIO
===================================================== */

async function desativar(req, res) {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            ok: false,
            codigo: 'ID_INVALIDO',
            erro: 'Informe um ID de bloqueio válido.'
        });
    }

    try {
        const resultado = await desativarBloqueio(
            id,
            req.session.usuario
        );

        return res.json({
            ok: true,
            mensagem: 'Bloqueio desativado com sucesso.',
            ...resultado
        });

    } catch (erro) {
        if (erro.codigo === 'BLOQUEIO_NAO_ENCONTRADO') {
            return res.status(404).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message
            });
        }

        if (erro.codigo === 'BLOQUEIO_INATIVO') {
            return res.status(409).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message
            });
        }

        if (
            erro.codigo === 'ACESSO_NAO_AUTORIZADO' ||
            erro.codigo === 'UNIDADE_NAO_DEFINIDA'
        ) {
            return res.status(403).json({
                ok: false,
                codigo: erro.codigo,
                erro: erro.message
            });
        }

        console.error('Erro no controller ao desativar bloqueio:', erro);

        return res.status(500).json({
            ok: false,
            codigo: 'ERRO_INTERNO',
            erro: 'Erro interno ao desativar bloqueio.'
        });
    }
}


module.exports = {
    criar,
    listar,
    desativar
};
