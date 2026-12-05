import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import Barra from '../components/Barra';
import CabecalhoPagina from '../components/CabecalhoPagina';
import Folhas from '../components/Folhas';
import Vazio from '../components/Vazio';
import {
  calcularDiagnostico,
  DADOS_VAZIOS,
  EXEMPLO_PADARIA,
  type DadosDiagnostico,
} from '../diagnostico/calculoDiagnostico';
import { formatarValor, PILARES } from '../formatos';

type Pratica = { campo: keyof DadosDiagnostico; pergunta: string; ajuda: string };

// Perguntas sim/não de cada pilar, na ordem dos pesos do cálculo.
const PERGUNTAS: { pilar: 'E' | 'S' | 'G'; praticas: Pratica[] }[] = [
  {
    pilar: 'E',
    praticas: [
      { campo: 'temColetaSeletiva', pergunta: 'Separa o lixo reciclável?', ajuda: 'Papelão, plástico e lata em lixeiras separadas.' },
      { campo: 'usaEnergiaRenovavel', pergunta: 'Usa energia limpa?', ajuda: 'Placa solar própria ou energia comprada de fonte renovável.' },
      { campo: 'medeConsumoMensal', pergunta: 'Anota o consumo de energia todo mês?', ajuda: 'Olha os kWh da conta de luz e compara com o mês anterior.' },
    ],
  },
  {
    pilar: 'S',
    praticas: [
      { campo: 'temTreinamentoEquipe', pergunta: 'Treina a equipe?', ajuda: 'Curso, palestra ou treino de higiene e segurança no ano.' },
      { campo: 'temAcaoComunidade', pergunta: 'Faz alguma ação no bairro?', ajuda: 'Doação, apoio a escola, evento ou projeto local.' },
      { campo: 'temBeneficiosBemEstar', pergunta: 'Oferece benefícios de bem-estar?', ajuda: 'Vale-refeição, plano de saúde, folga no aniversário...' },
    ],
  },
  {
    pilar: 'G',
    praticas: [
      { campo: 'temPoliticaEtica', pergunta: 'Tem regras de ética por escrito?', ajuda: 'O que pode e o que não pode, para equipe e fornecedores.' },
      { campo: 'temResponsavelEsg', pergunta: 'Alguém cuida do ESG?', ajuda: 'Uma pessoa responsável por acompanhar as metas.' },
      { campo: 'publicaRelatorioAnual', pergunta: 'Mostra os resultados uma vez por ano?', ajuda: 'Relatório para clientes, banco ou fornecedores.' },
    ],
  },
];

const reais = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

// Número que desliza até o novo valor em 0,4 s (sem animação para quem pediu menos movimento no sistema).
function NumeroSuave({ valor, formatar }: { valor: number; formatar: (n: number) => string }) {
  const [mostrado, setMostrado] = useState(valor);
  const atual = useRef(valor);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      atual.current = valor;
      setMostrado(valor);
      return;
    }
    const inicio = atual.current;
    const t0 = performance.now();
    let quadro = 0;
    const passo = (agora: number) => {
      const fracao = Math.min(1, (agora - t0) / 400);
      atual.current = inicio + (valor - inicio) * fracao;
      setMostrado(atual.current);
      if (fracao < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [valor]);
  return <>{formatar(mostrado)}</>;
}

const inteiro = (n: number) => String(Math.round(n));

