// Cria a empresa de demonstração "Padaria Estrela" com 3 trimestres de dados:
// os dois anteriores e o atual, calculados a partir da data de hoje.
// Login: demo@syncro.com / demo1234
// Rodar de novo apaga a demo anterior e recria.
//
// Objetivo: o painel ficar igual em qualquer data em que o seed rodar:
//   - 2 metas "No prazo", 1 "Atenção" e 1 "Em risco" no trimestre atual;
//   - no trimestre anterior (encerrado), 1 meta "Atingida" e 3 "Não atingida";
//   - score geral subindo nos três trimestres.
// Como o status depende de quanto do trimestre já passou (ritmo_esperado da
// view vw_meta_status), os valores do trimestre atual são calculados a partir
// dessa fração. Os valores ficam fixos depois do seed, e o tempo continua passando:
// por isso, informe a data em que a demo vai ser mostrada (deve estar no trimestre atual):
//   npm run db:seed -- 2026-12-09
// Sem data, os status valem para hoje. "Atenção" aguenta ~2 dias antes e ~12 dias depois da data.
//
// Limite matemático: "Em risco" exige estar mais de 25 pontos atrás do ritmo,
// o que só é possível depois de ~25% do trimestre (por volta do dia 23).
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import mysql from 'mysql2/promise';

// Data da apresentação (opcional), no formato AAAA-MM-DD.
const dataDaDemo = process.argv[2];
if (dataDaDemo && !/^\d{4}-\d{2}-\d{2}$/.test(dataDaDemo)) {
  console.error('Data inválida. Use AAAA-MM-DD, ex.: npm run db:seed -- 2026-12-09');
  process.exit(1);
}

const CNPJ_DEMO = '12345678000190';
const EMAIL_DEMO = 'demo@syncro.com';

// Metas: [base, alvo] em cada trimestre (do mais antigo ao atual).
// As faixas não se sobrepõem, então o valor medido melhora a cada trimestre.
const METAS = {
  'ENE-01': [[4900, 4600], [4600, 4350], [4350, 4000]], // kWh, reduzir
  'AGU-01': [[42, 38], [38, 35], [35, 30]], // m³, reduzir
  'SOC-02': [[20, 25], [25, 30], [30, 40]], // %, aumentar
  'GOV-02': [[30, 40], [40, 55], [55, 80]], // %, aumentar
};

// Status que cada meta deve mostrar no trimestre atual.
const STATUS_NO_TRIMESTRE_ATUAL = {
  'ENE-01': 'no_prazo',
  'GOV-02': 'no_prazo',
  'AGU-01': 'atencao',
  'SOC-02': 'em_risco',
};

// Nos trimestres anteriores, cada meta avançou só uma fração do que avança no atual.
const FRACAO_DO_PROGRESSO = [0.3, 0.6, 1];

// Trimestres encerrados mostram status final (Atingida = 100% de progresso, ou Não atingida).
// No trimestre anterior ao atual (3º tri 2026, rodando no 4º), esta meta fecha no alvo: Atingida.
// As demais ficam abaixo de 100%: Não atingida.
const ATINGIDA_NO_TRIMESTRE_ANTERIOR = 'ENE-01';

// Outras leituras mensais (sem meta). null = a empresa ainda não media.
const MENSAIS = {
  'RES-01': [null, 480, 450], // kg
  'RES-02': [30, 38, 45], // %
  'SOC-03': [12, 10, 8], // %
};

// Lançamentos pontuais: [valores por trimestre, descrição]. null = não houve.
const PONTUAIS = {
  'SOC-01': [[null, 6, 8], 'Treinamento de boas práticas de manipulação de alimentos'],
  'SOC-04': [[1, 2, 2], 'Doação de pães para a ONG do bairro'],
  'GOV-01': [[null, null, 2], 'Política publicada no mural e enviada à equipe'],
};
// Os null acima deixam a cobertura menor nos trimestres antigos
// (E 2/3, S 1/2, G 1/2 -> E 1, S 1, G 1/2 -> tudo coberto), o que também faz o score subir.

// Progresso que produz cada status, dado o ritmo esperado (fração do trimestre decorrida).
// Na view: desvio = progresso - ritmo; >= -0,10 no prazo; >= -0,25 atenção; abaixo, em risco.
function progressoPara(status, ritmo) {
  if (status === 'no_prazo') return Math.min(1, ritmo + 0.05); // 5 pontos à frente do ritmo
  if (status === 'atencao') return Math.max(0, ritmo - 0.12); // 12 pontos atrás
  return Math.max(0, ritmo - 0.4); // em risco: 40 pontos atrás
}

