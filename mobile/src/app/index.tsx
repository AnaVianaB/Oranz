import { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Button,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import YoutubePlayer, { YoutubeIframeRef } from 'react-native-youtube-iframe';
import { io, Socket } from 'socket.io-client';
import {
  SERVER_URL,
  Session,
  login,
  register,
  saveSession,
  loadSession,
  clearSession,
} from '../services/api';

type Msg = { id: string; user?: string; text: string; system?: boolean };

function extractVideoId(input: string): string | null {
  const match = input.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : null;
}

export default function HomeScreen() {
  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState<Session | null>(null);

  // formulário de login e cadastro
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  // sala
  const [roomId, setRoomId] = useState('');
  const [joined, setJoined] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState('');

  // player
  const [isHost, setIsHost] = useState(false);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [link, setLink] = useState('');

  const socketRef = useRef<Socket | null>(null);
  const playerRef = useRef<YoutubeIframeRef>(null);
  const readyRef = useRef(false);
  const targetTimeRef = useRef(0);

  const room = roomId.trim().toUpperCase();

  // recupera o login salvo no celular
  useEffect(() => {
    loadSession()
      .then((s) => setSession(s))
      .finally(() => setBooting(false));
  }, []);

  useEffect(() => {
    readyRef.current = false;
  }, [videoId]);

  useEffect(() => {
    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  async function handleAuth() {
    if (loading) return;
    setLoading(true);
    try {
      const data =
        mode === 'login'
          ? await login(email.trim(), password)
          : await register(name.trim(), email.trim(), password);
      await saveSession(data);
      setSession(data);
      setPassword('');
    } catch (err) {
      Alert.alert('Ops', err instanceof Error ? err.message : 'Erro inesperado.');
    } finally {
      setLoading(false);
    }
  }

  function leaveRoom() {
    socketRef.current?.disconnect();
    socketRef.current = null;
    setJoined(false);
    setMessages([]);
    setVideoId(null);
    setPlaying(false);
    setIsHost(false);
    setLink('');
  }

  async function logout() {
    leaveRoom();
    await clearSession();
    setSession(null);
  }

  async function applySync(s: {
    videoId?: string | null;
    playing: boolean;
    time: number;
  }) {
    if (s.videoId !== undefined) setVideoId(s.videoId);
    setPlaying(s.playing);
    targetTimeRef.current = s.time;

    if (readyRef.current && playerRef.current) {
      const now = await playerRef.current.getCurrentTime();
      if (Math.abs(now - s.time) > 2) {
        playerRef.current.seekTo(s.time, true);
      }
    }
  }

  function joinRoom() {
    if (!session || !room) return;
    const socket = io(SERVER_URL, { auth: { token: session.token } });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('room:join', { roomId: room });
    });

    socket.on('connect_error', (err) => {
      Alert.alert('Não foi possível entrar', err.message);
      if (err.message === 'Token inválido') {
        logout();
      } else {
        leaveRoom();
      }
    });

    socket.on('room:state', (s) => {
      setIsHost(s.isHost);
      applySync({ videoId: s.videoId, playing: s.playing, time: s.time });
    });

    socket.on('room:host', () => setIsHost(true));

    socket.on('player:sync', (s) => {
      applySync({ videoId: s.videoId, playing: s.playing, time: s.time });
    });

    socket.on('chat:message', (msg) => {
      setMessages((prev) => [
        ...prev,
        { ...msg, id: String(Date.now() + Math.random()) },
      ]);
    });

    setJoined(true);
  }

  function sendMessage() {
    if (!text.trim()) return;
    socketRef.current?.emit('chat:message', { roomId: room, text: text.trim() });
    setText('');
  }

  function loadVideo() {
    const id = extractVideoId(link);
    if (!id) return;
    setVideoId(id);
    setPlaying(false);
    setLink('');
    socketRef.current?.emit('player:update', {
      roomId: room,
      videoId: id,
      playing: false,
      time: 0,
    });
  }

  async function onStateChange(state: string) {
    if (!isHost) return;
    if (state === 'playing' || state === 'paused') {
      const isPlaying = state === 'playing';
      const time = (await playerRef.current?.getCurrentTime()) ?? 0;
      setPlaying(isPlaying);
      socketRef.current?.emit('player:update', {
        roomId: room,
        playing: isPlaying,
        time,
      });
    }
  }

  function onReady() {
    readyRef.current = true;
    playerRef.current?.seekTo(targetTimeRef.current, true);
  }

  // 1) carregando o login salvo
  if (booting) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  // 2) login e cadastro
  if (!session) {
    return (
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Text style={styles.title}>Oranz</Text>
        <Text style={styles.subtitle}>
          {mode === 'login' ? 'Entre na sua conta' : 'Crie sua conta'}
        </Text>

        {mode === 'register' && (
          <TextInput
            style={styles.input}
            placeholder="Seu nome"
            value={name}
            onChangeText={setName}
          />
        )}
        <TextInput
          style={styles.input}
          placeholder="E-mail"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          style={styles.input}
          placeholder="Senha (mínimo 6 caracteres)"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <Button
          title={loading ? 'Aguarde...' : mode === 'login' ? 'Entrar' : 'Cadastrar'}
          onPress={handleAuth}
          disabled={loading}
        />
        <View style={{ height: 12 }} />
        <Button
          title={mode === 'login' ? 'Não tenho conta' : 'Já tenho conta'}
          color="#666"
          onPress={() => setMode(mode === 'login' ? 'register' : 'login')}
        />
      </KeyboardAvoidingView>
    );
  }

  // 3) escolher a sala
  if (!joined) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Olá, {session.user.name}</Text>
        <TextInput
          style={styles.input}
          placeholder="Código da sala (ex: ABX92K)"
          autoCapitalize="characters"
          value={roomId}
          onChangeText={setRoomId}
        />
        <Button title="Entrar na sala" onPress={joinRoom} />
        <View style={{ height: 12 }} />
        <Button title="Sair da conta" color="#666" onPress={logout} />
      </View>
    );
  }

  // 4) dentro da sala
  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.title, { flex: 1, marginBottom: 0 }]}>
          Sala {room} {isHost ? '(host)' : ''}
        </Text>
        <Button title="Sair" color="#666" onPress={leaveRoom} />
      </View>

      {isHost && (
        <View style={styles.row}>
          <TextInput
            style={[styles.input, { flex: 1, marginBottom: 0 }]}
            placeholder="Cole o link do YouTube"
            autoCapitalize="none"
            value={link}
            onChangeText={setLink}
          />
          <Button title="Carregar" onPress={loadVideo} />
        </View>
      )}

      {videoId ? (
        <View pointerEvents={isHost ? 'auto' : 'none'} style={{ marginTop: 8 }}>
          <YoutubePlayer
            ref={playerRef}
            height={220}
            videoId={videoId}
            play={playing}
            onReady={onReady}
            onChangeState={onStateChange}
          />
        </View>
      ) : (
        <Text style={styles.system}>Nenhum vídeo carregado ainda.</Text>
      )}

      <FlatList
        style={{ flex: 1 }}
        data={messages}
        keyExtractor={(m) => m.id}
        renderItem={({ item }) => (
          <Text style={item.system ? styles.system : styles.msg}>
            {item.system ? item.text : `${item.user}: ${item.text}`}
          </Text>
        )}
      />

      <View style={styles.row}>
        <TextInput
          style={[styles.input, { flex: 1, marginBottom: 0 }]}
          placeholder="Digite uma mensagem"
          value={text}
          onChangeText={setText}
          onSubmitEditing={sendMessage}
        />
        <Button title="Enviar" onPress={sendMessage} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, paddingTop: 60, backgroundColor: '#fff' },
  center: { justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: 'bold', marginBottom: 12 },
  subtitle: { fontSize: 16, color: '#666', marginBottom: 16 },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 8 },
  msg: { paddingVertical: 4, fontSize: 16 },
  system: { paddingVertical: 4, fontSize: 14, color: '#888', fontStyle: 'italic' },
});