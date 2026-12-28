import { z } from 'zod';

/** Entrada do formulário (o `.trim()` no usuário evita espaços acidentais). */
export const loginSchema = z.object({
  username: z
    .string()
    .transform((value) => value.trim())
    .refine((value) => value.length >= 3, 'O usuário deve ter no mínimo 3 caracteres'),
  password: z.string().min(1, 'A senha é obrigatória'),
});

/** Saída do schema (após as transformações). */
export type LoginFormData = z.output<typeof loginSchema>;
/** Entrada do schema (antes das transformações). */
export type LoginFormInput = z.input<typeof loginSchema>;
