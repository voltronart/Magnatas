
const NOMES_DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

async function carregarHorarios() {
  try {
    const resposta = await fetch('/api/horario-funcionamento');

    if (resposta.status === 401) {
      window.location.href = '/login/';
      return;
    }

    const dados = await resposta.json();
    renderizarDias(dados.horarios || []);
  } catch (erro) {
    document.getElementById('lista-dias').innerHTML = '<p style="color: var(--cor-texto-muted);">Erro ao carregar horários.</p>';
  }
}

function formatarHora(hora) {
  return hora ? hora.slice(0, 5) : '';
}

function renderizarDias(horarios) {
  const container = document.getElementById('lista-dias');

  container.innerHTML = horarios.map(h => `
    <div class="linha-dia" id="linha-dia-${h.dia_semana}">
      <div class="linha-dia-topo">
        <div class="nome-dia">${NOMES_DIAS[h.dia_semana]}</div>
        <label class="interruptor">
          <input type="checkbox" id="aberto-${h.dia_semana}" ${h.aberto ? 'checked' : ''} onchange="alternarCampos(${h.dia_semana})">
          <span class="trilho-interruptor"></span>
        </label>
        <span class="texto-status-dia" id="texto-status-${h.dia_semana}">${h.aberto ? 'Aberto' : 'Fechado'}</span>
        <button class="botao-salvar-linha" onclick="salvarDia(${h.dia_semana})">Salvar</button>
      </div>

      <div class="campos-turnos" id="campos-${h.dia_semana}" style="${h.aberto ? '' : 'display:none;'}">
        <div class="grupo-turno">
          <label>1º turno</label>
          <input type="time" id="manha-inicio-${h.dia_semana}" value="${formatarHora(h.hora_abertura_manha)}">
          <span>até</span>
          <input type="time" id="manha-fim-${h.dia_semana}" value="${formatarHora(h.hora_fechamento_manha)}">
        </div>
        <div class="grupo-turno">
          <label>2º turno</label>
          <input type="time" id="tarde-inicio-${h.dia_semana}" value="${formatarHora(h.hora_abertura_tarde)}">
          <span>até</span>
          <input type="time" id="tarde-fim-${h.dia_semana}" value="${formatarHora(h.hora_fechamento_tarde)}">
        </div>
      </div>
    </div>
  `).join('');
}

function alternarCampos(diaSemana) {
  const aberto = document.getElementById(`aberto-${diaSemana}`).checked;
  document.getElementById(`texto-status-${diaSemana}`).textContent = aberto ? 'Aberto' : 'Fechado';
  document.getElementById(`campos-${diaSemana}`).style.display = aberto ? 'flex' : 'none';
}

async function salvarDia(diaSemana) {
  const botao = document.querySelector(`#linha-dia-${diaSemana} .botao-salvar-linha`);
  const aberto = document.getElementById(`aberto-${diaSemana}`).checked;

  botao.disabled = true;
  botao.textContent = 'Salvando...';

  const corpo = {
    aberto,
    hora_abertura_manha: document.getElementById(`manha-inicio-${diaSemana}`).value || null,
    hora_fechamento_manha: document.getElementById(`manha-fim-${diaSemana}`).value || null,
    hora_abertura_tarde: document.getElementById(`tarde-inicio-${diaSemana}`).value || null,
    hora_fechamento_tarde: document.getElementById(`tarde-fim-${diaSemana}`).value || null
  };

  try {
    const resposta = await fetch(`/api/horario-funcionamento/${diaSemana}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    });

    if (!resposta.ok) {
      const dados = await resposta.json();
      alert(dados.erro || 'Erro ao salvar.');
      botao.disabled = false;
      botao.textContent = 'Salvar';
      return;
    }

    botao.textContent = 'Salvo ✓';
    setTimeout(() => {
      botao.disabled = false;
      botao.textContent = 'Salvar';
    }, 1500);
  } catch (erro) {
    alert('Erro ao conectar com o servidor.');
    botao.disabled = false;
    botao.textContent = 'Salvar';
  }
}

carregarHorarios();