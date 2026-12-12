import { tr, useLanguage } from '@/services/language';
import { useEffect, useState } from 'react';
import { Image, Modal, Text, View } from 'react-native';
import { type Photo } from '@/services/api';
import { Button, Page, SectionTitle, colors } from './ui';

export function GrowthStory({ photos, name }: { photos: Photo[]; name: string }) {
  useLanguage();
  const [open, setOpen] = useState(false);
  const [favorites, setFavorites] = useState(false);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const pictures = photos.filter(item => !item.videoType).reverse();
  const liked = pictures.filter(item => item.favorite);
  const slides = favorites && liked.length >= 2 ? liked : pictures;
  const current = slides[index];
  const last = index === slides.length - 1;
  useEffect(() => {
    if (!open || !playing || !current) return;
    if (last) { setPlaying(false); return; }
    const timeout = setTimeout(() => setIndex(value => value + 1), 3000);
    return () => clearTimeout(timeout);
  }, [open, playing, index, current, last]);

  function start(onlyFavorites: boolean) {
    setFavorites(onlyFavorites);
    setIndex(0);
    setPlaying(true);
    setOpen(true);
  }

  if (pictures.length < 2) return null;
  return <>
    <Button secondary title={tr('▶ 성장 사진 이어보기', '▶ Play slideshow')} onPress={() => start(false)} />
    <Modal visible={open && !!current} animationType="slide" onRequestClose={() => setOpen(false)}>
      {open && current && <Page>
        <SectionTitle title={name + tr('의 성장 이야기', '’s story')} action={tr('닫기', 'Close')} onAction={() => setOpen(false)} />
        <Image source={{ uri: current.dataUri }} resizeMode="contain" style={{ width: '100%', aspectRatio: 1, backgroundColor: '#15241E', borderRadius: 20 }} />
        <View style={{ backgroundColor: colors.line, height: 4, marginVertical: 14 }}>
          <View style={{ height: 4, backgroundColor: colors.green, width: `${100 * (index + 1) / slides.length}%` }} />
        </View>
        <Text style={{ color: colors.green, fontWeight: '700' }}>
          {new Date(current.takenAt).toLocaleDateString('ko-KR')} · {index + 1} / {slides.length}
        </Text>
        <Text numberOfLines={3} style={{ color: colors.ink, marginVertical: 12, lineHeight: 22 }}>{current.caption}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Button secondary title={tr('이전', 'Previous')} disabled={!index} onPress={() => setIndex(index - 1)} /></View>
          <View style={{ flex: 1.5 }}><Button title={last ? tr('다시 보기', 'Replay') : playing ? tr('일시정지', 'Pause') : tr('재생', 'Play')}
            onPress={() => { if (last) start(favorites); else setPlaying(!playing); }} /></View>
          <View style={{ flex: 1 }}><Button secondary title={tr('다음', 'Next')} disabled={last} onPress={() => setIndex(index + 1)} /></View>
        </View>
        {liked.length >= 2 && <Button secondary title={favorites ? tr('전체 사진 보기', 'All photos') : tr('♥ 즐겨찾기만 보기', '♥ Favorites only')} onPress={() => start(!favorites)} />}
      </Page>}
    </Modal>
  </>;
}
