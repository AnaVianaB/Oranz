import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import YoutubePlayer, { YoutubeIframeRef } from 'react-native-youtube-iframe';
import { io, Socket } from 'socket.io-client';
import { SERVER_URL } from '../services/api';
import { useAuth } from '../context/auth';
import { Colors, useTheme } from '../theme/theme';
import { Button, Field, IconButton, Screen } from '../components/oranz-ui';

type Msg = { id: string; user?: string; text: string; system?: boolean };

function extractVideoId(input: string): string | null {
  const match = input.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : null;
}

export default function SalaScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const room = String(code ?? '').trim().toUpperCase();
  const router = useRouter();
  const { colors } = useTheme();
  const { session, signOut } = useAuth();
  const s = useMemo(() => makeStyles(colors), [colors]);

  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [isHost, setIsHost] = useState(false);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [link, setLink] = useState('');

  const socketRef = useRef<Socket | null>(null);
  const playerRef = useRef<YoutubeIframeRef>(null);
  const listRef = useRef<FlatList<Msg>>(null);
  const readyRef = useRef(false);
  const targetTimeRef = useRef(0);

  useEffect(() => {
    readyRef.current = false;
  }, [videoId]);

  async function applySync(st: {
    videoId?: string | null;
    playing: boolean;
    time: number;
  }) {
    if (st.videoId !== undefined) setVideoId(st.videoId);
    setPlaying(st.playing);
    targetTimeRef.current = st.time;

    if (readyRef.current && playerRef.current) {
      const now = await playerRef.current.getCurrentTime();
      if (Math.abs(now - st.time) > 2) {
        playerRef.current.seekTo(st.time, true);
      }
    }
  }

  // conecta ao entrar na tela e desconecta ao sair
  useEffect(() => {
    if (!session || !room) return;

    const socket = io(SERVER_URL, { auth: { token: session.token } });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('room:join', { roomId: room });
    });

    socket.on('connect_error', (err) => {
      Alert.alert('Não foi possível entrar', err.message);
      if (err.message === 'Token inválido') signOut();
      else router.replace('/');
    });

    socket.on('room:state', (st) => {
      setIsHost(st.isHost);
      applySync({ videoId: st.videoId, playing: st.playing, time: st.time });
    });

    socket.on('room:host', () => setIsHost(true));

    socket.on('player:sync', (st) => {
      applySync({ videoId: st.videoId, playing: st.playing, time: st.time });
    });

    socket.on('chat:message', (msg) => {
      setMessages((prev) => [
        ...prev,
        { ...msg, id: String(Date.now() + Math.random()) },
      ]);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, session?.token]);

  function leave() {
    router.replace('/');
  }

  function invite() {
    Share.share({ message: `Vem assistir comigo no Oranz! Entre na sala ${room}.` });
  }

  function sendMessage() {
    if (!text.trim()) return;
    socketRef.current?.emit('chat:message', { roomId: room, text: text.trim() });
    setText('');
  }

  function loadVideo() {
    const id = extractVideoId(link);
    if (!id) {
      Alert.alert('Link inválido', 'Cole um link de vídeo do YouTube.');
      return;
    }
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

  return (
    <Screen>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={s.header}>
          <IconButton name="chevron-back" onPress={leave} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={s.label}>SALA</Text>
            <View style={s.codeRow}>
              <Text style={s.code}>{room}</Text>
              {isHost && (
                <View style={s.badge}>
                  <Text style={s.badgeText}>HOST</Text>
                </View>
              )}
            </View>
          </View>
          <IconButton name="share-social-outline" onPress={invite} />
        </View>

        {isHost && (
          <View style={s.linkRow}>
            <Field
              style={{ flex: 1, marginBottom: 0 }}
              placeholder="Cole o link do YouTube"
              autoCapitalize="none"
              value={link}
              onChangeText={setLink}
            />
            <Button title="Carregar" onPress={loadVideo} />
          </View>
        )}

        {videoId ? (
          <View pointerEvents={isHost ? 'auto' : 'none'} style={s.playerBox}>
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
          <View style={s.playerPlaceholder}>
            <Text style={s.muted}>
              {isHost
                ? 'Cole um link do YouTube acima para começar.'
                : 'Aguardando o host escolher um vídeo...'}
            </Text>
          </View>
        )}

        <FlatList
          ref={listRef}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingVertical: 8 }}
          data={messages}
          keyExtractor={(m) => m.id}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          renderItem={({ item }) => {
            if (item.system) {
              return <Text style={s.systemMsg}>{item.text}</Text>;
            }
            const mine = item.user === session?.user.name;
            return (
              <View style={[s.bubbleRow, mine && { justifyContent: 'flex-end' }]}>
                <View
                  style={[
                    s.bubble,
                    { backgroundColor: mine ? colors.accent : colors.surface },
                  ]}
                >
                  {!mine && <Text style={s.bubbleUser}>{item.user}</Text>}
                  <Text style={[s.bubbleText, mine && { color: colors.onAccent }]}>
                    {item.text}
                  </Text>
                </View>
              </View>
            );
          }}
        />

        <View style={s.chatBar}>
          <Field
            style={{ flex: 1, marginBottom: 0 }}
            placeholder="Digite uma mensagem"
            value={text}
            onChangeText={setText}
            onSubmitEditing={sendMessage}
          />
          <Button title="Enviar" onPress={sendMessage} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function makeStyles(colors: Colors) {
  return StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
    label: { fontSize: 11, letterSpacing: 1.5, color: colors.muted, fontWeight: '700' },
    codeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    code: { fontSize: 24, fontWeight: '800', color: colors.text },
    badge: {
      backgroundColor: colors.accent,
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    badgeText: { color: colors.onAccent, fontSize: 11, fontWeight: '800', letterSpacing: 1 },

    linkRow: { flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 12 },

    playerBox: {
      borderRadius: 14,
      overflow: 'hidden',
      backgroundColor: '#000',
      marginBottom: 8,
    },
    playerPlaceholder: {
      height: 160,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      borderStyle: 'dashed',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 20,
      marginBottom: 8,
    },
    muted: { color: colors.muted, textAlign: 'center' },

    systemMsg: {
      textAlign: 'center',
      color: colors.muted,
      fontSize: 12,
      fontStyle: 'italic',
      marginVertical: 6,
    },
    bubbleRow: { flexDirection: 'row', marginVertical: 3 },
    bubble: { maxWidth: '80%', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 },
    bubbleUser: { color: colors.accent, fontSize: 12, fontWeight: '700', marginBottom: 2 },
    bubbleText: { color: colors.text, fontSize: 15 },

    chatBar: { flexDirection: 'row', gap: 8, alignItems: 'center', paddingTop: 8 },
  });
}