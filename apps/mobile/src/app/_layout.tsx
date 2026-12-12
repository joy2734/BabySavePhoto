import { usePushNavigation } from '@/services/push';
import { useEffect } from 'react';
import { initLanguage, useLanguage } from '@/services/language';
import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Text } from 'react-native';
import { AppProvider, useApp } from '@/context/app';
import { AuthScreen } from '@/components/auth';
import { colors } from '@/components/ui';

export default function RootLayout() {
  return <AppProvider><AppShell /></AppProvider>;
}
function AppShell() {
  const { t } = useLanguage();
  useEffect(() => { void initLanguage().catch(() => {}); }, []);
  const { loading, user, token, selectChild } = useApp();
  usePushNavigation(token, selectChild);
  if (loading) return <ActivityIndicator style={{ flex: 1, backgroundColor: colors.cream }} color={colors.green} />;
  if (!user) return <AuthScreen />;
  return (
    <>
      <StatusBar style="dark" />
      <Tabs screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.green,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: '#fff', borderTopColor: colors.line, height: 66 },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '700', marginBottom: 8 },
      }}>
        <Tabs.Screen name="index" options={{ title: t('홈', 'Home'), tabBarIcon: () => <Text>⌂</Text> }} />
        <Tabs.Screen name="album" options={{ title: t('앨범', 'Album'), tabBarIcon: () => <Text>▧</Text> }} />
        <Tabs.Screen name="family" options={{ title: t('가족', 'Family'), tabBarIcon: () => <Text>◇</Text> }} />
        <Tabs.Screen name="care"  options={{ title: t('기록', 'Logs'), tabBarIcon: () => <Text>♡</Text> }} />
        <Tabs.Screen name="notifications" options={{ title: t('알림', 'Alerts'), tabBarIcon: () => <Text>♧</Text> }} />
        <Tabs.Screen name="profile" options={{ title: t('설정', 'Settings'), tabBarIcon: () => <Text>☻</Text> }} />
      </Tabs>
    </>
  );
}
