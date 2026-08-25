const path = require('path');
const express = require('express');
const session = require('express-session');
require('dotenv').config();
const apiRoutes = require('./config/routes');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Sessão: mantém o usuário logado entre as requisições através de um cookie
app.use(session({
  secret: process.env.SESSION_SECRET || 'chave_temporaria_troque_no_env',
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 1000 * 60 * 60 * 8 // sessão dura 8 horas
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