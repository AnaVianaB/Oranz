import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  Session,
  login,
  register,
  saveSession,
  loadSession,
  clearSession,
} from '../services/api';

type AuthValue = {
  session: Session | null;
  booting: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [booting, setBooting] = useState(true);

  // recupera o login salvo no celular
  useEffect(() => {
    loadSession()
      .then((s) => setSession(s))
      .finally(() => setBooting(false));
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const data = await login(email, password);
    await saveSession(data);
    setSession(data);
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    const data = await register(name, email, password);
    await saveSession(data);
    setSession(data);
  }, []);

  const signOut = useCallback(async () => {
    await clearSession();
    setSession(null);
  }, []);

  const value = useMemo(
    () => ({ session, booting, signIn, signUp, signOut }),
    [session, booting, signIn, signUp, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro do AuthProvider');
  return ctx;
}