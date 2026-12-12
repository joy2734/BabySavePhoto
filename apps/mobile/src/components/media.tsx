import { tr, useLanguage } from '@/services/language';
import { useEvent } from 'expo';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useEffect, useState } from 'react';
import { Image, Platform, Text, View } from 'react-native';
import { baseUrl, type Photo } from '@/services/api';

export function Preview({ item }: { item: Photo }) {
  useLanguage();
  const shape = { width: '100%' as const, aspectRatio: 1, borderRadius: 13 };
  return item.videoType
    ? <View style={{ ...shape, backgroundColor: '#26483E', alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: 'white', fontSize: 24 }}>▶</Text>
        <Text style={{ color: 'white', fontSize: 12 }}>{tr('동영상', 'Video')}</Text>
      </View>
    : <Image source={{ uri: item.dataUri }} style={shape} />;
}

export function Clip({ id, token }: { id: string; token: string }) {
  useLanguage();
  const url = `${baseUrl}/api/photos/${id}/video`;
  const [blob, setBlob] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const controller = new AbortController();
    let local = '';
    void fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error();
        return response.blob();
      }).then(data => {
        if (controller.signal.aborted) return;
        local = URL.createObjectURL(data);
        setBlob(local);
      }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => { controller.abort(); if (local) URL.revokeObjectURL(local); };
  }, [url, token]);
  const player = useVideoPlayer(Platform.OS === 'web' ? blob || null : {
    uri: url, headers: { Authorization: `Bearer ${token}` }, contentType: 'progressive',
  });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  if (failed || status === 'error') return <Text>{tr('재생할 수 없습니다. 공개 설정과 기기의 동영상 형식을 확인해 주세요.', 'Cannot play video. Check sharing and format support.')}</Text>;
  if (Platform.OS === 'web' && !blob) return <Text>{tr('동영상을 불러오는 중입니다.', 'Loading video…')}</Text>;
  return <VideoView player={player} nativeControls style={{ width: '100%', aspectRatio: 1, backgroundColor: 'black' }} />;
}
