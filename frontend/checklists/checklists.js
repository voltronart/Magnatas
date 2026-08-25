let tipoAtual = 'ABERTURA';

async function carregarChecklist() {
  try {
    const resposta = await fetch(`/api/checklists/${tipoAtual}`);

    if (resposta.status === 401) {
      window.location.href = '/login/';
      return;
    }

    const dados = await resposta.json();
    renderizarItens(dados.itens || []);
  } catch (erro) {
    document.getElementById('lista-itens').innerHTML = '<p style="color: var(--cor-texto-muted);">Erro ao carregar checklist.</p>';
  }
}

function renderizarItens(itens) {
  const container = document.getElementById('lista-itens');

  container.innerHTML = itens.map(item => `
    <div class="item-checklist ${item.concluido ? 'concluido' : ''}" onclick="alternarItem(${item.id})">
      <div class="checkbox-item">${item.concluido ? '✓' : ''}</div>
      <div class="descricao-item">${escaparHtml(item.descricao)}</div>
    </div>
  `).join('');

  const concluidos = itens.filter(i => i.concluido).length;
  const total = itens.length;
  const porcentagem = total > 0 ? Math.round((concluidos / total) * 100) : 0;

  document.getElementById('texto-progresso').textContent = `${concluidos} de ${total} itens concluídos`;
  document.getElementById('porcentagem-progresso').textContent = `${porcentagem}%`;
}

async function alternarItem(itemId) {
  try {
    await fetch(`/api/checklists/item/${itemId}/alternar`, { method: 'POST' });
    carregarChecklist();
  } catch (erro) {
    alert('Erro ao atualizar item.');
  }
}

function trocarTipo(tipo) {
  tipoAtual = tipo;
  document.getElementById('tab-abertura').classList.toggle('ativo', tipo === 'ABERTURA');
  document.getElementById('tab-fechamento').classList.toggle('ativo', tipo === 'FECHAMENTO');
  carregarChecklist();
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

carregarChecklist();