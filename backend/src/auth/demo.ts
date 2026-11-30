import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { BancoService } from '../banco/banco.service';
import { EMAIL_DEMO } from './auth.service';

// Proteções da conta de demonstração (o login dela está impresso no banner da feira).
// Mesmo critério da troca de e-mail e senha: o e-mail do usuário do token.

async function ehDemo(banco: BancoService, usuarioId: string) {
  const [usuario] = await banco.consultar<{ email: string }>('SELECT email FROM usuario WHERE id = ?', [usuarioId]);
  return usuario?.email === EMAIL_DEMO;
}

// 403 para o que a demo não pode fazer, ex.: recusarNaDemo(banco, id, 'excluir metas').
export async function recusarNaDemo(banco: BancoService, usuarioId: string, acao: string) {
  if (await ehDemo(banco, usuarioId)) {
    throw new ForbiddenException(`A conta de demonstração não permite ${acao}.`);
  }
}

// Na demo, criar e editar continua liberado, mas sem valores absurdos que estraguem a apresentação:
// nada negativo e nada acima de 10x o maior valor já lançado para o indicador nessa empresa.
export async function validarValoresNaDemo(
  banco: BancoService,
  usuario: { usuarioId: string; empresaId: string },
  indicadorId: number,
  valores: number[],
) {
  if (!(await ehDemo(banco, usuario.usuarioId))) return;
  if (valores.some((v) => v < 0)) {
    throw new BadRequestException('Na conta de demonstração, os valores não podem ser negativos.');
  }
  const [{ maior }] = await banco.consultar<{ maior: number | null }>(
    'SELECT MAX(valor) AS maior FROM acao_esg WHERE empresa_id = ? AND indicador_id = ?',
    [usuario.empresaId, indicadorId],
  );
  // Sem lançamento anterior não há referência: só a regra de negativo vale.
  if (maior !== null && valores.some((v) => v > maior * 10)) {
    const limite = (maior * 10).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
    throw new BadRequestException(
      `Na conta de demonstração, o valor pode ir até ${limite} (10 vezes o maior valor já lançado para este indicador).`,
    );
  }
}
