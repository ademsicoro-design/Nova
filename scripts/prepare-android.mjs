import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const androidResDir = path.join(root, 'android', 'app', 'src', 'main', 'res');
const manifestPath = path.join(root, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
const gradlePath = path.join(root, 'android', 'app', 'build.gradle');
const anyIcon = path.join(root, 'public', 'pwa-512x512.png');
const maskableIcon = path.join(root, 'public', 'pwa-maskable-512x512.png');

if (!fs.existsSync(androidResDir)) {
  console.error('Android directory not found. Run "npx cap add android" first.');
  process.exit(1);
}

// 1. Update AndroidManifest.xml with required permissions, optional hardware features, and RTL support
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  const requiredPermissions = [
    'android.permission.INTERNET',
    'android.permission.ACCESS_NETWORK_STATE',
    'android.permission.CAMERA',
    'android.permission.RECORD_AUDIO',
    'android.permission.MODIFY_AUDIO_SETTINGS',
  ];

  const missingPermissions = requiredPermissions.filter((perm) => !manifest.includes(`"${perm}"`));
  if (missingPermissions.length > 0) {
    const tags = missingPermissions
      .map((perm) => `    <uses-permission android:name="${perm}" />`)
      .join('\n');
    manifest = manifest.replace('</manifest>', `${tags}\n</manifest>`);
  }

  const optionalFeatures = [
    'android.hardware.camera',
    'android.hardware.microphone',
  ];
  const missingFeatures = optionalFeatures.filter((feat) => !manifest.includes(`"${feat}"`));
  if (missingFeatures.length > 0) {
    const featureTags = missingFeatures
      .map((feat) => `    <uses-feature android:name="${feat}" android:required="false" />`)
      .join('\n');
    manifest = manifest.replace('</manifest>', `${featureTags}\n</manifest>`);
  }

  if (!manifest.includes('android:supportsRtl=')) {
    manifest = manifest.replace('<application', '<application android:supportsRtl="true"');
  }

  if (!manifest.includes('android:usesCleartextTraffic=')) {
    manifest = manifest.replace('<application', '<application android:usesCleartextTraffic="false"');
  }

  fs.writeFileSync(manifestPath, manifest, 'utf8');
  console.log('Updated AndroidManifest.xml permissions, features, and RTL flag.');
}

// 2. Set app colors (NOVA red #DC2626 and obsidian #09090B)
const valuesDir = path.join(androidResDir, 'values');
fs.mkdirSync(valuesDir, { recursive: true });

fs.writeFileSync(
  path.join(valuesDir, 'colors.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">#DC2626</color>
    <color name="colorPrimaryDark">#09090B</color>
    <color name="colorAccent">#DC2626</color>
</resources>
`,
  'utf8'
);

fs.writeFileSync(
  path.join(valuesDir, 'ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#DC2626</color>
</resources>
`,
  'utf8'
);

// 3. Detect ImageMagick command (IM7 "magick" or IM6 "convert")
let magickCmd = null;
for (const candidate of ['magick', 'convert']) {
  try {
    execFileSync(candidate, ['-version'], { stdio: 'ignore' });
    magickCmd = candidate;
    break;
  } catch {
    // Try next candidate
  }
}

if (magickCmd && fs.existsSync(anyIcon) && fs.existsSync(maskableIcon)) {
  const densities = [
    { dir: 'mipmap-mdpi', launcher: 48, foreground: 108 },
    { dir: 'mipmap-hdpi', launcher: 72, foreground: 162 },
    { dir: 'mipmap-xhdpi', launcher: 96, foreground: 216 },
    { dir: 'mipmap-xxhdpi', launcher: 144, foreground: 324 },
    { dir: 'mipmap-xxxhdpi', launcher: 192, foreground: 432 },
  ];

  for (const d of densities) {
    const outDir = path.join(androidResDir, d.dir);
    fs.mkdirSync(outDir, { recursive: true });

    execFileSync(magickCmd, [
      anyIcon,
      '-resize',
      `${d.launcher}x${d.launcher}`,
      `PNG32:${path.join(outDir, 'ic_launcher.png')}`,
    ]);
    execFileSync(magickCmd, [
      anyIcon,
      '-resize',
      `${d.launcher}x${d.launcher}`,
      `PNG32:${path.join(outDir, 'ic_launcher_round.png')}`,
    ]);
    execFileSync(magickCmd, [
      maskableIcon,
      '-resize',
      `${d.foreground}x${d.foreground}`,
      '-background',
      '#DC2626',
      '-gravity',
      'center',
      '-extent',
      `${d.foreground}x${d.foreground}`,
      `PNG32:${path.join(outDir, 'ic_launcher_foreground.png')}`,
    ]);
  }
  console.log(`Generated NOVA PNG32 launcher icons across all Android mipmap densities using ${magickCmd}.`);
} else {
  console.warn('ImageMagick not found or source PNGs missing; keeping default launcher icons.');
}

// 4. Update window background to #09090B in styles.xml to prevent white flash on launch
const stylesPath = path.join(valuesDir, 'styles.xml');
if (fs.existsSync(stylesPath)) {
  let styles = fs.readFileSync(stylesPath, 'utf8');
  if (!styles.includes('android:windowBackground')) {
    styles = styles.replace(
      /(<style\s+name="AppTheme\.NoActionBar"\s+parent="Theme\.AppCompat\.DayNight\.NoActionBar"\s*>)/,
      `$1\n        <item name="android:windowBackground">@color/colorPrimaryDark</item>`
    );
    fs.writeFileSync(stylesPath, styles, 'utf8');
    console.log('Updated styles.xml window background to #09090B.');
  }
}

// 5. Increment Android versionCode and versionName per GitHub Actions run
if (fs.existsSync(gradlePath)) {
  const runNum = Number.parseInt(process.env.GITHUB_RUN_NUMBER || '1', 10);
  const versionCode = Number.isFinite(runNum) && runNum > 0 ? runNum : 1;
  let gradle = fs.readFileSync(gradlePath, 'utf8');
  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
  gradle = gradle.replace(/versionName\s+"[^"]+"/, `versionName "1.0.${versionCode}"`);
  fs.writeFileSync(gradlePath, gradle, 'utf8');
  console.log(`Set Android versionCode=${versionCode}, versionName="1.0.${versionCode}".`);
}
