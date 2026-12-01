import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

const JANELA_MS = 60_000;
const MAX_FALHAS = 10;
export const MENSAGEM_LIMITE = 'Muitas tentativas. Aguarde um minuto e tente de novo.';

// Limite de tentativas de login: só as que FALHAM contam (10 por minuto por IP + e-mail).
// Login certo não consome nada, então a turma da feira pode entrar na demo pelo mesmo Wi-Fi.
// shortcut: contagem na memória de cada instância da função; com muitas instâncias o limite real fica maior. Se virar problema, guardar no banco ou num Redis.
@Injectable()
export class LimiteLogin {
  private falhas = new Map<string, number[]>();

  // 429 se a chave já teve 10 falhas no último minuto.
  verificar(chave: string, agora = Date.now()) {
    if (this.recentes(chave, agora).length >= MAX_FALHAS) {
      throw new HttpException(MENSAGEM_LIMITE, HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  registrarFalha(chave: string, agora = Date.now()) {
    // Muitas chaves (ex.: e-mails inventados): descarta as que já saíram da janela.
    if (this.falhas.size > 1000) for (const c of [...this.falhas.keys()]) this.recentes(c, agora);
    this.falhas.set(chave, [...this.recentes(chave, agora), agora]);
  }

  private recentes(chave: string, agora: number) {
    const lista = (this.falhas.get(chave) ?? []).filter((t) => agora - t < JANELA_MS);
    if (lista.length) this.falhas.set(chave, lista);
    else this.falhas.delete(chave);
    return lista;
  }
}

// Na Vercel o IP do cliente vem no x-forwarded-for (a própria Vercel preenche, o cliente não consegue forjar).
export function chaveDoLogin(requisicao: { headers: Record<string, unknown>; ip?: string }, email: string) {
  const ip = String(requisicao.headers['x-forwarded-for'] ?? requisicao.ip).split(',')[0].trim();
  return `${ip}|${email.trim().toLowerCase()}`;
}
