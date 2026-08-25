const gradeMetas = document.getElementById('grade-metas');
const modalFundo = document.getElementById('modal-fundo');
const modalTitulo = document.getElementById('modal-titulo');
const formMeta = document.getElementById('form-meta');
const modalErro = document.getElementById('modal-erro');
const botaoSalvar = document.getElementById('botao-salvar');

async function carregarMetas() {
  try {
    const resposta = await fetch('/api/metas');

    if (resposta.status === 401) {
      window.location.href = '/login/';
      return;
    }

    const dados = await resposta.json();
    renderizarMetas(dados.metas || []);
  } catch (erro) {
    gradeMetas.innerHTML = '<p style="color: var(--cor-texto-muted);">Erro ao carregar metas.</p>';
  }
}

function renderizarMetas(metas) {
  gradeMetas.innerHTML = metas.map(m => `
    <div class="cartao-meta">
      <h3>${m.rotulo}</h3>

      ${m.valor_meta > 0 ? `
        <div class="porcentagem-progresso">${m.progresso}%</div>
        <div class="barra-progresso-fundo">
          <div class="barra-progresso-preenchimento" style="width: ${m.progresso}%"></div>
        </div>
        <div class="linha-valor">
          <span>Meta</span>
          <strong>${formatarMoeda(m.valor_meta)}</strong>
        </div>
        <div class="linha-valor">
          <span>Realizado</span>
          <strong>${formatarMoeda(m.realizado)}</strong>
        </div>
        <div class="linha-valor">
          <span>Falta</span>
          <strong>${formatarMoeda(m.falta)}</strong>
        </div>
      ` : `
        <p style="color: var(--cor-texto-muted); font-size: 13px;">Nenhuma meta definida ainda.</p>
      `}

      <button class="botao-editar-meta" onclick="abrirEdicaoMeta('${m.tipo}', '${m.rotulo}', ${m.valor_meta})">
        ${m.valor_meta > 0 ? 'Editar meta' : 'Definir meta'}
      </button>
    </div>
  `).join('');
}

function formatarMoeda(valor) {
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function abrirEdicaoMeta(tipo, rotulo, valorAtual) {
  document.getElementById('meta-tipo').value = tipo;
  document.getElementById('valor_meta').value = valorAtual > 0 ? valorAtual : '';
  modalTitulo.textContent = rotulo;
  modalErro.textContent = '';
  modalFundo.classList.add('aberto');
}

document.getElementById('botao-cancelar').addEventListener('click', () => {
  modalFundo.classList.remove('aberto');
});

formMeta.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  modalErro.textContent = '';
  botaoSalvar.disabled = true;
  botaoSalvar.textContent = 'Salvando...';

  const corpo = {
    tipo: document.getElementById('meta-tipo').value,
    valor_meta: Number(document.getElementById('valor_meta').value)
  };

  try {
    const resposta = await fetch('/api/metas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      modalErro.textContent = dados.erro || 'Erro ao salvar meta.';
      botaoSalvar.disabled = false;
      botaoSalvar.textContent = 'Salvar';
      return;
    }

    modalFundo.classList.remove('aberto');
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar';
    carregarMetas();
  } catch (erro) {
    modalErro.textContent = 'Erro ao conectar com o servidor.';
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar';
  }
});

document.getElementById('sair').addEventListener('click', () => {
  fetch('/api/auth/logout', { method: 'POST' })
    .then(() => window.location.href = '/login/');
});

carregarMetas();