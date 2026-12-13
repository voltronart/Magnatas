function normalizarTelefone(telefone) {
  if (!telefone) {
    return '';
  }

  let numero = String(telefone).replace(/\D/g, '');

  // Remove o código do Brasil
  if (numero.startsWith('55') && numero.length >= 12) {
    numero = numero.slice(2);
  }

  return numero;
}

module.exports = normalizarTelefone;