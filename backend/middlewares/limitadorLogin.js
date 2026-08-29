const rateLimit = require('express-rate-limit');


const limitadorLogin = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 8,
  message: { erro: 'Muitas tentativas de login. Aguarde alguns minutos e tente novamente.' },
  standardHeaders: true,
  legacyHeaders: false
});

module.exports = limitadorLogin;