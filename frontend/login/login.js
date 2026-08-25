const form = document.getElementById('form-login');
const mensagemErro = document.getElementById('mensagem-erro');
const botaoEntrar = document.getElementById('botao-entrar');

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  mensagemErro.textContent = '';
  botaoEntrar.disabled = true;
  botaoEntrar.textContent = 'Entrando...';

  const email = document.getElementById('email').value.trim();
  const senha = document.getElementById('senha').value;

  try {
    const resposta = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, senha })
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      mensagemErro.textContent = dados.erro || 'Não foi possível entrar.';
      botaoEntrar.disabled = false;
      botaoEntrar.textContent = 'Entrar';
      return;
    }

    // Login certo -> vai para o dashboard
    window.location.href = '/dashboard/';
  } catch (erro) {
    mensagemErro.textContent = 'Erro ao conectar com o servidor.';
    botaoEntrar.disabled = false;
    botaoEntrar.textContent = 'Entrar';
  }
});