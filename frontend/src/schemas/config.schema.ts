import { z } from 'zod';

// Limites espelham app/schemas/users.py: username 3–20, senha 8–20 (no cadastro
// e na troca; a API rejeita fora disso — manter o front alinhado evita 422).
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 20;

// Bloco "Usuário" do perfil — altera só o username (PATCH /users/update_username).
export const profileUsernameSchema = z.object({
  username: z
    .string()
    .trim()
    .min(USERNAME_MIN, `O username deve ter no mínimo ${USERNAME_MIN} caracteres`)
    .max(USERNAME_MAX, `O username deve ter no máximo ${USERNAME_MAX} caracteres`),
});

export type ProfileUsernameFormData = z.infer<typeof profileUsernameSchema>;

// Bloco "Alterar senha" do perfil — altera só a senha (PATCH /users/update_password).
export const profilePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'A senha atual é obrigatória'),
    newPassword: z
      .string()
      .min(PASSWORD_MIN, `A nova senha deve ter no mínimo ${PASSWORD_MIN} caracteres`)
      .max(PASSWORD_MAX, `A nova senha deve ter no máximo ${PASSWORD_MAX} caracteres`),
    confirmNewPassword: z.string().min(1, 'Confirme a nova senha'),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'As senhas não coincidem',
    path: ['confirmNewPassword'],
  });

export type ProfilePasswordFormData = z.infer<typeof profilePasswordSchema>;

// Schema para Criação de Usuário (Admin)
export const createUserSchema = z
  .object({
    username: z
      .string()
      .min(USERNAME_MIN, `O usuário deve ter pelo menos ${USERNAME_MIN} caracteres`)
      .max(USERNAME_MAX, `O usuário deve ter no máximo ${USERNAME_MAX} caracteres`),
    password: z
      .string()
      .min(PASSWORD_MIN, `A senha deve ter no mínimo ${PASSWORD_MIN} caracteres`)
      .max(PASSWORD_MAX, `A senha deve ter no máximo ${PASSWORD_MAX} caracteres`),
    confirmPassword: z.string().min(1, 'Confirme a senha'),
    role: z.enum(['admin', 'sales', 'manager'], {
      error: 'Selecione um perfil válido',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'As senhas não coincidem',
    path: ['confirmPassword'],
  });

export type CreateUserFormData = z.infer<typeof createUserSchema>;
