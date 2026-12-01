// Clipe que abre a evidência do lançamento em outra aba. noreferrer: o site da evidência não recebe o endereço do Syncro.
export default function LinkEvidencia({ url, texto }: { url: string; texto?: string }) {
  return (
    <a className="link-evidencia" href={url} target="_blank" rel="noopener noreferrer" title={url}>
      <span aria-hidden="true">📎</span>
      {texto ?? <span className="visualmente-oculto">Abrir evidência (abre em outra aba)</span>}
    </a>
  );
}
