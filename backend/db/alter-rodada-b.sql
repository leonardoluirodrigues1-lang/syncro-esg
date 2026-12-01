-- =====================================================================
-- Rodada B (dez/2026): tabela e coluna novas para um banco que já existe.
-- Aplicar UMA vez (o schema.sql já traz estas mudanças para bancos novos).
-- Só cria e acrescenta: não apaga nem altera dado nenhum.
-- =====================================================================

-- B1. Link público do relatório: um token aleatório por empresa e trimestre. Apagar a linha desativa o link.
CREATE TABLE relatorio_link (
    token       CHAR(43)     NOT NULL PRIMARY KEY,  -- 32 bytes aleatórios em base64url
    empresa_id  CHAR(36)     NOT NULL,
    periodo_id  CHAR(36)     NOT NULL,
    criado_em   TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_link_empresa FOREIGN KEY (empresa_id) REFERENCES empresa(id) ON DELETE CASCADE,
    CONSTRAINT fk_link_periodo FOREIGN KEY (periodo_id) REFERENCES periodo(id) ON DELETE CASCADE,
    CONSTRAINT uq_link UNIQUE (empresa_id, periodo_id)
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_bin;

-- B2. Evidência mínima: link https opcional no lançamento (Drive, foto, nota fiscal).
ALTER TABLE acao_esg ADD COLUMN evidencia_url VARCHAR(500) NULL;
