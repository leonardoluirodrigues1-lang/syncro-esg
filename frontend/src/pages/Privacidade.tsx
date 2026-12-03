import { FolhaMarca } from '../components/Folhas';
import { Link } from 'react-router-dom';

const CONTATO = 'luis.leonardo@aluno.ifsp.edu.br';

// Política de privacidade (RNF002-E, LGPD - Lei 13.709/2018). Página pública, sem login.
export default function Privacidade() {
  return (
    <div className="pagina-acesso">
      <article className="cartao privacidade">
        <h1 className="marca">
          <FolhaMarca />
          Syncro <span>ESG</span>
        </h1>
        <h2>Política de privacidade</h2>
        <p className="texto-suave">Atualizada em dezembro de 2026.</p>

        <h3>Que dados guardamos</h3>
        <ul>
          <li>
            <strong>Da empresa:</strong> nome, CNPJ, setor e porte.
          </li>
          <li>
            <strong>De cada usuário:</strong> nome, e-mail, papel na empresa (gestor, responsável ESG ou visualizador),
            a senha (guardada só como hash, um código que não permite recuperar a senha original) e a data em que
            aceitou esta política.
          </li>
          <li>
            <strong>Dados ESG:</strong> os lançamentos (indicador, valor, data e observação), as metas e quem fez cada
            lançamento.
          </li>
        </ul>
        <p>Não guardamos dados sensíveis, dados de pagamento nem cookies de rastreamento ou publicidade.</p>

        <h3>Para que usamos</h3>
        <p>
          Só para o sistema funcionar: identificar quem entra, separar os dados de cada empresa, calcular metas,
          scores e emissões e montar o relatório do trimestre. Não vendemos nem compartilhamos os dados com terceiros
          e não enviamos e-mails de propaganda. A base legal é a execução do serviço contratado e o consentimento dado
          no cadastro (LGPD, art. 7º, I e V).
        </p>

        <h3>Onde ficam</h3>
        <p>
          Os dados ficam guardados no Brasil: o banco de dados é o TiDB Cloud, na região AWS São Paulo (sa-east-1).
          A aplicação roda na Vercel, com servidores nos Estados Unidos, por onde os dados passam a cada uso. Essa
          transferência internacional segue a LGPD (art. 33): é feita só para executar o serviço que você contratou,
          com um fornecedor que adota padrões de segurança reconhecidos. Toda comunicação é criptografada (HTTPS e
          TLS). No seu navegador fica só o token de login, apagado quando você clica em Sair.
        </p>

        <h3>Seus direitos e como pedir a exclusão</h3>
        <p>
          Você pode pedir acesso, correção ou exclusão dos seus dados ou de toda a empresa (LGPD, art. 18). Envie um
          e-mail para <a href={`mailto:${CONTATO}`}>{CONTATO}</a> a partir do e-mail cadastrado, dizendo o que deseja.
          Respondemos em até 15 dias. Nome e e-mail também podem ser corrigidos a qualquer momento em Configurações.
        </p>

        <h3>Contato</h3>
        <p>
          Syncro ESG, Projeto Integrador 2 do IFSP São José do Rio Preto: <a href={`mailto:${CONTATO}`}>{CONTATO}</a>.
        </p>

        <p className="texto-suave">
          <Link to="/">Voltar ao início</Link> · <Link to="/cadastro">Cadastrar empresa</Link> ·{' '}
          <Link to="/login">Entrar</Link>
        </p>
      </article>
    </div>
  );
}
