import { useRef } from 'react';
import { formatarValor } from '../formatos';
import { alvoComMelhoria, alvoDoControle, controleDoAlvo, erroDoAlvo, limiteDoControle, passoDaUnidade } from '../metas/previaMeta';
import type { Indicador } from '../tipos';

const ATALHOS = [0.05, 0.1, 0.2];

// Valor alvo da meta (Nova meta e Editar): atalhos de 5/10/20% sobre a base, controle deslizante e campo.
// O campo de texto é a fonte da verdade, como no resto do formulário: o controle e os atalhos só escrevem nele.
// Sem indicador escolhido ou com base 0 não existe "10% a menos": fica só o campo.
export default function EditorAlvo(props: {
  base: string;
  alvo: string;
  indicador: Indicador | undefined;
  aoMudar: (alvo: string) => void;
}) {
  const { base, alvo, indicador, aoMudar } = props;
  const campo = useRef<HTMLInputElement>(null);
  const unidade = indicador?.unidade ?? '';
  const direcao = indicador?.direcao;
  const nBase = Number(base);
  const nAlvo = Number(alvo);
  const comControles = !!direcao && base !== '' && nBase > 0;
  // Controle = quanto o alvo se afasta da base no sentido da melhoria (0 à esquerda, 50% à direita).
  const limite = comControles ? limiteDoControle(nBase, direcao, unidade) : 0;
  const posicao = comControles && alvo !== '' ? controleDoAlvo(nBase, nAlvo, direcao, limite) : 0;
  const alvoNoControle = comControles ? alvoDoControle(nBase, posicao, direcao) : 0;
  const mudanca = comControles ? Math.round((posicao / nBase) * 100) : 0;
  const sinal = direcao === 'reduzir' ? '−' : '+';
  const palavra = direcao === 'reduzir' ? 'redução' : 'aumento';

  const problema = direcao && base !== '' && alvo !== '' ? erroDoAlvo(nBase, nAlvo, direcao) : '';
  const mensagem =
    problema === 'igual'
      ? 'O alvo precisa ser diferente da base.'
      : problema === 'piora'
        ? `Este indicador deve ${direcao === 'reduzir' ? 'diminuir: o alvo precisa ser menor' : 'aumentar: o alvo precisa ser maior'} que ${formatarValor(nBase, unidade)} ${unidade}.`
        : '';

  const valoresDosAtalhos = comControles ? ATALHOS.map((f) => alvoComMelhoria(nBase, f, direcao, unidade)) : [];
  const personalizado = alvo !== '' && !valoresDosAtalhos.includes(nAlvo);

  return (
    <fieldset className="editor-alvo">
      <legend>Valor alvo</legend>

      {comControles && (
        <div className="atalhos-alvo" role="group" aria-label={`Atalhos de ${palavra} sobre a base`}>
          {ATALHOS.map((fracao, i) => (
            <button
              key={fracao}
              type="button"
              className="botao-atalho"
              aria-pressed={alvo !== '' && nAlvo === valoresDosAtalhos[i]}
              disabled={valoresDosAtalhos[i] === nBase} // ex.: 5% de 2 un arredonda para 2: não muda nada
              onClick={() => aoMudar(String(valoresDosAtalhos[i]))}
            >
              {fracao * 100}%
            </button>
          ))}
          <button type="button" className="botao-atalho" aria-pressed={personalizado} onClick={() => campo.current?.focus()}>
            Personalizar
          </button>
        </div>
      )}

      {comControles && (
        <label className="controle-alvo">
          Arraste para escolher (até 50% de {palavra})
          <input
            type="range"
            min={0}
            max={limite}
            step={passoDaUnidade(unidade)}
            value={posicao}
            aria-valuetext={`Alvo ${formatarValor(alvoNoControle, unidade)} ${unidade}, ${mudanca}% de ${palavra}`}
            onChange={(e) => aoMudar(String(alvoDoControle(nBase, Number(e.target.value), direcao)))}
          />
          <span className="limites-controle" aria-hidden="true">
            <span>
              {formatarValor(nBase, unidade)} {unidade} · hoje
            </span>
            <span>
              {formatarValor(alvoDoControle(nBase, limite, direcao), unidade)} {unidade} · {sinal}
              {Math.round((limite / nBase) * 100)}% {/* 50%, ou menos quando o percentual bate em 100 */}
            </span>
          </span>
        </label>
      )}

      <label>
        Alvo{unidade && ` em ${unidade}`}
        <span className="campo-com-unidade">
          <input
            ref={campo}
            type="number"
            max={unidade === '%' ? 100 : undefined} // percentuais vão até 100
            step="any"
            value={alvo}
            onChange={(e) => aoMudar(e.target.value)}
            aria-invalid={!!mensagem}
            aria-describedby={mensagem ? 'erro-alvo' : undefined}
            required
          />
          {unidade && <span aria-hidden="true">{unidade}</span>}
        </span>
        {mensagem && (
          <span id="erro-alvo" className="erro-campo" role="alert">
            {mensagem}
          </span>
        )}
        <small className="dica-campo">
          Aonde a empresa quer chegar até o fim do trimestre.
          {comControles && alvo !== '' && !mensagem && ` ${mudanca}% de ${palavra} sobre a base.`}
          {!comControles && direcao && ' Preencha a base para usar os atalhos.'}
        </small>
      </label>
    </fieldset>
  );
}
