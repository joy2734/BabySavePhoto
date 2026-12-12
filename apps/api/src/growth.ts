import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import ffmpeg from '@ffmpeg-installer/ffmpeg';
import sharp from 'sharp';
import { withImage, type Photo } from './store.js';
import { isVideo } from './video.js';

const run = promisify(execFile);
export class InvalidPicture extends Error {}

export async function renderStory(pictures: Photo[], signal: AbortSignal) {
  const dir = await mkdtemp(join(tmpdir(), 'growth-'));
  try {
    // Decode only one source at a time. FFmpeg receives normalized image files.
    for (const [index, picture] of pictures.entries()) {
      signal.throwIfAborted();
      const bytes = Buffer.from(withImage(picture).dataUri.split(',')[1], 'base64');
      try {
        await sharp(bytes, { limitInputPixels: 60_000_000 })
          .rotate().resize(720, 720, { fit: 'contain', background: '#15241e' })
          .flatten({ background: '#15241e' }).toColourspace('srgb')
          .png().toFile(join(dir, index + '.png'));
      } catch {
        throw new InvalidPicture(`${index + 1}번째 사진을 변환할 수 없습니다. 다른 사진을 선택해 주세요.`);
      }
    }
    await run(ffmpeg.path, [
      '-nostdin', '-loglevel', 'error', '-framerate', '1/3', '-i', '%d.png',
      '-vf', 'fps=24', '-c:v', 'libx264', '-preset', 'veryfast', '-threads', '2',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart', 'story.mp4',
    ], { cwd: dir, signal, timeout: 90000, killSignal: 'SIGKILL' });
    const bytes = await readFile(join(dir, 'story.mp4'));
    if (!isVideo(bytes)) throw new Error('Invalid MP4 output');
    return bytes;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
