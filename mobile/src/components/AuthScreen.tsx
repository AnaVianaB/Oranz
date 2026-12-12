import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useAuth } from '../context/auth';
import { useTheme } from '../theme/theme';
import { Button, Field, IconButton, Logo, Screen } from './oranz-ui';

export default function AuthScreen() {
  const { colors, mode, toggleMode } = useTheme();
  const { signIn, signUp } = useAuth();

  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (loading) return;
    setLoading(true);
    try {
      if (isLogin) await signIn(email.trim(), password);
      else await signUp(name.trim(), email.trim(), password);
    } catch (err) {
      Alert.alert('Ops', err instanceof Error ? err.message : 'Erro inesperado.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={{ alignItems: 'flex-end' }}>
          <IconButton
            name={mode === 'dark' ? 'sunny-outline' : 'moon-outline'}
            onPress={toggleMode}
          />
        </View>

        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Logo size={44} />
          <Text
            style={{ color: colors.text, fontSize: 24, fontWeight: '700', marginTop: 16 }}
          >
            Assista junto, onde estiver.
          </Text>
          <Text style={{ color: colors.muted, fontSize: 15, marginTop: 6, marginBottom: 24 }}>
            Compartilhe histórias, mesmo à distância.
          </Text>

          <View
            style={{
              backgroundColor: colors.surface,
              borderRadius: 20,
              padding: 18,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <Text
              style={{ color: colors.text, fontSize: 18, fontWeight: '700', marginBottom: 14 }}
            >
              {isLogin ? 'Entrar na conta' : 'Criar conta'}
            </Text>

            {!isLogin && (
              <Field
                placeholder="Seu nome"
                value={name}
                onChangeText={setName}
                style={{ backgroundColor: colors.bg }}
              />
            )}
            <Field
              placeholder="E-mail"
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              style={{ backgroundColor: colors.bg }}
            />
            <Field
              placeholder="Senha (mínimo 6 caracteres)"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              style={{ backgroundColor: colors.bg }}
            />

            <Button
              title={loading ? 'Aguarde...' : isLogin ? 'Entrar' : 'Cadastrar'}
              onPress={submit}
              disabled={loading}
            />

            <Pressable onPress={() => setIsLogin(!isLogin)} style={{ marginTop: 16 }}>
              <Text style={{ color: colors.accent, textAlign: 'center', fontWeight: '600' }}>
                {isLogin ? 'Não tenho conta' : 'Já tenho conta'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}