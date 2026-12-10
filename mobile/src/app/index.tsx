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
import { io, Socket } from 'socket.io-client';

const SERVER_URL = 'http://192.168.15.13:3000';

type Msg = { id: string; user?: string; text: string; system?: boolean };

export default function HomeScreen() {
  const [user, setUser] = useState('');
  const [roomId, setRoomId] = useState('');
  const [joined, setJoined] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  const room = roomId.trim().toUpperCase();

  function joinRoom() {
    if (!user.trim() || !room) return;
    const socket = io(SERVER_URL);
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('room:join', { roomId: room, user: user.trim() });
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
      <Text style={styles.title}>Sala {room}</Text>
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
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 16 },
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