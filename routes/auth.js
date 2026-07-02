const express = require('express');
const router  = express.Router();
const bcrypt  = require('bcryptjs');
const db      = require('../config/db');

const SALT = 12;

async function totalUsuarios() {
  const [[r]] = await db.query('SELECT COUNT(*) AS n FROM usuarios WHERE ativo = 1');
  return r.n;
}

// ─── POST /api/login ─────────────────────────────────────────
router.post('/login', async (req, res) => {
  const { usuario, senha } = req.body;
  if (!usuario || !senha)
    return res.status(400).json({ error: 'Preencha usuário e senha.' });

  try {
    const [[user]] = await db.query(
      'SELECT * FROM usuarios WHERE usuario = ? AND ativo = 1', [usuario]
    );
    if (!user)
      return res.status(401).json({ error: 'Usuário ou senha incorretos.' });

    const ok = await bcrypt.compare(senha, user.senha_hash);
    if (!ok)
      return res.status(401).json({ error: 'Usuário ou senha incorretos.' });

    req.session.autenticado = true;
    req.session.usuario     = user.usuario;
    req.session.nome        = user.nome;
    req.session.userId      = user.id;

    // Força gravação da sessão antes de responder
    req.session.save(err => {
      if (err) {
        console.error('[LOGIN] Erro ao salvar sessão:', err);
        return res.status(500).json({ error: 'Erro ao salvar sessão.' });
      }
      console.log(`[LOGIN] OK — usuario=${user.usuario} id=${user.id} session=${req.sessionID}`);
      res.json({ ok: true, nome: user.nome });
    });

  } catch (e) {
    console.error('[LOGIN] Erro:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// ─── POST /api/logout ────────────────────────────────────────
router.post('/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

// ─── GET /api/me ─────────────────────────────────────────────
router.get('/me', (req, res) => {
  if (req.session && req.session.autenticado) {
    console.log(`[ME] usuario=${req.session.usuario} userId=${req.session.userId}`);
    return res.json({
      autenticado: true,
      usuario: req.session.usuario,
      nome:    req.session.nome,
      userId:  req.session.userId
    });
  }
  res.status(401).json({ autenticado: false });
});

// ─── GET /api/setup ──────────────────────────────────────────
router.get('/setup', async (req, res) => {
  try {
    const n = await totalUsuarios();
    res.json({ precisaCadastro: n === 0 });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── POST /api/setup — cria primeiro usuário ─────────────────
router.post('/setup', async (req, res) => {
  try {
    const n = await totalUsuarios();
    if (n > 0)
      return res.status(403).json({ error: 'Já existe um usuário. Use o cadastro normal.' });

    const { usuario, nome, senha, confirmar } = req.body;
    if (!usuario || !nome || !senha || !confirmar)
      return res.status(400).json({ error: 'Preencha todos os campos.' });
    if (senha !== confirmar)
      return res.status(400).json({ error: 'As senhas não conferem.' });
    if (senha.length < 6)
      return res.status(400).json({ error: 'Mínimo 6 caracteres.' });

    const hash = await bcrypt.hash(senha, SALT);
    await db.query(
      'INSERT INTO usuarios (usuario, nome, senha_hash) VALUES (?, ?, ?)',
      [usuario.toLowerCase().trim(), nome.trim(), hash]
    );
    res.json({ ok: true });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY')
      return res.status(400).json({ error: 'Usuário já existe.' });
    res.status(500).json({ error: e.message });
  }
});

// ─── POST /api/registrar — cadastro público ──────────────────
router.post('/registrar', async (req, res) => {
  const { usuario, nome, senha, confirmar } = req.body;
  if (!usuario || !nome || !senha || !confirmar)
    return res.status(400).json({ error: 'Preencha todos os campos.' });
  if (senha !== confirmar)
    return res.status(400).json({ error: 'As senhas não conferem.' });
  if (senha.length < 6)
    return res.status(400).json({ error: 'Mínimo 6 caracteres.' });

  try {
    const hash = await bcrypt.hash(senha, SALT);
    await db.query(
      'INSERT INTO usuarios (usuario, nome, senha_hash) VALUES (?, ?, ?)',
      [usuario.toLowerCase().trim(), nome.trim(), hash]
    );
    res.json({ ok: true, message: 'Conta criada com sucesso!' });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY')
      return res.status(400).json({ error: 'Esse usuário já está em uso.' });
    res.status(500).json({ error: e.message });
  }
});

// ─── GET /api/usuarios ───────────────────────────────────────
router.get('/usuarios', async (req, res) => {
  if (!req.session || !req.session.autenticado)
    return res.status(401).json({ error: 'Não autenticado.' });
  try {
    const [rows] = await db.query(
      'SELECT id, usuario, nome, ativo, criado_em FROM usuarios ORDER BY nome'
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;