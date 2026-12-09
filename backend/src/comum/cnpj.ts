// CNPJ válido pelos dígitos verificadores (módulo 11). Aceita com ou sem máscara.
// Mesma regra de frontend/src/formatos.ts (cnpjValido).
export function cnpjValido(texto: string): boolean {
  const d = texto.replace(/\D/g, '');
  // 14 dígitos e não todos iguais: 11.111.111/1111-11 fecha a conta do módulo 11, mas não existe.
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  // Cada dígito verificador: soma dos dígitos anteriores × pesos; resto < 2 vira 0, senão 11 - resto.
  const digito = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (((n - 1 - i) % 8) + 2);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  return digito(12) === Number(d[12]) && digito(13) === Number(d[13]);
}
