import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync, rmSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

process.env.DATA_FILE = join(tmpdir(), `ssukssuk-api-${randomUUID()}.json`);
const { createApp } = await import('./app.js');
const { videoPath } = await import('./video.js');
const server = createApp().listen(0);
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Could not start test server');
const base = `http://127.0.0.1:${address.port}/api`;
after(() => { server.close(); rmSync(process.env.DATA_FILE + '.videos', { recursive: true, force: true }); try { unlinkSync(process.env.DATA_FILE!); } catch {} });

async function request(path: string, method = 'GET', token?: string, body?: object) {
  const response = await fetch(`${base}${path}`, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: response.status, json: response.status === 204 ? null : await response.json() as any };
}

test('회원별 아이·사진·육아 기록 분리와 입력 검증', async () => {
  const first = await request('/auth/register', 'POST', undefined, { name: '엄마', email: 'a@example.com', password: 'password123' });
  assert.equal(first.status, 201);
  const token = first.json.token as string;
  assert.equal((await request('/me', 'PATCH', token, { name: '' })).status, 400);
  assert.equal((await request('/me', 'PATCH', token, { name: '새 이름' })).json.user.name, '새 이름');
  assert.equal((await request('/me', 'GET', token)).json.user.name, '새 이름');
  assert.equal((await request('/auth/register', 'POST', undefined, { name: '중복', email: 'a@example.com', password: 'password123' })).status, 409);
  assert.equal((await request('/auth/login', 'POST', undefined, { email: 'a@example.com', password: 'wrongpass' })).status, 401);
  const other = await request('/auth/register', 'POST', undefined, { name: '아빠', email: 'b@example.com', password: 'password123' });
  const otherToken = other.json.token as string;
  assert.equal((await request('/children', 'POST', token, { name: '아이', birthDate: '2025-02-30' })).status, 400);
  const created = await request('/children', 'POST', token, { name: '아이', birthDate: '2025-02-01' });
  assert.equal(created.status, 201);
  const childId = created.json.child.id as string;
  assert.equal((await request(`/children/${childId}/photos`, 'GET', otherToken)).status, 404);
  assert.equal((await request(`/children/${childId}/care`, 'GET', otherToken)).status, 404);
  const start = '2026-01-01T09:00:00.000Z', end = '2026-01-01T10:00:00.000Z';
  assert.equal((await request(`/children/${childId}/care`, 'POST', token, { type: 'sleep', startedAt: end, endedAt: start })).status, 400);
  assert.equal((await request(`/children/${childId}/care`, 'POST', token, { type: 'sleep', startedAt: start, endedAt: end })).status, 201);
  assert.equal((await request(`/children/${childId}/care`, 'POST', token, { type: 'sleep', startedAt: start, endedAt: end })).status, 409);
  assert.equal((await request(`/children/${childId}/care`, 'POST', token, { type: 'sleep', startedAt: '2026-01-01T09:30:00.000Z', endedAt: '2026-01-01T10:30:00.000Z' })).status, 409);
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==';
  const photo = await request(`/children/${childId}/photos`, 'POST', token, { dataUri: `data:image/png;base64,${png}` });
  assert.equal(photo.status, 201);
  assert.equal((await request(`/photos/${photo.json.photo.id}`, 'PATCH', otherToken, { favorite: true })).status, 404);
  assert.equal((await request(`/photos/${photo.json.photo.id}`, 'PATCH', token, { favorite: true, caption: '첫 사진' })).json.photo.caption, '첫 사진');
  assert.equal((await request('/children', 'GET', otherToken)).json.children.length, 0);
  const invite = await request(`/children/${childId}/invites`, 'POST', token);
  assert.equal(invite.status, 201);
  assert.equal((await request('/family/join', 'POST', otherToken, { code: invite.json.invite.code })).status, 200);
  assert.equal((await request('/children', 'GET', otherToken)).json.children.length, 1);
  assert.equal((await request(`/children/${childId}/photos`, 'GET', otherToken)).json.photos.length, 0);
  assert.equal((await request(`/children/${childId}/care`, 'GET', otherToken)).status, 404);
  assert.equal((await request(`/photos/${photo.json.photo.id}`, 'PATCH', token, { visibility: 'family' })).status, 200);
  assert.equal((await request(`/children/${childId}/photos`, 'GET', otherToken)).json.photos.length, 1);
  assert.equal((await request(`/photos/${photo.json.photo.id}/likes`, 'POST', otherToken)).json.likes.length, 1);
  assert.equal((await request(`/photos/${photo.json.photo.id}/comments`, 'POST', otherToken, { body: '귀여워요' })).json.comment.body, '귀여워요');
  const alerts = await request('/notifications', 'GET', token);
  assert.equal(alerts.json.notifications.length, 3);
  const alertId = alerts.json.notifications[0].id as string;
  assert.equal((await request(`/notifications/${alertId}/read`, 'PATCH', otherToken)).status, 404);
  assert.ok((await request(`/notifications/${alertId}/read`, 'PATCH', token)).json.notification.readAt);
  assert.equal((await request('/me')).status, 401);
});

