import type { Express } from 'express';
import { data, id, save, type Notification } from './store.js';

export function notify(userId: string, childId: string, message: string, photoId?: string, postId?: string, actorId?: string, english?: string) {
  const item: Notification = { id: id(), userId, childId, message, photoId, postId, actorId, english, createdAt: new Date().toISOString() };
  data().notifications.push(item);
  if (process.env.PUSH_ENABLED === 'true') setImmediate(() => {
    if (data().notifications.includes(item)) void sendPush(item).catch(() => console.warn('Push delivery failed'));
  });
}

const headers = () => ({ 'Content-Type': 'application/json', ...(process.env.EXPO_ACCESS_TOKEN ? { Authorization: 'Bearer ' + process.env.EXPO_ACCESS_TOKEN } : {}) });
type Ticket = { id?: string; status: string; details?: { error?: string } };
export async function checkReceipt(ticketId: string, token: string, send = fetch) {
  const response = await send('https://exp.host/--/api/v2/push/getReceipts', {
    method: 'POST', headers: headers(), signal: AbortSignal.timeout(10000), body: JSON.stringify({ ids: [ticketId] }),
  });
  if (!response.ok) throw new Error('Receipt request failed');
  const result = await response.json() as { data: Record<string, Ticket> };
  const receipt = result.data[ticketId];
  if (receipt?.details?.error === 'DeviceNotRegistered') {
    const session = data().sessions.find(s => s.pushToken === token);
    if (session) { delete session.pushToken; save(); }
  } else if (receipt?.status !== 'ok') console.warn('Push delivery could not be confirmed');
}

export async function sendPush(item: Notification, send = fetch) {
  const sessions = data().sessions.filter(s => s.userId === item.userId && s.pushToken && Date.parse(s.expiresAt) > Date.now());
  for (const session of sessions) {
    const token = session.pushToken;
    if (!token || !data().sessions.includes(session)) continue;
    const response = await send('https://exp.host/--/api/v2/push/send', {
      method: 'POST', signal: AbortSignal.timeout(10000),
      headers: headers(),
      body: JSON.stringify({
        to: token, sound: 'default', channelId: 'family',
        body: session.language === 'en' ? 'New activity in your family album.' : '가족 앨범에 새 소식이 있어요.',
        data: { notificationId: item.id },
      }),
    });
    if (!response.ok) throw new Error('Push failed');
    const { data: ticket } = await response.json() as { data: Ticket };
    if (ticket.status === 'ok' && ticket.id) {
      const ticketId = ticket.id;
      setTimeout(() => void checkReceipt(ticketId, token, send).catch(() => console.warn('Receipt request failed')), 15 * 60000).unref();
    } else if (ticket.details?.error === 'DeviceNotRegistered' && session.pushToken === token) {
      delete session.pushToken;
      save();
    } else if (ticket.status !== 'ok') console.warn('Push ticket rejected');
  }
}

export function pushRoutes(app: Express) {
  app.get('/api/me/push', (_req, res) => {
    const session = data().sessions.find(s => s.token === res.locals.token);
    res.json({ enabled: !!session?.pushToken, available: process.env.PUSH_ENABLED === 'true' });
  });
  app.put('/api/me/push', (req, res) => {
    const token = req.body?.token;
    if (typeof token !== 'string' || !/^(Expo|Exponent)PushToken\[[\w-]{8,200}\]$/.test(token))
      return res.status(400).json({ error: { message: '기기 알림 토큰을 확인해 주세요.' } });
    for (const session of data().sessions) {
      if (session.pushToken === token) delete session.pushToken;
      if (session.token === res.locals.token) {
        session.pushToken = token;
        session.language = req.body?.language === 'en' ? 'en' : 'ko';
      }
    }
    save(); return res.status(204).end();
  });
  app.patch('/api/me/push', (req, res) => {
    const session = data().sessions.find(s => s.token === res.locals.token);
    if (session?.pushToken) { session.language = req.body?.language === 'en' ? 'en' : 'ko'; save(); }
    res.status(204).end();
  });
  app.delete('/api/me/push', (_req, res) => {
    const session = data().sessions.find(s => s.token === res.locals.token);
    if (session) delete session.pushToken;
    save(); res.status(204).end();
  });
}
