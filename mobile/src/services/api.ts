import AsyncStorage from '@react-native-async-storage/async-storage';

export const SERVER_URL = 'https://oranz.onrender.com';

const TOKEN_KEY = 'oranz:token';
const USER_KEY = 'oranz:user';

export type User = { id: string; name: string; email: string };
export type Session = { token: string; user: User };

async function post(path: string, body: object): Promise<Session> {
  let res: Response;
  try {
    res = await fetch(`${SERVER_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Não foi possível conectar ao servidor. Confira o IP e a rede.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erro inesperado.');
  return data as Session;
}

export const login = (email: string, password: string) =>
  post('/auth/login', { email, password });

export const register = (name: string, email: string, password: string) =>
  post('/auth/register', { name, email, password });

export async function saveSession(session: Session) {
  await AsyncStorage.multiSet([
    [TOKEN_KEY, session.token],
    [USER_KEY, JSON.stringify(session.user)],
  ]);
}

export async function loadSession(): Promise<Session | null> {
  const [[, token], [, user]] = await AsyncStorage.multiGet([TOKEN_KEY, USER_KEY]);
  if (!token || !user) return null;
  return { token, user: JSON.parse(user) };
}

export async function clearSession() {
  await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
}