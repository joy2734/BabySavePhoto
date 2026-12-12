import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const directory = resolve(process.env.DATA_FILE ?? 'data/app.json') + '.videos';
export const videoPath = (id: string) => join(directory, id + '.mp4');
export function storeVideo(id: string, bytes: Buffer) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  writeFileSync(videoPath(id), bytes, { flag: 'wx', mode: 0o600 });
}
export const removeVideo = (id: string) => rmSync(videoPath(id), { force: true });

// Inspect ISO BMFF box boundaries without decoding media on the API server.
function* boxes(bytes: Buffer, name: string) {
  for (let offset = 0; offset + 8 <= bytes.length;) {
    let size = bytes.readUInt32BE(offset);
    const header = size === 1 ? 16 : 8;
    if (offset + header > bytes.length) return;
    if (size === 1) size = Number(bytes.readBigUInt64BE(offset + 8));
    if (size === 0) size = bytes.length - offset;
    if (size < header || size > bytes.length - offset) return;
    if (bytes.toString('latin1', offset + 4, offset + 8) === name)
      yield bytes.subarray(offset + header, offset + size);
    offset += size;
  }
}

export function isVideo(bytes: Buffer) {
  if (bytes.toString('latin1', 4, 8) !== 'ftyp') return false;
  let media = false, video = false;
  for (const data of boxes(bytes, 'mdat')) if (data.length) media = true;
  for (const movie of boxes(bytes, 'moov'))
    for (const track of boxes(movie, 'trak'))
      for (const stream of boxes(track, 'mdia'))
        for (const handler of boxes(stream, 'hdlr'))
          if (handler.toString('latin1', 8, 12) === 'vide') video = true;
  return media && video;
}
