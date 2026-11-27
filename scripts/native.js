// 휴대폰(안드로이드 앱)에서만 필요한 처리: 외부 링크·전화 연결, 뒤로가기 버튼, 3일 미접속 알림.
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

  // 3일 미접속 알림: 앱을 열 때마다 '지금부터 3일 뒤' 알림을 새로 예약합니다.
  // 3일 안에 다시 열면 예약이 계속 뒤로 밀리고, 3일 동안 열지 않으면 알림이 옵니다.
  setTimeout(scheduleReminder, 2500); // 로딩 화면이 끝난 뒤 알림 허용을 묻습니다
  Cap.Plugins.App.addListener('appStateChange', (st) => { if (st.isActive) scheduleReminder(); });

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

const REMINDER_ID = 1001;
const REMINDER_DAYS = 3;
async function scheduleReminder() {
  const LN = Cap.Plugins.LocalNotifications;
  if (!LN) return;
  try {
    let perm = await LN.checkPermissions();
    if (perm.display === 'prompt' || perm.display === 'prompt-with-rationale') perm = await LN.requestPermissions();
    if (perm.display !== 'granted') return;
    await LN.cancel({ notifications: [{ id: REMINDER_ID }] });
    await LN.schedule({ notifications: [{
      id: REMINDER_ID,
      title: '쉼,나래',
      body: '3일 동안 기분 기록을 안하셨어요. 요즘 기분은 어떠세요?',
      schedule: { at: new Date(Date.now() + REMINDER_DAYS * 24 * 60 * 60 * 1000), allowWhileIdle: true },
      smallIcon: 'ic_stat_notify',
      iconColor: '#2F6B4F',
    }] });
  } catch (e) { /* 알림을 못 걸어도 앱 사용에는 지장 없음 */ }
}
