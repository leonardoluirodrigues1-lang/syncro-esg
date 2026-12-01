-- =====================================================================
-- Rodada A (dez/2026): colunas novas para um banco que já existe.
-- Aplicar UMA vez (o schema.sql já traz estas colunas para bancos novos).
-- Só acrescenta colunas e acerta a conta demo: não apaga nada.
-- =====================================================================

-- A1. Onboarding: quando o relatório foi aberto pela primeira vez (passo 4 dos "Primeiros passos").
ALTER TABLE empresa ADD COLUMN relatorio_visto_em TIMESTAMP(6) NULL;
-- A demo já tem tudo feito: não mostra o cartão.
UPDATE empresa SET relatorio_visto_em = CURRENT_TIMESTAMP(6) WHERE cnpj = '12345678000190';

-- A3. Usuários e papéis: quem recebe senha provisória precisa trocá-la no primeiro acesso.
ALTER TABLE usuario ADD COLUMN trocar_senha BOOLEAN NOT NULL DEFAULT FALSE;
-- Até aqui cada empresa tinha um único usuário, o que fez o cadastro (inclusive a demo): ele vira gestor.
UPDATE usuario SET papel = 'gestor';

-- A4. LGPD: data em que o usuário aceitou a Política de privacidade no cadastro.
-- Fica NULL para quem se cadastrou antes da política existir.
ALTER TABLE usuario ADD COLUMN privacidade_aceita_em TIMESTAMP(6) NULL;
