import { z } from 'zod';

function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

/** Validação de dígitos verificadores do CNPJ (mesma regra do backend). */
export function isValidCnpj(value: string): boolean {
  const cnpj = digitsOnly(value);
  if (cnpj.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(cnpj)) return false;

  const checkDigit = (length: number): number => {
    let sum = 0;
    let pos = length - 7;
    for (let i = 0; i < length; i += 1) {
      sum += Number(cnpj[i]) * pos;
      pos -= 1;
      if (pos < 2) pos = 9;
    }
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };

  if (checkDigit(12) !== Number(cnpj[12])) return false;
  return checkDigit(13) === Number(cnpj[13]);
}

/** 12.345.678/0001-90 (parcial também funciona, para máscara ao digitar). */
export function maskCnpj(value: string): string {
  const digits = digitsOnly(value).slice(0, 14);
  return digits
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2');
}

export const COMPANY_STATUS_VALUES = ['prospect', 'active', 'negotiation', 'inactive', 'churned'] as const;

export const companyFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'O nome da empresa deve ter pelo menos 3 caracteres')
    .max(100, 'O nome deve ter no máximo 100 caracteres'),
  cnpj: z
    .string()
    .trim()
    .min(1, 'Informe o CNPJ da empresa')
    .refine((value) => isValidCnpj(value), 'CNPJ inválido'),
  sector: z
    .string()
    .trim()
    .max(80, 'O setor deve ter no máximo 80 caracteres'),
  status: z.enum(COMPANY_STATUS_VALUES),
});

export type CompanyFormInput = z.infer<typeof companyFormSchema>;

/** Rótulos do status comercial da empresa (espelha StatusCompany do backend). */
export const COMPANY_STATUS_LABELS: Record<CompanyFormInput['status'], string> = {
  prospect: 'Prospecção',
  active: 'Cliente ativo',
  negotiation: 'Em negociação',
  inactive: 'Inativo',
  churned: 'Encerrado',
};

/** Setor vazio vira `null` na API (o backend normaliza para minúsculas). */
export function toSectorPayload(sector: string): string | null {
  const trimmed = sector.trim();
  return trimmed ? trimmed : null;
}
