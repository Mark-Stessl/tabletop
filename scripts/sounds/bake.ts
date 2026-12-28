// Calculates the sounds for unlocking and the welcome present and writes them to client/public/unlock.
//   node scripts/sounds/bake.ts [names]    (needs ffmpeg)
import { spawnSync } from 'node:child_process';
import { unlock } from './unlock.ts';
import { color, dice, open, shake } from './present.ts';

const all = { gewoehnlich: () => unlock(0), selten: () => unlock(1), legendaer: () => unlock(2), 'geschenk-ruetteln': shake, 'geschenk-auf': open, farbe: color, wuerfel: dice };
const only = process.argv.slice(2);
for (const [name, make] of Object.entries(all)) {
  if (only.length && !only.includes(name)) continue;
  const [l, r] = make(), pcm = new Int16Array(l.length * 2);
  for (let i = 0; i < l.length; i++) {
    pcm[2 * i] = l[i]! * 32000;
    pcm[2 * i + 1] = r[i]! * 32000;
  }
  const out = new URL(`../../client/public/unlock/${name}.mp3`, import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
  const { status, stderr } = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', 'pipe:0', '-c:a', 'libmp3lame', '-b:a', '160k', out], { input: Buffer.from(pcm.buffer), maxBuffer: 1 << 26 });
  if (status) throw new Error(String(stderr));
  console.log(name, (l.length / 48000).toFixed(1), 's');
}
