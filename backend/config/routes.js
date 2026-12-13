const express = require('express');
const router = express.Router();
const autenticado = require('../middlewares/autenticado');

// ---------- Rotas PÚBLICAS (não exigem login) ----------
// /auth precisa ficar aberta, senão ninguém consegue nem fazer login.
// /publico é a página de agendamento online, feita pra clientes sem conta.
router.use('/auth', require('../modules/auth/authRoutes'));
router.use('/publico', require('../modules/publico/publicoRoutes'));
router.use('/area-cliente', require('../modules/areaCliente/areaClienteRoutes'));
// Autenticação da Área do Cliente
router.use('/cliente-auth', require('../modules/clienteAuth/clienteAuthRoutes'));

// Rotas da Área do Cliente
router.use('/area-cliente', require('../modules/areaCliente/areaClienteRoutes'));
// ---------- A partir daqui, TODAS as rotas exigem login ----------
router.use(autenticado);

router.use('/clientes', require('../modules/clientes/clientesRoutes'));
router.use('/servicos', require('../modules/servicos/servicosRoutes'));
router.use('/agendamentos', require('../modules/agendamentos/agendamentosRoutes'));
router.use(  '/bloqueios-agenda',   require('../modules/bloqueiosAgenda/bloqueiosAgendaRoutes'));
router.use('/caixa', require('../modules/caixa/caixaRoutes'));
router.use('/contas-pagar', require('../modules/contasPagar/contasPagarRoutes'));
router.use('/contas-receber', require('../modules/contasReceber/contasReceberRoutes'));
router.use('/comissoes', require('../modules/comissoes/comissoesRoutes'));
router.use('/metas', require('../modules/metas/metasRoutes'));
router.use('/estoque', require('../modules/estoque/estoqueRoutes'));
router.use('/fornecedores', require('../modules/fornecedores/fornecedoresRoutes'));
router.use('/funcionarios', require('../modules/funcionarios/funcionariosRoutes'));
router.use('/unidades', require('../modules/unidades/unidadesRoutes'));
router.use('/painel', require('../modules/painel/painelRoutes'));
router.use('/marketing', require('../modules/marketing/marketingRoutes'));
router.use('/franquias', require('../modules/franquias/franquiasRoutes'));
router.use('/inteligencia', require('../modules/inteligencia/inteligenciaRoutes'));
router.use('/checklists', require('../modules/checklists/checklistsRoutes'));
router.use('/auditorias', require('../modules/auditorias/auditoriasRoutes'));
router.use('/horario-funcionamento', require('../modules/horarioFuncionamento/horarioFuncionamentoRoutes'));

module.exports = router;