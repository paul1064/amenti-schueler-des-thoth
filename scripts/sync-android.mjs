import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const ANDROID_ASSETS_PUBLIC = path.join(
  ROOT,
  'android',
  'app',
  'src',
  'main',
  'assets',
  'public'
);

function copyRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  let count = 0;
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, ent.name);
    const d = path.join(dest, ent.name);
    if (ent.isDirectory()) {
      count += copyRecursive(s, d);
    } else {
      fs.copyFileSync(s, d);
      count++;
    }
  }
  return count;
}

if (!fs.existsSync(DIST_DIR)) {
  throw new Error('dist/ existiert noch nicht. Bitte zuerst `npm run build` ausführen.');
}

if (fs.existsSync(ANDROID_ASSETS_PUBLIC)) {
  fs.rmSync(ANDROID_ASSETS_PUBLIC, { recursive: true, force: true });
}

const syncedCount = copyRecursive(DIST_DIR, ANDROID_ASSETS_PUBLIC);
console.log(
  `[AMENTI] ${syncedCount} Web-Assets nach android/app/src/main/assets/public synchronisiert.`
);
