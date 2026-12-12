import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { fetch as expoFetch } from 'expo/fetch';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { Platform } from 'react-native';
import { baseUrl, type Photo } from './api';

export async function uploadVideo(childId: string, token: string) {
  const result = await launchImageLibraryAsync({ mediaTypes: ['videos'] });
  if (result.canceled) return false;
  const asset = result.assets[0];
  const file = Platform.OS === 'web' ? asset.file : new File(asset.uri);
  if (!file) throw new Error('동영상을 읽지 못했습니다.');
  if (file.size > 30 * 1024 * 1024) throw new Error('30 MiB 이하의 동영상을 선택해 주세요.');
  const type = asset.mimeType || file.type || (/\.mov$/i.test(asset.fileName ?? '') ? 'video/quicktime' : 'video/mp4');
  if (!['video/mp4', 'video/quicktime'].includes(type)) throw new Error('MP4 또는 MOV 동영상을 선택해 주세요.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120000);
  try {
    const response = await expoFetch(`${baseUrl}/api/children/${childId}/videos`, {
      method: 'POST', body: file, signal: controller.signal,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': type },
    });
    if (!response.ok) throw new Error((await response.json()).error?.message ?? '동영상 등록에 실패했습니다.');
    return true;
  } finally { clearTimeout(timeout); }
}

export async function exportVideo(video: Photo, token: string) {
  const url = `${baseUrl}/api/photos/${video.id}/video`;
  const headers = { Authorization: `Bearer ${token}` };
  const mov = video.videoType === 'video/quicktime';
  const filename = `album-${video.id}.${mov ? 'mov' : 'mp4'}`;
  if (Platform.OS === 'web') {
    const response = await fetch(url, { headers });
    if (!response.ok) throw new Error('다운로드 실패');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(await response.blob());
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    return;
  }
  if (!await Sharing.isAvailableAsync()) throw new Error('공유 기능을 사용할 수 없습니다.');
  const destination = new File(Paths.cache, filename);
  await File.downloadFileAsync(url, destination, { headers, idempotent: true });
  await Sharing.shareAsync(destination.uri, {
    mimeType: video.videoType, UTI: mov ? 'com.apple.quicktime-movie' : 'public.mpeg-4',
  });
}
