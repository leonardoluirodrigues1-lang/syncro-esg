import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';
import { PAPEIS } from '../formatos';
import type { Papel, Usuario } from '../tipos';

const NOVO_VAZIO = { nome: '', email: '', papel: 'responsavel_esg' as Papel };

const SelecaoPapel = ({ valor, aoMudar, rotulo }: { valor: Papel; aoMudar: (p: Papel) => void; rotulo: string }) => (
  <select value={valor} onChange={(e) => aoMudar(e.target.value as Papel)} aria-label={rotulo}>
    {(Object.keys(PAPEIS) as Papel[]).map((p) => (
      <option key={p} value={p}>
        {PAPEIS[p]}
      </option>
    ))}
  </select>
);

// Bloco de Configurações (RF013). Gestor e responsável ESG veem a lista; só o gestor adiciona, troca papel e remove.
// As mesmas regras valem no backend (403), inclusive a da conta demo, que só vê.
export default function UsuariosEmpresa({ meuId, gerencia, demo }: { meuId: string; gerencia: boolean; demo: boolean }) {
  const [usuarios, setUsuarios] = useState<Usuario[] | null>(null);
  const [novo, setNovo] = useState(NOVO_VAZIO);
  const [senhaGerada, setSenhaGerada] = useState<{ email: string; senha: string } | null>(null);
  const [copiada, setCopiada] = useState(false);
  const [erro, setErro] = useState('');
  const podeAlterar = gerencia && !demo;

  function carregar() {
    api<Usuario[]>('/usuarios').then(setUsuarios).catch((e) => setErro(e.message));
  }
  useEffect(carregar, []);

  // Roda a alteração e recarrega a lista; erro do backend (ex.: último gestor) aparece no bloco.
  async function alterar(acao: () => Promise<unknown>) {
    setErro('');
    try {
      await acao();
      carregar();
    } catch (e) {
      setErro((e as Error).message);
    }
  }

  function adicionar(evento: FormEvent) {
    evento.preventDefault();
    alterar(async () => {
      const r = await api<{ usuario: Usuario; senhaProvisoria: string }>('/usuarios', { metodo: 'POST', corpo: novo });
      setSenhaGerada({ email: r.usuario.email, senha: r.senhaProvisoria });
      setCopiada(false);
      setNovo(NOVO_VAZIO);
    });
  }

  function remover(u: Usuario) {
    if (!window.confirm(`Remover ${u.nome} (${u.email})? Essa pessoa perde o acesso na hora.`)) return;
    alterar(() => api(`/usuarios/${u.id}`, { metodo: 'DELETE' }));
  }

  function copiar(senha: string) {
    navigator.clipboard.writeText(senha).then(() => setCopiada(true)).catch(() => setCopiada(false));
  }

  return (
    <section className="cartao formulario">
      <h2>Usuários da empresa</h2>
      <p className="dica-campo">
        Gestor: tudo, inclusive dados da empresa e usuários. Responsável ESG: registra ações e metas. Visualizador: só
        consulta painel, metas e relatório.
      </p>
      {demo && <p className="dica-campo">A conta de demonstração mostra a lista, mas não permite adicionar, alterar nem remover usuários.</p>}

      {usuarios === null ? (
        <p className="texto-suave">Carregando...</p>
      ) : (
        <div className="tabela-rolavel">
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>E-mail</th>
                <th>Papel</th>
                {podeAlterar && <th></th>}
              </tr>
            </thead>
            <tbody>
              {usuarios.map((u) => (
                <tr key={u.id}>
                  <td>
                    {u.nome}
                    {u.id === meuId && <span className="texto-suave"> (você)</span>}
                  </td>
                  <td>{u.email}</td>
                  <td>
                    {podeAlterar ? (
                      <SelecaoPapel
                        valor={u.papel}
                        rotulo={`Papel de ${u.nome}`}
                        aoMudar={(papel) => alterar(() => api(`/usuarios/${u.id}/papel`, { metodo: 'PUT', corpo: { papel } }))}
                      />
                    ) : (
                      PAPEIS[u.papel]
                    )}
                  </td>
                  {podeAlterar && (
                    <td className="acoes-linha">
                      {u.id !== meuId && (
                        <button type="button" className="botao-link perigo" onClick={() => remover(u)}>
                          Remover
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {senhaGerada && (
        <div className="mensagem-sucesso senha-gerada" role="status">
          <p>
            Usuário {senhaGerada.email} adicionado. Senha provisória (aparece só agora; no primeiro acesso a pessoa
            cria a própria senha):
          </p>
          <code>{senhaGerada.senha}</code>
          <button type="button" className="botao botao-secundario" onClick={() => copiar(senhaGerada.senha)}>
            {copiada ? 'Copiada' : 'Copiar senha'}
          </button>
        </div>
      )}
      {erro && <p className="mensagem-erro">{erro}</p>}

      {podeAlterar && (
        <form className="formulario" onSubmit={adicionar}>
          <h3>Adicionar usuário</h3>
          <div className="linha-campos">
            <label>
              Nome
              <input value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} required maxLength={120} />
            </label>
            <label>
              E-mail
              <input type="email" value={novo.email} onChange={(e) => setNovo({ ...novo, email: e.target.value })} required />
            </label>
            <label>
              Papel
              <SelecaoPapel valor={novo.papel} rotulo="Papel" aoMudar={(papel) => setNovo({ ...novo, papel })} />
            </label>
          </div>
          <small className="dica-campo">O sistema gera uma senha provisória para você passar à pessoa.</small>
          <div className="botoes">
            <button type="submit" className="botao">
              Adicionar usuário
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
