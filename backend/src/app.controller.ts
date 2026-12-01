import { Controller, Get } from '@nestjs/common';
import { Publico } from './auth/publico.decorator';
import { BancoService } from './banco/banco.service';

// Rotas de saúde: confirmam que a API está no ar.
@Controller()
export class AppController {
  constructor(private readonly banco: BancoService) {}

  @Publico()
  @Get()
  status() {
    return { status: 'ok' };
  }

  // Monitor (UptimeRobot) e pré-aquecimento pelo front: acorda a função e o banco sem ler dado nenhum.
  @Publico()
  @Get('health')
  async health() {
    const inicio = performance.now();
    await this.banco.consultar('SELECT 1');
    return { ok: true, ms: Math.round(performance.now() - inicio) };
  }
}
