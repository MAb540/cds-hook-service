import { ReactNode, useEffect, useState } from 'react';
import { Auth, AuthContext } from './useAuth';

export const AuthProvider = (props: { children: ReactNode }) => {
  const { children } = props;

  const [auth, setAuth] = useState<Auth>({
    patientProfile: { name: 'shit', id: 'sds' },
    isAuthenticated: false,
    isLoading: false,
  });

  useEffect(() => {
    async function checkAuthStatus() {
      const res = await fetch('http://localhost:4000/apis/check-auth', {
        credentials: 'include',
      });
      const data = await res.json();
      console.log('data: ', data);

      const active = data?.active || false;
      return {
        status: active,
        id: data?.sub || '',
      };
    }
    (async () => {
      setAuth((prev) => ({ ...prev, isLoading: true }));
      const { status, id } = await checkAuthStatus();
      setAuth({
        patientProfile: { name: auth.patientProfile?.name || '', id: id },
        isAuthenticated: status,
        isLoading: false,
      });
    })();
  }, []);
  // debugger;

  return <AuthContext value={auth}>{children}</AuthContext>;
};
