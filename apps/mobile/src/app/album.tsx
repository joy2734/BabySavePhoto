import { tr, useLanguage } from '@/services/language';
import { GrowthExport, VideoExportButton } from '@/components/growth-export';
import { GrowthStory } from '@/components/growth-story';
import { Clip, Preview } from '@/components/media';
import { uploadVideo } from '@/services/video';
import { pickPhoto } from '@/services/photo';
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Alert, Image, Modal, Platform, Pressable, Text, View } from 'react-native';
import { useApp } from '@/context/app';
import { api, type Photo } from '@/services/api';
import { Button, Card, ChildPicker, Empty, Heading, Input, Page, SectionTitle, colors } from '@/components/ui';

const dateLabel = (value: string) => new Date(value).toLocaleDateString(tr('ko-KR','en-US'), { year: 'numeric', month: 'long', day: 'numeric' });
export default function AlbumScreen() {
  useLanguage();
  const { selectedChild } = useApp();
  return <ChildAlbum key={selectedChild?.id} />;
}

function ChildAlbum() {
  useLanguage();
  const { token, user, selectedChild } = useApp();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [selected, setSelected] = useState<Photo | null>(null);
  const [caption, setCaption] = useState('');
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [groupBy, setGroupBy] = useState<'date' | 'age'>('date');
  const load = useCallback(async () => {
    if (!token || !selectedChild) { setPhotos([]); return; }
    try { const result = await api<{ photos: Photo[] }>(`/children/${selectedChild.id}/photos`, { token }); setPhotos(result.photos); setError(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : tr('앨범을 불러오지 못했습니다.', 'Could not load album.')); }
  }, [token, selectedChild?.id]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  const addVideo = async () => {
    if (!token || !selectedChild) return;
    setBusy(true); setError('');
    try {
      if (await uploadVideo(selectedChild.id, token)) await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : tr('동영상 등록에 실패했습니다.', 'Could not upload video.')); }
    finally { setBusy(false); }
  };
  const addPhoto = async (camera = false) => {
    if (!token || !selectedChild) return;
    setError('');
    setBusy(true);
    try {
      const asset = await pickPhoto(camera);
      if (!asset) return;
      const exifDate = (asset.exif as Record<string, unknown> | null)?.DateTimeOriginal;
      const parsed = typeof exifDate === 'string' ? new Date(exifDate.replace(/^(\d{4}):(\d{2}):(\d{2}) /, '$1-$2-$3T')) : null;
      const takenAt = parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : new Date().toISOString();
      await api(`/children/${selectedChild.id}/photos`, { method: 'POST', token, body: { dataUri: asset.dataUri, takenAt } });
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : tr('사진 등록에 실패했습니다.', 'Could not upload photo.')); }
    finally { setBusy(false); }
  };
  const update = async (values: { caption?: string; favorite?: boolean; visibility?: 'private' | 'family' }) => {
    if (!token || !selected) return;
    setBusy(true);
    try { await api(`/photos/${selected.id}`, { method: 'PATCH', token, body: values }); await load(); setSelected(null); }
    catch (cause) { setError(cause instanceof Error ? cause.message : tr('저장에 실패했습니다.', 'Could not save.')); }
    finally { setBusy(false); }
  };
  const remove = () => {
    if (!token || !selected) return;
    const confirmDelete = async () => {
      setBusy(true);
      try {
        await api(`/photos/${selected.id}`, { method: 'DELETE', token });
        setSelected(null);
        await load();
      } catch (cause) { setError(cause instanceof Error ? cause.message : tr('삭제에 실패했습니다.', 'Could not delete.')); }
      finally { setBusy(false); }
    };
    const question = selected.videoType ? tr('이 동영상을 삭제할까요?', 'Delete this video?') : tr('이 사진을 삭제할까요?', 'Delete this photo?');
    if (Platform.OS === 'web') {
      if (window.confirm(question)) void confirmDelete();
    } else {
      Alert.alert(tr('앨범 항목 삭제', 'Delete item'), question, [
        { text: tr('취소', 'Cancel'), style: 'cancel' },
        { text: tr('삭제', 'Delete'), style: 'destructive', onPress: () => void confirmDelete() },
      ]);
    }
  };
  const toggleLike = async () => {
    if (!token || !selected) return;
    try { const result = await api<{ likes: string[] }>(`/photos/${selected.id}/likes`, { method: 'POST', token }); setSelected({ ...selected, likes: result.likes }); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : tr('좋아요를 저장하지 못했습니다.', 'Could not save like.')); }
  };
  const addComment = async () => {
    if (!token || !selected || !comment.trim()) return;
    try { const result = await api<{ comment: Photo['comments'][number] }>(`/photos/${selected.id}/comments`, { method: 'POST', token, body: { body: comment } }); setSelected({ ...selected, comments: [...(selected.comments ?? []), result.comment] }); setComment(''); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : tr('댓글을 저장하지 못했습니다.', 'Could not save comment.')); }
  };
  const groups = photos.reduce<Record<string, Photo[]>>((acc, photo) => {
    const captured = new Date(photo.takenAt);
    let key = captured.toLocaleDateString('sv-SE').slice(0, 7);
    if (groupBy === 'age' && !selectedChild?.birthDate) key = tr('출생 전', 'Before birth');
    else if (groupBy === 'age' && selectedChild?.birthDate) {
      const [year, month, day] = selectedChild.birthDate.split('-').map(Number);
      const months = (captured.getFullYear() - year) * 12 + captured.getMonth() + 1 - month - (captured.getDate() < day ? 1 : 0);
      key = months < 0 ? tr('출생 전', 'Before birth') : `${months}${tr('개월', ' mo')}`;
    }
    (acc[key] ??= []).push(photo);
    return acc;
  }, {});
  return <Page>
    <Heading eyebrow="OUR MOMENTS" title={tr('성장 앨범', 'Growth album')} subtitle={tr('날짜별로 모인 소중한 순간들이에요.', 'Your memories by date.')} />
    <ChildPicker />
    {!selectedChild ? <Empty title={tr('아이를 먼저 등록해 주세요', 'Add a child first')} detail={tr('홈에서 아이 프로필을 만들면 앨범을 시작할 수 있어요.', 'Create a child profile on Home.')} /> : <>
      <Button title={busy ? tr('등록 중...', 'Adding…') : tr('+ 사진 추가하기', '+ Add photo')} onPress={() => void addPhoto()} disabled={busy} />
      <Button title={tr('동영상 추가 · MP4 / MOV (30 MiB)', 'Add MP4 / MOV (30 MiB)')} secondary onPress={() => void addVideo()} disabled={busy} />
      <Button title={tr('카메라로 촬영', 'Take photo')}  secondary onPress={() => void addPhoto(true)} disabled={busy} />
      {!!error && <Text style={{ color: '#C94B4B', marginTop: 12 }}>{error}</Text>}
      {token && <GrowthExport photos={photos.filter(item => !item.videoType && item.ownerId === user?.id)}
        childId={selectedChild.id} token={token} onCreated={video => {
          setPhotos(items => [video, ...items]);
          setError('');
        }} />}
      <GrowthStory photos={photos} name={selectedChild.name} />
      {photos.length > 0 && <View style={{ flexDirection: 'row', gap: 8, marginTop: 22 }}><Pressable onPress={() => setGroupBy('date')} style={{ backgroundColor: groupBy === 'date' ? colors.green : colors.pale, borderRadius: 99, paddingHorizontal: 16, paddingVertical: 10 }}><Text style={{ color: groupBy === 'date' ? 'white' : colors.green, fontWeight: '800' }}>{tr('날짜별', 'Date')}</Text></Pressable><Pressable onPress={() => setGroupBy('age')} style={{ backgroundColor: groupBy === 'age' ? colors.green : colors.pale, borderRadius: 99, paddingHorizontal: 16, paddingVertical: 10 }}><Text style={{ color: groupBy === 'age' ? 'white' : colors.green, fontWeight: '800' }}>{tr('개월별', 'Age')}</Text></Pressable></View>}
      {photos.length === 0 ? <View style={{ marginTop: 24 }}><Empty title={tr('앨범이 비어 있어요', 'No memories yet')} detail={tr('첫 사진이나 동영상을 추가해 성장 앨범을 채워 보세요.', 'Add your first photo or video.')} /></View> : Object.entries(groups).map(([month, items]) => <View key={month}><SectionTitle title={groupBy === 'date' ? tr(`${month.replace('-', '년 ')}월`, month) : month} /><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{items.map((photo) => <Pressable key={photo.id} onPress={() => { setSelected(photo); setCaption(photo.caption); }} style={{ width: '31%', position: 'relative' }}><Preview item={photo} />{photo.favorite && <Text style={{ position: 'absolute', right: 8, top: 6, color: '#F35E5E', fontSize: 20 }}>♥</Text>}</Pressable>)}</View></View>)}
    </>}
    <Modal visible={!!selected} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setSelected(null)}><Page>{selected && <>
      <Pressable onPress={() => setSelected(null)}><Text style={{ color: colors.green, fontWeight: '800', marginBottom: 18 }}>{tr('← 앨범으로', '← Back to album')}</Text></Pressable>
      {!!error && <Text style={{ color: '#C94B4B' }}>{error}</Text>}
      {selected.videoType && token ? <Clip key={selected.id} id={selected.id} token={token} /> : <Image source={{ uri: selected.dataUri }} resizeMode="contain" style={{ width: '100%', aspectRatio: 1, backgroundColor: '#F1F1EE', borderRadius: 18 }} />}
      <Text style={{ color: colors.muted, marginTop: 14 }}>{dateLabel(selected.takenAt)}</Text>
      {selected.videoType && token && selected.ownerId === user?.id && <VideoExportButton key={selected.id} video={selected} token={token} />}
      {selected.ownerId === user?.id ? <><View style={{ marginTop: 22 }}><Input label={tr('앨범 기록', 'Caption')} value={caption} onChangeText={setCaption} placeholder={tr('이 순간을 한 줄로 남겨보세요', 'Write about this moment')} multiline /></View><Button title={busy ? tr('저장 중...', 'Saving…') : tr('기록 저장', 'Save caption')} onPress={() => void update({ caption })} disabled={busy} /><Button title={selected.favorite ? tr('♥ 즐겨찾기 해제', '♥ Remove favorite') : tr('♡ 즐겨찾기', '♡ Favorite')} secondary onPress={() => void update({ favorite: !selected.favorite })} disabled={busy} /><Button title={selected.visibility === 'family' ? tr('가족 공개 중 · 비공개로 변경', 'Family · Make private') : tr('비공개 · 가족에게 공개하기', 'Private · Share with family')} secondary onPress={() => void update({ visibility: selected.visibility === 'family' ? 'private' : 'family' })} disabled={busy} /></> : <Text style={{ color: colors.ink, fontSize: 17, marginTop: 18 }}>{selected.caption || tr('앨범 기록이 없습니다.', 'No caption.')}</Text>}
      <View style={{ borderTopWidth: 1, borderTopColor: colors.line, marginTop: 22, paddingTop: 18 }}><Pressable onPress={() => void toggleLike()}><Text style={{ color: colors.green, fontWeight: '800' }}>{selected.likes?.includes(user?.id ?? '') ? '♥' : '♡'} {tr('좋아요', 'Like')} {selected.likes?.length ?? 0}</Text></Pressable><Text style={{ color: colors.ink, fontWeight: '800', marginTop: 18, marginBottom: 10 }}>{tr('댓글', 'Comments')} {selected.comments?.length ?? 0}</Text>{selected.comments?.map((item) => <Text key={item.id} style={{ color: colors.ink, marginBottom: 7 }}><Text style={{ fontWeight: '800' }}>{item.name} </Text>{item.body}</Text>)}<View style={{ marginTop: 8 }}><Input label={tr('댓글 남기기', 'Comment')} value={comment} onChangeText={setComment} placeholder={tr('따뜻한 한마디를 남겨보세요', 'Leave a kind note')} /></View><Button title={tr('댓글 등록', 'Add comment')} secondary onPress={() => void addComment()} disabled={!comment.trim()} /></View>
      {selected.ownerId === user?.id && <Pressable disabled={busy} onPress={remove} style={{ alignItems: 'center', padding: 18 }}><Text style={{ color: '#C94B4B' }}>{tr('앨범 항목 삭제', 'Delete item')}</Text></Pressable>}
    </>}</Page></Modal>
  </Page>;
}
