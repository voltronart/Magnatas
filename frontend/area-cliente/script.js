/* ========================================
   MAGNATA'S — ÁREA DO CLIENTE
======================================== */

// ELEMENTOS HTML

const telaAcesso = document.getElementById("tela-acesso");
const painelCliente = document.getElementById("painel-cliente");

const formTelefone = document.getElementById("form-telefone");
const formCodigo = document.getElementById("form-codigo");

const campoTelefone = document.getElementById("telefone");
const campoCodigo = document.getElementById("codigo");

// FORMATAR TELEFONE ENQUANTO O CLIENTE DIGITA

campoTelefone.addEventListener("input", () => {
  let numero = campoTelefone.value.replace(/\D/g, "");

  // Limita a 13 dígitos: 55 + DDD + telefone.
  numero = numero.slice(0, 13);

  // Remove o código do Brasil para exibição.
  if (numero.startsWith("55") && numero.length > 11) {
    numero = numero.slice(2);
  }

  if (numero.length <= 2) {
    campoTelefone.value = numero ? `(${numero}` : "";
    return;
  }

  const ddd = numero.slice(0, 2);
  const restante = numero.slice(2);

  if (restante.length <= 4) {
    campoTelefone.value = `(${ddd}) ${restante}`;
    return;
  }

  if (numero.length === 10) {
    campoTelefone.value = `(${ddd}) ${restante.slice(0, 4)}-${restante.slice(4)}`;
    return;
  }

  campoTelefone.value = `(${ddd}) ${restante.slice(0, 5)}-${restante.slice(5)}`;
});

const mensagem = document.getElementById("mensagem");
const listaAgendamentos = document.getElementById("lista-agendamentos");

const btnProximos = document.getElementById("btn-proximos");
const btnHistorico = document.getElementById("btn-historico");
const btnSair = document.getElementById("btn-sair");
const btnHome = document.getElementById("btn-home");

// VOLTAR PARA A HOME PRINCIPAL
btnHome.addEventListener("click", () => {
  window.location.href = "../index.html";
});
let agendamentos = [];
let visualizacaoAtual = "proximos";

// COMUNICAÇÃO COM O BACKEND


async function requisicao(url, opcoes = {}) {
  console.log("🍥 [NINJA] Iniciando missão:", url);

  try {
    const resposta = await fetch(url, {
      ...opcoes,
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        ...opcoes.headers,
      },
    });

    console.log("⚡ [CHAKRA] Resposta recebida:", resposta.status);

    const texto = await resposta.text();

    let dados;

    try {
      dados = texto ? JSON.parse(texto) : {};
    } catch (erro) {
      console.error("💥 [JUTSU FALHOU] Resposta inválida:", texto);
      throw new Error("O servidor retornou uma resposta inválida.");
    }

    if (!resposta.ok) {
      console.error("🥷 [MISSÃO FALHOU]", {
        status: resposta.status,
        erro: dados.erro || dados.mensagem,
        url,
      });

      throw new Error(
        dados.erro || dados.mensagem || `Erro HTTP ${resposta.status}`
      );
    }

    console.log("🔥 [RASENGAN] Missão concluída com sucesso!");

    return dados;

  } catch (erro) {
    console.error("🔴 ACABOU O CHAKRA!", erro.message);
    console.error("🍃 A Vila da Folha precisa de manutenção!");

    throw erro;
  }
}


// SOLICITAR CÓDIGO OTP

formTelefone.addEventListener("submit", async (evento) => {
  evento.preventDefault();

  mensagem.textContent = "Solicitando código...";

  try {
    const resultado = await requisicao("/api/cliente-auth/solicitar-codigo", {
      method: "POST",
      body: JSON.stringify({
        telefone: campoTelefone.value,
      }),
    });

    formTelefone.hidden = true;
    formCodigo.hidden = false;

    mensagem.textContent = resultado.codigo
      ? `Seu código de acesso é: ${resultado.codigo}`
      : "Não foi possível obter o código. Tente novamente.";

    campoCodigo.focus();
  } catch (erro) {
    mensagem.textContent = erro.message;
  }
});

// VERIFICAR CÓDIGO OTP