function dataISO(ano, mes, dia) {
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

// Os 3 trimestres: dois anteriores e o atual.
function calcularTrimestres(hoje) {
  const [anoHoje, mesHoje] = hoje.split('-').map(Number);
  const atual = anoHoje * 4 + Math.floor((mesHoje - 1) / 3); // trimestres contados desde o ano 0
  return [atual - 2, atual - 1, atual].map((n) => {
    const ano = Math.floor(n / 4);
    const trimestre = (n % 4) + 1;
    const primeiroMes = (trimestre - 1) * 3 + 1;
    const ultimoDia = new Date(Date.UTC(ano, primeiroMes + 2, 0)).getUTCDate();
    return {
      ano,
      trimestre,
      primeiroMes,
      inicio: dataISO(ano, primeiroMes, 1),
      fim: dataISO(ano, primeiroMes + 2, ultimoDia),
    };
  });
}

const local = ['localhost', '127.0.0.1'].includes(new URL(process.env.DATABASE_URL).hostname);
const cliente = await mysql.createConnection({
  uri: process.env.DATABASE_URL,
  ssl: local ? undefined : { minVersion: 'TLSv1.2', rejectUnauthorized: true }, // o TiDB exige
  decimalNumbers: true, // DECIMAL chega como número
  dateStrings: true, // DATE chega como 'AAAA-MM-DD'
});
// Divisões com a mesma precisão usada pela API (ver BancoService).
await cliente.query('SET SESSION div_precision_increment = 30');

try {
  await cliente.beginTransaction();

  // Usa a mesma data que a view vw_meta_status usa (hoje em São Paulo, UTC-3).
  const [[{ hoje }]] = await cliente.query(
    "SELECT DATE(CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '-03:00')) AS hoje",
  );

  // acao_esg -> periodo é RESTRICT, então os lançamentos saem antes da empresa.
  await cliente.query(
    'DELETE FROM acao_esg WHERE empresa_id IN (SELECT id FROM empresa WHERE cnpj = ?)',
    [CNPJ_DEMO],
  );
  await cliente.query('DELETE FROM empresa WHERE cnpj = ?', [CNPJ_DEMO]);
  await cliente.query('DELETE FROM usuario WHERE email = ?', [EMAIL_DEMO]);

  const empresaId = randomUUID();
  await cliente.query(
    `INSERT INTO empresa (id, nome, cnpj, setor, porte, relatorio_visto_em)
     VALUES (?, 'Padaria Estrela', ?, 'Alimentação', 'micro', CURRENT_TIMESTAMP(6))`,
    [empresaId, CNPJ_DEMO],
  );

  const usuarioId = randomUUID();
  await cliente.query(
    `INSERT INTO usuario (id, empresa_id, nome, email, senha_hash, papel, trocar_senha)
     VALUES (?, ?, 'Responsável Demo', ?, ?, 'gestor', FALSE)`,
    [usuarioId, empresaId, EMAIL_DEMO, await bcrypt.hash('demo1234', 10)],
  );

  const [indicadores] = await cliente.query('SELECT id, codigo FROM indicador');
  const idDoIndicador = Object.fromEntries(indicadores.map((i) => [i.codigo, i.id]));

  async function lancar(periodoId, codigo, valor, data, descricao = null) {
    await cliente.query(
      `INSERT INTO acao_esg (id, empresa_id, periodo_id, usuario_id, indicador_id, valor, data_referencia, descricao)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [randomUUID(), empresaId, periodoId, usuarioId, idDoIndicador[codigo], valor, data, descricao],
    );
  }

  const trimestres = calcularTrimestres(hoje);

  // Fração do trimestre atual decorrida na data da demo: a mesma conta do ritmo_esperado da view
  // (com a data de São Paulo, como a view; CURRENT_DATE do TiDB é em UTC).
  const atual = trimestres[2];
  const dataDoStatus = dataDaDemo ?? hoje;
  if (dataDoStatus < atual.inicio || dataDoStatus > atual.fim) {
    throw new Error(`A data da demo (${dataDoStatus}) precisa estar no trimestre atual (${atual.inicio} a ${atual.fim}).`);
  }
  const [[{ ritmo }]] = await cliente.query(
    'SELECT LEAST(GREATEST(DATEDIFF(?, ?) / DATEDIFF(?, ?), 0), 1) AS ritmo',
    [dataDoStatus, atual.inicio, atual.fim, atual.inicio],
  );

  for (const [indice, t] of trimestres.entries()) {
    const periodoId = randomUUID();
    await cliente.query(
      `INSERT INTO periodo (id, empresa_id, tipo, ano, trimestre, data_inicio, data_fim)
       VALUES (?, ?, 'trimestre', ?, ?, ?, ?)`,
      [periodoId, empresaId, t.ano, t.trimestre, t.inicio, t.fim],
    );

    // Valor mensal de cada indicador neste trimestre.
    const valores = {};
    for (const [codigo, faixas] of Object.entries(METAS)) {
      const [base, alvo] = faixas[indice];
      const progresso =
        indice === 1 && codigo === ATINGIDA_NO_TRIMESTRE_ANTERIOR
          ? 1
          : progressoPara(STATUS_NO_TRIMESTRE_ATUAL[codigo], ritmo) * FRACAO_DO_PROGRESSO[indice];
      valores[codigo] = Math.round((base + progresso * (alvo - base)) * 100) / 100;

      await cliente.query(
        `INSERT INTO meta_esg (id, empresa_id, periodo_id, indicador_id, valor_base, valor_alvo)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [randomUUID(), empresaId, periodoId, idDoIndicador[codigo], base, alvo],
      );
    }
    for (const [codigo, porTrimestre] of Object.entries(MENSAIS)) {
      if (porTrimestre[indice] !== null) valores[codigo] = porTrimestre[indice];
    }

    // Uma leitura no dia 1 de cada mês; no trimestre atual, só dos meses que já começaram.
    // Os indicadores mensais usam média, então o valor do trimestre é o próprio valor mensal.
    for (let mes = t.primeiroMes; mes < t.primeiroMes + 3; mes++) {
      const data = dataISO(t.ano, mes, 1);
      if (data > hoje) continue;
      for (const [codigo, valor] of Object.entries(valores)) {
        await lancar(periodoId, codigo, valor, data);
      }
    }

    // Lançamentos pontuais no dia 12 do primeiro mês (ou hoje, se ainda não chegou).
    const dataPlanejada = dataISO(t.ano, t.primeiroMes, 12);
    const dataPontual = dataPlanejada > hoje ? hoje : dataPlanejada;
    for (const [codigo, [porTrimestre, descricao]] of Object.entries(PONTUAIS)) {
      if (porTrimestre[indice] !== null) {
        await lancar(periodoId, codigo, porTrimestre[indice], dataPontual, descricao);
      }
    }
  }

  await cliente.commit();

  // Conferência: lê o resultado direto das views.
  const [metas] = await cliente.query(
    `SELECT m.codigo, ROUND(m.progresso, 2) AS progresso, m.status
     FROM vw_meta_status m JOIN periodo p ON p.id = m.periodo_id
     WHERE m.empresa_id = ? AND p.data_inicio = ? ORDER BY m.codigo`,
    [empresaId, atual.inicio],
  );
  const [scores] = await cliente.query(
    `SELECT CONCAT(p.trimestre, 'º tri ', p.ano) AS nome,
            GROUP_CONCAT(CONCAT(s.pilar, '=', s.score) ORDER BY FIELD(s.pilar, 'E', 'S', 'G') SEPARATOR ' ') AS pilares
     FROM vw_score_pilar s JOIN periodo p ON p.id = s.periodo_id
     WHERE s.empresa_id = ? GROUP BY p.id, p.trimestre, p.ano, p.data_inicio ORDER BY p.data_inicio`,
    [empresaId],
  );

  // Status na data da demo: mesma regra da view, com o ritmo daquele dia.
  const statusNaData = (progresso) =>
    progresso - ritmo >= -0.1 ? 'no_prazo' : progresso - ritmo >= -0.25 ? 'atencao' : 'em_risco';
  console.log(`Demo criada: Padaria Estrela. Hoje ${hoje}; status calculados para ${dataDoStatus} (${Math.round(ritmo * 100)}% do trimestre).`);
  console.log('Metas hoje:', metas.map((m) => `${m.codigo} ${m.status}`).join(', '));
  console.log(`Metas em ${dataDoStatus}:`, metas.map((m) => `${m.codigo} ${statusNaData(m.progresso)}`).join(', '));
  console.log('Scores por pilar:', scores.map((s) => `${s.nome}: ${s.pilares}`).join(' | '));
  console.log(`Login: ${EMAIL_DEMO} / demo1234`);
} catch (erro) {
  await cliente.rollback();
  console.error('Erro ao criar a demo:', erro.message);
  process.exitCode = 1;
} finally {
  await cliente.end();
}
