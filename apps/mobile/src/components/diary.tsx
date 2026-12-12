import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Modal, Pressable, Text, View } from 'react-native';
import { api } from '@/services/api';
import { diaryWeek } from '@/services/pregnancy';
import { Button, Card, Empty, Heading, Input, Page, SectionTitle, colors, styles } from './ui';

type Entry = { id: string; date: string; body: string; createdAt: string };
type Props = { childId: string; token: string; dueDate: string; birthDate: string | null };
const message = (cause: unknown) => cause instanceof Error ? cause.message : '일기를 처리하지 못했어요.';

export function Diary({ childId, token, dueDate, birthDate }: Props) {
  const path = `/children/${childId}/diary`;
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [draft, setDraft] = useState<Pick<Entry, 'id' | 'date' | 'body'> | null>(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [retry, setRetry] = useState(0);

  useFocusEffect(useCallback(() => {
    let active = true;
    setLoadError('');
    void api<{ entries: Entry[] }>(path, { token }).then(result => {
      if (active) setEntries(result.entries);
    }).catch(cause => { if (active) setLoadError(message(cause)); });
    return () => { active = false; };
  }, [path, token, retry]));

  function open(entry?: Entry) {
    setConfirm(false);
    setError('');
    setDraft(entry ?? { id: '', date: birthDate ?? new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }), body: '' });
  }

  async function submit(remove = false) {
    if (!draft || busy) return;
    setBusy(true); setError('');
    try {
      const endpoint = draft.id ? `${path}/${draft.id}` : path;
      if (remove) await api(endpoint, { token, method: 'DELETE' });
      else await api(endpoint, {
        token, method: draft.id ? 'PATCH' : 'POST', body: { date: draft.date, body: draft.body },
      });
      setDraft(null);
      setEntries(null);
      setRetry(value => value + 1);
    } catch (cause) { setError(message(cause)); }
    finally { setBusy(false); }
  }

  const weeks = new Map<string, Entry[]>();
  for (const entry of entries ?? []) {
    const week = diaryWeek(dueDate, entry.date);
    if (!weeks.has(week)) weeks.set(week, []);
    weeks.get(week)!.push(entry);
  }
  return <>
    <Card style={{ backgroundColor: colors.pale }}>
      <Text style={{ color: colors.green, fontWeight: '700' }}>나만 볼 수 있는 일기</Text>
      <Text style={styles.subtitle}>출산예정일 {dueDate} 기준으로 주차를 나눠요.</Text>
      <Button title={birthDate ? '지난 임신 일기 남기기' : '오늘의 일기 쓰기'} onPress={() => open()} />
    </Card>
    {loadError ? <Card><Text>{loadError}</Text><Button title="다시 불러오기" onPress={() => setRetry(n => n + 1)} /></Card>
      : !entries ? <Text>일기를 불러오는 중이에요.</Text>
      : !entries.length ? <Empty title="첫 일기를 남겨 보세요" detail="아이에게 하고 싶은 말이나 기억에 남는 하루를 적어 보세요." />
      : Array.from(weeks, ([week, items]) => <View key={week}>
        <SectionTitle title={week + ' · ' + items.length + '편'} />
        {items.map(entry => <Card key={entry.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={styles.label}>{entry.date}</Text>
            <Pressable onPress={() => open(entry)} hitSlop={8}><Text style={styles.action}>수정 · 삭제</Text></Pressable>
          </View>
          <Text selectable style={{ color: colors.ink, lineHeight: 23 }}>{entry.body}</Text>
        </Card>)}
      </View>)}
    <Modal visible={!!draft} animationType="slide" onRequestClose={() => { if (!busy) setDraft(null); }}>
      {draft && <Page>
        <Heading title={draft.id ? '일기 수정' : '새 임신 일기'} subtitle="초대한 가족에게도 공개되지 않아요." />
        <Input label="기록 날짜" placeholder="YYYY-MM-DD" value={draft.date} editable={!busy} onChangeText={date => setDraft({ ...draft, date })} />
        <Input label={`오늘의 이야기 · ${draft.body.length}/2000`} value={draft.body} multiline maxLength={2000}
          style={[styles.input, { minHeight: 180, textAlignVertical: 'top' }]} editable={!busy}
          placeholder="오늘 기억하고 싶은 순간은 무엇인가요?" onChangeText={body => setDraft({ ...draft, body })} />
        {!!error && <Text style={{ color: '#B23C3C' }}>{error}</Text>}
        {confirm ? <>
          <Text>이 일기를 삭제하면 복구할 수 없어요.</Text>
          <Button title="삭제 확정" disabled={busy} onPress={() => void submit(true)} />
          <Button title="취소" secondary disabled={busy} onPress={() => setConfirm(false)} />
        </> : <>
          <Button title="저장" disabled={busy || !draft.body.trim()} onPress={() => void submit()} />
          <Button title="닫기" secondary disabled={busy} onPress={() => setDraft(null)} />
          {!!draft.id && <Button title="일기 삭제" secondary disabled={busy} onPress={() => setConfirm(true)} />}
        </>}
      </Page>}
    </Modal>
  </>;
}
