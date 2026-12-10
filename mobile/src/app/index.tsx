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
} from 'react-native';
import YoutubePlayer, { YoutubeIframeRef } from 'react-native-youtube-iframe';
import { io, Socket } from 'socket.io-client';

const SERVER_URL = 'http://192.168.15.13:3000';

type Msg = { id: string; user?: string; text: string; system?: boolean };

function extractVideoId(input: string): string | null {
  const match = input.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : null;
}

export default function HomeScreen() {
  const [user, setUser] = useState('');
  const [roomId, setRoomId] = useState('');
  const [joined, setJoined] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState('');

  const [isHost, setIsHost] = useState(false);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [link, setLink] = useState('');

  const socketRef = useRef<Socket | null>(null);
  const playerRef = useRef<YoutubeIframeRef>(null);
  const readyRef = useRef(false);
  const targetTimeRef = useRef(0);

  const room = roomId.trim().toUpperCase();

  useEffect(() => {
    readyRef.current = false;
  }, [videoId]);

  useEffect(() => {
    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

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
    if (!user.trim() || !room) return;
    const socket = io(SERVER_URL);
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('room:join', { roomId: room, user: user.trim() });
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
    socketRef.current?.emit('chat:message', {
      roomId: room,
      user: user.trim(),
      text: text.trim(),
    });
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

  if (!joined) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Oranz</Text>
        <TextInput
          style={styles.input}
          placeholder="Seu nome"
          value={user}
          onChangeText={setUser}
        />
        <TextInput
          style={styles.input}
          placeholder="Código da sala (ex: ABX92K)"
          autoCapitalize="characters"
          value={roomId}
          onChangeText={setRoomId}
        />
        <Button title="Entrar na sala" onPress={joinRoom} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Text style={styles.title}>
        Sala {room} {isHost ? '(você é o host)' : ''}
      </Text>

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
  title: { fontSize: 22, fontWeight: 'bold', marginBottom: 12 },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 8 },
  msg: { paddingVertical: 4, fontSize: 16 },
  system: { paddingVertical: 4, fontSize: 14, color: '#888', fontStyle: 'italic' },
});