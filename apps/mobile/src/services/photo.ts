import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

export async function pickPhoto(camera = false, profile = false) {
  if (Platform.OS !== 'web') {
    const permission = camera ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) throw new Error(`기기 설정에서 ${camera ? '카메라' : '사진'} 접근을 허용해 주세요.`);
  }
  const launch = camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
  const result = await launch({
    mediaTypes: ['images'], allowsEditing: true, quality: 0.55, base64: true,
    exif: !profile, ...(profile ? { aspect: [1, 1] as [number, number] } : {}),
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset?.base64) throw new Error('사진을 읽지 못했습니다.');
  const mime = asset.base64.startsWith('iVBOR') ? 'png' : asset.base64.startsWith('UklG') ? 'webp' : 'jpeg';
  const dataUri = `data:image/${mime};base64,${asset.base64}`;
  if (dataUri.length > 6_000_000) throw new Error('사진이 너무 큽니다. 더 작은 사진을 선택해 주세요.');
  return { dataUri, exif: asset.exif };
}
