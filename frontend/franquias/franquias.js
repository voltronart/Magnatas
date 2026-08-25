const NOMES_ETAPAS = [
  'Documentação', 'Implantação', 'Obra', 'Equipamentos', 'Contratação',
  'Treinamento', 'Marketing', 'Pré-inauguração', 'Inauguração', 'Operação'
];

const NOMES_CATEGORIAS = {
  '90_DIAS': '90 dias antes',
  '60_DIAS': '60 dias antes',
  '30_DIAS': '30 dias antes',
  '7_DIAS': '7 dias antes',
  'INAUGURACAO': 'Dia da inauguração'
};

let franquiaAtualId = null;

// -------- Lista --------
async function carregarFranquias() {
  try {
    const resposta = await fetch('/api/franquias');

    if (resposta.status === 401) {
      window.location.href = '/login/';
      return;
    }

    const dados = await resposta.json();
    renderizarLista(dados.franquias || []);
  } catch (erro) {
    console.error('Erro ao carregar franquias:', erro);
  }
}

function renderizarLista(franquias) {
  const container = document.getElementById('lista-franquias');
  const vazio = document.getElementById('lista-vazia');

  if (franquias.length === 0) {
    container.innerHTML = '';
    vazio.style.display = 'block';
    return;
  }

  vazio.style.display = 'none';

  container.innerHTML = franquias.map(f => `
    <div class="cartao-franquia" onclick="abrirDetalhe(${f.id})">
      <h3>${escaparHtml(f.nome_unidade)}</h3>
      <div class="franqueado">Franqueado: ${escaparHtml(f.franqueado_nome)} · Etapa ${f.etapa_atual}/10 — ${NOMES_ETAPAS[f.etapa_atual - 1]}</div>
      <div class="barra-etapas-mini">
        ${NOMES_ETAPAS.map((_, i) => `<div class="ponto-etapa-mini ${i < f.etapa_atual ? 'concluida' : ''}"></div>`).join('')}
      </div>
    </div>
  `).join('');
}

document.getElementById('botao-nova-franquia').addEventListener('click', () => {
  document.getElementById('form-franquia').reset();
  document.getElementById('modal-erro').textContent = '';
  document.getElementById('modal-fundo').classList.add('aberto');
});

document.getElementById('botao-cancelar').addEventListener('click', () => {
  document.getElementById('modal-fundo').classList.remove('aberto');
});

document.getElementById('form-franquia').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const modalErro = document.getElementById('modal-erro');
  const botaoSalvar = document.getElementById('botao-salvar');
  modalErro.textContent = '';
  botaoSalvar.disabled = true;
  botaoSalvar.textContent = 'Criando...';

  const corpo = {
    nome_unidade: document.getElementById('nome_unidade').value.trim(),
    franqueado_nome: document.getElementById('franqueado_nome').value.trim(),
    franqueado_contato: document.getElementById('franqueado_contato').value.trim()
  };

  try {
    const resposta = await fetch('/api/franquias', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      modalErro.textContent = dados.erro || 'Erro ao criar franquia.';
      botaoSalvar.disabled = false;
      botaoSalvar.textContent = 'Criar';
      return;
    }

    document.getElementById('modal-fundo').classList.remove('aberto');
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Criar';
    carregarFranquias();
  } catch (erro) {
    modalErro.textContent = 'Erro ao conectar com o servidor.';
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Criar';
  }
});

// -------- Detalhe --------
async function abrirDetalhe(id) {
  franquiaAtualId = id;

  try {
    const resposta = await fetch(`/api/franquias/${id}`);
    const dados = await resposta.json();

    if (!resposta.ok) {
      alert(dados.erro || 'Erro ao carregar franquia.');
      return;
    }

    renderizarDetalhe(dados.franquia);

    document.getElementById('tela-lista').classList.add('oculta');
    document.getElementById('tela-detalhe').classList.add('ativa');
  } catch (erro) {
    alert('Erro ao carregar franquia.');
  }
}

function voltarParaLista() {
  document.getElementById('tela-lista').classList.remove('oculta');
  document.getElementById('tela-detalhe').classList.remove('ativa');
  carregarFranquias();
}

function renderizarDetalhe(franquia) {
  document.getElementById('detalhe-titulo').textContent = franquia.nome_unidade;
  document.getElementById('detalhe-franqueado').textContent =
    `Franqueado: ${franquia.franqueado_nome}${franquia.franqueado_contato ? ' · ' + franquia.franqueado_contato : ''}`;

  // Etapas
  const listaEtapas = document.getElementById('lista-etapas');
  listaEtapas.innerHTML = NOMES_ETAPAS.map((nome, indice) => {
    const numero = indice + 1;
    const concluida = numero < franquia.etapa_atual;
    const atual = numero === franquia.etapa_atual;
    return `
      <div class="etapa-box ${concluida ? 'concluida' : ''} ${atual ? 'atual' : ''}" onclick="definirEtapa(${numero})">
        <div class="numero-etapa">${numero}</div>
        <div>${nome}</div>
      </div>
    `;
  }).join('');

  // Checklist agrupado por categoria
  const grupos = {};
  franquia.checklist.forEach(item => {
    if (!grupos[item.categoria]) grupos[item.categoria] = [];
    grupos[item.categoria].push(item);
  });

  const ordemCategorias = ['90_DIAS', '60_DIAS', '30_DIAS', '7_DIAS', 'INAUGURACAO'];
  const container = document.getElementById('grupos-checklist');

  container.innerHTML = ordemCategorias
    .filter(cat => grupos[cat])
    .map(cat => `
      <div class="grupo-checklist">
        <h4>${NOMES_CATEGORIAS[cat]}</h4>
        ${grupos[cat].map(item => `
          <div class="item-checklist-franquia ${item.concluido ? 'concluido' : ''}" onclick="alternarItemChecklist(${item.id})">
            <div class="checkbox-mini">${item.concluido ? '✓' : ''}</div>
            <div>${escaparHtml(item.descricao)}</div>
          </div>
        `).join('')}
      </div>
    `).join('');
}

async function definirEtapa(numero) {
  try {
    await fetch(`/api/franquias/${franquiaAtualId}/etapa`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ etapa: numero })
    });
    abrirDetalhe(franquiaAtualId);
  } catch (erro) {
    alert('Erro ao atualizar etapa.');
  }
}

async function alternarItemChecklist(itemId) {
  try {
    await fetch(`/api/franquias/checklist/${itemId}/alternar`, { method: 'POST' });
    abrirDetalhe(franquiaAtualId);
  } catch (erro) {
    alert('Erro ao atualizar item.');
  }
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

carregarFranquias();