test('출산 전 프로필, 가족 권한, 출생 전환과 프로필 사진 삭제', async () => {
  const register = async (email: string) => (await request('/auth/register', 'POST', undefined, { name: '가족', email, password: 'password123' })).json.token;
  const owner = await register('owner@example.com');
  const member = await register('member@example.com');
  const name = '튼튼이';
  assert.equal((await request('/children', 'POST', owner, { name, dueDate: '2027-02-29' })).status, 400);
  const created = await request('/children', 'POST', owner, { name, dueDate: '2027-02-28' });
  assert.equal(created.status, 201);
  assert.equal(created.json.child.birthDate, null);
  const path = '/children/' + created.json.child.id;
  const patch = (body: object) => request(path, 'PATCH', owner, body);
  const record = { type: 'diaper', detail: '소변', startedAt: '2026-01-02T10:00:00Z' };
  assert.equal((await request(path + '/care', 'POST', owner, record)).status, 400);
  assert.equal((await patch({ avatar: 'data:image/png;base64,YWJj' })).status, 400);
  const avatar = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==';
  assert.equal((await patch({ avatar })).json.child.avatar, avatar);
  assert.equal((await request('/children', 'GET', member)).json.children.length, 0);
  const invite = await request(path + '/invites', 'POST', owner);
  await request('/family/join', 'POST', member, { code: invite.json.invite.code });
  assert.equal((await request('/children', 'GET', member)).json.children[0].avatar, avatar);
  assert.equal((await request(path, 'PATCH', member, { avatar: null })).status, 404);
  assert.equal((await patch({ birthDate: '2026-01-01' })).json.child.avatar, avatar);
  assert.equal((await request(path + '/care', 'POST', owner, record)).status, 201);
  assert.equal((await patch({ birthDate: null })).status, 400);
  assert.equal((await patch({ avatar: null })).json.child.avatar, undefined);
});

