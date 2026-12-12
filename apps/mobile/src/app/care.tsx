import { tr, useLanguage } from '@/services/language';
import { Diary } from '@/components/diary';
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Alert, Pressable, Text, View } from 'react-native';
import { useApp } from '@/context/app';
import { api, type Care } from '@/services/api';
import { Button, Card, ChildPicker, Empty, Heading, Input, Page, SectionTitle, colors } from '@/components/ui';

type Kind = Care['type'];
const icons: Record<Kind, string> = { feeding: '🍼', sleep: '😴', diaper: '🧷' };
const localDateTime = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
const parseLocal = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(value.replace(' ', 'T'));
  return Number.isNaN(date.getTime()) || localDateTime(date) !== value ? null : date.toISOString();
};
export default function CareScreen() {
  useLanguage();
  const { selectedChild } = useApp();
  return <ChildRecords key={selectedChild?.id} />;
}
function ChildRecords() {
  useLanguage();
  const names: Record<Kind, string> = { feeding: tr('수유', 'Feed'), sleep: tr('수면', 'Sleep'), diaper: tr('배변', 'Diaper') };

  const { token, user, selectedChild } = useApp();
  const [showDiary, setShowDiary] = useState(false);
  const diary = selectedChild?.dueDate && selectedChild.ownerId === user?.id && (!selectedChild.birthDate || showDiary);
  const [records, setRecords] = useState<Care[]>([]);
  const [kind, setKind] = useState<Kind>('feeding');
  const [start, setStart] = useState(localDateTime(new Date(Date.now() - 20 * 60000)));
  const [end, setEnd] = useState(localDateTime(new Date()));
  const [detail, setDetail] = useState(tr('분유', 'Formula'));
  const [amount, setAmount] = useState('');
  const [memo, setMemo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    if (!token || !selectedChild || selectedChild.ownerId !== user?.id) { setRecords([]); return; }
    try { const result = await api<{ records: Care[] }>(`/children/${selectedChild.id}/care`, { token }); setRecords(result.records); setError(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : tr('기록을 불러오지 못했습니다.', 'Could not load records.')); }
  }, [token, selectedChild?.id, user?.id]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  const save = async () => {
    if (!token || !selectedChild) return;
    const startedAt = parseLocal(start), endedAt = parseLocal(end);
    if (!startedAt || (kind !== 'diaper' && (!endedAt || Date.parse(endedAt) <= Date.parse(startedAt)))) { setError(tr('시작·종료 시간을 YYYY-MM-DD HH:mm 형식으로 확인해 주세요.', 'Use YYYY-MM-DD HH:mm for both times.')); return; }
    if (kind === 'feeding' && amount && (!Number.isFinite(Number(amount)) || Number(amount) < 0)) { setError(tr('수유량은 0 이상의 숫자로 입력해 주세요.', 'Enter a non-negative amount.')); return; }
    setBusy(true); setError('');
    try {
      await api(`/children/${selectedChild.id}/care`, { method: 'POST', token, body: { type: kind, startedAt, ...(kind !== 'diaper' ? { endedAt } : {}), detail: detail || (kind === 'sleep' ? tr('수면', 'Sleep') : ''), ...(kind === 'feeding' && amount ? { amountMl: Number(amount) } : {}), memo } });
      setMemo(''); setAmount(''); setStart(localDateTime(new Date(Date.now() - 20 * 60000))); setEnd(localDateTime(new Date()));
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : tr('저장에 실패했습니다.', 'Could not save.')); }
    finally { setBusy(false); }
  };
  const remove = (record: Care) => Alert.alert(tr('기록 삭제', 'Delete record'), tr('이 기록을 삭제할까요?', 'Delete this record?'), [{ text: tr('취소', 'Cancel') }, { text: tr('삭제', 'Delete'), style: 'destructive', onPress: () => { if (!token) return; void api(`/care/${record.id}`, { method: 'DELETE', token }).then(load).catch((cause) => setError(cause instanceof Error ? cause.message : tr('삭제에 실패했습니다.', 'Could not delete.'))); } }]);
  const today = new Date().toDateString();
  const todayRecords = records.filter((record) => new Date(record.startedAt).toDateString() === today);
  const sleepMinutes = todayRecords.filter((item) => item.type === 'sleep' && item.endedAt).reduce((sum, item) => sum + Math.round((Date.parse(item.endedAt!) - Date.parse(item.startedAt)) / 60000), 0);
  return <Page>
    <Heading eyebrow="DAILY CARE" title={diary ? tr('임신 일기', 'Pregnancy journal') : tr('육아 기록', 'Care log')} subtitle={diary ? tr('아이를 기다리며 느낀 마음을 기록해요.', 'Write about waiting for your baby.') : tr('수유, 수면, 배변을 간편하게 남겨요.', 'Keep track of feeds, sleep and diapers.')} />
    <ChildPicker />
    {selectedChild?.birthDate && selectedChild.dueDate && selectedChild.ownerId === user?.id &&
      <Card><Button secondary title={diary ? tr('육아 기록으로 돌아가기', 'Back to care log') : tr('임신 일기 보기', 'View pregnancy journal')} onPress={() => setShowDiary(!showDiary)} /></Card>}
    {!selectedChild ? <Empty title={tr('아이를 먼저 등록해 주세요', 'Add a child first')} detail={tr('홈에서 아이 프로필을 만들면 기록을 시작할 수 있어요.', 'Create a child profile on Home.')} />
      : selectedChild.ownerId !== user?.id ? <Empty title={tr('보호자 전용 기록이에요', 'Private care log')} detail={tr('가족에게 공유된 사진은 앨범에서 볼 수 있어요.', 'See family photos in Album.')} />
      : diary && token && selectedChild.dueDate ? <Diary token={token} childId={selectedChild.id} dueDate={selectedChild.dueDate} birthDate={selectedChild.birthDate} /> : <>
      <Card style={{ backgroundColor: colors.pale, borderColor: colors.pale }}><Text style={{ color: colors.green, fontWeight: '800', marginBottom: 14 }}>{tr('오늘의 기록', 'Today')}</Text><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ color: colors.ink }}>🍼 {tr('수유', 'Feeds')} {todayRecords.filter((item) => item.type === 'feeding').length}{tr('회','')}</Text><Text style={{ color: colors.ink }}>😴 {tr('수면', 'Sleep')} {Math.floor(sleepMinutes / 60)}{tr('시간','h')} {sleepMinutes % 60}{tr('분','m')}</Text><Text style={{ color: colors.ink }}>🧷 {tr('배변', 'Diapers')} {todayRecords.filter((item) => item.type === 'diaper').length}{tr('회','')}</Text></View></Card>
      <SectionTitle title={tr('새 기록', 'New record')} />
      <Card>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 18 }}>{(['feeding', 'sleep', 'diaper'] as const).map((type) => <Pressable key={type} onPress={() => { setKind(type); setDetail(type === 'feeding' ? tr('분유', 'Formula') : type === 'diaper' ? tr('소변', 'Wet') : tr('수면', 'Sleep')); }} style={{ flex: 1, borderRadius: 12, padding: 12, backgroundColor: kind === type ? colors.green : colors.pale, alignItems: 'center' }}><Text style={{ color: kind === type ? 'white' : colors.green, fontWeight: '800' }}>{icons[type]} {names[type]}</Text></Pressable>)}</View>
        <Input label={kind === 'diaper' ? tr('발생 시간', 'Time') : tr('시작 시간', 'Start time')} value={start} onChangeText={setStart} placeholder="YYYY-MM-DD HH:mm" />
        {kind !== 'diaper' && <Input label={tr('종료 시간', 'End time')} value={end} onChangeText={setEnd} placeholder="YYYY-MM-DD HH:mm" />}
        {kind !== 'sleep' && <Input label={kind === 'feeding' ? tr('수유 유형', 'Feed type') : tr('배변 유형', 'Diaper type')} value={detail} onChangeText={setDetail} placeholder={kind === 'feeding' ? tr('모유 / 분유 / 이유식', 'Breast milk / formula / solids') : tr('소변 / 대변 / 모두', 'Wet / dirty / both')} />}
        {kind === 'feeding' && <Input label={tr('수유량 (ml, 선택)', 'Amount (ml, optional)')} value={amount} onChangeText={setAmount} keyboardType="numeric" placeholder={tr('예: 120', 'e.g. 120')} />}
        <Input label={tr('메모 (선택)', 'Notes (optional)')} value={memo} onChangeText={setMemo} placeholder={tr('특별한 점을 남겨주세요', 'Anything to remember?')} />
        {!!error && <Text style={{ color: '#C94B4B', marginBottom: 8 }}>{error}</Text>}
        <Button title={busy ? tr('저장 중...', 'Saving…') : tr(`${names[kind]} 기록 저장`, `Save · ${names[kind]}`)} onPress={() => void save()} disabled={busy} />
      </Card>
      <SectionTitle title={tr('최근 기록', 'Recent records')} />
      {!records.length ? <Empty title={tr('아직 기록이 없어요', 'No records yet')} detail={tr('첫 육아 기록을 남겨 보세요.', 'Add your first care record.')} /> : records.map((record) => <Card key={record.id}><View style={{ flexDirection: 'row', alignItems: 'center' }}><Text style={{ fontSize: 26, marginRight: 12 }}>{icons[record.type]}</Text><View style={{ flex: 1 }}><Text style={{ color: colors.ink, fontWeight: '800', fontSize: 16 }}>{names[record.type]} · {record.detail}</Text><Text style={{ color: colors.muted, marginTop: 5 }}>{new Date(record.startedAt).toLocaleString(tr('ko-KR','en-US'))}{record.endedAt ? ` ~ ${new Date(record.endedAt).toLocaleTimeString(tr('ko-KR','en-US'), { hour: '2-digit', minute: '2-digit' })}` : ''}</Text>{record.amountMl !== undefined && <Text style={{ color: colors.green, marginTop: 4 }}>{record.amountMl} ml</Text>}{!!record.memo && <Text style={{ color: colors.muted, marginTop: 4 }}>{record.memo}</Text>}</View><Pressable onPress={() => remove(record)}><Text style={{ color: colors.muted, padding: 8 }}>{tr('삭제', 'Delete')}</Text></Pressable></View></Card>)}
    </>}
  </Page>;
}