formCodigo.addEventListener("submit", async (evento) => {
  evento.preventDefault();

  mensagem.textContent = "Verificando código...";

  try {
    await requisicao("/api/cliente-auth/verificar-codigo", {
      method: "POST",
      body: JSON.stringify({
        telefone: campoTelefone.value,
        codigo: campoCodigo.value,
      }),
    });

    mensagem.textContent = "";

    await abrirPainel();
  } catch (erro) {
    mensagem.textContent = erro.message;
  }
});

// ABRIR PAINEL DO CLIENTE

async function abrirPainel() {
  telaAcesso.hidden = true;
  painelCliente.hidden = false;

  visualizacaoAtual = "proximos";

  await carregarAgendamentos();
}

// BUSCAR AGENDAMENTOS

async function carregarAgendamentos() {
  listaAgendamentos.textContent = "Carregando agendamentos...";

  try {
    const resultado = await requisicao("/api/area-cliente/agendamentos");

    agendamentos = resultado.agendamentos || [];

    renderizarAgendamentos();
  } catch (erro) {
    listaAgendamentos.textContent = erro.message;
  }
}

// FORMATAR DATA

function formatarData(dataHora) {
  const data = new Date(dataHora);

  if (Number.isNaN(data.getTime())) {
    return "Data indisponível";
  }

  return data.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// FORMATAR STATUS

function formatarStatus(status) {
  const nomes = {
    AGENDADO: "Agendado",
    CONFIRMADO: "Confirmado",
    CONCLUIDO: "Concluído",
    CANCELADO: "Cancelado",
    NAO_COMPARECEU: "Não compareceu",
  };

  return nomes[status] || status;
}

// RENDERIZAR AGENDAMENTOS

function renderizarAgendamentos() {
  listaAgendamentos.replaceChildren();

  const agora = new Date();

  const proximos = agendamentos.filter((agendamento) => {
    const data = new Date(agendamento.data_hora);

    return (
      data >= agora && ["AGENDADO", "CONFIRMADO"].includes(agendamento.status)
    );
  });

  const historico = agendamentos.filter((agendamento) => {
    const data = new Date(agendamento.data_hora);

    return (
      data < agora ||
      ["CONCLUIDO", "CANCELADO", "NAO_COMPARECEU"].includes(agendamento.status)
    );
  });

  const exibidos = visualizacaoAtual === "proximos" ? proximos : historico;

  if (exibidos.length === 0) {
    const vazio = document.createElement("p");

    vazio.textContent =
      visualizacaoAtual === "proximos"
        ? "Você não possui próximos agendamentos."
        : "Seu histórico de agendamentos está vazio.";

    listaAgendamentos.appendChild(vazio);
    return;
  }

  exibidos.forEach((agendamento) => {
    const card = document.createElement("article");
    card.className = "agendamento-card";

    const servico = document.createElement("h3");
    servico.textContent = agendamento.servico_nome || "Serviço";

    const data = document.createElement("p");
    data.textContent = formatarData(agendamento.data_hora);

    const barbeiro = document.createElement("p");
    barbeiro.textContent = `Barbeiro: ${agendamento.barbeiro_nome || "Não informado"}`;

    const status = document.createElement("p");
    status.textContent = formatarStatus(agendamento.status);

    card.append(servico, data, barbeiro, status);

    listaAgendamentos.appendChild(card);
  });
}

// ALTERNAR ENTRE PRÓXIMOS E HISTÓRICO

btnProximos.addEventListener("click", () => {
  visualizacaoAtual = "proximos";
  renderizarAgendamentos();
});

btnHistorico.addEventListener("click", () => {
  visualizacaoAtual = "historico";
  renderizarAgendamentos();
});

// SAIR DA CONTA

btnSair.addEventListener("click", async () => {
  btnSair.disabled = true;

  try {
    await requisicao("/api/cliente-auth/sair", {
      method: "POST",
    });

    agendamentos = [];

    painelCliente.hidden = true;
    telaAcesso.hidden = false;

    formTelefone.hidden = false;
    formCodigo.hidden = true;

    formTelefone.reset();
    formCodigo.reset();

    mensagem.textContent = "";
  } catch (erro) {
    alert(erro.message);
  } finally {
    btnSair.disabled = false;
  }
});

// RECUPERAR SESSÃO EXISTENTE AO ABRIR A PÁGINA

async function verificarSessao() {
  try {
    await abrirPainel();
  } catch (erro) {
    console.error("Erro ao verificar sessão:", erro);
  }
}

verificarSessao();
