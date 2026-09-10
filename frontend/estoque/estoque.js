const corpoTabela = document.getElementById('corpo-tabela-estoque');
const listaVazia = document.getElementById('lista-vazia');
const tabela = document.getElementById('tabela-estoque');
const alertaContainer = document.getElementById('alerta-container');

const modalFundo = document.getElementById('modal-fundo');
const modalTitulo = document.getElementById('modal-titulo');
const formProduto = document.getElementById('form-produto');
const modalErro = document.getElementById('modal-erro');
const botaoSalvar = document.getElementById('botao-salvar');

async function carregarProdutos() {
  try {
    const resposta = await fetch('/api/estoque');

    if (resposta.status === 401) {
      window.location.href = '/login/';
      return;
    }

    const dados = await resposta.json();
    renderizarAlerta(dados.produtos || []);
    renderizarProdutos(dados.produtos || []);
  } catch (erro) {
    listaVazia.textContent = 'Erro ao carregar estoque.';
    listaVazia.style.display = 'block';
    tabela.style.display = 'none';
  }
}

function renderizarAlerta(produtos) {
  const comEstoqueBaixo = produtos.filter(p => p.status_estoque === 'BAIXO' || p.status_estoque === 'ESGOTADO');

  if (comEstoqueBaixo.length === 0) {
    alertaContainer.innerHTML = '';
    return;
  }

  const nomes = comEstoqueBaixo.map(p => escaparHtml(p.nome)).join(', ');
  alertaContainer.innerHTML = `
    <div class="alerta-estoque-baixo">
      ⚠️ <strong>Estoque baixo:</strong> ${nomes}
    </div>
  `;
}

function renderizarProdutos(produtos) {
  if (produtos.length === 0) {
    tabela.style.display = 'none';
    listaVazia.style.display = 'block';
    return;
  }

  tabela.style.display = 'table';
  listaVazia.style.display = 'none';

  corpoTabela.innerHTML = produtos.map(p => `
    <tr>
      <td>${escaparHtml(p.nome)}</td>
      <td>${escaparHtml(p.categoria || '—')}</td>
      <td>
        <div class="controle-quantidade">
          <button class="botao-ajuste" onclick="ajustarQuantidade(${p.id}, -1)">−</button>
          <span>${formatarQuantidade(p.quantidade_atual)} ${p.unidade_medida}</span>
          <button class="botao-ajuste" onclick="ajustarQuantidade(${p.id}, 1)">+</button>
        </div>
      </td>
      <td><span class="tag-status tag-${p.status_estoque}">${formatarStatus(p.status_estoque)}</span></td>
      <td>
        <button class="botao-secundario" onclick="abrirVenda(${p.id}, '${escaparHtml(p.nome)}', ${p.preco_venda || 0})">Registrar venda</button>
        <button class="botao-secundario" onclick="abrirEdicao(${p.id})">Editar</button>
        <button class="botao-perigo" onclick="excluirProduto(${p.id})">Excluir</button>
      </td>
    </tr>
  `).join('');
}

function formatarStatus(status) {
  const nomes = { OK: 'OK', BAIXO: '⚠️ Baixo', ESGOTADO: '🔴 Esgotado' };
  return nomes[status] || status;
}

function formatarQuantidade(valor) {
  const numero = Number(valor);
  return numero % 1 === 0 ? numero.toString() : numero.toFixed(2);
}

