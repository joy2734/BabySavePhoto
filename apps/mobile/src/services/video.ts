import { File } from 'expo-file-system';
import { fetch as expoFetch } from 'expo/fetch';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { Platform } from 'react-native';
import { baseUrl } from './api';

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
