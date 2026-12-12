import { tr, useLanguage } from '@/services/language';
import { LanguageButton } from './preferences';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useApp } from '@/context/app';
import { Button, Card, Heading, Input, Page, colors } from './ui';

export function AuthScreen() {
  useLanguage();
  const { authenticate } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    if (mode === 'register' && (!name.trim() || password !== confirm || !agreed)) { setError(tr('이름, 비밀번호 확인, 데이터 저장 안내를 확인해 주세요.', 'Check your name, passwords and storage acknowledgement.')); return; }
    setBusy(true); setError('');
    try { await authenticate(mode, { name, email, password }); }
    catch (cause) { setError(cause instanceof Error ? cause.message : tr('로그인에 실패했습니다.', 'Could not sign in.')); }
    finally { setBusy(false); }
  };
  return <Page>
    <View style={{ paddingTop: 42, paddingBottom: 20 }}><Text style={{ fontSize: 48 }}>🌱</Text></View>
    <Heading eyebrow={tr('쑥쑥찰칵', 'Ssukssuk Chalkak')} title={tr('우리 아이의 매일을\n차곡차곡 담아요', 'Every day with your child, one memory at a time')} subtitle={tr('사진과 육아 기록을 한곳에서 시작해 보세요.', 'Keep photos and care logs together.')} />
    <Card>
      <View style={{ flexDirection: 'row', marginBottom: 20, gap: 8 }}>{(['register', 'login'] as const).map((item) => <Pressable key={item} onPress={() => { setMode(item); setError(''); }} style={{ flex: 1, padding: 12, borderRadius: 10, backgroundColor: mode === item ? colors.pale : '#F7F7F3', alignItems: 'center' }}><Text style={{ color: mode === item ? colors.green : colors.muted, fontWeight: '800' }}>{item === 'register' ? tr('회원가입', 'Sign up') : tr('로그인', 'Sign in')}</Text></Pressable>)}</View>
      {mode === 'register' && <Input label={tr('이름', 'Name')} value={name} onChangeText={setName} placeholder={tr('보호자 이름', 'Parent name')} />}
      <Input label={tr('이메일', 'Email')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@example.com" />
      <Input label={tr('비밀번호', 'Password')} value={password} onChangeText={setPassword} secureTextEntry placeholder={tr('8자 이상', '8 or more characters')} />
      {mode === 'register' && <><Input label={tr('비밀번호 확인', 'Confirm password')} value={confirm} onChangeText={setConfirm} secureTextEntry placeholder={tr('비밀번호 다시 입력', 'Repeat password')} /><Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18, marginBottom: 8 }}>{tr('계정과 아이 정보, 사진, 기록은 연결된 서버에 저장됩니다.', 'Your account, child details and photos are stored on the connected server.')}</Text><Pressable onPress={() => setAgreed(!agreed)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 }}><Text style={{ color: colors.green, fontSize: 18 }}>{agreed ? '☑' : '□'}</Text><Text style={{ color: colors.ink, fontSize: 13 }}>{tr('데이터 저장 안내를 확인했습니다.', 'I understand where my data is stored.')}</Text></Pressable></>}
      {!!error && <Text style={{ color: '#C94B4B', marginTop: 8 }}>{error}</Text>}
      {busy ? <ActivityIndicator style={{ marginTop: 24 }} color={colors.green} /> : <Button title={mode === 'register' ? tr('시작하기', 'Get started') : tr('로그인', 'Sign in')} onPress={() => void submit()} />}
    </Card>
    <LanguageButton />
  </Page>;
}
