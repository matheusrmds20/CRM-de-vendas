import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, LifeBuoy, Lock, User } from 'lucide-react';
import { BrandMark } from '../components/layout/BrandMark';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';
import { InlineAlert } from '../components/ui/Feedback';
import { loginSchema, type LoginFormData, type LoginFormInput } from '../schemas/auth.schema';
import { useAuth } from '../contexts/useAuth';
import { getApiErrorMessage } from '../services/apiError';

const SUPPORT_EMAIL = 'suporte@clientel.com.br';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [apiError, setApiError] = useState<string | null>(null);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormInput, unknown, LoginFormData>({
    resolver: zodResolver(loginSchema, undefined, { raw: true }),
    defaultValues: { username: '', password: '' },
  });

  const onSubmit = async (data: LoginFormData) => {
    setApiError(null);
    try {
      await login(data.username, data.password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      console.error('Erro no login:', err);
      setApiError(
        getApiErrorMessage(err, 'Não foi possível conectar ao servidor. Verifique suas credenciais.'),
      );
    }
  };

  return (
    <main className="flex min-h-screen w-full bg-page p-6">
      {/* Folha branca que ocupa a página dentro da moldura neutra de 24px */}
      <div className="flex min-h-[calc(100vh-48px)] w-full flex-col-reverse overflow-hidden rounded-lg border border-line bg-surface lg:flex-row lg:items-stretch">
        {/* Coluna de respiro: apenas o contato de suporte e o copyright */}
        <div className="flex w-full flex-col justify-end px-6 pb-8 lg:w-[58%] lg:px-14 lg:pb-14">
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="mb-2 inline-flex items-center gap-2 text-[13px] text-ink-3 transition-colors hover:text-ink-2"
          >
            <LifeBuoy className="size-4 shrink-0" aria-hidden />
            Suporte: {SUPPORT_EMAIL}
          </a>
          <p className="text-[13px] leading-5 text-ink-3">© 2026 Clientel CRM</p>
        </div>

        {/* Coluna do formulário, separada pela régua vertical */}
        <div className="flex w-full items-center border-line px-6 py-12 lg:w-[42%] lg:border-l lg:px-14">
          <div className="w-[360px] max-w-full">
            <BrandMark />

            <h1 className="mt-10 text-[24px] font-semibold leading-8 tracking-[-0.02em] text-ink">
              Boas-vindas de volta
            </h1>
            <p className="mt-1 text-[14px] leading-5 text-ink-2">Entre no seu painel de CRM</p>

            <form className="mt-7 flex flex-col" onSubmit={handleSubmit(onSubmit)} noValidate>
              {apiError ? (
                <InlineAlert tone="danger" className="mb-5">
                  {apiError}
                </InlineAlert>
              ) : null}

              <Field
                label="Usuário"
                autoComplete="username"
                placeholder="Usuário"
                leadingIcon={<User className="size-4" aria-hidden />}
                error={errors.username?.message}
                {...register('username')}
              />

              <Field
                label="Senha"
                className="mt-[18px]"
                containerClassName="mt-[18px]"
                autoComplete="current-password"
                type={isPasswordVisible ? 'text' : 'password'}
                placeholder="Senha"
                leadingIcon={<Lock className="size-4" aria-hidden />}
                error={errors.password?.message}
                trailing={
                  <button
                    type="button"
                    onClick={() => setIsPasswordVisible((visible) => !visible)}
                    aria-label={isPasswordVisible ? 'Ocultar senha' : 'Mostrar senha'}
                    aria-pressed={isPasswordVisible}
                    title={isPasswordVisible ? 'Ocultar senha' : 'Mostrar senha'}
                    className="flex size-9 items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-surface-hover hover:text-ink-2"
                  >
                    {isPasswordVisible ? (
                      <EyeOff className="size-4" aria-hidden />
                    ) : (
                      <Eye className="size-4" aria-hidden />
                    )}
                  </button>
                }
                {...register('password')}
              />

              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={isSubmitting}
                className="mt-6 w-full"
              >
                {isSubmitting ? 'Entrando...' : 'Entrar'}
              </Button>

              {/* Ainda não existe fluxo de recuperação na API; o pedido segue para o suporte. */}
              <div className="mt-3.5 flex justify-end">
                <a
                  href={`mailto:${SUPPORT_EMAIL}?subject=Redefini%C3%A7%C3%A3o%20de%20senha%20-%20Clientel%20CRM`}
                  className="text-[13px] leading-5 text-ink-2 underline-offset-[3px] transition-colors hover:text-ink hover:underline"
                >
                  Esqueceu a senha? Fale com o suporte
                </a>
              </div>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
};
