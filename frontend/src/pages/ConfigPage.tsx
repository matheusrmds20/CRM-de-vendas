import React, { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  profileUsernameSchema,
  profilePasswordSchema,
  createUserSchema,
  type ProfileUsernameFormData,
  type ProfilePasswordFormData,
  type CreateUserFormData,
} from '../schemas/config.schema';
import { useAuth } from '../contexts/useAuth';
import { usersService } from '../services/users.service';
import { getApiErrorMessage } from '../services/apiError';
import { authService } from '../services/auth.service';
import { type UserResponse } from '../services/auth.service';
import { UserManagementModal } from '../components/users/UserManagementModal';

interface ConfigPageProps {
  isAdmin?: boolean;
}

type InlineMessage = { type: 'success' | 'error'; text: string } | null;

const MessageAlert: React.FC<{ message: InlineMessage; className?: string }> = ({
  message,
  className = 'mb-4',
}) =>
  message ? (
    <div
      role={message.type === 'error' ? 'alert' : 'status'}
      className={`p-3.5 ${className} text-xs font-medium rounded-2xl ${
        message.type === 'success' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
      }`}
    >
      {message.text}
    </div>
  ) : null;

export const ConfigPage: React.FC<ConfigPageProps> = ({ isAdmin = true }) => {
  const { user, refreshUser } = useAuth();

  // Blocos independentes do perfil: cada um tem o próprio feedback e o próprio botão.
  const [usernameMessage, setUsernameMessage] = useState<InlineMessage>(null);
  const [passwordMessage, setPasswordMessage] = useState<InlineMessage>(null);

  const [userMessage, setUserMessage] = useState<InlineMessage>(null);
  const [registeredUsers, setRegisteredUsers] = useState<UserResponse[]>([]);
  const [usersPage, setUsersPage] = useState(1);
  const [selectedUser, setSelectedUser] = useState<UserResponse | null>(null);
  const [isUsersLoading, setIsUsersLoading] = useState(isAdmin);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [usersReloadToken, setUsersReloadToken] = useState(0);

  useEffect(() => {
    if (!isAdmin) return;

    let isMounted = true;
    setIsUsersLoading(true);
    setUsersError(null);

    usersService
      .getAll()
      .then((data) => {
        if (isMounted) setRegisteredUsers(data);
      })
      .catch((err) => {
        console.error('Erro ao carregar usuários:', err);
        if (isMounted) {
          setUsersError(getApiErrorMessage(err, 'Não foi possível carregar os usuários.'));
        }
      })
      .finally(() => {
        if (isMounted) setIsUsersLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isAdmin, usersReloadToken]);

  const retryLoadUsers = () => setUsersReloadToken((token) => token + 1);

  const usersPerPage = 5;
  const totalUsersPages = Math.max(1, Math.ceil(registeredUsers.length / usersPerPage));
  const visibleUsers = useMemo(
    () => registeredUsers.slice((usersPage - 1) * usersPerPage, usersPage * usersPerPage),
    [registeredUsers, usersPage],
  );

  const formatRole = (role: UserResponse['role']) =>
    ({ admin: 'Administrador', manager: 'Gerente', sales: 'Vendedor' })[role];

  // --- Bloco "Usuário" (só username) ---------------------------------------
  const {
    register: registerUsername,
    handleSubmit: handleSubmitUsername,
    formState: { errors: usernameErrors, isSubmitting: isUsernameSubmitting, isDirty: isUsernameDirty },
    reset: resetUsername,
  } = useForm<ProfileUsernameFormData>({
    resolver: zodResolver(profileUsernameSchema),
    defaultValues: { username: user?.username ?? '' },
  });

  useEffect(() => {
    resetUsername({ username: user?.username ?? '' });
  }, [user?.username, resetUsername]);

  const onUsernameSubmit = async (data: ProfileUsernameFormData) => {
    if (!user) return;
    setUsernameMessage(null);
    setPasswordMessage(null);
    try {
      if (data.username !== user.username) {
        await usersService.updateUsername(user.id, { username: data.username });
      }
      await refreshUser();
      setUsernameMessage({ type: 'success', text: 'Usuário atualizado com sucesso!' });
      resetUsername({ username: data.username });
    } catch (err) {
      console.error('Erro ao atualizar usuário:', err);
      setUsernameMessage({
        type: 'error',
        text: getApiErrorMessage(err, 'Erro ao atualizar o nome de usuário.'),
      });
    }
  };

  // --- Bloco "Alterar senha" (só senha) -----------------------------------
  const {
    register: registerPassword,
    handleSubmit: handleSubmitPassword,
    formState: { errors: passwordErrors, isSubmitting: isPasswordSubmitting, isDirty: isPasswordDirty },
    reset: resetPassword,
  } = useForm<ProfilePasswordFormData>({
    resolver: zodResolver(profilePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmNewPassword: '' },
  });

  const onPasswordSubmit = async (data: ProfilePasswordFormData) => {
    if (!user) return;
    setPasswordMessage(null);
    setUsernameMessage(null);
    try {
      await usersService.updatePassword(user.id, {
        current_password: data.currentPassword,
        new_password: data.newPassword,
      });
      setPasswordMessage({ type: 'success', text: 'Senha alterada com sucesso!' });
      resetPassword({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
    } catch (err) {
      console.error('Erro ao alterar senha:', err);
      setPasswordMessage({
        type: 'error',
        text: getApiErrorMessage(err, 'Erro ao alterar a senha.'),
      });
    }
  };

  // --- Criar usuário (admin) ----------------------------------------------
  const {
    register: registerUser,
    handleSubmit: handleSubmitUser,
    formState: { errors: userErrors, isSubmitting: isUserSubmitting },
    reset: resetUser,
  } = useForm<CreateUserFormData>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      username: '',
      password: '',
      confirmPassword: '',
      role: 'sales',
    },
  });

  const onUserSubmit = async (data: CreateUserFormData) => {
    setUserMessage(null);
    try {
      const roleMapped = (data.role === 'admin' ? 'admin' : data.role === 'manager' ? 'manager' : 'sales') as 'admin' | 'manager' | 'sales';

      const createdUser = await authService.register({
        username: data.username,
        password: data.password,
        role: roleMapped,
        is_active: true,
      });

      setRegisteredUsers((current) => [createdUser, ...current]);
      setUsersPage(1);

      setUserMessage({
        type: 'success',
        text: `Usuário "${data.username}" criado! (Perfil: ${data.role === 'sales' ? 'Vendedor' : data.role === 'manager' ? 'Gerente' : 'Administrador'})`,
      });
      resetUser();
    } catch (err) {
      console.error('Erro ao criar usuário:', err);
      setUserMessage({
        type: 'error',
        text: getApiErrorMessage(err, 'Erro ao criar usuário.'),
      });
    }
  };

  const handleUpdateUser = async (userId: number, payload: { username: string; role: UserResponse['role'] }) => {
    const updatedUser = await usersService.updateUser(userId, payload);
    setRegisteredUsers((current) => current.map((registeredUser) => registeredUser.id === userId ? updatedUser : registeredUser));
  };

  const handleDeleteUser = async (userId: number) => {
    await usersService.deleteUser(userId);
    setRegisteredUsers((current) => {
      const remainingUsers = current.filter((registeredUser) => registeredUser.id !== userId);
      const remainingPages = Math.max(1, Math.ceil(remainingUsers.length / usersPerPage));
      setUsersPage((page) => Math.min(page, remainingPages));
      return remainingUsers;
    });
  };

  return (
    <>
        <main className="p-8 sm:p-10 max-w-6xl space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">

            <div>
              <h2 className="text-2xl font-bold text-[#8A4A28] mb-4">
                Configurações de perfil
              </h2>

              <div className="bg-[#EFE8DC] rounded-3xl p-6 sm:p-8 border border-[#DFD6C7] shadow-sm">
                {/* Header do Perfil com Avatar */}
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-16 h-16 rounded-full border-2 border-white bg-[#98AE9D] text-white text-2xl font-bold shadow-sm shrink-0 flex items-center justify-center">
                    {(user?.username || 'Usuário').charAt(0).toUpperCase()}
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-[#3B2317] truncate">{user?.username || 'Usuário'}</h3>
                    <p className="text-xs text-[#7D7068]">{formatRole(user?.role ?? 'sales')}</p>
                  </div>
                </div>

                {/* Bloco 1: Usuário (só username) */}
                <form onSubmit={handleSubmitUsername(onUsernameSubmit)} className="space-y-4" aria-label="Alterar usuário">
                  <div>
                    <label htmlFor="profile-username" className="block text-xs font-semibold text-[#5A4B42] mb-1">
                      Usuário
                    </label>
                    <input
                      id="profile-username"
                      type="text"
                      autoComplete="username"
                      {...registerUsername('username')}
                      className="w-full pb-2 bg-transparent border-b border-[#A3968C] text-sm text-[#3B2317] font-medium focus:outline-none focus:border-[#BA5827] transition-colors"
                    />
                    {usernameErrors.username && (
                      <p className="text-xs text-red-500 mt-1">{usernameErrors.username.message}</p>
                    )}
                  </div>

                  <MessageAlert message={usernameMessage} />

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isUsernameSubmitting || !isUsernameDirty}
                      className="px-5 py-2 bg-[#98AE9D] hover:bg-[#859B8A] active:scale-[0.99] text-white font-semibold text-xs rounded-2xl shadow-sm transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {isUsernameSubmitting ? 'Salvando...' : 'Salvar usuário'}
                    </button>
                  </div>
                </form>

                {/* Bloco 2: Alterar senha (só senha) */}
                <form
                  onSubmit={handleSubmitPassword(onPasswordSubmit)}
                  className="space-y-4 pt-6 mt-2 border-t border-[#D8CFC2]"
                  aria-label="Alterar senha"
                >
                  <h4 className="text-sm font-bold text-[#3B2317]">
                    Alterar senha
                  </h4>

                  <div>
                    <label htmlFor="profile-current-password" className="block text-xs font-semibold text-[#5A4B42] mb-1">
                      Senha atual
                    </label>
                    <input
                      id="profile-current-password"
                      type="password"
                      autoComplete="current-password"
                      {...registerPassword('currentPassword')}
                      className="w-full pb-2 bg-transparent border-b border-[#A3968C] text-sm text-[#3B2317] focus:outline-none focus:border-[#BA5827] transition-colors"
                    />
                    {passwordErrors.currentPassword && (
                      <p className="text-xs text-red-500 mt-1">{passwordErrors.currentPassword.message}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="profile-new-password" className="block text-xs font-semibold text-[#5A4B42] mb-1">
                      Nova senha
                    </label>
                    <input
                      id="profile-new-password"
                      type="password"
                      autoComplete="new-password"
                      {...registerPassword('newPassword')}
                      className="w-full pb-2 bg-transparent border-b border-[#A3968C] text-sm text-[#3B2317] focus:outline-none focus:border-[#BA5827] transition-colors"
                    />
                    {passwordErrors.newPassword && (
                      <p className="text-xs text-red-500 mt-1">{passwordErrors.newPassword.message}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="profile-confirm-password" className="block text-xs font-semibold text-[#5A4B42] mb-1">
                      Confirmar nova senha
                    </label>
                    <input
                      id="profile-confirm-password"
                      type="password"
                      autoComplete="new-password"
                      {...registerPassword('confirmNewPassword')}
                      className="w-full pb-2 bg-transparent border-b border-[#A3968C] text-sm text-[#3B2317] focus:outline-none focus:border-[#BA5827] transition-colors"
                    />
                    {passwordErrors.confirmNewPassword && (
                      <p className="text-xs text-red-500 mt-1">{passwordErrors.confirmNewPassword.message}</p>
                    )}
                  </div>

                  <MessageAlert message={passwordMessage} />

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isPasswordSubmitting || !isPasswordDirty}
                      className="px-5 py-2 bg-[#98AE9D] hover:bg-[#859B8A] active:scale-[0.99] text-white font-semibold text-xs rounded-2xl shadow-sm transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {isPasswordSubmitting ? 'Alterando...' : 'Alterar senha'}
                    </button>
                  </div>
                </form>
              </div>
            </div>

            {/* CARD 2: Admin: User Management */}
            {isAdmin && (
              <div>
                <h2 className="text-2xl font-bold text-[#8A4A28] mb-4">
                  Administração: gerenciamento de usuários
                </h2>

                <div className="bg-[#EFE8DC] rounded-3xl p-6 sm:p-8 border border-[#DFD6C7] shadow-sm">
                  <h3 className="text-base font-bold text-[#3B2317] mb-6">
                    Criar novo usuário
                  </h3>

                  <MessageAlert message={userMessage} />

                  <form onSubmit={handleSubmitUser(onUserSubmit)} className="space-y-5">
                    <div>
                      <label htmlFor="create-user-username" className="sr-only">Usuário</label>
                      <input
                        id="create-user-username"
                        type="text"
                        placeholder="Usuário"
                        {...registerUser('username')}
                        className="w-full pb-2 bg-transparent border-b border-[#A3968C] text-sm text-[#3B2317] placeholder-[#8C7F76] focus:outline-none focus:border-[#BA5827] transition-colors"
                      />
                      {userErrors.username && (
                        <p className="text-xs text-red-500 mt-1">{userErrors.username.message}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="create-user-password" className="sr-only">Senha</label>
                      <input
                        id="create-user-password"
                        type="password"
                        placeholder="Senha"
                        autoComplete="new-password"
                        {...registerUser('password')}
                        className="w-full pb-2 bg-transparent border-b border-[#A3968C] text-sm text-[#3B2317] placeholder-[#8C7F76] focus:outline-none focus:border-[#BA5827] transition-colors"
                      />
                      {userErrors.password && (
                        <p className="text-xs text-red-500 mt-1">{userErrors.password.message}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="create-user-confirm-password" className="sr-only">Confirmar senha</label>
                      <input
                        id="create-user-confirm-password"
                        type="password"
                        placeholder="Confirmar senha"
                        autoComplete="new-password"
                        {...registerUser('confirmPassword')}
                        className="w-full pb-2 bg-transparent border-b border-[#A3968C] text-sm text-[#3B2317] placeholder-[#8C7F76] focus:outline-none focus:border-[#BA5827] transition-colors"
                      />
                      {userErrors.confirmPassword && (
                        <p className="text-xs text-red-500 mt-1">{userErrors.confirmPassword.message}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="create-user-role" className="block text-xs font-semibold text-[#5A4B42] mb-1.5">
                        Atribuir perfil
                      </label>
                      <div className="relative">
                        <select
                          id="create-user-role"
                          {...registerUser('role')}
                          className="w-full px-4 py-2.5 bg-[#FAF6F0] border border-[#BACBB9] rounded-xl text-sm text-[#3B2317] focus:outline-none focus:ring-2 focus:ring-[#77917B]/20 cursor-pointer appearance-none"
                        >
                          <option value="sales">Vendedor</option>
                          <option value="manager">Gerente</option>
                          <option value="admin">Administrador</option>
                        </select>
                        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-[#5A4B42]">
                          <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                            <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" />
                          </svg>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 space-y-3 text-center">
                      <button
                        type="submit"
                        disabled={isUserSubmitting}
                        className="w-full py-3 bg-[#98AE9D] hover:bg-[#859B8A] active:scale-[0.99] text-white font-semibold text-sm rounded-2xl shadow-sm transition-all cursor-pointer disabled:opacity-50"
                      >
                        Criar usuário
                      </button>

                      <button
                        type="button"
                        onClick={() => resetUser()}
                        className="text-xs font-semibold text-[#BA5827] hover:underline cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>

                  <section className="mt-8 border-t border-[#D8CFC2] pt-6">
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold text-[#3B2317]">Usuários registrados</h3>
                        <p className="text-xs text-[#7D7068]">Selecione um usuário para gerenciá-lo.</p>
                      </div>
                      <span className="rounded-full bg-[#FAF6F0] px-3 py-1 text-xs font-bold text-[#685A52]">
                        {registeredUsers.length}
                      </span>
                    </div>

                    {isUsersLoading ? (
                      <p className="py-6 text-center text-sm text-[#7D7068]" role="status" aria-live="polite">
                        Carregando usuários...
                      </p>
                    ) : usersError ? (
                      <div
                        role="alert"
                        className="flex flex-col items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-700"
                      >
                        <p>{usersError}</p>
                        <button
                          type="button"
                          onClick={retryLoadUsers}
                          className="rounded-xl border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                        >
                          Tentar novamente
                        </button>
                      </div>
                    ) : visibleUsers.length === 0 ? (
                      <p className="py-6 text-center text-sm text-[#7D7068]">Nenhum usuário cadastrado.</p>
                    ) : (
                      <div className="space-y-2">
                        {visibleUsers.map((registeredUser) => (
                          <button
                            key={registeredUser.id}
                            type="button"
                            onClick={() => setSelectedUser(registeredUser)}
                            className="flex w-full items-center gap-3 rounded-2xl border border-[#DFD6C7] bg-[#FAF6F0] p-3 text-left transition-colors hover:border-[#BA5827] hover:bg-white cursor-pointer"
                          >
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#98AE9D] text-sm font-bold text-white">
                              {registeredUser.username.charAt(0).toUpperCase()}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold text-[#3B2317]">{registeredUser.username}</span>
                              <span className="block text-xs text-[#7D7068]">{formatRole(registeredUser.role)}</span>
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {totalUsersPages > 1 && (
                      <div className="mt-4 flex items-center justify-between">
                        <button type="button" onClick={() => setUsersPage((page) => Math.max(1, page - 1))} disabled={usersPage === 1} className="px-3 py-1.5 text-xs font-semibold text-[#685A52] disabled:opacity-40 cursor-pointer">Anterior</button>
                        <span className="text-xs font-medium text-[#7D7068]">Página {usersPage} de {totalUsersPages}</span>
                        <button type="button" onClick={() => setUsersPage((page) => Math.min(totalUsersPages, page + 1))} disabled={usersPage === totalUsersPages} className="px-3 py-1.5 text-xs font-semibold text-[#685A52] disabled:opacity-40 cursor-pointer">Próxima</button>
                      </div>
                    )}
                  </section>
                </div>
              </div>
            )}

          </div>
        </main>

      <UserManagementModal
        user={selectedUser}
        isOpen={selectedUser !== null}
        onClose={() => setSelectedUser(null)}
        onSave={handleUpdateUser}
        onDelete={handleDeleteUser}
      />

    </>
  );
};
