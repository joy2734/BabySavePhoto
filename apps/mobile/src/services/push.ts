import { useEffect } from 'react';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { api, type Notification } from './api';

export function usePushNavigation(token: string | null, selectChild: (id: string) => void) {
  useEffect(() => {
    if (!token || Platform.OS === 'web' || Constants.appOwnership === 'expo') return;
    let active = true;
    let dispose: (() => void) | undefined;
    void import('expo-notifications').then(notifications => {
      if (!active) return;
      notifications.setNotificationHandler({ handleNotification: async () => ({
        shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
      }) });
      const open = async (response: import('expo-notifications').NotificationResponse) => {
        const id = response.notification.request.content.data?.notificationId;
        if (typeof id !== 'string') return;
        notifications.clearLastNotificationResponse();
        try {
          const { notifications: alerts } = await api<{ notifications: Notification[] }>('/notifications', { token });
          const alert = alerts.find(item => item.id === id);
          if (!active || !alert) return;
          selectChild(alert.childId);
          router.push(alert.postId ? { pathname: '/family', params: { postId: alert.postId } } : '/album');
          await api('/notifications/' + alert.id + '/read', { method: 'PATCH', token });
        } catch { if (active) router.push('/notifications'); }
      };
      const listener = notifications.addNotificationResponseReceivedListener(open);
      dispose = () => listener.remove();
      const last = notifications.getLastNotificationResponse();
      if (last) void open(last);
    }).catch(() => console.warn('Push notifications unavailable'));
    return () => { active = false; dispose?.(); };
  }, [token, selectChild]);
}
