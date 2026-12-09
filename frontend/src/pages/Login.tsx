import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { aquecerServidor, api, salvarToken } from '../api';
import { EMAIL_DEMO } from '../components/Layout';
import TelaAcesso, { MarcaCelular } from '../components/TelaAcesso';
import { pedirTutorial } from '../tutorial';

const SENHA_DEMO = 'demo1234';

export default function Login() {
  const navegar = useNavigate();
  // "Ver a demonstração" na landing chega com ?demo=1: a conta demo já vem preenchida, falta só clicar em Entrar.
  const [parametros] = useSearchParams();
  const demo = parametros.get('demo') === '1';
  const [email, setEmail] = useState(demo ? EMAIL_DEMO : '');
  const [senha, setSenha] = useState(demo ? SENHA_DEMO : '');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  useEffect(aquecerServidor, []);

  async function entrar(evento: FormEvent) {
    evento.preventDefault();
    await enviar(email, senha);
  }

  // "Entrar com a conta de demonstração": preenche os campos e envia em um clique.
  async function entrarNaDemo() {
    setEmail(EMAIL_DEMO);
    setSenha(SENHA_DEMO);
    await enviar(EMAIL_DEMO, SENHA_DEMO);
  }

  async function enviar(email: string, senha: string) {
    setErro('');
    setEnviando(true);
    try {
      const resposta = await api<{ token: string }>('/auth/login', { metodo: 'POST', corpo: { email, senha } });
      salvarToken(resposta.token);
      // Conta demo: o tutorial abre a cada login (pelo botão, pelo ?demo=1 ou digitando o e-mail).
      if (email.trim().toLowerCase() === EMAIL_DEMO) pedirTutorial();
      navegar('/painel');
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <TelaAcesso>
      <form className="cartao cartao-acesso" onSubmit={entrar}>
        <MarcaCelular />
        <h2>Entrar</h2>
        <p className="texto-suave">
          Registre as ações ambientais, sociais e de governança da sua empresa, acompanhe metas e gere o relatório
          ESG do trimestre.
        </p>
        {demo && <p className="mensagem-sucesso">Conta de demonstração: é só clicar em Entrar.</p>}

        <label>
          E-mail
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </label>
        <label>
          Senha
          <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
        </label>

        {erro && <p className="mensagem-erro">{erro}</p>}
        <button type="submit" className="botao" disabled={enviando}>
          {enviando ? 'Entrando...' : 'Entrar'}
        </button>
        <p className="separador-ou" aria-hidden="true">
          ou
        </p>
        <button type="button" className="botao botao-secundario" disabled={enviando} onClick={entrarNaDemo}>
          Entrar com a conta de demonstração
        </button>

        <p className="texto-suave">
          Ainda não tem conta? <Link to="/cadastro">Cadastre sua empresa</Link>
        </p>
        <p className="texto-suave dica-demo">
          Demonstração: {EMAIL_DEMO} / {SENHA_DEMO}
        </p>
        <p className="texto-suave">
          <Link to="/privacidade">Política de privacidade</Link>
        </p>
      </form>
    </TelaAcesso>
  );
}
