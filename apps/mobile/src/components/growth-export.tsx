import { tr, useLanguage } from '@/services/language';
import { useState } from 'react';
import { Image, Modal, Platform, Pressable, Text, View } from 'react-native';
import { Clip } from './media';
import { api, type Photo } from '@/services/api';
import { exportVideo } from '@/services/video';
import { Button, Card, Page, SectionTitle, colors, styles } from './ui';

type Props = {
  photos: Photo[];
  token: string;
  childId: string;
  onCreated: (video: Photo) => void;
};

export function GrowthExport({ photos, token, childId, onCreated }: Props) {
  useLanguage();
  const [created, setCreated] = useState<Photo | null>(null);
  const [open, setOpen] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (photos.length < 2) return null;

  function select(items: Photo[]) {
    setIds(items.slice(0, 30).map(photo => photo.id));
    setError('');
  }
  function toggle(id: string) {
    if (ids.includes(id)) setIds(ids.filter(value => value !== id));
    else if (ids.length < 30) setIds([...ids, id]);
  }
  async function create() {
    setBusy(true); setError('');
    try {
      const result = await api<{ photo: Photo }>(`/children/${childId}/growth-videos`, {
        token, method: 'POST', body: { photoIds: ids }, timeoutMs: 150000,
      });
      setCreated(result.photo);
      onCreated(result.photo);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : tr('영상을 만들지 못했습니다.', 'Could not create video.'));
    } finally { setBusy(false); }
  }

  return <>
    <Button title={tr('성장영상 만들기', 'Create growth video')} onPress={() => { select(photos); setCreated(null); setOpen(true); }} />
    <Modal visible={open} animationType="slide" onRequestClose={() => { if (!busy) setOpen(false); }}>
      {open && created && <Page>
        <SectionTitle title={tr('성장영상이 완성됐어요', 'Your video is ready')} action={tr('닫기', 'Close')} onAction={() => setOpen(false)} />
        <Clip id={created.id} token={token} />
        <Text style={styles.subtitle}>{tr('앨범에 비공개로 저장했어요. 앨범에서 다시 재생하거나 가족에게 공개할 수 있어요.', 'Saved privately. Watch or share with family from Album.')}</Text>
        <VideoExportButton video={created} token={token} />
      </Page>}
      {open && !created && <Page>
        <SectionTitle title={tr('성장영상 만들기', 'Create growth video')} action={busy ? undefined : tr('닫기', 'Close')} onAction={() => setOpen(false)} />
        <Card>
          <Text style={styles.label}>{tr('사진', 'Photos')} {ids.length} / 30 · {ids.length * 3}{tr('초','s')}</Text>
          <Text style={styles.subtitle}>{tr('직접 올린 사진을 2~30장 골라 주세요. 촬영일이 빠른 순으로 한 장에 3초씩 보여줘요.', 'Choose 2–30 photos you uploaded. They play in date order for 3 seconds each.')}</Text>
          <Text style={styles.subtitle}>{tr('완성된 MP4는 내 앨범에 비공개로 저장돼요. 원본 사진을 지워도 영상에 남아요.', 'Saved as a private MP4. Deleting original photos will not remove them from this video.')}</Text>
          {!!error && <Text style={{ color: '#B23C3C' }}>{error}</Text>}
          <Button title={busy ? tr('영상을 만들고 있어요…', 'Creating video…') : tr('비공개 영상으로 저장', 'Save private video')} onPress={() => void create()} disabled={busy || ids.length < 2} />
        </Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 }}>
          {[{ text: tr('최근 30장', 'Latest 30'), list: photos }, { text: tr('즐겨찾기 30장', '30 favorites'), list: photos.filter(p => p.favorite) }, { text: tr('선택 해제', 'Clear'), list: [] }].map(option =>
            <Pressable key={option.text} disabled={busy} onPress={() => select(option.list)}><Text style={styles.action}>{option.text}</Text></Pressable>)}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {photos.map(photo => {
            const checked = ids.includes(photo.id);
            return <Pressable key={photo.id} accessibilityRole="checkbox" accessibilityState={{ checked }}
              accessibilityLabel={new Date(photo.takenAt).toLocaleDateString('ko-KR') + ' ' + photo.caption}
              disabled={busy || (!checked && ids.length >= 30)} onPress={() => toggle(photo.id)}
              style={{ width: '31%', aspectRatio: 1, borderRadius: 12, overflow: 'hidden', borderWidth: 3, borderColor: checked ? colors.green : 'transparent' }}>
              <Image source={{ uri: photo.dataUri }} style={{ width: '100%', height: '100%', opacity: checked ? 1 : 0.6 }} />
              {checked && <Text style={{ position: 'absolute', right: 3, top: 3, paddingHorizontal: 5, borderRadius: 10, backgroundColor: colors.green, color: 'white' }}>✓</Text>}
            </Pressable>;
          })}
        </View>
      </Page>}
    </Modal>
  </>;
}

export function VideoExportButton({ video, token }: { video: Photo; token: string }) {
  useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function download() {
    setBusy(true); setError('');
    try { await exportVideo(video, token); }
    catch { setError(tr('영상을 내보내지 못했습니다. 연결과 저장 공간을 확인해 주세요.', 'Could not export. Check your connection and storage.')); }
    finally { setBusy(false); }
  }
  return <>
    <Button secondary title={busy ? tr('준비 중…', 'Preparing…') : Platform.OS === 'web' ? tr('영상 다운로드', 'Download video') : tr('파일 저장 및 공유', 'Save or share')} disabled={busy} onPress={() => void download()} />
    {!!error && <Text style={{ color: '#B23C3C' }}>{error}</Text>}
  </>;
}
