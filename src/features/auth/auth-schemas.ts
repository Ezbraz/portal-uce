import { z } from 'zod'

export const email = z
  .string()
  .trim()
  .max(254, 'Use até 254 caracteres.')
  .pipe(z.email('Informe um e-mail válido.'))
export const displayName = z
  .string()
  .trim()
  .min(1, 'Informe seu nome completo.')
  .max(120, 'Use até 120 caracteres.')
export const academicSchema = z.object({
  enrollment: z
    .string()
    .trim()
    .min(1, 'Informe sua matrícula.')
    .max(40, 'Use até 40 caracteres.'),
  program: z
    .string()
    .trim()
    .min(1, 'Informe seu curso.')
    .max(160, 'Use até 160 caracteres.'),
})

const passwordFields = {
  password: z
    .string()
    .min(8, 'Use pelo menos 8 caracteres.')
    .refine(
      (value) => new TextEncoder().encode(value).length <= 72,
      'A senha é longa demais para o serviço de autenticação.',
    ),
  confirmation: z.string().min(1, 'Confirme a senha.'),
}
const confirmPassword = (value: { password: string; confirmation: string }) =>
  value.password === value.confirmation
const confirmationError = {
  message: 'As senhas devem ser iguais.',
  path: ['confirmation'],
}

export const signUpSchema = academicSchema
  .extend({ displayName, email, ...passwordFields })
  .refine(confirmPassword, confirmationError)
export const resetSchema = z
  .object(passwordFields)
  .refine(confirmPassword, confirmationError)
export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Informe sua senha.'),
})
export const recoverySchema = z.object({ email })
