// 공통 도구
(function () {
  const C = window.APP_CONFIG;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const digits = (s) => String(s || '').replace(/\D/g, '');
  const fmtPhone = (s) => { const d = digits(s); return d.length === 11 ? `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}` : d; };
  const pad = (n) => String(n).padStart(2, '0');
  const fmtDate = (iso) => { if (!iso) return ''; const d = new Date(iso); return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`; };
  const fmtDateTime = (iso) => { if (!iso) return ''; const d = new Date(iso); const w = '일월화수목금토'[d.getDay()]; return `${d.getMonth() + 1}월 ${d.getDate()}일(${w}) ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const ago = (iso) => {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return '방금'; if (s < 3600) return `${Math.floor(s / 60)}분 전`;
    if (s < 86400) return `${Math.floor(s / 3600)}시간 전`; if (s < 86400 * 7) return `${Math.floor(s / 86400)}일 전`;
    return fmtDate(iso);
  };
  const won = (n) => (Number(n) || 0).toLocaleString('ko-KR') + '원';
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const tierName = (l) => C.TIERS[l] ?? '-';
  const badge = (l) => `<span class="badge l${Math.min(Number(l) || 0, 4)}">${esc(tierName(l))}</span>`;
  const extOf = (name) => (String(name).split('.').pop() || '').toLowerCase();
  const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

  let toastTimer;
  const toast = (msg) => {
    const el = document.getElementById('toast');
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  };

  const svg = (d, size = 22) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICON = {
    home: svg('<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>'),
    board: svg('<path d="M5 6h14M5 12h14M5 18h9"/>'),
    folder: svg('<path d="M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>'),
    user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'),
    back: svg('<path d="M15 5l-7 7 7 7"/>', 24),
    pen: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>', 24),
    plus: svg('<path d="M12 5v14M5 12h14"/>', 24),
    down: svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', 20),
    lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', 20),
    bell: svg('<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'),
    megaphone: svg('<path d="M4 11v2a1 1 0 0 0 1 1h2l5 4V6L7 10H5a1 1 0 0 0-1 1z"/><path d="M16 9a4 4 0 0 1 0 6"/>', 24),
    chat: svg('<path d="M4 5h16v11H9l-5 4z"/>', 24),
    won: svg('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10l1.5 4L10 10l1.5 4L13 10M15 12h3"/>', 24),
    clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 44),
    house: svg('<path d="M3 10.5 12 4l9 6.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9.5 20v-5h5v5"/>', 38),
    trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', 20),
    search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', 18),
    phone: svg('<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M12 7v7M9 11l3 3 3-3"/>', 24),
    check: svg('<path d="M5 12l5 5 9-10"/>', 32),
    cafe: svg('<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M8 3v3M12 3v3"/>', 22),
    camera: svg('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.8" fill="currentColor"/>', 22),
    at: svg('<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>', 22),
    link: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>', 22),
    excel: svg('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 8l6 8M15 8l-6 8"/>', 18)
  };

  // 엑셀(.xlsx) 파일 만들기. rows = [{열이름: 값, ...}, ...]
  // 엑셀 라이브러리는 처음 누를 때만 내려받습니다. 실패하면 엑셀에서 열리는 CSV 로 대신 저장합니다.
  let xlsxLoading = null;
  const loadXlsx = () => xlsxLoading || (xlsxLoading = new Promise((res, rej) => {
    if (window.XLSX) return res(window.XLSX);
    const s = document.createElement('script');
    s.src = 'js/vendor/xlsx.full.min.js';
    s.onload = () => res(window.XLSX); s.onerror = () => { xlsxLoading = null; rej(new Error('엑셀 도구를 불러오지 못했습니다.')); };
    document.head.appendChild(s);
  }));
  const saveBlob = (blob, filename) => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };
  // 휴대폰 사진을 작게 줄입니다 (긴 변 1600px, JPEG). 보통 0.1~0.3MB.
  async function compressImage(file, maxSide = 1600, targetKB = 300) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('사진을 읽지 못했습니다. 다른 사진으로 해 주세요.')); i.src = url; });
      const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      let q = 0.8, blob;
      do { blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q)); q -= 0.1; } while (blob && blob.size > targetKB * 1024 && q > 0.35);
      if (!blob) throw new Error('사진을 줄이지 못했습니다.');
      return blob;
    } finally { URL.revokeObjectURL(url); }
  }

  async function exportExcel(filename, sheetName, rows, title) {
    const headers = rows.length ? Object.keys(rows[0]) : ['내용'];
    try {
      const X = await loadXlsx();
      const aoa = [];
      if (title) aoa.push([title], []);
      aoa.push(headers, ...rows.map((r) => headers.map((h) => r[h] ?? '')));
      const ws = X.utils.aoa_to_sheet(aoa);
      ws['!cols'] = headers.map((h) => ({ wch: Math.min(40, Math.max(String(h).length * 2 + 2, ...rows.map((r) => String(r[h] ?? '').length * 1.6 + 2))) }));
      if (title) ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(0, headers.length - 1) } }];
      const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
      const out = X.write(wb, { bookType: 'xlsx', type: 'array' });
      saveBlob(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), filename + '.xlsx');
      return 'xlsx';
    } catch (e) {
      const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const lines = [...(title ? [q(title), ''] : []), headers.map(q).join(','), ...rows.map((r) => headers.map((h) => q(r[h])).join(','))];
      saveBlob(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), filename + '.csv');
      return 'csv';
    }
  }

  // 여러 시트를 한 엑셀 파일로 (전체 백업용). sheets: [{ name, rows, title }]
  async function exportWorkbook(filename, sheets) {
    const X = await loadXlsx();
    const wb = X.utils.book_new();
    sheets.forEach(({ name, rows, title }) => {
      const headers = rows.length ? Object.keys(rows[0]) : ['내용'];
      const aoa = [];
      if (title) aoa.push([title], []);
      aoa.push(headers, ...(rows.length ? rows.map((r) => headers.map((h) => r[h] ?? '')) : [['자료 없음']]));
      const ws = X.utils.aoa_to_sheet(aoa);
      ws['!cols'] = headers.map((h) => ({ wch: Math.min(50, Math.max(String(h).length * 2 + 2, ...rows.slice(0, 500).map((r) => String(r[h] ?? '').length * 1.6 + 2))) }));
      X.utils.book_append_sheet(wb, ws, name.slice(0, 31));
    });
    const out = X.write(wb, { bookType: 'xlsx', type: 'array' });
    saveBlob(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), filename + '.xlsx');
  }

  window.U = { C, esc, digits, fmtPhone, fmtDate, fmtDateTime, ago, won, today, tierName, badge, extOf, uid, toast, ICON, exportExcel, exportWorkbook, saveBlob, compressImage };
})();
