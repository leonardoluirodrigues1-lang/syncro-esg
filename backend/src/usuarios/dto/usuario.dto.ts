import { IsEmail, IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { PAPEIS_VALIDOS, type Papel } from '../../auth/papeis.decorator';

const MENSAGEM_PAPEL = 'Papel inválido. Use gestor, responsavel_esg ou visualizador.';

export class PapelDto {
  @IsIn(PAPEIS_VALIDOS, { message: MENSAGEM_PAPEL })
  papel: Papel;
}

export class NovoUsuarioDto extends PapelDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe o nome.' })
  @MaxLength(120, { message: 'O nome pode ter no máximo 120 caracteres.' })
  nome: string;

  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  email: string;
}
