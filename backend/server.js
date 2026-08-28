const path = require('path');
const express = require('express');
const session = require('express-session');
const pgSession = require('connect-pg-simple')(session);
require('dotenv').config();
const apiRoutes = require('./config/routes');

const app = express();
const PORT = process.env.PORT || 3000;

// Necessário no Render (e em qualquer serviço que fica atrás de um proxy):
// avisa o Express que pode confiar no cabeçalho que diz "essa conexão é HTTPS",
// mesmo que a conexão interna entre o proxy e o app seja HTTP simples.
// Sem isso, cookies com "secure: true" podem não funcionar direito.
app.set('trust proxy', 1);

app.use(express.json());

// Sessão: mantém o usuário logado entre as requisições através de um cookie
app.use(session({
  store: new pgSession({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: true // cria a tabela "session" sozinho, se ela não existir
  }),

  secret: process.env.SESSION_SECRET,

  resave: false,
  saveUninitialized: false,

  cookie: {
    maxAge: 1000 * 60 * 60 * 8,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax'
  }
}));

// Serve os arquivos estáticos da pasta "frontend" (HTML, CSS, JS do navegador)
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// Quem acessar a raiz do site é levado direto para a tela de login
app.get('/', (req, res) => {
  res.redirect('/login/');
});

// Todas as rotas de API dos módulos (auth, clientes, agenda...) entram por aqui
app.use('/api', apiRoutes);

app.get('/api/status', (req, res) => {
  res.json({ ok: true, sistema: 'Magnatas', mensagem: 'Servidor funcionando!' });
});

// Só liga o servidor de verdade quando este arquivo é executado diretamente
// (ex: "node backend/server.js" ou "npm start"). Quando os testes automatizados
// importam este arquivo, eles só querem o "app" para simular requisições,
// sem precisar ocupar uma porta de verdade.
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Magnatas rodando em http://localhost:${PORT}`);
  });
}

module.exports = app;