function formatarMoeda(valor) {
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function escaparHtml(texto) {
  const div = document.createElement('div');
  div.textContent = texto;
  return div.innerHTML;
}

async function ajustarQuantidade(id, diferenca) {
  try {
    const resposta = await fetch(`/api/estoque/${id}/ajustar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ diferenca })
    });

    if (!resposta.ok) {
      const dados = await resposta.json();
      alert(dados.erro || 'Erro ao ajustar quantidade.');
      return;
    }

    carregarProdutos();
  } catch (erro) {
    alert('Erro ao conectar com o servidor.');
  }
}

// -------- Modal: novo produto --------
document.getElementById('botao-novo-produto').addEventListener('click', () => {
  formProduto.reset();
  document.getElementById('produto-id').value = '';
  modalTitulo.textContent = 'Novo produto';
  modalErro.textContent = '';
  modalFundo.classList.add('aberto');
});

async function abrirEdicao(id) {
  try {
    const resposta = await fetch(`/api/estoque/${id}`);
    const dados = await resposta.json();

    if (!resposta.ok) {
      alert(dados.erro || 'Erro ao carregar produto.');
      return;
    }

    const p = dados.produto;
    document.getElementById('produto-id').value = p.id;
    document.getElementById('nome').value = p.nome || '';
    document.getElementById('categoria').value = p.categoria || '';
    document.getElementById('quantidade_atual').value = p.quantidade_atual;
    document.getElementById('quantidade_minima').value = p.quantidade_minima;
    document.getElementById('quantidade_ideal').value = p.quantidade_ideal;
    document.getElementById('unidade_medida').value = p.unidade_medida || 'UN';
    document.getElementById('preco_custo').value = p.preco_custo || '';
    document.getElementById('preco_venda').value = p.preco_venda || '';

    modalTitulo.textContent = 'Editar produto';
    modalErro.textContent = '';
    modalFundo.classList.add('aberto');
  } catch (erro) {
    alert('Erro ao carregar dados do produto.');
  }
}

document.getElementById('botao-cancelar').addEventListener('click', () => {
  modalFundo.classList.remove('aberto');
});

formProduto.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  modalErro.textContent = '';
  botaoSalvar.disabled = true;
  botaoSalvar.textContent = 'Salvando...';

  const id = document.getElementById('produto-id').value;
  const corpo = {
    nome: document.getElementById('nome').value.trim(),
    categoria: document.getElementById('categoria').value.trim(),
    quantidade_atual: Number(document.getElementById('quantidade_atual').value) || 0,
    quantidade_minima: Number(document.getElementById('quantidade_minima').value) || 0,
    quantidade_ideal: Number(document.getElementById('quantidade_ideal').value) || 0,
    unidade_medida: document.getElementById('unidade_medida').value,
    preco_custo: document.getElementById('preco_custo').value ? Number(document.getElementById('preco_custo').value) : null,
    preco_venda: document.getElementById('preco_venda').value ? Number(document.getElementById('preco_venda').value) : null
  };

  try {
    const resposta = await fetch(id ? `/api/estoque/${id}` : '/api/estoque', {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      modalErro.textContent = dados.erro || 'Erro ao salvar produto.';
      botaoSalvar.disabled = false;
      botaoSalvar.textContent = 'Salvar';
      return;
    }

    modalFundo.classList.remove('aberto');
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar';
    carregarProdutos();
  } catch (erro) {
    modalErro.textContent = 'Erro ao conectar com o servidor.';
    botaoSalvar.disabled = false;
    botaoSalvar.textContent = 'Salvar';
  }
});

async function excluirProduto(id) {
  if (!confirm('Tem certeza que deseja excluir este produto?')) return;

  try {
    const resposta = await fetch(`/api/estoque/${id}`, { method: 'DELETE' });
    const dados = await resposta.json();

    if (!resposta.ok) {
      alert(dados.erro || 'Erro ao excluir produto.');
      return;
    }

    carregarProdutos();
  } catch (erro) {
    alert('Erro ao conectar com o servidor.');
  }
}

// -------- Modal: registrar venda --------
let produtoVendaAtual = null;

async function abrirVenda(produtoId, nomeProduto, precoVenda) {
  if (!precoVenda) {
    alert('Esse produto não tem preço de venda cadastrado. Edite o produto antes de vender.');
    return;
  }

  produtoVendaAtual = { id: produtoId, nome: nomeProduto, preco: precoVenda };

  document.getElementById('venda-produto-nome').textContent = nomeProduto;
  document.getElementById('venda-quantidade').value = 1;
  document.getElementById('venda-erro').textContent = '';

  // Carrega a lista de barbeiros
  try {
    const resposta = await fetch('/api/funcionarios');
    const dados = await resposta.json();
    const barbeiros = (dados.funcionarios || []).filter(f => f.cargo === 'BARBEIRO' && f.ativo);

    const select = document.getElementById('venda-barbeiro');
    select.innerHTML = '<option value="">Selecione...</option>' +
      barbeiros.map(b => `<option value="${b.id}">${escaparHtml(b.nome)}</option>`).join('');
  } catch (erro) {
    console.error('Erro ao carregar barbeiros:', erro);
  }

  atualizarResumoVenda();
  document.getElementById('modal-venda-fundo').classList.add('aberto');
}

function atualizarResumoVenda() {
  if (!produtoVendaAtual) return;
  const quantidade = Number(document.getElementById('venda-quantidade').value) || 0;
  const total = produtoVendaAtual.preco * quantidade;
  const comissao = total * 0.05;

  document.getElementById('venda-resumo').innerHTML = `
    Total da venda: <strong>${formatarMoeda(total)}</strong><br>
    Comissão do barbeiro (5%): <strong>${formatarMoeda(comissao)}</strong>
  `;
}

document.getElementById('venda-quantidade').addEventListener('input', atualizarResumoVenda);

document.getElementById('botao-cancelar-venda').addEventListener('click', () => {
  document.getElementById('modal-venda-fundo').classList.remove('aberto');
});

document.getElementById('form-venda').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const erroEl = document.getElementById('venda-erro');
  const botao = document.getElementById('botao-confirmar-venda');
  erroEl.textContent = '';
  botao.disabled = true;
  botao.textContent = 'Registrando...';

  const corpo = {
    barbeiro_id: Number(document.getElementById('venda-barbeiro').value),
    quantidade: Number(document.getElementById('venda-quantidade').value)
  };

  try {
    const resposta = await fetch(`/api/estoque/${produtoVendaAtual.id}/vender`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      erroEl.textContent = dados.erro || 'Erro ao registrar venda.';
      botao.disabled = false;
      botao.textContent = 'Confirmar venda';
      return;
    }

    document.getElementById('modal-venda-fundo').classList.remove('aberto');
    botao.disabled = false;
    botao.textContent = 'Confirmar venda';
    carregarProdutos();
  } catch (erro) {
    erroEl.textContent = 'Erro ao conectar com o servidor.';
    botao.disabled = false;
    botao.textContent = 'Confirmar venda';
  }
});

document.getElementById('sair').addEventListener('click', () => {
  fetch('/api/auth/logout', { method: 'POST' })
    .then(() => window.location.href = '/login/');
});

carregarProdutos();