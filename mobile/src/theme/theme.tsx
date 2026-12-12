import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

export type Mode = 'dark' | 'light';

export const ACCENTS = [
  { id: 'laranja', name: 'Laranja', color: '#F48B3B', on: '#1A1208' },
  { id: 'roxo', name: 'Roxo', color: '#7C5CFF', on: '#FFFFFF' },
  { id: 'verde', name: 'Verde', color: '#2FBF71', on: '#07180E' },
  { id: 'rosa', name: 'Rosa', color: '#F0568A', on: '#FFFFFF' },
  { id: 'azul', name: 'Azul', color: '#3B8CF4', on: '#FFFFFF' },
];

const BASE = {
  dark: {
    bg: '#0F0F14',
    surface: '#1D1E28',
    border: '#2A2B38',
    text: '#F4F4F8',
    muted: '#9A9AAE',
  },
  light: {
    bg: '#F8F7F5',
    surface: '#FFFFFF',
    border: '#E6E3DE',
    text: '#14141A',
    muted: '#6B6B78',
  },
};

export type Colors = {
  bg: string;
  surface: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  onAccent: string;
};

type ThemeValue = {
  ready: boolean;
  mode: Mode;
  accentId: string;
  colors: Colors;
  toggleMode: () => void;
  setAccent: (id: string) => void;
};

const STORAGE_KEY = 'oranz:theme';
const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>('dark');
  const [accentId, setAccentId] = useState('laranja');
  const [ready, setReady] = useState(false);

  // recupera a escolha salva no celular
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const saved = JSON.parse(raw);
        if (saved.mode === 'dark' || saved.mode === 'light') setMode(saved.mode);
        if (ACCENTS.some((a) => a.id === saved.accentId)) setAccentId(saved.accentId);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const persist = (m: Mode, a: string) =>
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: m, accentId: a })).catch(() => {});

  const toggleMode = useCallback(() => {
    const next: Mode = mode === 'dark' ? 'light' : 'dark';
    setMode(next);
    persist(next, accentId);
  }, [mode, accentId]);

  const setAccent = useCallback(
    (id: string) => {
      setAccentId(id);
      persist(mode, id);
    },
    [mode]
  );

  const colors = useMemo<Colors>(() => {
    const accent = ACCENTS.find((a) => a.id === accentId) ?? ACCENTS[0];
    return { ...BASE[mode], accent: accent.color, onAccent: accent.on };
  }, [mode, accentId]);

  const value = useMemo(
    () => ({ ready, mode, accentId, colors, toggleMode, setAccent }),
    [ready, mode, accentId, colors, toggleMode, setAccent]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme precisa estar dentro do ThemeProvider');
  return ctx;
}