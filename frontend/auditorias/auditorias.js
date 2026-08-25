const listaAuditorias = document.getElementById('lista-auditorias');
const listaVazia = document.getElementById('lista-vazia');
const modalFundo = document.getElementById('modal-fundo');
const formAuditoria = document.getElementById('form-auditoria');
const modalErro = document.getElementById('modal-erro');
const botaoSalvar = document.getElementById('botao-salvar');
const listaAreasForm = document.getElementById('lista-areas-form');

const AREAS_SUGERIDAS = ['Atendimento', 'Limpeza', 'Uniforme', 'Organização', 'Caixa', 'Estoque', 'Marketing', 'Padrão visual'];
let contadorLinha = 0;

async function carregarAuditorias() {
  try {
    const resposta = await fetch('/api/auditorias');

    if (resposta.status === 401) {
      window.location.href = '/login/';
      return;
    }

    const dados = await resposta.json();
    renderizarAuditorias(dados.auditorias || []);
  } catch (erro) {
    listaVazia.textContent = 'Erro ao carregar auditorias.';
    listaVazia.style.display = 'block';
  }
}

function renderizarAuditorias(auditorias) {
  if (auditorias.length === 0) {
    listaAuditorias.innerHTML = '';
    listaVazia.style.display = 'block';
    return;
  }

  listaVazia.style.display = 'none';

  listaAuditorias.innerHTML = auditorias.map(a => `
    <div class="cartao-auditoria">
      <div class="cartao-auditoria-topo">
        <span class="data-auditoria">${formatarData(a.data)}</span>
        <span class="nota-geral ${a.nota_geral < 7 ? 'baixa' : ''}">${a.nota_geral.toFixed(1)} / 10</span>
      </div>
      ${a.areas.map(ar => `
        <div class="linha-area">
          <span class="nome-area">${escaparHtml(ar.area)}</span>
          <span class="nota-area">${ar.nota.toFixed(1)}</span>
        </div>
      `).join('')}
      ${a.nota_geral < 7 ? '<p style="color:#E0857A; font-size:12px; margin-top:12px;">🚨 Plano de correção recomendado</p>' : ''}
    </div>
  `).join('');
}

function formatarData(dataIso) {
  const [ano, mes, dia] = dataIso.split('-');
  return `${dia}/${mes}/${ano}`;
}

function escaparHtml(texto) {
  const div = document.createElement('div');
  div.textContent = texto;
  return div.innerHTML;
}

function adicionarLinhaArea(nomeSugerido) {
  contadorLinha++;
  const id = contadorLinha;
  const div = document.createElement('div');
  div.className = 'linha-item-form';
  div.id = `linha-area-${id}`;
  div.innerHTML = `
    <input type="text" placeholder="Área (ex: Atendimento)" value="${nomeSugerido || ''}" data-campo="area">
    <input type="number" placeholder="Nota" min="0" max="10" step="0.1" data-campo="nota">
    <button type="button" class="botao-remover-area" onclick="document.getElementById('linha-area-${id}').remove()">×</button>
  `;
  listaAreasForm.appendChild(div);
}

document.getElementById('botao-add-area').addEventListener('click', () => adicionarLinhaArea());

document.getElementById('botao-nova-auditoria').addEventListener('click', () => {
  formAuditoria.reset();
  listaAreasForm.innerHTML = '';
  contadorLinha = 0;
  AREAS_SUGERIDAS.forEach(area => adicionarLinhaArea(area));
  document.getElementById('data_auditoria').value = new Date().toISOString().split('T')[0];
  modalErro.textContent = '';
  modalFundo.classList.add('aberto');
});

document.getElementById('botao-cancelar').addEventListener('click', () => {
  modalFundo.classList.remove('aberto');
});

formAuditoria.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  modalErro.textContent = '';

  const linhas = listaAreasForm.querySelectorAll('.linha-item-form');
  const areas = [];

  for (const linha of linhas) {
    const area = linha.querySelector('[data-campo="area"]').value.trim();
    const nota = linha.querySelector('[data-campo="nota"]').value;
    if (area && nota !== '') {
      areas.push({ area, nota: Number(nota) });
    }
  }

  if (areas.length === 0) {
    modalErro.textContent = 'Preencha ao menos uma área com nota.';
    return;
  }

  botaoSalvar.disabled = true;
  botaoSalvar.textContent = 'Salvando...';

  try {
    const resposta = await fetch('/api/auditorias', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: document.getElementById('data_auditoria').value,
        areas
      })
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      modalErro.textContent = dados.erro || 'Erro ao salvar auditoria.';
      botaoSalvar.disabled = false;
      botaoSalvar.textContent = 'Salvar auditoria';
      return;
    }

    modalFundo.classList.remove('aberto');
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar auditoria';
    carregarAuditorias();
  } catch (erro) {
    modalErro.textContent = 'Erro ao conectar com o servidor.';
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar auditoria';
  }
});

document.getElementById('sair').addEventListener('click', () => {
  fetch('/api/auth/logout', { method: 'POST' })
    .then(() => window.location.href = '/login/');
});

carregarAuditorias();