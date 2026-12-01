import { SetMetadata } from '@nestjs/common';

// Papéis da coluna usuario.papel.
//   visualizador: só leitura (painel, metas, relatório)
//   responsavel_esg: tudo de ações e metas
//   gestor: tudo, inclusive dados da empresa e usuários
export type Papel = 'gestor' | 'responsavel_esg' | 'visualizador';
export const PAPEIS_VALIDOS: Papel[] = ['gestor', 'responsavel_esg', 'visualizador'];

export const PAPEIS = 'papeis';
// Rota só para estes papéis; sem o decorator, qualquer usuário logado da empresa passa.
export const Papeis = (...papeis: Papel[]) => SetMetadata(PAPEIS, papeis);

export const SENHA_PROVISORIA = 'liberadaComSenhaProvisoria';
// Rotas que funcionam antes de trocar a senha provisória (ver o perfil e trocar a senha).
export const LiberadaComSenhaProvisoria = () => SetMetadata(SENHA_PROVISORIA, true);
