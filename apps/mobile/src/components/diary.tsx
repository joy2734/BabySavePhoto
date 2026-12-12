import { tr, useLanguage } from '@/services/language';
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Modal, Pressable, Text, View } from 'react-native';
import { api } from '@/services/api';
import { diaryWeek, diaryPrompt } from '@/services/pregnancy';
import { Button, Card, Empty, Heading, Input, Page, SectionTitle, colors, styles } from './ui';

type Entry = { id: string; date: string; body: string; createdAt: string };
type Props = { childId: string; token: string; dueDate: string; birthDate: string | null };
const message = (cause: unknown) => cause instanceof Error ? cause.message : tr('일기를 처리하지 못했어요.', 'Could not update journal.');

export function Diary({ childId, token, dueDate, birthDate }: Props) {
  const { lang } = useLanguage();
  const prompt = (date: string) => diaryPrompt(dueDate, date, lang);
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
    const week = diaryWeek(dueDate, entry.date, lang);
    if (!weeks.has(week)) weeks.set(week, []);
    weeks.get(week)!.push(entry);
  }
  return <>
    <Card style={{ backgroundColor: colors.pale }}>
      <Text style={{ color: colors.green, fontWeight: '700' }}>{tr('나만 볼 수 있는 일기', 'Private journal')}</Text>
      <Text style={styles.subtitle}>{tr(`출산예정일 ${dueDate} 기준으로 주차를 나눠요.`, `Weeks are based on your due date, ${dueDate}.`)}</Text>
      <Button title={birthDate ? tr('지난 임신 일기 남기기', 'Add an earlier entry') : tr('오늘의 일기 쓰기', 'Write today’s entry')} onPress={() => open()} />
    </Card>
    {loadError ? <Card><Text>{loadError}</Text><Button title={tr('다시 불러오기', 'Retry')} onPress={() => setRetry(n => n + 1)} /></Card>
      : !entries ? <Text>{tr('일기를 불러오는 중이에요.', 'Loading journal…')}</Text>
      : !entries.length ? <Empty title={tr('첫 일기를 남겨 보세요', 'Write your first entry')} detail={tr('아이에게 하고 싶은 말이나 기억에 남는 하루를 적어 보세요.', 'Leave a note for your baby or capture a memory.')} />
      : Array.from(weeks, ([week, items]) => <View key={week}>
        <SectionTitle title={week + ' · ' + items.length + tr('편', ' entries')} />
        {items.map(entry => <Card key={entry.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={styles.label}>{entry.date}</Text>
            <Pressable onPress={() => open(entry)} hitSlop={8}><Text style={styles.action}>{tr('수정 · 삭제', 'Edit or delete')}</Text></Pressable>
          </View>
          <Text selectable style={{ color: colors.ink, lineHeight: 23 }}>{entry.body}</Text>
        </Card>)}
      </View>)}
    <Modal visible={!!draft} animationType="slide" onRequestClose={() => { if (!busy) setDraft(null); }}>
      {draft && <Page>
        <Heading title={draft.id ? tr('일기 수정', 'Edit entry') : tr('새 임신 일기', 'New journal entry')} subtitle={tr('초대한 가족에게도 공개되지 않아요.', 'Only you can see this entry.')} />
        <Input label={tr('기록 날짜', 'Date')} placeholder="YYYY-MM-DD" value={draft.date} editable={!busy} onChangeText={date => setDraft({ ...draft, date })} />
        {prompt(draft.date) && <Card style={{ backgroundColor: colors.pale }}>
          <Text style={styles.label}>{diaryWeek(dueDate, draft.date, lang)} · {tr('일기 주제', 'Writing prompt')}</Text>
          <Text style={{ color: colors.green, lineHeight: 22 }}>{prompt(draft.date)}</Text>
        </Card>}
        <Input label={`${tr('오늘의 이야기','Your story')} · ${draft.body.length}/2000`} value={draft.body} multiline maxLength={2000}
          style={[styles.input, { minHeight: 180, textAlignVertical: 'top' }]} editable={!busy}
          placeholder={tr('오늘 기억하고 싶은 순간은 무엇인가요?', 'What would you like to remember?')} onChangeText={body => setDraft({ ...draft, body })} />
        {!!error && <Text style={{ color: '#B23C3C' }}>{error}</Text>}
        {confirm ? <>
          <Text>{tr('이 일기를 삭제하면 복구할 수 없어요.', 'This entry cannot be recovered.')}</Text>
          <Button title={tr('삭제 확정', 'Confirm deletion')} disabled={busy} onPress={() => void submit(true)} />
          <Button title={tr('취소', 'Cancel')} secondary disabled={busy} onPress={() => setConfirm(false)} />
        </> : <>
          <Button title={tr('저장', 'Save')} disabled={busy || !draft.body.trim()} onPress={() => void submit()} />
          <Button title={tr('닫기', 'Close')} secondary disabled={busy} onPress={() => setDraft(null)} />
          {!!draft.id && <Button title={tr('일기 삭제', 'Delete entry')} secondary disabled={busy} onPress={() => setConfirm(true)} />}
        </>}
      </Page>}
    </Modal>
  </>;
}
