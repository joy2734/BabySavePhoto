import { useCallback, useState } from 'react';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { useApp } from '@/context/app';
import { api, type Photo } from '@/services/api';
import { useLanguage } from '@/services/language';
import { Clip, Preview } from '@/components/media';
import { Button, Card, ChildPicker, Empty, Heading, Input, Page, colors, styles } from '@/components/ui';

type Kind = 'notice' | 'news' | 'growth';
type Post = {
  id: string; author: string; authorId: string; kind: Kind; body: string;
  photoId?: string; likes: string[]; comments: Photo['comments']; createdAt: string;
};

export default function FamilyScreen() {
  const { token, selectedChild, user } = useApp();
  const { t } = useLanguage();
  const { postId } = useLocalSearchParams<{ postId?: string }>();
  return <Page>
    <Heading eyebrow="FAMILY" title={t('가족 소식', 'Family board')}
      subtitle={t('이 아이의 가족 앨범에 참여한 사람만 볼 수 있어요.', 'Only members of this child’s album can see these posts.')} />
    <ChildPicker />
    {selectedChild && user && token
      ? <Board key={selectedChild.id} childId={selectedChild.id} owner={user.id === selectedChild.ownerId} uid={user.id} token={token} target={postId} />
      : <Empty title={t('가족 앨범이 필요해요', 'Join a family album')} detail={t('홈에서 아이를 등록하거나 설정에서 초대 코드를 입력하세요.', 'Add a child on Home or enter an invite code in Settings.')} />}
  </Page>;
}

