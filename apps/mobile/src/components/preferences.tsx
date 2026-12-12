import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import { Platform, Text } from 'react-native';
import { useApp } from '@/context/app';
import { api } from '@/services/api';
import { changeLanguage, useLanguage } from '@/services/language';
import { Button, Card, Input, styles } from './ui';

export function LanguageButton() {
  const { lang, t } = useLanguage();
  return <Button secondary title={t('언어 · English', 'Language · 한국어')} onPress={() => void changeLanguage(lang === 'en' ? 'ko' : 'en')} />;
}

export function Preferences() {
  const { lang, t } = useLanguage();
  const { token, logout } = useApp();
  const [status, setStatus] = useState({ enabled: false, available: false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [remove, setRemove] = useState(false);
  const [password, setPassword] = useState('');
  useEffect(() => {
    if (token) void api<typeof status>('/me/push', { token }).then(setStatus).catch(e => setError(e.message));
  }, [token]);
  useEffect(() => {
    if (token && status.enabled) void api('/me/push', { method: 'PATCH', token, body: { language: lang } }).catch(e => setError(e.message));
  }, [token, lang, status.enabled]);
  async function push() {
    if (!token) return;
    setBusy(true); setError('');
    try {
      if (status.enabled) await api('/me/push', { token, method: 'DELETE' });
      else {
        const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
        if (!projectId || Constants.appOwnership === 'expo') throw new Error(t('푸시가 설정된 앱 빌드가 필요합니다.', 'Install a build configured for push notifications.'));
        const notifications = await import('expo-notifications');
        if (Platform.OS === 'android') await notifications.setNotificationChannelAsync('family', {
          name: t('가족 소식', 'Family activity'), importance: notifications.AndroidImportance.DEFAULT,
        });
        const permission = await notifications.requestPermissionsAsync();
        if (!permission.granted) throw new Error(t('기기 설정에서 알림을 허용해 주세요.', 'Allow notifications in device settings.'));
        const device = await notifications.getExpoPushTokenAsync({ projectId });
        await api('/me/push', { token, method: 'PUT', body: { token: device.data, language: lang } });
      }
      setStatus({ ...status, enabled: !status.enabled });
    } catch (e) { setError(e instanceof Error ? e.message : t('설정 실패', 'Could not save')); }
    finally { setBusy(false); }
  }
  async function erase() {
    if (!token) return;
    setBusy(true); setError('');
    try { await api('/me', { method: 'DELETE', token, body: { password } }); await logout(); }
    catch (e) { setError(e instanceof Error ? e.message : t('삭제 실패', 'Could not delete')); }
    finally { setBusy(false); }
  }
  return <Card>
    <LanguageButton />
    {Platform.OS !== 'web' && <>
      <Button secondary disabled={busy || (!status.available && !status.enabled)} onPress={() => void push()}
        title={status.enabled ? t('이 기기 푸시 끄기', 'Disable push on this device') : t('이 기기 푸시 켜기', 'Enable push on this device')} />
      {!status.available && <Text style={styles.subtitle}>{t('서버 푸시 설정 전에는 앱 내 알림만 제공됩니다.', 'Only in-app notifications are available until push is configured.')}</Text>}
    </>}
    <Button secondary title={remove ? t('취소', 'Cancel') : t('계정 삭제', 'Delete account')} disabled={busy} onPress={() => { setPassword(''); setRemove(!remove); }} />
    {remove && <>
      <Text style={styles.subtitle}>{t('내가 등록한 아이의 가족 앨범 전체와 다른 가족이 올린 자료까지 삭제됩니다. 다른 앨범의 내 게시물과 사진도 삭제되며 복구할 수 없습니다.', 'This permanently deletes every album you created, including other family members’ contributions, and your posts and media in other albums.')}</Text>
      <Input label={t('비밀번호 확인', 'Confirm password')} secureTextEntry value={password} onChangeText={setPassword} />
      <Button title={t('계정과 자료 영구 삭제', 'Permanently delete account and data')} disabled={busy || !password} onPress={() => void erase()} />
    </>}
    {!!error && <Text style={{ color: '#B23C3C' }}>{error}</Text>}
  </Card>;
}