export default function Diagnostico() {
  const [dados, setDados] = useState<DadosDiagnostico>(EXEMPLO_PADARIA);
  const r = calcularDiagnostico(dados); // recalcula a cada alteração: não há botão "calcular"

  function alterar<C extends keyof DadosDiagnostico>(campo: C, valor: DadosDiagnostico[C]) {
    setDados((d) => ({ ...d, [campo]: valor }));
  }

  // Campo vazio vira NaN e aparece vazio; o cálculo trata NaN como o mínimo.
  const numero = (campo: 'energiaKwhMes' | 'funcionarios' | 'tarifaKwh') => ({
    value: Number.isNaN(dados[campo]) ? '' : dados[campo],
    onChange: (e: ChangeEvent<HTMLInputElement>) => alterar(campo, e.target.valueAsNumber),
  });

  const pilares = [
    { ...PILARES.E, score: r.scores.ambiental },
    { ...PILARES.S, score: r.scores.social },
    { ...PILARES.G, score: r.scores.governanca },
  ];

  return (
    <>
      <CabecalhoPagina
        titulo="Diagnóstico Rápido"
        descricao="Responda em 2 minutos e veja na hora as notas E, S e G, o CO₂ da sua energia e por onde começar."
      >
        <button type="button" className="botao botao-secundario" onClick={() => setDados(DADOS_VAZIOS)}>
          Limpar
        </button>
      </CabecalhoPagina>

      <div className="grade-duas-colunas grade-diagnostico">
        <form className="cartao formulario" onSubmit={(e) => e.preventDefault()} aria-label="Dados da empresa">
          <div className="linha-campos">
            <label>
              Energia elétrica por mês (kWh)
              <input type="number" min={0} step={10} inputMode="decimal" {...numero('energiaKwhMes')} />
              <span className="dica-campo">Está na conta de luz, em "consumo".</span>
            </label>
            <label>
              Funcionários
              <input type="number" min={1} step={1} inputMode="numeric" {...numero('funcionarios')} />
              <span className="dica-campo">Contando o dono.</span>
            </label>
          </div>
          <label>
            Preço do kWh (R$)
            <input type="number" min={0} step={0.01} inputMode="decimal" {...numero('tarifaKwh')} />
            <span className="dica-campo">Valor da conta dividido pelos kWh. Se não souber, deixe R$ 0,80.</span>
          </label>

          {PERGUNTAS.map(({ pilar, praticas }) => (
            <fieldset key={pilar}>
              <legend style={{ color: PILARES[pilar].texto }}>{PILARES[pilar].nome}</legend>
              {praticas.map((p) => (
                <label key={p.campo} className="campo-aceite">
                  <input
                    type="checkbox"
                    checked={dados[p.campo] as boolean}
                    onChange={(e) => alterar(p.campo, e.target.checked)}
                  />
                  <span>
                    {p.pergunta}
                    <span className="dica-campo bloco">{p.ajuda}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          ))}
        </form>

        <section className="coluna" aria-label="Resultado do diagnóstico">
          <div className="grade-scores grade-scores-compacta">
            <div className="cartao cartao-score-geral">
              <Folhas lugar="score" tom="claro" />
              <span className="rotulo">Score ESG geral</span>
              <strong className="score-grande">
                <NumeroSuave valor={r.scores.geral} formatar={inteiro} />
              </strong>
            </div>
            {pilares.map((p) => (
              <div className="cartao" key={p.nome}>
                <span className="rotulo" style={{ color: p.texto }}>
                  {p.nome}
                </span>
                <strong className="score-medio">
                  <NumeroSuave valor={p.score} formatar={inteiro} />
                </strong>
                <Barra fracao={p.score / 100} cor={p.cor} />
              </div>
            ))}
          </div>

          <div className="cartao">
            <h2>
              CO<sub>2</sub> da energia
            </h2>
            <p className="numeros-lado-a-lado">
              <span>
                <strong className="score-medio">
                  <NumeroSuave valor={r.co2KgMes} formatar={(n) => formatarValor(n, 'kg')} />
                </strong>{' '}
                kg/mês
              </span>
              <span>
                <strong className="score-medio">
                  <NumeroSuave valor={r.co2KgAno / 1000} formatar={(n) => formatarValor(n, 'tCO₂e')} />
                </strong>{' '}
                t/ano
              </span>
            </p>
            <p className="texto-suave">
              {formatarValor(r.energiaPorFuncionario, 'kWh')} kWh por funcionário por mês.
            </p>
          </div>

          <div className="cartao simulador">
            <h2>E se…?</h2>
            <label>
              Reduzir a energia em {dados.reducaoEnergiaPercent}%
              <input
                type="range"
                min={0}
                max={50}
                step={5}
                value={dados.reducaoEnergiaPercent}
                aria-valuetext={`${dados.reducaoEnergiaPercent}% de redução`}
                onChange={(e) => alterar('reducaoEnergiaPercent', Number(e.target.value))}
              />
            </label>
            <div className="numeros-lado-a-lado">
              <span>
                <span className="rotulo">CO₂ evitado por ano</span>
                <strong className="score-medio">
                  <NumeroSuave valor={r.co2EvitadoKgAno} formatar={(n) => formatarValor(n, 'kg')} />
                </strong>{' '}
                kg
              </span>
              <span>
                <span className="rotulo">Economia por ano</span>
                <strong className="score-medio">
                  <NumeroSuave valor={r.economiaReaisAno} formatar={reais} />
                </strong>
              </span>
              <span>
                <span className="rotulo" style={{ color: PILARES.E.texto }}>
                  Ambiental
                </span>
                <strong className="score-medio">
                  <NumeroSuave valor={r.scores.ambiental} formatar={inteiro} />
                </strong>
              </span>
            </div>
            <p className="texto-suave">Planejar reduzir pelo menos 10% já soma 25 pontos no Ambiental.</p>
          </div>

          <div className="cartao">
            <h2>Por onde começar</h2>
            {r.recomendacoes.length === 0 && <Vazio>Nenhuma recomendação: todas as práticas estão em dia.</Vazio>}
            <ul className="lista-recomendacoes">
              {r.recomendacoes.map((rec) => (
                <li key={rec.titulo}>
                  <strong>
                    <span className="ponto-pilar" style={{ background: PILARES[rec.pilar].cor }} aria-hidden="true" />
                    {rec.titulo}
                  </strong>
                  <span className="visualmente-oculto"> (pilar {PILARES[rec.pilar].nome})</span>
                  <p className="texto-suave">{rec.porque}</p>
                  {rec.metaSugerida && (
                    <p className="dica-campo">
                      Meta sugerida: {rec.metaSugerida.titulo} ({formatarValor(rec.metaSugerida.valorBase)} →{' '}
                      {formatarValor(rec.metaSugerida.valorAlvo)} {rec.metaSugerida.unidade})
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      <p className="texto-suave rodape-diagnostico">
        Estimativa baseada no fator médio de emissão do SIN (MCTI). Diagnóstico preliminar, não substitui inventário oficial.
      </p>
    </>
  );
}
