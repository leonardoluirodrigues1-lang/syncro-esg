import { useState, type FormEvent } from 'react';
import { api } from '../api';

// Primeiro acesso com a senha provisória que o gestor passou: troca obrigatória antes de usar o sistema.
export default function SenhaProvisoria({ aoTrocar }: { aoTrocar: () => void }) {
  const [senhas, setSenhas] = useState({ senhaAtual: '', novaSenha: '', confirmacao: '' });
  const [erro, setErro] = useState('');

  async function trocar(evento: FormEvent) {
    evento.preventDefault();
    setErro('');
    if (senhas.novaSenha !== senhas.confirmacao) {
      setErro('A confirmação não é igual à nova senha.');
      return;
    }
    if (senhas.novaSenha === senhas.senhaAtual) {
      setErro('A nova senha precisa ser diferente da provisória.');
      return;
    }
    try {
      await api('/auth/senha', {
        metodo: 'PUT',
        corpo: { senhaAtual: senhas.senhaAtual, novaSenha: senhas.novaSenha },
      });
      aoTrocar();
    } catch (e) {
      setErro((e as Error).message);
    }
  }

  return (
    <form className="cartao formulario" onSubmit={trocar}>
      <h1>Crie a sua senha</h1>
      <p className="texto-suave">
        Você entrou com uma senha provisória. Para continuar, escolha uma senha só sua.
      </p>
      <label>
        Senha provisória
        <input
          type="password"
          autoComplete="current-password"
          value={senhas.senhaAtual}
          onChange={(e) => setSenhas({ ...senhas, senhaAtual: e.target.value })}
          required
          autoFocus
        />
      </label>
      <div className="linha-campos">
        <label>
          Nova senha
          <input
            type="password"
            autoComplete="new-password"
            minLength={6}
            value={senhas.novaSenha}
            onChange={(e) => setSenhas({ ...senhas, novaSenha: e.target.value })}
            required
          />
          <small className="dica-campo">Mínimo de 6 caracteres.</small>
        </label>
        <label>
          Confirme a nova senha
          <input
            type="password"
            autoComplete="new-password"
            minLength={6}
            value={senhas.confirmacao}
            onChange={(e) => setSenhas({ ...senhas, confirmacao: e.target.value })}
            required
          />
        </label>
      </div>
      {erro && <p className="mensagem-erro">{erro}</p>}
      <div className="botoes">
        <button type="submit" className="botao">
          Salvar senha e continuar
        </button>
      </div>
    </form>
  );
}
