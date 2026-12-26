if (window.AndroidMock) window.Capacitor = { Plugins: { MockLocation: {
  async start({ lat, lng }) {
    const code = AndroidMock.start(lat, lng);
    if (!code) return;
    const msg = { PERMISSION: 'وافق على إذن الموقع ثم اضغط التشغيل مرة أخرى',
      NOT_MOCK_APP: 'اختر A7G من خيارات المطورين > تطبيق الموقع الوهمي' }[code] || code;
    throw Object.assign(new Error(msg), { code });
  },
  async stop() { AndroidMock.stop(); },
  async status() { return { running: AndroidMock.running() }; },
  async openDevSettings() { if (!AndroidMock.openDevSettings()) throw new Error('فعّل خيارات المطورين أولًا'); }
} } };
