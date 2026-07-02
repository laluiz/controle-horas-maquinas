const express = require('express');
const router  = express.Router();
const db      = require('../config/db');
const { validarCampos, regras } = require('./validacoes');

// GET todas as máquinas do usuário logado
router.get('/', async (req, res) => {
  const uid = req.session.userId;
  try {
    const [rows] = await db.query(`
      SELECT m.*,
        (m.horimetro_proxima_manut - m.horimetro_atual) AS horas_ate_manut,
        (SELECT COUNT(*) FROM lancamentos l WHERE l.maquina_id = m.id AND l.usuario_id = ?) AS total_lancamentos
      FROM maquinas m
      WHERE m.usuario_id = ?
      ORDER BY m.codigo
    `, [uid, uid]);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET uma máquina (apenas do usuário)
router.get('/:id', async (req, res) => {
  const uid = req.session.userId;
  try {
    const [[maq]] = await db.query(
      'SELECT * FROM maquinas WHERE id = ? AND usuario_id = ?', [req.params.id, uid]
    );
    if (!maq) return res.status(404).json({ error: 'Máquina não encontrada.' });
    res.json(maq);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST criar máquina
router.post('/', validarCampos(regras.maquina), async (req, res) => {
  const uid = req.session.userId;
  const { codigo, nome, modelo, fabricante, ano, numero_serie, horimetro_atual, intervalo_manut, obs } = req.body;
  try {
    const horProxManut = parseFloat(horimetro_atual || 0) + parseInt(intervalo_manut || 250);
    const [result] = await db.query(
      `INSERT INTO maquinas (usuario_id, codigo, nome, modelo, fabricante, ano, numero_serie, horimetro_atual, horimetro_proxima_manut, intervalo_manut, obs)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [uid, codigo, nome, modelo, fabricante, ano || null, numero_serie, horimetro_atual || 0, horProxManut, intervalo_manut || 250, obs]
    );
    res.json({ id: result.insertId, message: 'Máquina cadastrada com sucesso' });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Já existe uma máquina com esse código.' });
    res.status(500).json({ error: e.message });
  }
});

// PUT atualizar máquina (apenas do usuário)
router.put('/:id', validarCampos(regras.maquina), async (req, res) => {
  const uid = req.session.userId;
  const { nome, modelo, fabricante, ano, numero_serie, horimetro_atual, intervalo_manut, status, obs } = req.body;
  try {
    const horProxManut = parseFloat(horimetro_atual || 0) + parseInt(intervalo_manut || 250);
    const [r] = await db.query(
      `UPDATE maquinas SET nome=?, modelo=?, fabricante=?, ano=?, numero_serie=?,
       horimetro_atual=?, horimetro_proxima_manut=?, intervalo_manut=?, status=?, obs=?
       WHERE id=? AND usuario_id=?`,
      [nome, modelo, fabricante, ano || null, numero_serie, horimetro_atual, horProxManut, intervalo_manut, status, obs, req.params.id, uid]
    );
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Máquina não encontrada.' });
    res.json({ message: 'Máquina atualizada com sucesso' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE máquina (apenas do usuário)
router.delete('/:id', async (req, res) => {
  const uid   = req.session.userId;
  const force = req.query.force === 'true'; // ?force=true apaga tudo junto

  try {
    // Verifica vínculos
    const [[lanc]] = await db.query(
      'SELECT COUNT(*) AS n FROM lancamentos WHERE maquina_id = ? AND usuario_id = ?',
      [req.params.id, uid]
    );
    const [[abast]] = await db.query(
      'SELECT COUNT(*) AS n FROM abastecimentos WHERE maquina_id = ? AND usuario_id = ?',
      [req.params.id, uid]
    );
    const [[manut]] = await db.query(
      'SELECT COUNT(*) AS n FROM manutencoes WHERE maquina_id = ? AND usuario_id = ?',
      [req.params.id, uid]
    );

    const total = lanc.n + abast.n + manut.n;

    // Se tem vínculos e não forçou, retorna aviso com contagens
    if (total > 0 && !force) {
      return res.status(409).json({
        error: 'vinculada',
        lancamentos:    lanc.n,
        abastecimentos: abast.n,
        manutencoes:    manut.n,
        total
      });
    }

    // Se force=true, apaga os registros vinculados primeiro
    if (force) {
      await db.query('DELETE FROM tabela_precos   WHERE maquina_id = ? AND usuario_id = ?', [req.params.id, uid]);
      await db.query('DELETE FROM lancamentos     WHERE maquina_id = ? AND usuario_id = ?', [req.params.id, uid]);
      await db.query('DELETE FROM abastecimentos  WHERE maquina_id = ? AND usuario_id = ?', [req.params.id, uid]);
      await db.query('DELETE FROM manutencoes     WHERE maquina_id = ? AND usuario_id = ?', [req.params.id, uid]);
    }

    const [r] = await db.query('DELETE FROM maquinas WHERE id = ? AND usuario_id = ?', [req.params.id, uid]);
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Máquina não encontrada.' });
    res.json({ message: 'Máquina removida com sucesso.' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;