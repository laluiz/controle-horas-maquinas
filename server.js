require('dotenv').config();
const express        = require('express');
const path           = require('path');
const session        = require('express-session');
const methodOverride = require('method-override');

const app = express();

// ─── MIDDLEWARES ──────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(methodOverride('_method'));

// ─── SESSÃO ───────────────────────────────────────────────
app.use(session({
  secret:            process.env.SESSION_SECRET || 'terralog_secret',
  resave:            false,
  saveUninitialized: false,
  rolling:           true,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    maxAge:   8 * 60 * 60 * 1000
  }
}));

// ─── ARQUIVOS ESTÁTICOS ───────────────────────────────────
app.use(express.static(path.join(__dirname, 'public')));

// ─── ROTAS DE AUTENTICAÇÃO (públicas) ────────────────────
app.use('/api', require('./routes/auth'));

// ─── MIDDLEWARE DE PROTEÇÃO ───────────────────────────────
function exigeLogin(req, res, next) {
  if (req.session && req.session.autenticado) return next();
  res.status(401).json({ error: 'Não autenticado.' });
}

// ─── LOG DE SESSÃO (debug) — remova em produção ───────────
app.use('/api', (req, res, next) => {
  if (req.session && req.session.userId) {
    console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.path} — usuário: ${req.session.usuario} (id:${req.session.userId})`);
  }
  next();
});

// ─── ROTAS DA API (protegidas) ────────────────────────────
app.use('/api/maquinas',    exigeLogin, require('./routes/maquinas'));
app.use('/api/lancamentos', exigeLogin, require('./routes/lancamentos'));
app.use('/api',             exigeLogin, require('./routes/extras'));
app.use('/api',             exigeLogin, require('./routes/dashboard'));

// ─── FRONTEND (SPA) ───────────────────────────────────────
app.get('*', (req, res) => {
  if (req.session && req.session.autenticado) {
    return res.sendFile(path.join(__dirname, 'public', 'index.html'));
  }
  res.redirect('/login.html');
});

// ─── START ────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('  ╔══════════════════════════════════════╗');
  console.log('  ║   CONTROLE DE HORAS — TERRA LOG   ║');
  console.log('  ╠══════════════════════════════════════╣');
  console.log(`  ║   Servidor: http://localhost:${PORT}      ║`);
  console.log('  ╚══════════════════════════════════════╝');
  console.log('');
});