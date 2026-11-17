const rateLimit = require('express-rate-limit');


const limitadorAgendamentoPublico = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hora
  max: 5, // no máximo 5 agendamentos por hora, por IP
  message: { erro: 'Muitas tentativas de agendamento. Tente novamente mais tarde ou entre em contato conosco.' },
  standardHeaders: true,
  legacyHeaders: false
});


const limitadorConsultaPublica = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 120,
  standardHeaders: true,
  legacyHeaders: false
});

module.exports = { limitadorAgendamentoPublico, limitadorConsultaPublica };