const pool = require('../../db/pool');

// Lista todos os clientes, mais recentes primeiro

// Lista clientes ou pesquisa por nome e telefone
async function listarClientes(busca = '') {
  try {
    // Remove espaços desnecessários.
    const termo = busca.trim();

    // Se não houver pesquisa, mantém a listagem original.
    if (!termo) {
      const resultado = await pool.query(
        `SELECT id, nome, telefone, instagram, data_nascimento,
                servico_preferido, status, criado_em
         FROM clientes
         ORDER BY criado_em DESC`
      );

      return resultado.rows;
    }

    // Extrai somente os números para pesquisar telefones.
    const numeros = termo.replace(/\D/g, '');

    const resultado = await pool.query(
      `SELECT id, nome, telefone, instagram, data_nascimento,
              servico_preferido, status, criado_em
       FROM clientes
       WHERE nome ILIKE $1
          OR (
              $2 <> ''
              AND regexp_replace(
                  COALESCE(telefone, ''),
                  '[^0-9]',
                  '',
                  'g'
              ) LIKE $3
          )
       ORDER BY nome ASC
       LIMIT 20`,
      [`%${termo}%`, numeros, `%${numeros}%`]
    );

    return resultado.rows;

  } catch (erro) {
    console.error('Erro ao listar ou pesquisar clientes:', erro);
    throw erro;
  }
}


// Busca um cliente específico pelo id
async function buscarClientePorId(id) {
  const resultado = await pool.query(
    `SELECT id, nome, telefone, instagram, data_nascimento,
            servico_preferido, status, criado_em
     FROM clientes
     WHERE id = $1`,
    [id]
  );
  return resultado.rows[0] || null;
}

// Cria um novo cliente
async function criarCliente(dados) {
  const { nome, telefone, instagram, data_nascimento, servico_preferido } = dados;

  const resultado = await pool.query(
    `INSERT INTO clientes (nome, telefone, instagram, data_nascimento, servico_preferido)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, nome, telefone, instagram, data_nascimento, servico_preferido, status, criado_em`,
    [nome, telefone || null, instagram || null, data_nascimento || null, servico_preferido || null]
  );

  return resultado.rows[0];
}

// Atualiza um cliente existente
async function atualizarCliente(id, dados) {
  const { nome, telefone, instagram, data_nascimento, servico_preferido, status } = dados;

  const resultado = await pool.query(
    `UPDATE clientes
     SET nome = $1,
         telefone = $2,
         instagram = $3,
         data_nascimento = $4,
         servico_preferido = $5,
         status = $6
     WHERE id = $7
     RETURNING id, nome, telefone, instagram, data_nascimento, servico_preferido, status, criado_em`,
    [nome, telefone || null, instagram || null, data_nascimento || null, servico_preferido || null, status || 'NOVO', id]
  );

  return resultado.rows[0] || null;
}

// Remove um cliente
async function excluirCliente(id) {
  const resultado = await pool.query(
    `DELETE FROM clientes WHERE id = $1 RETURNING id`,
    [id]
  );
  return resultado.rows.length > 0;
}

module.exports = {
  listarClientes,
  buscarClientePorId,
  criarCliente,
  atualizarCliente,
  excluirCliente
};