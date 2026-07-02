const express = require('express');
const router  = express.Router();
const db      = require('../config/db');
const { validarCampos, regras } = require('./validacoes');

// ─── TABELA DE PREÇOS ────────────────────────────────────────

router.get('/precos', async (req, res) => {
  const uid = req.session.userId;
  try {
    const { maquina_id } = req.query;
    let sql = `
      SELECT tp.*, m.codigo AS maquina_codigo, m.nome AS maquina_nome
      FROM tabela_precos tp
      JOIN maquinas m ON tp.maquina_id = m.id
      WHERE tp.usuario_id = ?
    `;
    const params = [uid];
    if (maquina_id) { sql += ' AND tp.maquina_id = ?'; params.push(maquina_id); }
    sql += ' ORDER BY m.codigo, tp.tipo_atividade';
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/precos/buscar', async (req, res) => {
  const uid = req.session.userId;
  const { maquina_id, tipo_atividade } = req.query;
  try {
    const [[row]] = await db.query(
      'SELECT valor_hora FROM tabela_precos WHERE maquina_id = ? AND tipo_atividade = ? AND usuario_id = ?',
      [maquina_id, tipo_atividade, uid]
    );
    res.json(row || { valor_hora: null });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/precos', validarCampos(regras.preco), async (req, res) => {
  const uid = req.session.userId;
  const { maquina_id, tipo_atividade, valor_hora } = req.body;
  try {
    // Verifica se a máquina pertence ao usuário
    const [[maq]] = await db.query('SELECT id FROM maquinas WHERE id = ? AND usuario_id = ?', [maquina_id, uid]);
    if (!maq) return res.status(403).json({ error: 'Máquina não pertence a este usuário.' });

    await db.query(
      `INSERT INTO tabela_precos (usuario_id, maquina_id, tipo_atividade, valor_hora)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE valor_hora = VALUES(valor_hora)`,
      [uid, maquina_id, tipo_atividade, valor_hora]
    );
    res.json({ message: 'Preço salvo com sucesso' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/precos/:id', async (req, res) => {
  const uid = req.session.userId;
  try {
    const [r] = await db.query('DELETE FROM tabela_precos WHERE id = ? AND usuario_id = ?', [req.params.id, uid]);
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Preço não encontrado.' });
    res.json({ message: 'Preço removido' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── ABASTECIMENTOS ──────────────────────────────────────────

router.get('/abastecimentos', async (req, res) => {
  const uid = req.session.userId;
  try {
    const { maquina_id, data_inicio, data_fim } = req.query;
    let sql = `
      SELECT a.*, m.codigo AS maquina_codigo, m.nome AS maquina_nome
      FROM abastecimentos a
      JOIN maquinas m ON a.maquina_id = m.id
      WHERE a.usuario_id = ?
    `;
    const params = [uid];
    if (maquina_id)  { sql += ' AND a.maquina_id = ?'; params.push(maquina_id); }
    if (data_inicio) { sql += ' AND a.data >= ?';      params.push(data_inicio); }
    if (data_fim)    { sql += ' AND a.data <= ?';      params.push(data_fim); }
    sql += ' ORDER BY a.data DESC, a.criado_em DESC';
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/abastecimentos', validarCampos(regras.abastecimento), async (req, res) => {
  const uid = req.session.userId;
  const { maquina_id, data, horimetro, litros, valor_litro, fornecedor, obs } = req.body;
  try {
    const [[maq]] = await db.query('SELECT id FROM maquinas WHERE id = ? AND usuario_id = ?', [maquina_id, uid]);
    if (!maq) return res.status(403).json({ error: 'Máquina não pertence a este usuário.' });

    const [result] = await db.query(
      `INSERT INTO abastecimentos (usuario_id, maquina_id, data, horimetro, litros, valor_litro, fornecedor, obs)
       VALUES (?,?,?,?,?,?,?,?)`,
      [uid, maquina_id, data, horimetro || null, litros, valor_litro || null, fornecedor, obs]
    );
    res.json({ id: result.insertId, message: 'Abastecimento registrado' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/abastecimentos/:id', async (req, res) => {
  const uid = req.session.userId;
  try {
    const [r] = await db.query('DELETE FROM abastecimentos WHERE id = ? AND usuario_id = ?', [req.params.id, uid]);
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Registro não encontrado.' });
    res.json({ message: 'Abastecimento removido' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── MANUTENÇÕES ─────────────────────────────────────────────

router.get('/manutencoes', async (req, res) => {
  const uid = req.session.userId;
  try {
    const { maquina_id } = req.query;
    let sql = `
      SELECT mt.*, m.codigo AS maquina_codigo, m.nome AS maquina_nome
      FROM manutencoes mt
      JOIN maquinas m ON mt.maquina_id = m.id
      WHERE mt.usuario_id = ?
    `;
    const params = [uid];
    if (maquina_id) { sql += ' AND mt.maquina_id = ?'; params.push(maquina_id); }
    sql += ' ORDER BY mt.data DESC';
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/manutencoes', validarCampos(regras.manutencao), async (req, res) => {
  const uid = req.session.userId;
  const { maquina_id, data, horimetro, tipo, descricao, custo, responsavel, proxima_manut_horas } = req.body;
  try {
    const [[maq]] = await db.query('SELECT id FROM maquinas WHERE id = ? AND usuario_id = ?', [maquina_id, uid]);
    if (!maq) return res.status(403).json({ error: 'Máquina não pertence a este usuário.' });

    const [result] = await db.query(
      `INSERT INTO manutencoes (usuario_id, maquina_id, data, horimetro, tipo, descricao, custo, responsavel, proxima_manut_horas, status)
       VALUES (?,?,?,?,?,?,?,?,?,'concluida')`,
      [uid, maquina_id, data, horimetro, tipo || 'preventiva', descricao, custo || null, responsavel, proxima_manut_horas || null]
    );
    if (proxima_manut_horas) {
      await db.query(
        'UPDATE maquinas SET horimetro_proxima_manut = ? WHERE id = ? AND usuario_id = ?',
        [proxima_manut_horas, maquina_id, uid]
      );
    }
    res.json({ id: result.insertId, message: 'Manutenção registrada' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/manutencoes/:id', async (req, res) => {
  const uid = req.session.userId;
  try {
    const [r] = await db.query('DELETE FROM manutencoes WHERE id = ? AND usuario_id = ?', [req.params.id, uid]);
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Registro não encontrado.' });
    res.json({ message: 'Manutenção removida' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── OPERADORES ──────────────────────────────────────────────

router.get('/operadores', async (req, res) => {
  const uid = req.session.userId;
  try {
    const [rows] = await db.query(
      'SELECT * FROM operadores WHERE usuario_id = ? AND ativo = 1 ORDER BY nome', [uid]
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/operadores', validarCampos(regras.operador), async (req, res) => {
  const uid = req.session.userId;
  const { nome, matricula, telefone } = req.body;
  try {
    const [r] = await db.query(
      'INSERT INTO operadores (usuario_id, nome, matricula, telefone) VALUES (?,?,?,?)',
      [uid, nome, matricula || null, telefone || null]
    );
    res.json({ id: r.insertId, message: 'Operador cadastrado' });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Matrícula já cadastrada.' });
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;

// DELETE operador (apenas do usuário)
router.delete('/operadores/:id', async (req, res) => {
  const uid = req.session.userId;
  if (!uid) return res.status(401).json({ error: 'Sessão inválida.' });
  try {
    // Verifica se há lançamentos vinculados
    const [[check]] = await db.query(
      'SELECT COUNT(*) AS n FROM lancamentos WHERE operador_id = ? AND usuario_id = ?',
      [req.params.id, uid]
    );
    if (check.n > 0)
      return res.status(400).json({ error: 'Operador possui lançamentos. Não é possível remover.' });

    const [r] = await db.query(
      'DELETE FROM operadores WHERE id = ? AND usuario_id = ?', [req.params.id, uid]
    );
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Operador não encontrado.' });
    res.json({ message: 'Operador removido.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});