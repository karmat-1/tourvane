// Renders composition.html to an MP4 (1080 x 1080, 30 fps, H.264) for social posts.
//
//   node media/intro-video/render.mjs              -> out/tourvane-intro.mp4 and out/poster.png
//   node media/intro-video/render.mjs --stills 2,7.8,10.3   -> out/still-<t>.png only
//
// Frames are rendered deterministically: render(t) sets the scene for an exact time, then the
// frame is captured, so the video never drops or stutters. Requires `pnpm build` (for the
// Tourvane stylesheet) and ffmpeg (FFMPEG env var, PATH, or Python's imageio_ffmpeg).
import { chromium } from '@playwright/test';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'out');
mkdirSync(out, { recursive: true });
const FPS = 30;

function findFfmpeg() {
  if (process.env.FFMPEG) return process.env.FFMPEG;
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    return 'ffmpeg';
  } catch {
    return execFileSync('python', [
      '-c',
      'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())',
    ])
      .toString()
      .trim();
  }
}

const stillsArg = process.argv.indexOf('--stills');
const stills = stillsArg > -1 ? process.argv[stillsArg + 1].split(',').map(Number) : null;

if (!existsSync(join(here, '../../packages/core/dist/tourvane.css'))) {
  console.error('Run `pnpm build` first: the video uses the built Tourvane stylesheet.');
  process.exit(1);
}

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 600, height: 600 },
  deviceScaleFactor: 1.8,
});
page.on('pageerror', (e) => console.error('page error:', e.message));
await page.goto(pathToFileURL(join(here, 'composition.html')).href);
await page.evaluate(() => document.fonts.ready);
await page.waitForLoadState('networkidle');
const duration = await page.evaluate(() => window.DURATION);

const shot = async (t, type = 'jpeg') => {
  await page.evaluate((time) => window.render(time), t);
  return page.screenshot(type === 'png' ? { type: 'png' } : { type: 'jpeg', quality: 95 });
};

if (stills) {
  for (const t of stills) writeFileSync(join(out, `still-${t}.png`), await shot(t, 'png'));
  console.log(`Saved ${stills.length} stills to ${out}`);
} else {
  const target = join(out, 'tourvane-intro.mp4');
  const ffmpeg = spawn(
    findFfmpeg(),
    [
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      String(FPS),
      '-c:v',
      'mjpeg',
      '-i',
      '-',
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-crf',
      '17',
      // JPEG frames are full range; convert to the standard limited range most players expect.
      '-vf',
      'scale=in_range=pc:out_range=tv,format=yuv420p',
      '-color_range',
      'tv',
      '-movflags',
      '+faststart',
      target,
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  );
  const frames = Math.round(duration * FPS);
  for (let i = 0; i < frames; i++) {
    const frame = await shot(i / FPS);
    if (!ffmpeg.stdin.write(frame)) await new Promise((r) => ffmpeg.stdin.once('drain', r));
    if (i % 60 === 0) process.stdout.write(`\rframe ${i}/${frames}`);
  }
  ffmpeg.stdin.end();
  const code = await new Promise((r) => ffmpeg.on('close', r));
  if (code !== 0) throw new Error(`ffmpeg exited with ${code}`);
  writeFileSync(join(out, 'poster.png'), await shot(21.9, 'png'));
  console.log(`\nSaved ${target} and poster.png`);
}
await browser.close();
