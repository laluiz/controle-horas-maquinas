-- ============================================================
--  TERRA LOG — Sistema de Controle de Horas de Máquinas
--  MySQL 8+ / MySQL Workbench
--  
--  ATENÇÃO: Este script APAGA e RECRIA o banco do zero.
--  Execute: Database > Run SQL Script
-- ============================================================

SET FOREIGN_KEY_CHECKS = 0;
SET NAMES utf8mb4;

-- ─── APAGA E RECRIA O BANCO ──────────────────────────────────
DROP DATABASE IF EXISTS escavadeira_db;
CREATE DATABASE escavadeira_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE escavadeira_db;

-- ─── USUÁRIOS DO SISTEMA ─────────────────────────────────────
CREATE TABLE usuarios (
  id         INT           NOT NULL AUTO_INCREMENT,
  usuario    VARCHAR(60)   NOT NULL,
  nome       VARCHAR(100)  NOT NULL,
  senha_hash VARCHAR(255)  NOT NULL,
  ativo      BOOLEAN       NOT NULL DEFAULT TRUE,
  criado_em  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_usuario (usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── MÁQUINAS ────────────────────────────────────────────────
CREATE TABLE maquinas (
  id                      INT           NOT NULL AUTO_INCREMENT,
  usuario_id              INT           NOT NULL,
  codigo                  VARCHAR(20)   NOT NULL,
  nome                    VARCHAR(100)  NOT NULL,
  modelo                  VARCHAR(100)  NULL,
  fabricante              VARCHAR(100)  NULL,
  ano                     YEAR          NULL,
  numero_serie            VARCHAR(100)  NULL,
  horimetro_atual         DECIMAL(10,1) NOT NULL DEFAULT 0.0,
  horimetro_proxima_manut DECIMAL(10,1) NULL,
  intervalo_manut         INT           NOT NULL DEFAULT 250,
  status                  VARCHAR(20)   NOT NULL DEFAULT 'ativo',
  obs                     TEXT          NULL,
  criado_em               TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em           TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_maquina_codigo_usuario (usuario_id, codigo),
  CONSTRAINT fk_maq_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── OPERADORES ──────────────────────────────────────────────
CREATE TABLE operadores (
  id         INT          NOT NULL AUTO_INCREMENT,
  usuario_id INT          NOT NULL,
  nome       VARCHAR(100) NOT NULL,
  matricula  VARCHAR(30)  NULL,
  telefone   VARCHAR(20)  NULL,
  ativo      BOOLEAN      NOT NULL DEFAULT TRUE,
  criado_em  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_operador_matricula_usuario (usuario_id, matricula),
  CONSTRAINT fk_op_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── TABELA DE PREÇOS ────────────────────────────────────────
CREATE TABLE tabela_precos (
  id             INT           NOT NULL AUTO_INCREMENT,
  usuario_id     INT           NOT NULL,
  maquina_id     INT           NOT NULL,
  tipo_atividade VARCHAR(30)   NOT NULL,
  valor_hora     DECIMAL(10,2) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_preco_maq_ativ (maquina_id, tipo_atividade),
  CONSTRAINT fk_preco_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_preco_maquina
    FOREIGN KEY (maquina_id) REFERENCES maquinas (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── LANÇAMENTOS DE HORAS ────────────────────────────────────
CREATE TABLE lancamentos (
  id                INT           NOT NULL AUTO_INCREMENT,
  usuario_id        INT           NOT NULL,
  maquina_id        INT           NOT NULL,
  operador_id       INT           NOT NULL,
  data              DATE          NOT NULL,
  horimetro_inicio  DECIMAL(10,1) NOT NULL,
  horimetro_fim     DECIMAL(10,1) NOT NULL,
  horas_trabalhadas DECIMAL(10,1) GENERATED ALWAYS AS (horimetro_fim - horimetro_inicio) STORED,
  tipo_atividade    VARCHAR(30)   NOT NULL DEFAULT 'escavacao',
  local_obra        VARCHAR(200)  NULL,
  valor_hora        DECIMAL(10,2) NULL,
  receita           DECIMAL(12,2) GENERATED ALWAYS AS (
                      (horimetro_fim - horimetro_inicio) * valor_hora
                    ) STORED,
  obs               TEXT          NULL,
  criado_em         TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT chk_horimetro CHECK (horimetro_fim > horimetro_inicio),
  CONSTRAINT fk_lanc_usuario
    FOREIGN KEY (usuario_id)  REFERENCES usuarios  (id) ON DELETE CASCADE,
  CONSTRAINT fk_lanc_maquina
    FOREIGN KEY (maquina_id)  REFERENCES maquinas  (id) ON DELETE RESTRICT,
  CONSTRAINT fk_lanc_operador
    FOREIGN KEY (operador_id) REFERENCES operadores (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── ABASTECIMENTOS ──────────────────────────────────────────
CREATE TABLE abastecimentos (
  id          INT           NOT NULL AUTO_INCREMENT,
  usuario_id  INT           NOT NULL,
  maquina_id  INT           NOT NULL,
  data        DATE          NOT NULL,
  horimetro   DECIMAL(10,1) NULL,
  litros      DECIMAL(8,2)  NOT NULL,
  valor_litro DECIMAL(8,3)  NULL,
  valor_total DECIMAL(10,2) GENERATED ALWAYS AS (litros * valor_litro) STORED,
  fornecedor  VARCHAR(100)  NULL,
  obs         TEXT          NULL,
  criado_em   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_abast_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE,
  CONSTRAINT fk_abast_maquina
    FOREIGN KEY (maquina_id) REFERENCES maquinas (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── MANUTENÇÕES ─────────────────────────────────────────────
CREATE TABLE manutencoes (
  id                  INT           NOT NULL AUTO_INCREMENT,
  usuario_id          INT           NOT NULL,
  maquina_id          INT           NOT NULL,
  data                DATE          NOT NULL,
  horimetro           DECIMAL(10,1) NOT NULL,
  tipo                VARCHAR(20)   NOT NULL DEFAULT 'preventiva',
  descricao           TEXT          NOT NULL,
  custo               DECIMAL(10,2) NULL,
  responsavel         VARCHAR(100)  NULL,
  proxima_manut_horas DECIMAL(10,1) NULL,
  status              VARCHAR(20)   NOT NULL DEFAULT 'concluida',
  criado_em           TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_manut_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE,
  CONSTRAINT fk_manut_maquina
    FOREIGN KEY (maquina_id) REFERENCES maquinas (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

SELECT 'Banco criado com sucesso! Acesse o sistema e crie seu usuario.' AS resultado;

SET @uid = 2;
SELECT id, usuario FROM usuarios;



-- ============================================================
--  TERRA LOG — Popular banco com dados de exemplo
--  Execute APÓS ter criado o banco com escavadeira_db.sql
--  e após ter criado seu primeiro usuário pelo sistema
-- ============================================================

USE escavadeira_db;

-- ─── AJUSTE O usuario_id AQUI ────────────────────────────────
-- Rode: SELECT id, usuario FROM usuarios;
-- e troque o número abaixo pelo seu id
SET @uid = 1;

-- ─── MÁQUINAS ────────────────────────────────────────────────
INSERT INTO maquinas (usuario_id, codigo, nome, modelo, fabricante, ano, numero_serie, horimetro_atual, horimetro_proxima_manut, intervalo_manut, status) VALUES
(@uid, 'ESC-001', 'Escavadeira 01',    'PC200-8',  'Komatsu', 2019, 'KOM-2019-001', 4250.0, 4500.0, 250, 'ativo'),
(@uid, 'ESC-002', 'Escavadeira 02',    '320 GC',   'CAT',     2021, 'CAT-2021-320', 2200.0, 2250.0, 250, 'ativo'),
(@uid, 'TRA-001', 'Trator Esteira 01', 'D6T',      'CAT',     2020, 'CAT-2020-D6T', 6900.0, 7000.0, 250, 'ativo'),
(@uid, 'TRA-002', 'Trator Esteira 02', 'D65PX-18', 'Komatsu', 2018, 'KOM-2018-D65', 9150.0, 9250.0, 250, 'ativo'),
(@uid, 'MOT-001', 'Motoniveladora 01', '140M3',    'CAT',     2022, 'CAT-2022-140', 1800.0, 2000.0, 250, 'ativo'),
(@uid, 'ROL-001', 'Rolo Compactador',  'CS-44B',   'CAT',     2020, 'CAT-2020-CS4', 3100.0, 3250.0, 250, 'manutencao');

-- ─── OPERADORES ──────────────────────────────────────────────
INSERT INTO operadores (usuario_id, nome, matricula, telefone) VALUES
(@uid, 'Carlos Silva',      'OP-001', '(49) 99901-0001'),
(@uid, 'José Fernandes',    'OP-002', '(49) 99901-0002'),
(@uid, 'Marcos Ramos',      'OP-003', '(49) 99901-0003'),
(@uid, 'André Costa',       'OP-004', '(49) 99901-0004'),
(@uid, 'Ricardo Oliveira',  'OP-005', '(49) 99901-0005');

-- ─── TABELA DE PREÇOS ────────────────────────────────────────
-- ESC-001
INSERT INTO tabela_precos (usuario_id, maquina_id, tipo_atividade, valor_hora)
SELECT @uid, id, 'escavacao',    350.00 FROM maquinas WHERE usuario_id=@uid AND codigo='ESC-001';
INSERT INTO tabela_precos (usuario_id, maquina_id, tipo_atividade, valor_hora)
SELECT @uid, id, 'carga',        300.00 FROM maquinas WHERE usuario_id=@uid AND codigo='ESC-001';
INSERT INTO tabela_precos (usuario_id, maquina_id, tipo_atividade, valor_hora)
SELECT @uid, id, 'demolição',    400.00 FROM maquinas WHERE usuario_id=@uid AND codigo='ESC-001';

-- ESC-002
INSERT INTO tabela_precos (usuario_id, maquina_id, tipo_atividade, valor_hora)
SELECT @uid, id, 'escavacao',    320.00 FROM maquinas WHERE usuario_id=@uid AND codigo='ESC-002';
INSERT INTO tabela_precos (usuario_id, maquina_id, tipo_atividade, valor_hora)
SELECT @uid, id, 'carga',        280.00 FROM maquinas WHERE usuario_id=@uid AND codigo='ESC-002';

-- TRA-001
INSERT INTO tabela_precos (usuario_id, maquina_id, tipo_atividade, valor_hora)
SELECT @uid, id, 'terraplanagem', 420.00 FROM maquinas WHERE usuario_id=@uid AND codigo='TRA-001';
INSERT INTO tabela_precos (usuario_id, maquina_id, tipo_atividade, valor_hora)
SELECT @uid, id, 'compactacao',   380.00 FROM maquinas WHERE usuario_id=@uid AND codigo='TRA-001';

-- TRA-002
INSERT INTO tabela_precos (usuario_id, maquina_id, tipo_atividade, valor_hora)
SELECT @uid, id, 'terraplanagem', 400.00 FROM maquinas WHERE usuario_id=@uid AND codigo='TRA-002';

-- MOT-001
INSERT INTO tabela_precos (usuario_id, maquina_id, tipo_atividade, valor_hora)
SELECT @uid, id, 'terraplanagem', 360.00 FROM maquinas WHERE usuario_id=@uid AND codigo='MOT-001';
INSERT INTO tabela_precos (usuario_id, maquina_id, tipo_atividade, valor_hora)
SELECT @uid, id, 'outros',        300.00 FROM maquinas WHERE usuario_id=@uid AND codigo='MOT-001';

-- ─── LANÇAMENTOS DE HORAS ────────────────────────────────────
-- Usamos variáveis para pegar os IDs dinâmicamente
SET @esc001 = (SELECT id FROM maquinas   WHERE usuario_id=@uid AND codigo='ESC-001');
SET @esc002 = (SELECT id FROM maquinas   WHERE usuario_id=@uid AND codigo='ESC-002');
SET @tra001 = (SELECT id FROM maquinas   WHERE usuario_id=@uid AND codigo='TRA-001');
SET @tra002 = (SELECT id FROM maquinas   WHERE usuario_id=@uid AND codigo='TRA-002');
SET @mot001 = (SELECT id FROM maquinas   WHERE usuario_id=@uid AND codigo='MOT-001');

SET @op1 = (SELECT id FROM operadores WHERE usuario_id=@uid AND matricula='OP-001');
SET @op2 = (SELECT id FROM operadores WHERE usuario_id=@uid AND matricula='OP-002');
SET @op3 = (SELECT id FROM operadores WHERE usuario_id=@uid AND matricula='OP-003');
SET @op4 = (SELECT id FROM operadores WHERE usuario_id=@uid AND matricula='OP-004');
SET @op5 = (SELECT id FROM operadores WHERE usuario_id=@uid AND matricula='OP-005');

INSERT INTO lancamentos (usuario_id, maquina_id, operador_id, data, horimetro_inicio, horimetro_fim, tipo_atividade, local_obra, valor_hora) VALUES
-- Janeiro
(@uid, @esc001, @op1, '2026-01-03', 3900.0, 3908.0, 'escavacao',    'Obra Av. Central',    350.00),
(@uid, @esc001, @op1, '2026-01-04', 3908.0, 3916.5, 'escavacao',    'Obra Av. Central',    350.00),
(@uid, @esc002, @op2, '2026-01-05', 1980.0, 1988.0, 'carga',        'Porto Industrial',    280.00),
(@uid, @tra001, @op3, '2026-01-06', 6650.0, 6658.0, 'terraplanagem','Loteamento Sul',       420.00),
(@uid, @tra002, @op4, '2026-01-07', 8950.0, 8960.0, 'terraplanagem','Estrada Municipal',    400.00),
(@uid, @mot001, @op5, '2026-01-08', 1700.0, 1708.0, 'terraplanagem','Pátio Logístico',      360.00),
(@uid, @esc001, @op1, '2026-01-10', 3916.5, 3924.0, 'demolição',    'Demolição Galpão A',  400.00),
(@uid, @esc002, @op2, '2026-01-11', 1988.0, 1996.0, 'escavacao',    'Fundação Bloco B',    320.00),
(@uid, @tra001, @op3, '2026-01-13', 6658.0, 6668.0, 'terraplanagem','Loteamento Sul',       420.00),
(@uid, @tra002, @op4, '2026-01-14', 8960.0, 8970.0, 'compactacao',  'Estrada Municipal',    380.00),
-- Fevereiro
(@uid, @esc001, @op1, '2026-02-02', 3924.0, 3932.0, 'escavacao',    'Obra Av. Central',    350.00),
(@uid, @esc002, @op2, '2026-02-03', 1996.0, 2004.0, 'carga',        'Porto Industrial',    280.00),
(@uid, @tra001, @op3, '2026-02-04', 6668.0, 6678.0, 'terraplanagem','Condomínio Norte',     420.00),
(@uid, @tra002, @op4, '2026-02-05', 8970.0, 8980.0, 'terraplanagem','Estrada Municipal',    400.00),
(@uid, @mot001, @op5, '2026-02-06', 1708.0, 1718.0, 'terraplanagem','Pátio Logístico',      360.00),
(@uid, @esc001, @op1, '2026-02-10', 3932.0, 3942.0, 'escavacao',    'Fundação Bloco C',    350.00),
(@uid, @esc002, @op2, '2026-02-12', 2004.0, 2014.0, 'escavacao',    'Obra Av. Paulista',   320.00),
(@uid, @tra001, @op3, '2026-02-17', 6678.0, 6688.0, 'compactacao',  'Condomínio Norte',     380.00),
(@uid, @tra002, @op4, '2026-02-18', 8980.0, 8990.0, 'terraplanagem','Loteamento Leste',     400.00),
(@uid, @mot001, @op5, '2026-02-20', 1718.0, 1728.0, 'outros',       'Acesso Fábrica',       300.00),
-- Março
(@uid, @esc001, @op1, '2026-03-03', 3942.0, 3952.0, 'escavacao',    'Canal Irrigação',     350.00),
(@uid, @esc002, @op2, '2026-03-04', 2014.0, 2022.0, 'carga',        'Porto Industrial',    280.00),
(@uid, @tra001, @op3, '2026-03-05', 6688.0, 6700.0, 'terraplanagem','Distrito Industrial',  420.00),
(@uid, @tra002, @op4, '2026-03-06', 8990.0, 9000.0, 'terraplanagem','BR-282 Alargamento',   400.00),
(@uid, @mot001, @op5, '2026-03-07', 1728.0, 1738.0, 'terraplanagem','Distrito Industrial',  360.00),
(@uid, @esc001, @op1, '2026-03-10', 3952.0, 3962.0, 'demolição',    'Demolição Galpão B',  400.00),
(@uid, @esc002, @op2, '2026-03-12', 2022.0, 2032.0, 'escavacao',    'Canal Irrigação',     320.00),
(@uid, @tra001, @op3, '2026-03-14', 6700.0, 6712.0, 'compactacao',  'Distrito Industrial',  380.00),
(@uid, @tra002, @op4, '2026-03-17', 9000.0, 9010.0, 'terraplanagem','BR-282 Alargamento',   400.00),
(@uid, @mot001, @op5, '2026-03-18', 1738.0, 1748.0, 'outros',       'Acesso Fábrica',       300.00),
-- Abril
(@uid, @esc001, @op1, '2026-04-01', 3962.0, 3972.0, 'escavacao',    'Barragem Rio Verde',  350.00),
(@uid, @esc002, @op2, '2026-04-02', 2032.0, 2042.0, 'escavacao',    'Barragem Rio Verde',  320.00),
(@uid, @tra001, @op3, '2026-04-03', 6712.0, 6724.0, 'terraplanagem','Parque Industrial',    420.00),
(@uid, @tra002, @op4, '2026-04-04', 9010.0, 9022.0, 'terraplanagem','Parque Industrial',    400.00),
(@uid, @mot001, @op5, '2026-04-07', 1748.0, 1758.0, 'terraplanagem','Parque Industrial',    360.00),
(@uid, @esc001, @op2, '2026-04-08', 3972.0, 3982.0, 'carga',        'Barragem Rio Verde',  300.00),
(@uid, @esc002, @op1, '2026-04-09', 2042.0, 2052.0, 'escavacao',    'Fundação Hangar',     320.00),
(@uid, @tra001, @op4, '2026-04-10', 6724.0, 6736.0, 'compactacao',  'Parque Industrial',    380.00),
(@uid, @tra002, @op3, '2026-04-14', 9022.0, 9034.0, 'terraplanagem','Loteamento Oeste',     400.00),
(@uid, @mot001, @op5, '2026-04-15', 1758.0, 1768.0, 'outros',       'Acesso Hangar',        300.00);

-- ─── ABASTECIMENTOS ──────────────────────────────────────────
INSERT INTO abastecimentos (usuario_id, maquina_id, data, horimetro, litros, valor_litro, fornecedor) VALUES
(@uid, @esc001, '2026-01-05', 3910.0, 180.0, 5.990, 'Posto Ipiranga'),
(@uid, @esc002, '2026-01-08', 1990.0, 160.0, 5.990, 'Posto Shell'),
(@uid, @tra001, '2026-01-10', 6660.0, 220.0, 5.890, 'Posto BR'),
(@uid, @tra002, '2026-01-12', 8960.0, 200.0, 5.890, 'Posto BR'),
(@uid, @mot001, '2026-01-15', 1710.0, 140.0, 5.990, 'Posto Ipiranga'),
(@uid, @esc001, '2026-02-05', 3930.0, 175.0, 6.090, 'Posto Ipiranga'),
(@uid, @esc002, '2026-02-08', 2005.0, 155.0, 6.090, 'Posto Shell'),
(@uid, @tra001, '2026-02-12', 6680.0, 210.0, 5.990, 'Posto BR'),
(@uid, @tra002, '2026-02-15', 8985.0, 195.0, 5.990, 'Posto BR'),
(@uid, @mot001, '2026-02-18', 1720.0, 135.0, 6.090, 'Posto Ipiranga'),
(@uid, @esc001, '2026-03-06', 3950.0, 180.0, 6.190, 'Posto Ipiranga'),
(@uid, @esc002, '2026-03-08', 2025.0, 160.0, 6.190, 'Posto Shell'),
(@uid, @tra001, '2026-03-10', 6695.0, 225.0, 6.090, 'Posto BR'),
(@uid, @tra002, '2026-03-12', 9000.0, 205.0, 6.090, 'Posto BR'),
(@uid, @mot001, '2026-03-15', 1740.0, 140.0, 6.190, 'Posto Ipiranga'),
(@uid, @esc001, '2026-04-05', 3970.0, 175.0, 6.290, 'Posto Ipiranga'),
(@uid, @esc002, '2026-04-06', 2045.0, 158.0, 6.290, 'Posto Shell'),
(@uid, @tra001, '2026-04-08', 6725.0, 220.0, 6.190, 'Posto BR'),
(@uid, @tra002, '2026-04-10', 9025.0, 200.0, 6.190, 'Posto BR'),
(@uid, @mot001, '2026-04-12', 1760.0, 138.0, 6.290, 'Posto Ipiranga');

-- ─── MANUTENÇÕES ─────────────────────────────────────────────
INSERT INTO manutencoes (usuario_id, maquina_id, data, horimetro, tipo, descricao, custo, responsavel, proxima_manut_horas, status) VALUES
(@uid, @esc001, '2026-01-15', 3920.0, 'troca_oleo',  'Troca de óleo motor e filtros',                        850.00,  'Oficina Komatsu',  4170.0, 'concluida'),
(@uid, @esc002, '2026-01-20', 2000.0, 'preventiva',  'Revisão 2000h — filtros, correntes e lubrificação',   1200.00,  'Oficina CAT',      2250.0, 'concluida'),
(@uid, @tra001, '2026-02-10', 6670.0, 'corretiva',   'Substituição de sapata da esteira lado direito',       3800.00,  'Oficina CAT',      6920.0, 'concluida'),
(@uid, @tra002, '2026-02-20', 8970.0, 'troca_oleo',  'Troca de óleo transmissão e filtros hidráulicos',      950.00,  'Oficina Komatsu',  9220.0, 'concluida'),
(@uid, @mot001, '2026-03-10', 1730.0, 'preventiva',  'Revisão geral — lâmina, sistema hidráulico',          1500.00,  'Oficina CAT',      1980.0, 'concluida'),
(@uid, @esc001, '2026-04-02', 3965.0, 'troca_oleo',  'Troca de óleo e filtro do motor',                      780.00,  'Oficina Komatsu',  4215.0, 'concluida');

-- ─── CONFIRMA ────────────────────────────────────────────────
SELECT
  (SELECT COUNT(*) FROM maquinas    WHERE usuario_id=@uid) AS maquinas,
  (SELECT COUNT(*) FROM operadores  WHERE usuario_id=@uid) AS operadores,
  (SELECT COUNT(*) FROM lancamentos WHERE usuario_id=@uid) AS lancamentos,
  (SELECT COUNT(*) FROM abastecimentos WHERE usuario_id=@uid) AS abastecimentos,
  (SELECT COUNT(*) FROM manutencoes WHERE usuario_id=@uid) AS manutencoes,
  (SELECT COUNT(*) FROM tabela_precos  WHERE usuario_id=@uid) AS precos;
  
  
  SELECT *FROM manutencoes;