test('동영상 형식, 비공개, 가족 공유, 구간 요청, 공개 철회와 파일 삭제', async () => {
  const signup = async (email: string) => (await request('/auth/register', 'POST', undefined, { name: '가족', email, password: 'password123' })).json.token;
  const owner = await signup('video@example.com');
  const family = await signup('viewer@example.com');
  const child = (await request('/children', 'POST', owner, { name: '아기', dueDate: '2027-05-10' })).json.child;
  const path = '/children/' + child.id;
  const invite = await request(path + '/invites', 'POST', owner);
  const upload = (body: Buffer, token = owner) => fetch(base + path + '/videos', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'video/mp4' }, body,
  });
  // Container structure only. Codec decoding belongs to the device player.
  const box = (name: string, payload: Buffer) => {
    const header = Buffer.alloc(8);
    header.writeUInt32BE(8 + payload.length);
    header.write(name, 4);
    return Buffer.concat([header, payload]);
  };
  const handler = box('hdlr', Buffer.concat([Buffer.alloc(8), Buffer.from('vide')]));
  const video = Buffer.concat([box('ftyp', Buffer.from('isom0000')), box('moov', box('trak', box('mdia', handler))), box('mdat', Buffer.from('sample'))]);
  assert.equal((await upload(video, family)).status, 404);
  assert.equal((await upload(video.subarray(0, 20))).status, 400);
  await request('/family/join', 'POST', family, { code: invite.json.invite.code });
  const response = await upload(video);
  assert.equal(response.status, 201);
  const { photo } = await response.json() as any;
  assert.equal(photo.visibility, 'private');
  const endpoint = '/photos/' + photo.id;
  const play = () => fetch(base + endpoint + '/video', { headers: { Authorization: 'Bearer ' + family, Range: 'bytes=4-7' } });
  assert.equal((await play()).status, 404);
  assert.equal((await request(endpoint, 'PATCH', family, { visibility: 'family' })).status, 404);
  await request(endpoint, 'PATCH', owner, { visibility: 'family' });
  const partial = await play();
  assert.equal(partial.status, 206);
  assert.equal(await partial.text(), 'ftyp');
  assert.equal((await request(path + '/photos', 'GET', family)).json.photos[0].videoType, 'video/mp4');
  await request(endpoint, 'PATCH', owner, { visibility: 'private' });
  assert.equal((await play()).status, 404);
  assert.equal((await request(endpoint, 'DELETE', owner)).status, 204);
  assert.equal(existsSync(videoPath(photo.id)), false);
});

test('임신 일기 소유권, 날짜 검증, 출산 전후 보존과 수정·삭제', async () => {
  const signup = async (email: string) => (await request('/auth/register', 'POST', undefined, { name: '가족', email, password: 'password123' })).json.token;
  const owner = await signup('diary@example.com');
  const member = await signup('diary-member@example.com');
  const create = async () => (await request('/children', 'POST', owner, { name: '봄이', dueDate: '2025-06-01' })).json.child.id;
  const path = '/children/' + await create();
  const other = '/children/' + await create();
  const diary = path + '/diary';
  const invite = await request(path + '/invites', 'POST', owner);
  assert.equal((await request('/family/join', 'POST', member, { code: invite.json.invite.code })).status, 200);
  const input = { date: '2025-05-29', body: ' 첫 편지 ' };
  for (const invalid of [{ date: '2025-02-29' }, { date: '9999-01-01' }, { body: ' ' }, { body: '가'.repeat(2001) }])
    assert.equal((await request(diary, 'POST', owner, { ...input, ...invalid })).status, 400);
  const saved = await request(diary, 'POST', owner, input);
  assert.equal(saved.status, 201);
  const endpoint = diary + '/' + saved.json.entry.id;
  assert.equal(saved.json.entry.body, '첫 편지');
  assert.equal((await request(diary, 'GET', member)).status, 404);
  assert.equal((await request(diary, 'POST', member, input)).status, 404);
  assert.equal((await request(endpoint, 'PATCH', member, input)).status, 404);
  assert.equal((await request(endpoint, 'DELETE', member)).status, 404);
  assert.equal((await request(other + '/diary/' + saved.json.entry.id, 'DELETE', owner)).status, 404);
  assert.equal((await request(path, 'PATCH', owner, { birthDate: '2025-05-30', dueDate: null })).status, 400);
  assert.equal((await request(path, 'PATCH', owner, { birthDate: '2025-05-30' })).status, 200);
  assert.equal((await request(diary, 'GET', owner)).json.entries[0].body, '첫 편지');
  assert.equal((await request(endpoint, 'PATCH', owner, { ...input, date: '2025-05-31' })).status, 400);
  assert.equal((await request(endpoint, 'PATCH', owner, { ...input, body: '두 번째 편지' })).json.entry.body, '두 번째 편지');
  assert.equal((await request(endpoint, 'DELETE', owner)).status, 204);
  assert.deepEqual((await request(diary, 'GET', owner)).json.entries, []);
});
