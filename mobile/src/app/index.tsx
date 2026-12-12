import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/auth';
import { useTheme } from '../theme/theme';
import { Button, Field, IconButton, Logo, Screen } from '../components/oranz-ui';

// sem letras e números que se confundem (0, O, 1, I)
function randomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

export default function Inicio() {
  const { colors, mode, toggleMode } = useTheme();
  const { session, signOut } = useAuth();
  const router = useRouter();

  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState('');

  const firstName = session?.user.name.split(' ')[0] ?? '';

  function createRoom() {
    router.push({ pathname: '/sala', params: { code: randomCode() } });
  }

  function joinRoom() {
    const c = code.trim().toUpperCase();
    if (!c) return;
    setCode('');
    setJoining(false);
    router.push({ pathname: '/sala', params: { code: c } });
  }

  return (
    <Screen>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 24,
        }}
      >
        <Logo />
        <IconButton
          name={mode === 'dark' ? 'sunny-outline' : 'moon-outline'}
          onPress={toggleMode}
        />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        <Text style={{ color: colors.muted, fontSize: 15 }}>Olá, {firstName}</Text>
        <Text style={{ color: colors.text, fontSize: 30, fontWeight: '800', marginTop: 2 }}>
          Assista junto.
        </Text>
        <Text style={{ color: colors.muted, fontSize: 15, marginTop: 4, marginBottom: 20 }}>
          Compartilhe histórias, mesmo à distância.
        </Text>

        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 24,
            padding: 20,
            borderWidth: 1,
            borderColor: colors.border,
            gap: 12,
          }}
        >
          <View style={{ alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <Ionicons name="film-outline" size={36} color={colors.accent} />
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700' }}>
              Sua próxima sessão começa aqui
            </Text>
          </View>

          <Button title="Criar uma sala" onPress={createRoom} />

          {joining ? (
            <View>
              <Field
                placeholder="Código da sala (ex: ABX92K)"
                autoCapitalize="characters"
                autoFocus
                value={code}
                onChangeText={setCode}
                style={{ backgroundColor: colors.bg }}
              />
              <Button title="Entrar" variant="outline" onPress={joinRoom} />
            </View>
          ) : (
            <Button
              title="Entrar em uma sala"
              variant="outline"
              onPress={() => setJoining(true)}
            />
          )}
        </View>

        {/* temporário: o botão de sair vai para a aba Perfil na Fase 2 */}
        <Button
          title="Sair da conta"
          variant="ghost"
          onPress={signOut}
          style={{ marginTop: 24 }}
        />
      </ScrollView>
    </Screen>
  );
}