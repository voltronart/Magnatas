const crypto = require("crypto");
const pool = require("../../db/pool");
const normalizarTelefone = require("../../utils/normalizarTelefone");

function gerarCodigo() {
  return crypto.randomInt(100000, 1000000).toString();
}

function gerarHash(codigo) {
  if (!process.env.OTP_SECRET) {
    throw new Error("Variável OTP_SECRET não configurada.");
  }

  return crypto
    .createHmac("sha256", process.env.OTP_SECRET)
    .update(codigo)
    .digest("hex");
}
async function solicitarCodigo(telefone) {
  const conexao = await pool.connect();
  const telefoneNormalizado = normalizarTelefone(telefone);

  try {
    await conexao.query("BEGIN");
    const diagnostico = await conexao.query(`
  SELECT
    current_database() AS banco,
    current_schema() AS esquema,
    inet_server_addr() AS servidor,
    inet_server_port() AS porta
`);

    console.log("[DEBUG BANCO NODE]", diagnostico.rows[0]);

    // Localiza o cliente pelo telefone.
    const resultado = await conexao.query(
      `SELECT id, nome, telefone
       FROM clientes
       WHERE regexp_replace(telefone, '\\D', '', 'g') =
             regexp_replace($1, '\\D', '', 'g')
       AND status IN ('NOVO', 'VIP', 'ATIVO')
       FOR UPDATE`,
      [telefoneNormalizado],
    );

    if (resultado.rows.length !== 1) {
      const erro = new Error(
        "Não foi possível localizar um cliente com esse telefone.",
      );
      erro.status = 404;
      throw erro;
    }

    const cliente = resultado.rows[0];

    // Limita a 3 solicitações nos últimos 15 minutos.
    const limite = await conexao.query(
      `SELECT COUNT(*)::INTEGER AS total
   FROM codigos_verificacao_cliente
   WHERE cliente_id = $1
   AND criado_em > NOW() - INTERVAL '15 minutes'`,
      [cliente.id],
    );

    if (limite.rows[0].total >= 5) {
      const erro = new Error(
        "Limite de solicitações atingido. Tente novamente em 15 minutos.",
      );
      erro.status = 429;
      throw erro;
    }

    const codigo = gerarCodigo();

    const codigoHash = gerarHash(codigo);

    // Invalida códigos anteriores ainda não utilizados.
    await conexao.query(
      `UPDATE codigos_verificacao_cliente
       SET usado_em = NOW()
       WHERE cliente_id = $1
       AND usado_em IS NULL`,
      [cliente.id],
    );

    // Cria o novo código com validade de 5 minutos.
    await conexao.query(
      `INSERT INTO codigos_verificacao_cliente
       (cliente_id, telefone, codigo_hash, expira_em)
       VALUES ($1, $2, $3, NOW() + INTERVAL '5 minutes')`,
      [cliente.id, cliente.telefone, codigoHash],
    );

    await conexao.query("COMMIT");

    // Apenas para desenvolvimento local.
    // Não retornar nem registrar o código em produção.
    if (process.env.NODE_ENV === "development") {
      return { clienteId: cliente.id, codigoDesenvolvimento: codigo };
    }

    return {
  ok: true,
  codigo: codigo
};
  } catch (erro) {
    await conexao.query("ROLLBACK");
    throw erro;
  } finally {
    conexao.release();
  }
}

async function verificarCodigo(telefone, codigo) {
  const telefoneNormalizado = normalizarTelefone(telefone);
  console.log("\n========== DEBUG VERIFICAR CÓDIGO ==========");
  console.log("[1] Função verificarCodigo iniciada");
  console.log("[2] Telefone recebido:", telefone);
  console.log("[3] Telefone normalizado:", telefoneNormalizado);
  console.log("[4] Tamanho do telefone:", telefoneNormalizado.length);

  console.log("DEBUG TELEFONE OTP:", {
    recebido: telefone,
    normalizado: telefoneNormalizado,
  });

  const codigoInformado = String(codigo || "").trim();

  if (!/^\d{6}$/.test(codigoInformado)) {
    const erro = new Error("Código inválido.");
    erro.status = 400;
    throw erro;
  }

  const conexao = await pool.connect();

  try {
    await conexao.query("BEGIN");
    console.log("[5] Iniciando consulta de cliente no banco...");
    const resultado = await conexao.query(
      `SELECT
      id,
      cliente_id,
      codigo_hash,
      expira_em,
      tentativas
   FROM codigos_verificacao_cliente
   WHERE
     CASE
       WHEN LEFT(regexp_replace(telefone, '\\D', '', 'g'), 2) = '55'
         AND LENGTH(regexp_replace(telefone, '\\D', '', 'g')) IN (12, 13)
       THEN SUBSTRING(regexp_replace(telefone, '\\D', '', 'g') FROM 3)
       ELSE regexp_replace(telefone, '\\D', '', 'g')
     END = $1
     AND usado_em IS NULL
   ORDER BY criado_em DESC
   LIMIT 1
   FOR UPDATE`,
      [telefoneNormalizado],
    );
    console.log("[6] Consulta finalizada");
    console.log(
      "[7] Quantidade de clientes encontrados:",
      resultado.rows.length,
    );
    console.log(
      "[8] Clientes encontrados:",
      resultado.rows.map((cliente) => ({
        id: cliente.id,
        nome: cliente.nome,
        telefone: cliente.telefone,
        status: cliente.status,
      })),
    );

    if (resultado.rows.length === 0) {
      const erro = new Error("Código inválido ou expirado.");
      erro.status = 400;
      throw erro;
    }

    const registro = resultado.rows[0];

    if (new Date(registro.expira_em) <= new Date()) {
      const erro = new Error("Código expirado. Solicite outro.");
      erro.status = 400;
      throw erro;
    }

    if (registro.tentativas >= 5) {
      const erro = new Error("Limite de tentativas atingido.");
      erro.status = 429;
      throw erro;
    }

    const hashInformado = gerarHash(codigoInformado);

    if (
      !crypto.timingSafeEqual(
        Buffer.from(hashInformado, "hex"),
        Buffer.from(registro.codigo_hash, "hex"),
      )
    ) {
      await conexao.query(
        `UPDATE codigos_verificacao_cliente
         SET tentativas = tentativas + 1
         WHERE id = $1`,
        [registro.id],
      );

      await conexao.query("COMMIT");

      const erro = new Error("Código incorreto.");
      erro.status = 400;
      throw erro;
    }

    await conexao.query(
      `UPDATE codigos_verificacao_cliente
       SET usado_em = NOW()
       WHERE id = $1`,
      [registro.id],
    );

    await conexao.query("COMMIT");

    return {
      clienteId: registro.cliente_id,
    };
  } catch (erro) {
    console.error("[ERRO SOLICITAR CÓDIGO]", {
      mensagem: erro.message,
      status: erro.status,
      codigo: erro.code,
      detalhe: erro.detail,
    });

    await conexao.query("ROLLBACK").catch((erroRollback) => {
      console.error("[ERRO ROLLBACK]", erroRollback.message);
    });

    throw erro;
  }
}

module.exports = {
  solicitarCodigo,
  verificarCodigo,
  normalizarTelefone,
};
