import fs from 'fs';
import path from 'path';

const root = path.resolve(import.meta.dirname, '..');
const svgPath = path.join(root, 'public', 'favicon.svg');
const resDir = path.join(root, 'android', 'app', 'src', 'main', 'res');

if (!fs.existsSync(resDir)) {
  console.error('Android res directory not found. Run `npx cap add android` first.');
  process.exit(1);
}

const svgContent = fs.readFileSync(svgPath, 'utf8');
const pathMatches = [...svgContent.matchAll(/<path\s+d="([^"]+)"\s*\/>/g)].map((m) => m[1]);

if (pathMatches.length === 0) {
  console.error('No <path> elements found in public/favicon.svg');
  process.exit(1);
}

function makeDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

// 1. Monochrome notification small icon (24x24dp crisp LARGE pure-white CLYDE silhouette on transparent)
const drawableDir = path.join(resDir, 'drawable');
makeDir(drawableDir);

const statScale = 23 / 192;
const statTx = (24 - 126 * statScale) / 2;
const statTy = (24 - 192 * statScale) / 2;
const statXml = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <group
        android:translateX="${statTx.toFixed(3)}"
        android:translateY="${statTy.toFixed(3)}"
        android:scaleX="${statScale.toFixed(4)}"
        android:scaleY="${statScale.toFixed(4)}">
${pathMatches.map((d) => `        <path android:fillColor="#FFFFFFFF" android:pathData="${d}" />`).join('\n')}
    </group>
</vector>
`;
fs.writeFileSync(path.join(drawableDir, 'ic_stat_clyde.xml'), statXml, 'utf8');

// 2. Adaptive launcher foreground & monochrome icons (108x108dp, logo tightly centered inside 66dp safe zone)
const adaptScale = 54 / 192;
const adaptTx = (108 - 126 * adaptScale) / 2;
const adaptTy = (108 - 192 * adaptScale) / 2;
const makeAdaptiveVector = (fillColor) => `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <group
        android:translateX="${adaptTx.toFixed(3)}"
        android:translateY="${adaptTy.toFixed(3)}"
        android:scaleX="${adaptScale.toFixed(4)}"
        android:scaleY="${adaptScale.toFixed(4)}">
${pathMatches.map((d) => `        <path android:fillColor="${fillColor}" android:pathData="${d}" />`).join('\n')}
    </group>
</vector>
`;

fs.writeFileSync(path.join(drawableDir, 'ic_launcher_foreground.xml'), makeAdaptiveVector('#FFFFFFFF'), 'utf8');
fs.writeFileSync(path.join(drawableDir, 'ic_launcher_monochrome.xml'), makeAdaptiveVector('#FFFFFFFF'), 'utf8');

// Override Capacitor's default v24 foreground drawable with our crisp CLYDE vector
const v24Dir = path.join(resDir, 'drawable-v24');
makeDir(v24Dir);
fs.writeFileSync(path.join(v24Dir, 'ic_launcher_foreground.xml'), makeAdaptiveVector('#FFFFFFFF'), 'utf8');

// 3. Adaptive icon XML definitions (with monochrome support for Android 13+ themed icons)
const anyDpiDir = path.join(resDir, 'mipmap-anydpi-v26');
makeDir(anyDpiDir);
const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
    <monochrome android:drawable="@drawable/ic_launcher_monochrome" />
</adaptive-icon>
`;
fs.writeFileSync(path.join(anyDpiDir, 'ic_launcher.xml'), adaptiveXml, 'utf8');
fs.writeFileSync(path.join(anyDpiDir, 'ic_launcher_round.xml'), adaptiveXml, 'utf8');

// 4. High-DPI crisp Splash Screen logo vector (288x288dp Android 12+ SplashScreen icon, sharp at every DPI)
// Centered precisely within the 160dp circular mask safe zone
const splashScale = 128 / 192;
const splashTx = (288 - 126 * splashScale) / 2;
const splashTy = (288 - 192 * splashScale) / 2;
const splashLogoXml = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="288dp"
    android:height="288dp"
    android:viewportWidth="288"
    android:viewportHeight="288">
    <group
        android:translateX="${splashTx.toFixed(3)}"
        android:translateY="${splashTy.toFixed(3)}"
        android:scaleX="${splashScale.toFixed(4)}"
        android:scaleY="${splashScale.toFixed(4)}">
${pathMatches.map((d) => `        <path android:fillColor="#FFFFFFFF" android:pathData="${d}" />`).join('\n')}
    </group>
</vector>
`;
fs.writeFileSync(path.join(drawableDir, 'ic_splash_logo.xml'), splashLogoXml, 'utf8');

// 5. Large notification icon & legacy splash PNGs from existing public/ PWA assets
const icon192 = path.join(root, 'public', 'icon-192.png');
const icon512 = path.join(root, 'public', 'icon-512.png');
const appleSplash = path.join(root, 'public', 'apple-splash.png');

if (fs.existsSync(icon192)) {
  fs.copyFileSync(icon192, path.join(drawableDir, 'ic_clyde_notification_large.png'));
}
if (fs.existsSync(appleSplash)) {
  fs.copyFileSync(appleSplash, path.join(drawableDir, 'splash.png'));
}

// Legacy mipmap fallback PNGs (Android < 8)
const mipmapTargets = ['mipmap-mdpi', 'mipmap-hdpi', 'mipmap-xhdpi', 'mipmap-xxhdpi', 'mipmap-xxxhdpi'];
for (const dir of mipmapTargets) {
  const full = path.join(resDir, dir);
  if (fs.existsSync(full) && fs.existsSync(icon512)) {
    const src = dir === 'mipmap-xxxhdpi' || dir === 'mipmap-xxhdpi' ? icon512 : icon192;
    fs.copyFileSync(src, path.join(full, 'ic_launcher.png'));
    fs.copyFileSync(src, path.join(full, 'ic_launcher_round.png'));
  }
}

console.log('Generated CLYDE Android icons, monochrome notification icon, and splash assets successfully.');
