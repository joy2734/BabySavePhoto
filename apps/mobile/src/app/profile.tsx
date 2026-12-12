import { tr, useLanguage } from '@/services/language';
import { Preferences } from '@/components/preferences';
import { useEffect, useState } from 'react';
import { pickPhoto } from '@/services/photo';
import { Image, Text, View } from 'react-native';
import { useApp } from '@/context/app';
import { api, type User } from '@/services/api';
import { Button, Card, ChildPicker, Heading, Input, Page, SectionTitle, colors } from '@/components/ui';

export default function ProfileScreen() {
  useLanguage();
  const { selectedChild } = useApp();
  return <ProfileForm key={selectedChild?.id} />;
}

function ProfileForm() {
  useLanguage();
  const { token, user, selectedChild, refreshChildren, updateProfile, logout } = useApp();
  const [accountName, setAccountName] = useState('');
  const [name, setName] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [avatar, setAvatar] = useState<string | null>(null);
  const [birthDate, setBirthDate] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [invite, setInvite] = useState<{ code: string; expiresAt: string } | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [members, setMembers] = useState<User[]>([]);
  useEffect(() => { setAccountName(user?.name ?? ''); }, [user?.name]);
  useEffect(() => {
    setName(selectedChild?.name ?? '');
    setBirthDate(selectedChild?.birthDate ?? '');
    setDueDate(selectedChild?.dueDate ?? '');
    setAvatar(selectedChild?.avatar ?? null);
  }, [selectedChild]);
  const chooseAvatar = async () => {
    setBusy(true); setError(''); setMessage('');
    try {
      const photo = await pickPhoto(false, true);
      if (photo) setAvatar(photo.dataUri);
    } catch (cause) { setError(cause instanceof Error ? cause.message : tr('사진 선택에 실패했습니다.', 'Could not select photo.')); }
    finally { setBusy(false); }
  };
  useEffect(() => {
    setInvite(null);
    if (token && selectedChild) void api<{ members: User[] }>(`/children/${selectedChild.id}/members`, { token }).then((result) => setMembers(result.members)).catch(() => setMembers([]));
  }, [token, selectedChild?.id]);
  const save = async () => {
    if (!selectedChild || !token) return;
    setBusy(true); setError(''); setMessage('');
    try { await api(`/children/${selectedChild.id}`, { method: 'PATCH', token, body: { name, birthDate: birthDate || null, dueDate: dueDate || null, avatar: avatar === (selectedChild.avatar ?? null) ? undefined : avatar } }); await refreshChildren(); setMessage(tr('아이 정보가 저장되었습니다.', 'Child profile saved.')); }
    catch (cause) { setError(cause instanceof Error ? cause.message : tr('저장에 실패했습니다.', 'Could not save.')); }
    finally { setBusy(false); }
  };
  const saveAccount = async () => {
    setBusy(true); setError(''); setMessage('');
    try { await updateProfile({ name: accountName }); setMessage(tr('계정 정보가 저장되었습니다.', 'Account saved.')); }
    catch (cause) { setError(cause instanceof Error ? cause.message : tr('계정 정보를 저장하지 못했습니다.', 'Could not save account.')); }
    finally { setBusy(false); }
  };
  const makeInvite = async () => {
    if (!token || !selectedChild) return;
    setBusy(true); setError('');
    try { const result = await api<{ invite: { code: string; expiresAt: string } }>(`/children/${selectedChild.id}/invites`, { method: 'POST', token }); setInvite(result.invite); }
    catch (cause) { setError(cause instanceof Error ? cause.message : tr('초대 코드를 만들지 못했습니다.', 'Could not create invite.')); }
    finally { setBusy(false); }
  };
  const join = async () => {
    if (!token) return;
    setBusy(true); setError(''); setMessage('');
    try { await api('/family/join', { method: 'POST', token, body: { code: joinCode } }); await refreshChildren(); setJoinCode(''); setMessage(tr('가족 앨범에 참여했습니다.', 'Joined family album.')); }
    catch (cause) { setError(cause instanceof Error ? cause.message : tr('참여하지 못했습니다.', 'Could not join.')); }
    finally { setBusy(false); }
  };
  return <Page>
    <Heading eyebrow="MY FAMILY" title={tr('내 정보', 'Settings')} subtitle={tr('계정과 아이 프로필을 관리해요.', 'Manage your account and child profiles.')} />
    <Card><Text style={{ color: colors.muted, marginBottom: 14 }}>{tr('보호자 계정', 'Account')} · {user?.email}</Text><Input label={tr('표시 이름', 'Display name')} value={accountName} onChangeText={setAccountName} placeholder={tr('보호자 이름', 'Parent name')} /><Button title={busy ? tr('저장 중...', 'Saving…') : tr('계정 정보 저장', 'Save account')} onPress={() => void saveAccount()} disabled={busy || !accountName.trim()} /></Card>
    <SectionTitle title={tr('아이 프로필', 'Child profile')} />
    <ChildPicker />
    {selectedChild && selectedChild.ownerId === user?.id && <Card>
      {avatar && <Image source={{ uri: avatar }} style={{ width: 88, height: 88, borderRadius: 44, alignSelf: 'center' }} />}
      <Text style={{ color: colors.muted, marginVertical: 12 }}>{tr('프로필 사진은 초대한 가족에게도 보여요.', 'Family members can see this photo.')}</Text>
      <Button secondary title={avatar ? tr('프로필 사진 변경', 'Change profile photo') : tr('프로필 사진 선택', 'Choose profile photo')} disabled={busy} onPress={() => void chooseAvatar()} />
      {avatar && <Button secondary title={tr('사진 지우기', 'Remove photo')} disabled={busy} onPress={() => setAvatar(null)} />}
      <Input label={tr('아이 이름', 'Child’s name')} value={name} onChangeText={setName} />
      {!selectedChild.birthDate && <Input label={tr('출산예정일', 'Due date')} value={dueDate} onChangeText={setDueDate} placeholder="YYYY-MM-DD" />}
      <Input label={selectedChild.birthDate ? tr('생년월일', 'Date of birth') : tr('출산 후 생년월일 입력', 'Add date of birth after delivery')} value={birthDate} onChangeText={setBirthDate} placeholder="YYYY-MM-DD" />
      {!selectedChild.birthDate && <Text style={{ color: colors.muted, marginBottom: 12 }}>{tr('생년월일을 저장하면 출산 전 상태로 돌아갈 수 없어요.', 'Saving a birth date ends pregnancy mode permanently.')}</Text>}
      <Button title={busy ? tr('처리 중...', 'Working…') : tr('변경사항 저장', 'Save changes')} onPress={() => void save()} disabled={busy} />
    </Card>}
    <SectionTitle title={tr('가족 앨범', 'Family album')} />
    {selectedChild && <Card><Text style={{ color: colors.ink, fontWeight: '800', marginBottom: 8 }}>{selectedChild.name}{tr('의 가족', ' · Family')}</Text><Text style={{ color: colors.muted, marginBottom: 14 }}>{members.map((member) => member.name).join(' · ') || tr('가족 정보를 불러오는 중입니다.', 'Loading family members…')}</Text>{selectedChild.ownerId === user?.id && <><Button title={tr('초대 코드 만들기', 'Create invite code')} secondary onPress={() => void makeInvite()} disabled={busy} />{invite && <View style={{ backgroundColor: colors.pale, borderRadius: 12, padding: 15, marginTop: 14 }}><Text selectable style={{ color: colors.green, fontSize: 22, fontWeight: '800', letterSpacing: 2 }}>{invite.code}</Text><Text style={{ color: colors.muted, marginTop: 5, fontSize: 12 }}>{tr('24시간 동안 1회 사용할 수 있어요.', 'Single use within 24 hours.')}</Text></View>}</>}</Card>}
    <Card><Input label={tr('초대 코드로 참여', 'Enter invite code')} value={joinCode} onChangeText={setJoinCode} autoCapitalize="characters" placeholder={tr('가족에게 받은 코드 입력', 'Code from family')} /><Button title={tr('가족 앨범 참여', 'Join family album')} secondary onPress={() => void join()} disabled={busy || !joinCode.trim()} /></Card>
    {!!error && <Text style={{ color: '#C94B4B' }}>{error}</Text>}{!!message && <Text style={{ color: colors.green }}>{message}</Text>}
    <SectionTitle title={tr('계정', 'Account')} />
    <Preferences />
    <Button title={tr('로그아웃', 'Sign out')} secondary onPress={() => void logout()} />
    <View style={{ height: 20 }} />
    <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>{tr('데이터는 연결된 서버에 저장됩니다.', 'Data is stored on the connected server.')}</Text>
  </Page>;
}
