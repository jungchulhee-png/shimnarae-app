// 디자인 파일(design/Main.dc.html)을 앱용 웹 파일(www/)로 변환합니다.
// 사용법: npm run build
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = path.join(ROOT, 'design', 'Main.dc.html');
const OUT = path.join(ROOT, 'www');
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.config.json'), 'utf8'));

const html = fs.readFileSync(SRC, 'utf8');
const pick = (re, what) => { const m = html.match(re); if (!m) throw new Error(what + '을(를) 찾지 못했습니다'); return m[1]; };

// 1) 디자인 파일에서 스타일, 화면 템플릿, 동작 코드를 꺼냅니다.
const helmet = pick(/<helmet>([\s\S]*?)<\/helmet>/, '<helmet>');
const css = (helmet.match(/<style>([\s\S]*?)<\/style>/) || [, ''])[1];
let template = pick(/<\/helmet>([\s\S]*?)<\/x-dc>/, '화면 템플릿');
const logic = pick(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/, '동작 코드');

// 2) 캔버스용 이미지 주소를 앱 안의 파일로 바꿉니다.
for (const [blob, file] of Object.entries(cfg.assets)) template = template.split('/_blob/' + blob).join('assets/' + file);
if (/\/_blob\//.test(template)) throw new Error('app.config.json의 assets에 없는 이미지가 있습니다: ' + template.match(/\/_blob\/\w+/)[0]);

// 3) 캔버스용 고정 크기(390×844)를 휴대폰 화면 전체로 바꿉니다.
template = template.replace('width: 390px; height: 844px;', 'width: 100%; height: 100vh; height: 100dvh;');

// 4) 출력 폴더를 새로 만듭니다.
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'vendor'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'fonts'), { recursive: true });

fs.copyFileSync(path.join(ROOT, 'node_modules/preact/dist/preact.module.js'), path.join(OUT, 'vendor/preact.module.js'));
for (const f of ['runtime.js', 'native.js']) fs.copyFileSync(path.join(ROOT, 'scripts', f), path.join(OUT, f));
for (const file of Object.values(cfg.assets)) fs.copyFileSync(path.join(ROOT, 'assets', file), path.join(OUT, 'assets', file));

// 5) 글꼴(Noto Sans KR)을 앱 안에 넣어 인터넷 없이도 같은 모양으로 보이게 합니다.
const fontDir = path.join(ROOT, 'node_modules/@fontsource/noto-sans-kr');
let fontCss = '';
for (const w of [400, 500, 700]) {
  let c = fs.readFileSync(path.join(fontDir, `${w}.css`), 'utf8');
  c = c.replace(/, url\(\.\/files\/[^)]+\.woff\) format\('woff'\)/g, '').replace(/\.\/files\//g, 'fonts/');
  fontCss += c;
  for (const f of fs.readdirSync(path.join(fontDir, 'files'))) if (f.endsWith(`-${w}-normal.woff2`)) fs.copyFileSync(path.join(fontDir, 'files', f), path.join(OUT, 'fonts', f));
}

fs.writeFileSync(path.join(OUT, 'styles.css'), fontCss + '\n' +
  'html,body{margin:0;height:100%;overscroll-behavior:none;-webkit-tap-highlight-color:transparent}\n' +
  '#app{height:100%}\n' + css.trim() + '\n');

fs.writeFileSync(path.join(OUT, 'app.js'),
  `import { DCLogic, boot } from './runtime.js';\nimport { setupNative } from './native.js';\n` +
  // 앱 버전·빌드 번호·저장소 이름 (MY 화면의 '업데이트 확인'에 씁니다).
  // GitHub Actions에서 빌드하면 빌드 번호와 저장소 이름이 자동으로 들어갑니다.
  `window.SHIMNARAE_APP = ${JSON.stringify({ version: cfg.version, build: Number(process.env.GITHUB_RUN_NUMBER || 0), repo: process.env.GITHUB_REPOSITORY || cfg.updateRepo || '' })};\n` +
  `const TEMPLATE = ${JSON.stringify(template.trim())};\n` +
  logic.trim() + '\n' +
  `const app = boot(TEMPLATE, Component, document.getElementById('app'));\nsetupNative(app);\n`);

fs.writeFileSync(path.join(OUT, 'index.html'), `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#FFFFFF">
<title>${cfg.appName}</title>
<link rel="stylesheet" href="styles.css">
</head>
<body>
<div id="app"></div>
<script type="module" src="app.js"></script>
</body>
</html>
`);

console.log(`www/ 생성 완료 (${cfg.appName} v${cfg.version})`);