function Board({ token, childId, owner, uid, target }: { token: string; childId: string; owner: boolean; uid: string; target?: string }) {
  const { lang, t } = useLanguage();
  const path = '/children/' + childId;
  const [posts, setPosts] = useState<Post[]>([]);
  const [media, setMedia] = useState<Photo[]>([]);
  const [kind, setKind] = useState<Kind>('news');
  const [body, setBody] = useState('');
  const [photoId, setPhoto] = useState<string>();
  const [comments, setComments] = useState<Record<string, string>>({});
  const [playing, setPlaying] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, refresh] = useState(0);
  const [writing, setWriting] = useState(false);
  const [loading, setLoading] = useState(true);
  const labels = { news: t('가족 소식', 'News'), growth: t('성장 기록', 'Milestone'), notice: t('공지', 'Notice') };
  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    void Promise.all([
      api<{ posts: Post[] }>(path + '/posts', { token }),
      api<{ photos: Photo[] }>(path + '/photos?visibility=family', { token }),
    ]).then(([feed, album]) => {
      if (!active) return;
      setPosts(feed.posts);
      setMedia(album.photos);
      setPhoto(value => album.photos.some(item => item.id === value) ? value : undefined);
      setError('');
    }).catch(e => {
      if (active) { setPosts([]); setMedia([]); setError(e.message); }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; setPlaying(''); };
  }, [path, token, version]));
  async function mutate(suffix: string, payload?: object, remove = false) {
    if (busy) return;
    setBusy(true); setError('');
    try {
      await api(path + '/posts' + suffix, { token, body: payload, method: remove ? 'DELETE' : 'POST' });
      if (!suffix) { setBody(''); setPhoto(undefined); setWriting(false); setKind('news'); }
      if (suffix.endsWith('/comments')) setComments(old => ({ ...old, [suffix.split('/')[1]]: '' }));
      setConfirm(''); refresh(v => v + 1);
    } catch (e) { setError(e instanceof Error ? e.message : t('저장 실패', 'Could not save')); }
    finally { setBusy(false); }
  }
  function deleteControl(suffix: string) {
    return confirm === suffix ? <View>
      <Button title={t('삭제 확정', 'Confirm deletion')} disabled={busy} onPress={() => void mutate(suffix, undefined, true)} />
      <Button secondary title={t('취소', 'Cancel')} onPress={() => setConfirm('')} />
    </View> : <Pressable onPress={() => setConfirm(suffix)}><Text style={{ color: '#B23C3C', paddingVertical: 8 }}>{t('삭제', 'Delete')}</Text></Pressable>;
  }
  const ordered = target ? [...posts.filter(p => p.id === target), ...posts.filter(p => p.id !== target)] : posts;
  return <>
    <Card>
      <Button title={writing ? t('작성 접기', 'Hide editor') : t('+ 가족에게 소식 전하기', '+ Write a post')} onPress={() => setWriting(!writing)} />
      {writing && <>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginVertical: 14 }}>
          {(Object.keys(labels) as Kind[]).filter(k => owner || k !== 'notice').map(k =>
            <Pressable key={k} onPress={() => setKind(k)} style={[styles.pill, kind === k && styles.pillActive]}>
              <Text style={{ color: kind === k ? 'white' : colors.green }}>{labels[k]}</Text>
            </Pressable>)}
        </View>
        <Input label={labels[kind]} value={body} onChangeText={setBody} multiline maxLength={2000} style={[styles.input, { minHeight: 100 }]} />
        <Text style={styles.label}>{t('가족 공개 사진·동영상 한 개 첨부', 'Attach one family photo or video')}</Text>
        <ScrollView horizontal>{media.map(item => <Pressable key={item.id} onPress={() => setPhoto(photoId === item.id ? undefined : item.id)}
          style={{ width: 84, marginRight: 6, borderWidth: 3, borderColor: item.id === photoId ? colors.green : 'transparent', borderRadius: 15 }}>
          <Preview item={item} />
        </Pressable>)}</ScrollView>
        {!media.length && <Text style={styles.subtitle}>{t('앨범에서 먼저 가족에게 공개해 주세요.', 'Share an item with family in Album first.')}</Text>}
        <Button disabled={busy || !body.trim()} title={t('가족에게 게시', 'Post to family')} onPress={() => void mutate('', { kind, body, photoId })} />
      </>}
    </Card>
    {!!error && <Text style={{ color: '#B23C3C' }}>{error}</Text>}
    <Pressable onPress={() => refresh(v => v + 1)}><Text style={[styles.action, { marginBottom: 14 }]}>{loading ? t('불러오는 중…', 'Loading…') : t('새로고침', 'Refresh')}</Text></Pressable>
    {!loading && !posts.length && !error && <Empty title={t('첫 소식을 남겨 보세요', 'Share your first update')} detail={t('아이의 새로운 모습을 가족과 나눠요.', 'Celebrate a milestone together.')} />}
    {!loading && ordered.map(post => {
      const attachment = media.find(item => item.id === post.photoId);
      return <Card key={post.id} style={post.kind === 'notice' ? { backgroundColor: colors.pale } : {}}>
        <Text style={styles.action}>{post.kind === 'notice' && '📌 '}{labels[post.kind]} · {post.author}</Text>
        <Text style={styles.subtitle}>{new Date(post.createdAt).toLocaleString(lang)}</Text>
        <Text selectable style={{ color: colors.ink, fontSize: 16, marginVertical: 16, lineHeight: 24 }}>{post.body}</Text>
        {attachment && (attachment.videoType
          ? playing === post.id ? <Clip id={attachment.id} token={token} /> : <Button secondary title={t('▶ 영상 보기', '▶ Play video')} onPress={() => setPlaying(post.id)} />
          : <Image resizeMode="contain" source={{ uri: attachment.dataUri }} style={{ width: '100%', aspectRatio: 1 }} />)}
        <Button secondary disabled={busy} title={(post.likes.includes(uid) ? '♥ ' : '♡ ') + t('공감 ', 'Like ') + post.likes.length} onPress={() => void mutate('/' + post.id + '/likes')} />
        {(owner || post.authorId === uid) && deleteControl('/' + post.id)}
        {post.comments.map(c => <View key={c.id} style={{ paddingVertical: 8 }}>
          <Text style={styles.label}>{c.name}</Text><Text>{c.body}</Text>
          {(owner || c.userId === uid) && deleteControl('/' + post.id + '/comments/' + c.id)}
        </View>)}
        <Input label={t('댓글', 'Comment')} maxLength={500} value={comments[post.id] ?? ''} onChangeText={value => setComments(old => ({ ...old, [post.id]: value }))} />
        <Button disabled={busy || !comments[post.id]?.trim()} title={t('댓글 등록', 'Add comment')} onPress={() => void mutate('/' + post.id + '/comments', { body: comments[post.id] })} />
      </Card>;
    })}
  </>;
}
