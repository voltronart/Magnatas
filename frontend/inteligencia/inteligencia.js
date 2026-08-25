async function carregarAlertas() {
  try {
    const resposta = await fetch('/api/inteligencia/alertas');

    if (resposta.status === 401) {
      window.location.href = '/login/';
      return;
    }

    const dados = await resposta.json();
    renderizarAlertas(dados.alertas || []);
  } catch (erro) {
    console.error('Erro ao carregar alertas:', erro);
  }
}

function renderizarAlertas(alertas) {
  const container = document.getElementById('lista-alertas');
  const vazio = document.getElementById('alertas-vazio');

  if (alertas.length === 0) {
    container.innerHTML = '';
    vazio.style.display = 'block';
    return;
  }

  vazio.style.display = 'none';

  container.innerHTML = alertas.map(a => `
    <div class="cartao-alerta ${a.tipo}">
      <div class="icone-alerta">${a.icone}</div>
      <div class="texto-alerta">${escaparHtml(a.mensagem)}</div>
    </div>
  `).join('');
}

function escaparHtml(texto) {
  const div = document.createElement('div');
  div.textContent = texto;
  return div.innerHTML;
}

document.getElementById('sair').addEventListener('click', () => {
  fetch('/api/auth/logout', { method: 'POST' })
    .then(() => window.location.href = '/login/');
});

carregarAlertas();