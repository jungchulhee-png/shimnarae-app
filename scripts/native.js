// 휴대폰(안드로이드 앱)에서만 필요한 처리: 외부 링크·전화 연결, 뒤로가기 버튼.
const Cap = window.Capacitor;
const isNative = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());

export function setupNative(app) {
  // 유튜브·홈페이지 링크와 전화(tel:)는 앱 밖(브라우저, 전화 앱)으로 엽니다.
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    const href = a.getAttribute('href');
    if (!href || href.startsWith('#')) return;
    if (!/^(https?:|tel:|mailto:)/i.test(href)) return;
    if (!isNative) return; // 일반 브라우저에서는 기본 동작
    e.preventDefault();
    window.location.href = href; // Capacitor가 외부 앱으로 넘깁니다
  }, true);

  if (!isNative || !Cap.Plugins || !Cap.Plugins.App) return;
  // 안드로이드 뒤로가기: 긴급도움 창 닫기 → 하위 화면에서 한 단계 위로 → 홈이면 앱 종료
  const PARENT = { videos: 'selfcare', rain: 'selfcare' };
  Cap.Plugins.App.addListener('backButton', () => {
    const s = app.state;
    if (s.sos) { app.setState({ sos: false }); return; }
    if (s.screen === 'test' && s.testId) { app.setState({ testId: null }); return; }
    if (s.screen && s.screen !== 'home') { app.go(PARENT[s.screen] || 'home'); return; }
    Cap.Plugins.App.exitApp();
  });
}
