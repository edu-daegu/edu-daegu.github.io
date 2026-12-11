// 대구교습소연합회 앱 — 화면과 동작
(function () {
  const { C, esc, digits, fmtPhone, fmtDate, fmtDateTime, ago, won, today, tierName, badge, extOf, toast, ICON, exportExcel, exportWorkbook, saveBlob, compressImage } = window.U;
  const ADMIN = C.ADMIN_LEVEL, EXEC = C.EXEC_LEVEL;
  const SERVER = !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY);
  const api = SERVER ? window.ServerAPI : window.DemoAPI;
  const root = document.getElementById('app');
  const S = { me: null, level: -1, installEvt: null };

  const BOARDS = [
    { id: 'notice', name: '공지사항', read: 0, write: ADMIN },
    { id: 'qna', name: '일반문의', read: 0, write: 0, note: '모든 회원이 볼 수 있는 문의 게시판입니다.' },
    { id: 'private', name: '1:1 문의', read: 1, write: 1, note: '작성한 회원과 운영진만 볼 수 있습니다.' },
    { id: 'exec', name: '임원게시판', read: EXEC, write: EXEC, note: '임원·운영진만 볼 수 있습니다.' }
  ];
  const titleTag = (t) => (t ? `<span class="title-badge">${esc(t)}</span>` : '');
  const boardOf = (id) => BOARDS.find((b) => b.id === id) || BOARDS[0];
  const isAdmin = () => S.level >= ADMIN;
  const go = (h) => { if (location.hash === '#' + h) render(); else location.hash = h; };
  const errMsg = (e) => toast(e && e.message ? e.message : '오류가 났습니다. 다시 시도해 주세요.');
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
  const HANGUL = /[ㄱ-ㅎㅏ-ㅣ가-힣]/;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); S.installEvt = e;
    const b = document.getElementById('one-tap'); if (b) b.hidden = false;
  });
  window.addEventListener('appinstalled', () => { S.installEvt = null; toast('홈 화면에 앱을 추가했습니다. 이제 아이콘으로 열어 주세요.'); });

  // 어떤 휴대폰·브라우저인지 알아내기 (설치 방법이 다 다르기 때문)
  const UA = navigator.userAgent;
  const ENV = {
    ios: /iphone|ipad|ipod/i.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
    android: /android/i.test(UA),
    kakao: /KAKAOTALK/i.test(UA),
    inapp: /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\/|DaumApps|everytimeApp|band/i.test(UA),
    samsung: /SamsungBrowser/i.test(UA),
    iosChrome: /CriOS/i.test(UA)
  };
  ENV.mobile = ENV.ios || ENV.android;

  // ---------- 공통 조각 ----------
  const demoBar = () => (api.mode === 'demo' ? `<div class="demo-bar">체험 모드 · 이 기기에만 저장됩니다<button type="button" id="demo-reset">처음으로</button></div>` : '');
  const topbar = (title, back) => `<div class="topbar">${back ? `<a class="icon-btn" href="#${back}" aria-label="뒤로">${ICON.back}</a>` : ''}<h1>${esc(title)}</h1></div>`;
  const nav = (cur) => `<nav class="nav" aria-label="하단 메뉴"><div class="nav-inner">
    ${[['home', '홈', ICON.home], ['board/notice', '게시판', ICON.board], ['library', '자료실', ICON.folder], ['me', '내 정보', ICON.user]]
      .map(([h, t, i]) => `<a href="#${h}" class="${cur === h.split('/')[0] ? 'on' : ''}">${i}${t}</a>`).join('')}
  </div></nav>`;
  const page = (inner, navKey) => `${demoBar()}<main class="screen ${navKey ? 'with-nav' : ''}">${inner}</main>${navKey ? nav(navKey) : ''}`;
  const loading = () => { root.innerHTML = demoBar() + '<div class="spinner" aria-label="불러오는 중"></div>'; };

  // ---------- 라우터 ----------
  async function render() {
    const hash = location.hash.replace(/^#/, '') || 'home';
    const parts = hash.split('/');
    const isAdm = parts[0] === 'admin';
    const name = parts[0];
    const arg = isAdm ? parts.slice(2).join('/') : parts.slice(1).join('/');
    const key = isAdm ? parts.slice(0, 2).join('/') : name;
    const open = ['login', 'signup'];
    try {
      if (!S.me && !open.includes(name) && name !== 'install') return go('login');
      if (S.me && S.me.status !== 'approved' && name !== 'pending' && name !== 'install') return go('pending');
      if (S.me && S.me.status === 'approved' && (open.includes(name) || name === 'pending')) return go('home');
      if (name.startsWith('admin') || hash.startsWith('admin')) { if (!isAdmin()) return go('home'); }
      loading();
      const view = VIEWS[key] || VIEWS.home;
      await view(arg);
      const r = document.getElementById('demo-reset');
      if (r) r.onclick = () => { if (confirm('체험 데이터를 처음 상태로 되돌릴까요?')) { api.reset(); S.me = null; S.level = -1; go('login'); } };
      window.scrollTo(0, 0);
    } catch (e) { console.error(e); root.innerHTML = page(`<div class="empty">${esc(e.message || '오류가 났습니다.')}</div><a class="btn btn-ghost" href="#home">홈으로</a>`, 'home'); }
  }
  const setMe = (m) => { S.me = m; S.level = m && m.status === 'approved' ? Number(m.tier) : -1; };
  async function refreshMe() { setMe(await api.currentMember()); }

  const VIEWS = {};

  // ---------- 로그인 ----------
  VIEWS.login = async () => {
    root.innerHTML = page(`
      ${installHint()}
      <div class="brand" style="${standalone() ? '' : 'margin-top:20px'}"><img class="logo-img" src="icons/logo.png" alt="대구교습소연합회 로고" width="112" height="112"><h1>${esc(C.APP_NAME)}</h1><p class="muted" style="margin:0">회원 전용 앱</p></div>
      <form id="f" class="stack" style="margin-top:28px">
        <label class="field">휴대폰 번호<input class="input" name="phone" type="tel" inputmode="numeric" autocomplete="username" placeholder="010-0000-0000" required></label>
        <label class="field">비밀번호<input class="input" name="pw" type="password" autocomplete="current-password" placeholder="비밀번호" required autocapitalize="off" autocorrect="off" spellcheck="false"></label>
        <label class="check"><input type="checkbox" id="showpw">비밀번호 보기</label>
        <button class="btn btn-primary btn-block" type="submit">로그인</button>
      </form>
      <p class="row" style="justify-content:center;margin:0"><a href="#signup" style="font-weight:700;text-decoration:none">회원가입 신청</a></p>
      ${api.mode === 'demo' ? `<div class="note"><b>체험용 계정</b> (비밀번호 모두 demo1234)<br>운영진 010-0000-0000 · 임원 010-5555-6666<br>정회원 010-1111-2222 · 준회원 010-3333-4444</div>` : ''}
      <div class="note" style="margin-top:auto">가입 신청 후 <b>운영진 승인</b>이 끝나면 이용할 수 있습니다. 비밀번호를 잊으셨으면 ${esc(C.CONTACT)}에 문의해 주세요.</div>`);
    const f = document.getElementById('f');
    document.getElementById('showpw').onchange = (e) => { f.pw.type = e.target.checked ? 'text' : 'password'; };
    bindInstall();
    f.onsubmit = async (e) => {
      e.preventDefault();
      if (HANGUL.test(f.pw.value)) return toast('비밀번호에 한글이 들어갔습니다. 한/영 키를 눌러 영문으로 바꾼 뒤 다시 입력해 주세요.');
      const b = f.querySelector('button'); b.disabled = true;
      try { setMe(await api.signIn(f.phone.value, f.pw.value)); go(S.me && S.me.status === 'approved' ? 'home' : 'pending'); }
      catch (err) { errMsg(err); b.disabled = false; }
    };
  };

  // ---------- 회원가입 ----------
  // ---------- 교습소 설립·운영 신고증명서 사진 ----------
  const certPicker = () => `
    <div class="field cert-field">교습소 설립·운영 신고증명서
      <label class="cert-drop" id="cert-drop">
        <input type="file" id="cert-file" accept="image/*" style="position:absolute;opacity:0;width:1px;height:1px">
        <img id="cert-prev" alt="올린 신고증명서 미리보기" hidden>
        <span id="cert-msg">${ICON.camera || ''} 사진 찍기 또는 앨범에서 고르기</span>
      </label>
      <span class="small muted">글자가 잘 보이게 찍어 주세요. 사진은 자동으로 작게 줄여 올리고, 운영진이 확인한 뒤 서버에서 지웁니다.</span>
    </div>`;
  function bindCertPicker(onReady) {
    const inp = document.getElementById('cert-file'), prev = document.getElementById('cert-prev'), msg = document.getElementById('cert-msg');
    inp.onchange = async () => {
      const file = inp.files[0]; if (!file) return;
      msg.textContent = '사진을 줄이는 중…';
      try {
        const blob = await compressImage(file);
        prev.src = URL.createObjectURL(blob); prev.hidden = false;
        msg.textContent = `사진 준비됨 (${Math.max(1, Math.round(blob.size / 1024))}KB) · 바꾸려면 다시 누르세요`;
        onReady(blob);
      } catch (e) { msg.textContent = '사진 찍기 또는 앨범에서 고르기'; errMsg(e); onReady(null); }
    };
  }
  const certName = (m) => `${String(m.academy || '교습소').replace(/[\\/:*?"<>|]/g, '').trim()}(${String(m.name || '').replace(/[\\/:*?"<>|]/g, '').trim()}).jpg`;

  VIEWS.signup = async () => {
    root.innerHTML = page(`
      ${topbar('회원가입 신청', 'login')}
      <div class="steps"><div class="done cur">1 정보 입력</div><div>2 승인 대기</div><div>3 이용 시작</div></div>
      <form id="f" class="stack">
        <label class="field">이름 (원장명)<input class="input" name="name" required maxlength="30" autocomplete="name"></label>
        <label class="field">휴대폰 번호 (로그인 아이디)<input class="input" name="phone" type="tel" inputmode="numeric" required placeholder="010-0000-0000"></label>
        <label class="field">비밀번호 (6자 이상)<input class="input" name="pw" type="password" minlength="6" required autocomplete="new-password"></label>
        <label class="field">교습소명<input class="input" name="academy" required maxlength="50"></label>
        <label class="field">교습소 주소<input class="input" name="address" required maxlength="100" placeholder="예) 대구 수성구 범어로 00, 2층" autocomplete="street-address"></label>
        <label class="field">소재지<select class="input" name="district" required><option value="">구·군 선택</option>${C.DISTRICTS.map((d) => `<option>${esc(d)}</option>`).join('')}</select></label>
        ${certPicker()}
        <fieldset style="border:0;padding:0;margin:0" class="stack"><legend class="small" style="font-weight:600;margin-bottom:8px">신청 회원 구분</legend>
          <div class="chips">${C.SIGNUP_TIERS.map((t, i) => `<label class="radio-card" style="flex:1;min-height:48px"><input type="radio" name="tier" value="${t}" ${i === C.SIGNUP_TIERS.length - 1 ? 'checked' : ''}>${esc(tierName(t))}</label>`).join('')}</div>
          <span class="small muted">그 밖의 등급은 승인 후 운영진이 지정합니다.</span></fieldset>
        <section class="terms-box">
          <label class="check" style="font-weight:700"><input type="checkbox" id="agree-all">약관에 모두 동의합니다</label>
          ${(C.TERMS || []).map((t) => `
          <div class="term">
            <label class="check"><input type="checkbox" class="agree" name="agree_${esc(t.key)}" required>${esc(t.title)}</label>
            <details><summary>내용 보기</summary><div class="terms-text">${esc(t.body)}</div></details>
          </div>`).join('')}
        </section>
        <button class="btn btn-primary btn-block" type="submit">가입 신청하기</button>
      </form>`);
    const f = document.getElementById('f');
    const all = document.getElementById('agree-all'), boxes = [...f.querySelectorAll('.agree')];
    all.onchange = () => boxes.forEach((b) => { b.checked = all.checked; });
    boxes.forEach((b) => b.onchange = () => { all.checked = boxes.every((x) => x.checked); });
    let cert = null; bindCertPicker((b) => { cert = b; });
    f.onsubmit = async (e) => {
      e.preventDefault();
      if (digits(f.phone.value).length < 10) return toast('휴대폰 번호를 확인해 주세요.');
      if (!cert) { document.getElementById('cert-drop').scrollIntoView({ block: 'center' }); return toast('교습소 설립·운영 신고증명서 사진을 올려 주세요.'); }
      if (HANGUL.test(f.pw.value)) return toast('비밀번호에 한글이 들어갔습니다. 한/영 키를 눌러 영문으로 바꾼 뒤 다시 입력해 주세요.');
      const b = f.querySelector('button[type=submit]'); b.disabled = true;
      try {
        setMe(await api.signUp({ name: f.name.value.trim(), phone: f.phone.value, password: f.pw.value, academy: f.academy.value.trim(), address: f.address.value.trim(), terms_version: C.TERMS_VERSION, district: f.district.value, requested_tier: Number(f.tier.value), cert }));
        go('pending');
      } catch (err) { errMsg(err); b.disabled = false; }
    };
  };

  // ---------- 승인 대기 ----------
  VIEWS.pending = async () => {
    await refreshMe();
    if (!S.me) return go('login');
    if (S.me.status === 'approved') return go('home');
    const rejected = S.me.status === 'rejected' || S.me.status === 'left';
    const leftMsg = S.me.status === 'left' ? '회원 자격이 해제된 계정입니다' : '가입이 승인되지 않았습니다';
    root.innerHTML = page(`
      ${rejected ? '' : '<div class="steps"><div class="done">1 정보 입력</div><div class="done cur">2 승인 대기</div><div>3 이용 시작</div></div>'}
      <div class="stack" style="align-items:center;text-align:center;margin-top:36px">
        <div style="width:96px;height:96px;border-radius:48px;background:var(--accent-soft);color:var(--accent);display:flex;align-items:center;justify-content:center">${ICON.clock}</div>
        <h1 style="margin:0;font-size:24px">${rejected ? leftMsg : '승인 대기 중입니다'}</h1>
        <p class="muted" style="margin:0;line-height:1.7">${rejected ? `${esc(C.CONTACT)}에 문의해 주세요.` : '운영진이 교습소 정보를 확인한 뒤 승인해 드립니다.<br>승인되면 이 화면에서 바로 이용할 수 있습니다.'}</p>
      </div>
      <div class="card"><dl class="info">
        <div><dt>신청자</dt><dd>${esc(S.me.name)} · ${esc(S.me.academy)}</dd></div>
        ${S.me.status === 'left' ? '' : `<div><dt>신청 구분</dt><dd>${badge(S.me.requested_tier)}</dd></div>`}
        <div><dt>상태</dt><dd style="color:var(--accent)">${S.me.status === 'left' ? '탈퇴 처리됨' : rejected ? '가입 거절' : '운영진 확인 중'}</dd></div>
      </dl></div>
      ${S.me.status === 'pending' && !S.me.cert_path ? `<section class="card stack"><b>신고증명서 사진이 아직 없습니다</b>${certPicker()}<button class="btn btn-primary btn-sm" id="cert-send" disabled>증명서 올리기</button></section>` : S.me.status === 'pending' ? '<p class="small muted" style="text-align:center;margin:0">신고증명서 사진이 접수되었습니다.</p>' : ''}
      <div class="stack" style="margin-top:auto">
        <button class="btn btn-dark" id="re">승인 여부 다시 확인</button>
        <button class="btn btn-ghost" id="out">로그아웃</button>
        <p class="small muted" style="text-align:center;margin:0">문의: ${esc(C.CONTACT)}</p>
      </div>`);
    document.getElementById('re').onclick = () => render();
    const send = document.getElementById('cert-send');
    if (send) {
      let cert = null; bindCertPicker((b) => { cert = b; send.disabled = !b; });
      send.onclick = async () => { send.disabled = true; try { await api.uploadCert(cert); toast('증명서를 올렸습니다.'); render(); } catch (e) { errMsg(e); send.disabled = false; } };
    }
    document.getElementById('out').onclick = async () => { await api.signOut(); setMe(null); go('login'); };
  };

  // ---------- 홈 ----------
  VIEWS.home = async () => {
    await refreshMe(); if (!S.me || S.me.status !== 'approved') return go(S.me ? 'pending' : 'login');
    const [events, rsvps, notices, pending, pays, msgs, execPosts] = await Promise.all([api.listEvents(), api.myRsvps(), api.listPosts('notice'), isAdmin() ? api.countPending() : 0, api.myPayments(), api.myMessages().catch(() => []), S.level >= C.EXEC_LEVEL ? api.listPosts('exec').catch(() => []) : []]);
    const execNotice = execPosts.find((p) => p.pinned);
    // 홈 공지는 최대 2개: 임원 공지 1개(임원진만) + 일반 공지 1개(필독 지정 글, 없으면 가장 최근 글)
    const mainNotice = notices.find((p) => p.pinned) || notices[0];
    const unread = msgs.filter((m) => !m.read_at);
    const counts = isAdmin() ? await Promise.all(events.map((e) => (e.rsvp_open !== false ? api.rsvpCount(e.id) : null))) : [];
    const year = new Date().getFullYear();
    const duesPaid = pays.some((p) => Number(p.year) === year);
    const ev = events.map((e, i) => {
      const open = e.rsvp_open !== false;
      return `
      <section class="hero">
        <span class="small" style="opacity:.9">다가오는 일정</span>
        <h2>${esc(e.title)}</h2>
        <span>${esc(fmtDateTime(e.starts_at))}${e.place ? ' · ' + esc(e.place) : ''}</span>
        ${e.body ? `<span class="small" style="opacity:.95;white-space:pre-wrap">${esc(e.body)}</span>` : ''}
        ${open || isAdmin() ? `<div class="row" style="margin-top:6px;flex-wrap:wrap">
          ${open ? `<button class="btn btn-sm" data-rsvp="${e.id}" data-on="${rsvps.has(e.id) ? 1 : 0}" style="background:#fff;color:var(--accent-dark)">${rsvps.has(e.id) ? '참가 신청 취소' : '참가 신청'}</button>
          ${rsvps.has(e.id) ? '<span class="small">신청 완료</span>' : ''}` : (isAdmin() ? '<span class="small" style="opacity:.9">참가 신청을 받지 않는 일정</span>' : '')}
          ${isAdmin() && open ? `<span class="small" style="margin-left:auto">신청 ${counts[i] ?? 0}명</span><button class="btn btn-sm" data-xlsev="${e.id}" style="background:transparent;color:#fff;border:1px solid rgba(255,255,255,.6)">${ICON.excel} 신청자 엑셀</button>` : ''}
        </div>` : ''}
      </section>`;
    }).join('');
    const q = [['board/notice', '공지사항', ICON.megaphone], [S.level >= 1 ? 'board/private' : 'board/qna', S.level >= 1 ? '1:1 문의' : '문의하기', ICON.chat], ['library', '자료실', ICON.folder.replace('22', '24')], ['dues', '회비', ICON.won]];
    root.innerHTML = page(`
      <header class="stack" style="gap:8px">
        <div class="row" style="gap:12px"><img src="icons/logo.png" alt="" width="44" height="44" style="flex-shrink:0"><div><div class="small muted">${esc(C.APP_NAME)}</div><h1 style="margin:2px 0 0;font-size:22px">${esc(S.me.name)} 원장님</h1></div></div>
        <div class="row status-row">
          ${S.me.title ? `<span class="status-chip title">${esc(S.me.title)}</span>` : ''}<span class="status-chip tier l${Math.min(S.level, 4)}">${esc(tierName(S.level))}</span>
          <a href="#dues" class="status-chip ${duesPaid ? 'paid' : 'unpaid'}">${year}년 회비${duesPaid ? '납부' : '미납'}</a>
        </div>
      </header>
      ${execNotice ? `<a class="card exec-notice" href="#post/${execNotice.id}"><span class="small exec-tag">임원 공지</span><b>${esc(execNotice.title)}</b><span class="small muted" style="white-space:pre-wrap">${esc(String(execNotice.body || '').slice(0, 120))}${String(execNotice.body || '').length > 120 ? '…' : ''}</span><span class="small muted">${esc(execNotice.author_name || '')}${execNotice.author_title ? ' ' + esc(execNotice.author_title) : ''} · ${esc(ago(execNotice.edited_at || execNotice.created_at))}${execNotice.edited_at ? ' 수정' : ''} · 자세히 보기 ›</span></a>${isAdmin() ? `<a class="btn btn-ghost btn-sm" href="#edit/${execNotice.id}" style="align-self:flex-end;margin-top:-8px">임원 공지 수정</a>` : ''}` : ''}
      ${mainNotice ? `<a class="card home-notice" href="#post/${mainNotice.id}"><span class="row between"><span class="small notice-tag">공지</span><span class="small muted" style="text-decoration:underline" data-allnotice>전체 공지</span></span><b>${esc(mainNotice.title)}</b><span class="small muted" style="white-space:pre-wrap">${esc(String(mainNotice.body || '').slice(0, 100))}${String(mainNotice.body || '').length > 100 ? '…' : ''}</span><span class="small muted">${esc(ago(mainNotice.edited_at || mainNotice.created_at))} · 자세히 보기 ›</span></a>` : ''}
      ${unread.length ? `<a class="card msg-card" href="#inbox"><span class="small" style="color:var(--gold-ink);font-weight:700">새 알림 ${unread.length}건</span><b>${esc(unread[0].title)}</b><span class="small muted" style="white-space:pre-wrap">${esc(String(unread[0].body || '').slice(0, 90))}${String(unread[0].body || '').length > 90 ? '…' : ''}</span><span class="small" style="color:var(--accent);font-weight:600">알림함에서 보기 ›</span></a>` : ''}
      ${installHint()}
      ${ev || ''}
      <nav class="quick" aria-label="바로가기">${q.map(([h, t, i]) => `<a href="#${h}"><span class="ic">${i}</span>${t}</a>`).join('')}</nav>
      ${channels()}
      ${isAdmin() ? `<section class="card stack" style="gap:10px"><span class="small muted" style="font-weight:700">운영진 메뉴</span>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <a class="btn btn-soft btn-sm" href="#admin/members">가입 승인 ${pending ? `<span class="count">${pending}</span>` : ''}</a>
          <a class="btn btn-soft btn-sm" href="#admin/dues">회비 관리</a>
          <a class="btn btn-soft btn-sm" href="#admin/notify">단체 알림 보내기</a>
          <a class="btn btn-soft btn-sm" href="#admin/events">일정·신청자</a>
          <button class="btn btn-soft btn-sm" id="backup" style="grid-column:1/-1">${ICON.excel} 전체 백업 (엑셀 내려받기)</button>
        </div>
        <span class="small muted" id="backup-last">${lastBackupText()}</span></section>` : ''}
      `, 'home');
    const bk = document.getElementById('backup'); if (bk) bk.onclick = () => runBackup(bk);
    const an = root.querySelector('[data-allnotice]'); if (an) an.onclick = (e) => { e.preventDefault(); e.stopPropagation(); go('board/notice'); };
    root.querySelectorAll('[data-rsvp]').forEach((b) => b.onclick = async () => {
      b.disabled = true; try { await api.toggleRsvp(b.dataset.rsvp, b.dataset.on !== '1'); toast(b.dataset.on === '1' ? '참가 신청을 취소했습니다.' : '참가 신청했습니다.'); render(); } catch (e) { errMsg(e); b.disabled = false; }
    });
    root.querySelectorAll('[data-xlsev]').forEach((b) => b.onclick = async () => { b.disabled = true; try { await downloadRsvps(events.find((x) => x.id === b.dataset.xlsev)); } catch (e) { errMsg(e); } b.disabled = false; });
    bindInstall();
  };
  // 임원 공지는 한 번에 1개만: 새로 지정하면 기존 것은 내림
  async function pinExecOnly(id) {
    const list = await api.listPosts('exec');
    for (const x of list) if (x.pinned && x.id !== id) await api.setPinned(x.id, false);
    await api.setPinned(id, true);
  }
  const postItem = (p) => `<li><a class="list-link" href="#post/${p.id}"><span class="title">${p.pinned ? `<span class="pin">${p.board === 'exec' ? '임원 공지' : '필독'}</span>` : ''}${esc(p.title)}</span><span class="small muted">${esc(p.author_name)}${p.author_title ? ' ' + esc(p.author_title) : ''} · ${esc(ago(p.created_at))}${p.comment_count ? ` · 댓글 ${p.comment_count}` : ''}</span></a></li>`;

  // ---------- 연합회 채널 (다음카페·인스타그램) ----------
  function channels() {
    const list = (C.CHANNELS || []).filter((c) => c && c.url);
    if (!list.length) return '';
    return `<section class="stack" style="gap:10px">
      <div class="row between"><h2 style="margin:0;font-size:17px">연합회 채널</h2><span class="small muted">소식과 활동을 함께 나눠요</span></div>
      <div class="channels">${list.map((c) => `
        <a class="channel" href="${esc(c.url)}" target="_blank" rel="noopener" aria-label="${esc(c.name)} 열기 (새 창)">
          <span class="ch-ic ch-${esc(c.icon)}">${ICON[c.icon] || ICON.link}</span>
          <span class="ch-name">${esc(c.name)}</span>
          <span class="ch-handle">${esc(c.handle || '')}</span>
        </a>`).join('')}</div>
    </section>`;
  }

  // ---------- 홈 화면에 앱 추가 ----------
  function installHint() {
    if (standalone()) return '';
    return `<div class="card install install-cta"><span class="install-ic">${ICON.phone}</span>
      <div class="grow"><b>휴대폰 홈 화면에 앱 추가</b><div class="small muted">아이콘을 누르면 바로 열리고, 알림도 받을 수 있습니다.</div></div>
      <button class="btn btn-sm btn-primary" id="install">추가하기</button></div>`;
  }
  async function oneTapInstall() {
    if (!S.installEvt) return false;
    const evt = S.installEvt; S.installEvt = null;
    evt.prompt();
    try { const r = await evt.userChoice; if (r && r.outcome === 'dismissed') toast('설치를 취소했습니다. 다시 누르면 언제든 추가할 수 있습니다.'); } catch (e) { }
    return true;
  }
  function bindInstall() {
    const b = document.getElementById('install'); if (!b) return;
    b.onclick = async () => { if (!(await oneTapInstall())) go('install'); };
  }
  const appUrl = () => location.href.split('#')[0];
  async function copyText(t, msg) {
    try { await navigator.clipboard.writeText(t); toast(msg || '복사했습니다.'); }
    catch (e) { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast(msg || '복사했습니다.'); } catch (e2) { toast('복사하지 못했습니다. 길게 눌러 복사해 주세요.'); } ta.remove(); }
  }
  const step = (n, title, desc, visual) => `<li class="istep"><span class="inum">${n}</span><div class="grow stack" style="gap:8px"><b style="font-size:16px">${title}</b>${desc ? `<span class="small muted">${desc}</span>` : ''}${visual || ''}</div></li>`;
  const MOCK = {
    share: `<span class="mock"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0A84FF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 9H6a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V10a1 1 0 0 0-1-1h-2"/><path d="M12 3v12M8 7l4-4 4 4"/></svg><span>공유</span></span>`,
    more: `<span class="mock"><b style="font-size:18px;letter-spacing:1px">···</b><span>더 보기</span></span>`,
    addHome: `<span class="mock mock-row"><span>홈 화면에 추가</span><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg></span>`,
    addBtn: `<span class="mock"><b style="color:#0A84FF">추가</b></span>`,
    dots: `<span class="mock"><b style="font-size:20px;line-height:1">⋮</b><span>메뉴</span></span>`,
    install: `<span class="mock mock-row"><span>홈 화면에 추가 / 앱 설치</span><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M12 7v7M9 11l3 3 3-3"/></svg></span>`,
    samsung: `<span class="mock"><b style="font-size:18px">≡</b><span>메뉴</span></span><span class="mock mock-row" style="margin-top:6px"><span>현재 페이지 추가 → 홈 화면</span></span>`
  };

  VIEWS.install = async () => {
    const back = S.me ? (S.level >= 0 ? 'me' : 'pending') : 'login';
    let body = '';
    if (standalone()) {
      body = `<div class="card stack" style="align-items:center;text-align:center;gap:10px;padding:28px 16px">
        <span class="install-ic big">${ICON.check}</span><b style="font-size:18px">이미 앱으로 설치되어 있습니다</b>
        <span class="small muted">홈 화면의 아이콘으로 열면 됩니다.</span></div>`;
    } else if (ENV.kakao || ENV.inapp) {
      const kakaoIOS = ENV.kakao && ENV.ios, kakaoAnd = ENV.kakao && ENV.android;
      body = `<div class="warn" style="font-size:14px">지금은 ${ENV.kakao ? '카카오톡' : '앱'} 안의 브라우저입니다. 여기서는 홈 화면에 추가할 수 없어서, <b>${ENV.ios ? '사파리' : '크롬'}</b>로 먼저 열어야 합니다.</div>
        ${kakaoIOS || kakaoAnd ? `<button class="btn btn-primary btn-block" id="open-ext" style="min-height:60px;font-size:18px">${ENV.ios ? '사파리로 열기' : '크롬으로 열기'}</button>
          <span class="small muted" style="text-align:center">열린 화면에서 이 안내를 다시 보려면 로그인 화면의 "홈 화면에 앱 추가"를 누르세요.</span>` : ''}
        <ol class="isteps">${step(1, '오른쪽 위(또는 아래) 메뉴를 누릅니다', '', MOCK.more)}${step(2, `"다른 브라우저로 열기" 또는 "${ENV.ios ? 'Safari로 열기' : 'Chrome으로 열기'}"를 누릅니다`, '')}${step(3, '열린 화면에서 이 안내를 다시 따라 합니다', '')}</ol>`;
    } else if (ENV.ios) {
      body = `${ENV.iosChrome ? '<div class="note">아이폰은 <b>사파리</b>에서 추가하는 것이 가장 확실합니다. 크롬에서도 아래 순서대로 하면 됩니다.</div>' : ''}
        <ol class="isteps">
          ${step(1, '공유 버튼을 누릅니다', '사파리 화면 아래쪽에 있습니다. 안 보이면 ··· 버튼을 먼저 누르세요.', `<div class="row">${MOCK.share}${MOCK.more}</div>`)}
          ${step(2, '"홈 화면에 추가"를 누릅니다', '목록을 위로 조금 올리면 보입니다.', MOCK.addHome)}
          ${step(3, '오른쪽 위 "추가"를 누릅니다', '홈 화면에 연합회 아이콘이 생깁니다.', MOCK.addBtn)}
          ${step(4, '홈 화면의 아이콘으로 앱을 엽니다', '그다음 내 정보 → 알림 켜기를 누르면 공지 알림을 받을 수 있습니다.', `<span class="mock"><img src="icons/icon-192.png" alt="" width="40" height="40" style="border-radius:10px"><span>교습소연합회</span></span>`)}
        </ol>`;
    } else if (ENV.android) {
      body = `<button class="btn btn-primary btn-block" id="one-tap" ${S.installEvt ? '' : 'hidden'} style="min-height:64px;font-size:18px">${ICON.phone} 한 번에 앱 설치하기</button>
        <p class="small muted" style="margin:0;text-align:center" id="one-tap-note">${S.installEvt ? '버튼을 누르고 "설치"를 누르면 끝납니다.' : '아래 순서대로 하면 됩니다.'}</p>
        <ol class="isteps">
          ${ENV.samsung ? step(1, '아래쪽 메뉴(≡)를 누릅니다', '삼성 인터넷 기준입니다.', MOCK.samsung) + step(2, '"현재 페이지 추가" → "홈 화면"을 누릅니다', '') :
            step(1, '오른쪽 위 메뉴(⋮)를 누릅니다', '크롬 기준입니다.', MOCK.dots) + step(2, '"홈 화면에 추가" 또는 "앱 설치"를 누릅니다', '', MOCK.install)}
          ${step(3, '"설치" 또는 "추가"를 누릅니다', '홈 화면에 연합회 아이콘이 생깁니다.')}
          ${step(4, '홈 화면의 아이콘으로 앱을 엽니다', '그다음 내 정보 → 알림 켜기를 누르면 공지 알림을 받을 수 있습니다.')}
        </ol>`;
    } else {
      body = `<div class="card stack" style="gap:10px"><b>휴대폰에서 이 주소를 열어 주세요</b>
        <div class="addr">${esc(appUrl())}</div>
        <button class="btn btn-soft btn-sm" id="copy-url" style="align-self:flex-start">주소 복사</button>
        <span class="small muted">카톡 "나와의 채팅"에 주소를 보낸 뒤 휴대폰에서 누르면 편합니다. 휴대폰에서 열면 이 화면이 기기에 맞는 설치 방법을 보여줍니다.</span></div>
        <button class="btn btn-ghost btn-sm" id="one-tap" ${S.installEvt ? '' : 'hidden'} style="align-self:flex-start">이 컴퓨터에도 앱으로 설치</button>`;
    }
    const invite = `[${C.APP_NAME}] 회원 전용 앱 안내\n\n아래 주소를 눌러 회원가입 신청을 해 주세요. 운영진 승인 후 이용할 수 있습니다.\n${appUrl()}\n\n화면의 "휴대폰 홈 화면에 앱 추가"를 누르면 설치 방법이 나옵니다.\n아이폰은 카톡에서 열었다면 오른쪽 아래 메뉴 → "Safari로 열기"를 먼저 눌러 주세요.`;
    root.innerHTML = page(`
      ${topbar('홈 화면에 앱 추가', back)}
      ${body}
      ${isAdmin() ? `<section class="card stack" style="gap:8px"><b>회원에게 보낼 안내문</b><span class="small muted">복사해서 카톡 단체방이나 문자로 보내세요.</span>
        <div class="addr" style="white-space:pre-wrap;font-size:13px">${esc(invite)}</div>
        <button class="btn btn-soft btn-sm" id="copy-invite" style="align-self:flex-start">안내문 복사</button></section>` : ''}`, S.level >= 0 ? 'me' : null);
    const ot = document.getElementById('one-tap');
    if (ot) ot.onclick = async () => { if (!(await oneTapInstall())) toast('메뉴에서 "홈 화면에 추가"를 눌러 주세요.'); };
    const ox = document.getElementById('open-ext');
    if (ox) ox.onclick = () => {
      const url = appUrl();
      if (ENV.ios) location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(url + '#install');
      else location.href = `intent://${url.replace(/^https?:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;end`;
    };
    const cu = document.getElementById('copy-url'); if (cu) cu.onclick = () => copyText(appUrl(), '주소를 복사했습니다.');
    const ci = document.getElementById('copy-invite'); if (ci) ci.onclick = () => copyText(invite, '안내문을 복사했습니다.');
  };

  // ---------- 게시판 ----------
  VIEWS.board = async (tab) => {
    const visible = BOARDS.filter((b) => S.level >= b.read || (b.id === 'private' && isAdmin()));
    const b = visible.find((x) => x.id === tab) || visible[0];
    const posts = await api.listPosts(b.id);
    root.innerHTML = page(`
      <h1 class="page-title">게시판</h1>
      <div class="seg" role="tablist">${visible.map((x) => `<button role="tab" data-tab="${x.id}" class="${x.id === b.id ? 'on' : ''}" aria-selected="${x.id === b.id}">${x.name}</button>`).join('')}</div>
      ${b.note ? `<div class="warn">${esc(b.id === 'private' && isAdmin() ? '운영진은 모든 회원의 1:1 문의를 봅니다. 댓글로 답변해 주세요.' : b.note)}</div>` : ''}
      ${S.level === 0 && b.id === 'qna' ? '<div class="note">정회원이 되면 운영진과 1:1 문의를 할 수 있습니다.</div>' : ''}
      <ul class="list">${posts.map(postItem).join('') || '<li class="empty">아직 글이 없습니다.</li>'}</ul>
      ${S.level >= b.write ? `<a class="fab" href="#write/${b.id}" aria-label="글쓰기">${ICON.pen}</a>` : ''}`, 'board');
    root.querySelectorAll('[data-tab]').forEach((x) => x.onclick = () => go('board/' + x.dataset.tab));
  };

  VIEWS.post = async (id) => {
    const p = await api.getPost(id);
    if (!p) { root.innerHTML = page(`${topbar('게시글', 'board/notice')}<div class="empty">글이 없거나 볼 수 있는 권한이 없습니다.</div>`, 'board'); return; }
    const comments = await api.listComments(id);
    const mine = p.author_id === S.me.id;
    root.innerHTML = page(`
      ${topbar(boardOf(p.board).name, 'board/' + p.board)}
      <article class="stack" style="gap:10px">
        <h2 style="margin:0;font-size:20px;line-height:1.4">${p.pinned ? `<span class="pin">${p.board === 'exec' ? '임원 공지' : '필독'}</span>` : ''}${esc(p.title)}</h2>
        <div class="row small muted">${esc(p.author_name)} ${titleTag(p.author_title)} ${badge(p.author_tier)} · ${esc(fmtDate(p.created_at))}</div>
        ${p.edited_at ? `<div class="small muted">수정됨 · ${esc(fmtDateTime(p.edited_at))}${p.edited_by_name ? ' · ' + esc(p.edited_by_name) : ''}</div>` : ''}
        <div class="post-body" style="border-top:1px solid var(--line);padding-top:14px">${esc(p.body)}</div>
        <div class="row" style="flex-wrap:wrap">
          ${isAdmin() && p.board === 'notice' ? `<button class="btn btn-ghost btn-sm" id="pin">${p.pinned ? '필독 해제' : '필독 지정'}</button>` : ''}${isAdmin() && p.board === 'exec' ? `<button class="btn btn-ghost btn-sm" id="pin">${p.pinned ? '임원 공지 해제' : '임원 공지로 홈 상단에 표시'}</button>` : ''}
          ${mine || isAdmin() ? `<a class="btn btn-ghost btn-sm" href="#edit/${p.id}">수정</a><button class="btn btn-ghost btn-sm" id="del">삭제</button>` : ''}
        </div>
      </article>
      <section>
        <h3 style="margin:8px 0 0;font-size:15px">${p.board === 'private' ? '답변' : '댓글'} ${comments.length}</h3>
        ${comments.map((c) => `<div class="comment"><div class="row between"><span class="small"><b>${esc(c.author_name)}</b> ${titleTag(c.author_title)} ${badge(c.author_tier)}</span><span class="small muted">${esc(ago(c.created_at))}${c.author_id === S.me.id || isAdmin() ? ` · <a href="#" data-delc="${c.id}" class="muted">삭제</a>` : ''}</span></div><div class="post-body" style="font-size:15px;margin-top:4px">${esc(c.body)}</div></div>`).join('')}
        <form id="cf" class="stack" style="margin-top:12px;gap:8px">
          <label class="field"><span class="small">${p.board === 'private' && isAdmin() ? '답변 쓰기' : '댓글 쓰기'}</span><textarea class="input" name="body" required style="min-height:90px"></textarea></label>
          <button class="btn btn-primary btn-sm" type="submit" style="align-self:flex-end">등록</button>
        </form>
      </section>`, 'board');
    const cf = document.getElementById('cf');
    cf.onsubmit = async (e) => { e.preventDefault(); try { await api.addComment(id, cf.body.value.trim()); render(); } catch (err) { errMsg(err); } };
    const del = document.getElementById('del');
    if (del) del.onclick = async () => { if (confirm('이 글을 삭제할까요?')) { try { await api.deletePost(id); toast('삭제했습니다.'); go('board/' + p.board); } catch (e) { errMsg(e); } } };
    const pin = document.getElementById('pin');
    if (pin) pin.onclick = async () => { try { if (p.board === 'exec' && !p.pinned) await pinExecOnly(id); else await api.setPinned(id, !p.pinned); toast(p.board === 'exec' ? (p.pinned ? '임원 공지에서 내렸습니다.' : '임원진 홈 상단에 표시합니다.') : '바꿨습니다.'); render(); } catch (e) { errMsg(e); } };
    root.querySelectorAll('[data-delc]').forEach((a) => a.onclick = async (e) => { e.preventDefault(); if (confirm('댓글을 삭제할까요?')) { try { await api.deleteComment(a.dataset.delc); render(); } catch (err) { errMsg(err); } } });
  };

  VIEWS.edit = async (id) => {
    const p = await api.getPost(id);
    if (!p || !(isAdmin() || p.author_id === S.me.id)) return go(p ? 'post/' + id : 'board/notice');
    root.innerHTML = page(`
      ${topbar(boardOf(p.board).name + ' 글 수정', 'post/' + id)}
      ${p.board === 'exec' && p.pinned ? '<div class="note">임원진 홈 상단에 표시 중인 임원 공지입니다. 고치면 바로 반영됩니다.</div>' : ''}
      <form id="f" class="stack">
        <label class="field">제목<input class="input" name="title" required maxlength="100" value="${esc(p.title)}"></label>
        <label class="field">내용<textarea class="input" name="body" required style="min-height:240px">${esc(p.body)}</textarea></label>
        <span class="small muted">처음 쓴 사람(${esc(p.author_name || '')})은 그대로 두고, 고친 사람과 시간이 함께 표시됩니다.</span>
        <button class="btn btn-primary btn-block" type="submit">수정 저장</button>
      </form>`, 'board');
    const f = document.getElementById('f');
    f.onsubmit = async (e) => {
      e.preventDefault(); const btn = f.querySelector('button'); btn.disabled = true;
      try { await api.updatePost(id, { title: f.title.value.trim(), body: f.body.value }); toast('수정했습니다.'); go('post/' + id); }
      catch (err) { errMsg(err); btn.disabled = false; }
    };
  };

  VIEWS.write = async (boardId) => {
    const b = boardOf(boardId);
    if (S.level < b.write) return go('board/' + b.id);
    const canPush = isAdmin() && b.id === 'notice' && (api.mode === 'demo' || pushKey());
    root.innerHTML = page(`
      ${topbar(b.name + ' 글쓰기', 'board/' + b.id)}
      ${b.note ? `<div class="warn">${esc(b.note)}</div>` : ''}
      <form id="f" class="stack">
        <label class="field">제목<input class="input" name="title" required maxlength="100"></label>
        <label class="field">내용<textarea class="input" name="body" required style="min-height:240px"></textarea></label>
        ${isAdmin() && b.id === 'notice' ? '<label class="check"><input type="checkbox" name="pinned">필독으로 맨 위에 고정</label>' : ''}${isAdmin() && b.id === 'exec' ? '<label class="check"><input type="checkbox" name="pinned">임원 공지로 임원진 홈 상단에 표시 (기존 임원 공지는 내려감)</label>' : ''}
        ${canPush ? '<label class="check"><input type="checkbox" name="push" checked>모든 회원에게 앱 알림 보내기</label>' : ''}
        <button class="btn btn-primary btn-block" type="submit">등록</button>
      </form>`, 'board');
    const f = document.getElementById('f');
    f.onsubmit = async (e) => {
      e.preventDefault(); const btn = f.querySelector('button'); btn.disabled = true;
      try {
        const execPin = b.id === 'exec' && f.pinned && f.pinned.checked;
        const p = await api.createPost({ board: b.id, title: f.title.value.trim(), body: f.body.value, pinned: execPin ? false : (f.pinned && f.pinned.checked) });
        if (execPin) await pinExecOnly(p.id);
        if (f.push && f.push.checked) {
          try { const r = await api.sendPush({ levels: C.TIERS.map((_, i) => i), title: '[공지] ' + p.title, body: p.body.slice(0, 80), url: '#post/' + p.id }); toast(r && r.demo ? '등록했습니다. (체험 모드라 실제 알림은 가지 않습니다)' : `등록하고 ${r.sent}명에게 알림을 보냈습니다.`); }
          catch (err) { toast('글은 등록했지만 알림은 실패했습니다.'); }
        } else toast('등록했습니다.');
        go('post/' + p.id);
      } catch (err) { errMsg(err); btn.disabled = false; }
    };
  };

  // ---------- 운영진: 전체 백업 ----------
  const BK_KEY = 'assocLastBackup';
  function lastBackupText() {
    let v = null; try { v = localStorage.getItem(BK_KEY); } catch (e) { }
    return v ? `이 기기에서 마지막 백업: ${fmtDateTime(v)} · 한 달에 한 번 백업해 두세요` : '서버 기록 전체를 엑셀 파일로 받아 둡니다. 한 달에 한 번 백업해 두세요.';
  }
  async function runBackup(btn) {
    if (!confirm('회원 명부, 회비, 게시글·댓글, 일정·신청자, 자료실 목록을 엑셀 파일 하나로 내려받습니다.\n회원 개인정보가 들어 있으니 안전한 곳에 보관해 주세요.')) return;
    const label = btn.innerHTML; btn.disabled = true; btn.textContent = '백업 파일 만드는 중…';
    try {
      const d = await api.backupAll();
      const mName = new Map(d.members.map((m) => [m.id, m]));
      const who = (id) => (mName.get(id) || {}).name || '';
      const dt = (v) => (v ? fmtDateTime(v) : '');
      const stat = { pending: '승인 대기', approved: '승인', rejected: '거절', left: '탈퇴' };
      const boardName = { notice: '공지사항', qna: '일반 문의', private: '1:1 문의', exec: '임원 게시판' };
      const postTitle = new Map(d.posts.map((p) => [p.id, p.title]));
      const evTitle = new Map(d.events.map((e) => [e.id, e.title]));
      const stamp = today();
      const sheets = [
        { name: '회원', title: `회원 명부 (${d.members.length}명 · ${stamp} 기준)`, rows: d.members.map((m) => ({
          '이름': m.name, '휴대폰': fmtPhone(m.phone), '교습소': m.academy, '주소': m.address || '', '소재지': m.district || '',
          '등급': tierName(m.tier), '직함': m.title || '', '상태': stat[m.status] || m.status, '가입일': dt(m.created_at), '승인일': dt(m.approved_at),
          '신고증명서': m.cert_path ? '서버 보관 중' : m.cert_removed_at ? `백업 저장소 보관 (${fmtDate(m.cert_removed_at)})` : '없음', '약관 동의일': dt(m.agreed_at), '약관 버전': m.terms_version || '', '탈퇴일': dt(m.left_at), '탈퇴 사유': m.leave_reason || '', '탈퇴 메모': m.leave_memo || '', '회원ID': m.id })) },
        { name: '회비', title: `회비 납부 기록 (${d.payments.length}건)`, rows: d.payments.map((p) => ({
          '연도': p.year, '이름': who(p.member_id), '교습소': (mName.get(p.member_id) || {}).academy || '', '금액(원)': Number(p.amount) || 0,
          '입금일': p.paid_on, '방법': p.method || '', '메모': p.memo || '', '등록일': dt(p.created_at), '회원ID': p.member_id })) },
        { name: '게시글', title: `게시글 (${d.posts.length}건)`, rows: d.posts.map((p) => ({
          '게시판': boardName[p.board] || p.board, '제목': p.title, '내용': p.body, '작성자': p.author_name || who(p.author_id), '직함': p.author_title || '',
          '고정': p.pinned ? '예' : '', '작성일': dt(p.created_at), '글ID': p.id })) },
        { name: '댓글', title: `댓글 (${d.comments.length}건)`, rows: d.comments.map((c) => ({
          '글 제목': postTitle.get(c.post_id) || '', '댓글': c.body, '작성자': c.author_name || who(c.author_id), '작성일': dt(c.created_at), '글ID': c.post_id })) },
        { name: '일정', title: `일정 (${d.events.length}건)`, rows: d.events.map((e) => ({
          '제목': e.title, '일시': dt(e.starts_at), '장소': e.place || '', '내용': e.body || '', '참가 신청 받기': e.rsvp_open === false ? '아니오' : '예',
          '신청자 수': d.rsvps.filter((r) => r.event_id === e.id).length, '일정ID': e.id })) },
        { name: '참가신청', title: `참가 신청자 (${d.rsvps.length}건)`, rows: d.rsvps.map((r) => ({
          '일정': evTitle.get(r.event_id) || '', '이름': who(r.member_id), '휴대폰': fmtPhone((mName.get(r.member_id) || {}).phone || ''),
          '교습소': (mName.get(r.member_id) || {}).academy || '', '신청일': dt(r.created_at) })) },
        { name: '자료실 목록', title: `자료실 목록 (${d.files.length}건 · 파일 자체는 들어 있지 않습니다)`, rows: d.files.map((f) => ({
          '제목': f.title, '분류': f.category, '열람 등급': f.min_level === 0 ? '전체 회원' : tierName(f.min_level) + ' 이상',
          '파일 이름': f.file_name, '크기(KB)': f.size ? Math.round(f.size / 1024) : '', '올린 날': dt(f.created_at) })) }
      ];
      await exportWorkbook(`${C.APP_NAME}_전체백업_${stamp.replace(/-/g, '')}`, sheets);
      try { localStorage.setItem(BK_KEY, new Date().toISOString()); } catch (e) { }
      const last = document.getElementById('backup-last'); if (last) last.textContent = lastBackupText();
      toast('백업 파일을 내려받았습니다.');
    } catch (err) { errMsg(err); }
    btn.disabled = false; btn.innerHTML = label;
  }

  // 회원별 기본 연회비: 직함(회장·부회장·이사) → 그 금액, 아니면 정회원 금액
  function duesFor(m) {
    const P = C.DUES_PRESETS || []; const t = (m && m.title) || '';
    const pick = (l) => (P.find((p) => p.label === l) || {}).amount;
    if (t === '회장') return pick('회장') || 0;
    if (t.includes('부회장')) return pick('부회장') || 0;
    if (t.includes('이사')) return pick('이사') || 0;
    return pick('정회원') || 0;
  }
  const PRESET_CATS = () => C.FILE_CATEGORIES.filter((c) => c !== '기타');

  // ---------- 자료실 ----------
  let libCat = '전체', libQ = '';
  VIEWS.library = async () => {
    const files = await api.listFiles();
    const cats = ['전체', ...C.FILE_CATEGORIES];
    const draw = () => {
      const inCat = (f) => libCat === '전체' || f.category === libCat || (libCat === '기타' && !PRESET_CATS().includes(f.category));
      const list = files.filter((f) => inCat(f) && (!libQ || f.title.includes(libQ) || String(f.category).includes(libQ)));
      document.getElementById('files').innerHTML = list.map((f) => {
        const ok = S.level >= f.min_level, ext = extOf(f.file_name);
        return `<li class="file ${ok ? '' : 'locked'}">
          <span class="ext ${ext === 'hwp' || ext === 'hwpx' ? 'hwp' : ext === 'pdf' ? '' : 'etc'}">${esc((ext || '파일').toUpperCase().slice(0, 4))}</span>
          <div class="grow"><div class="t">${esc(f.title)}</div><div class="small muted">${f.min_level === 0 ? '전체 회원' : esc(tierName(f.min_level)) + ' 이상'} · ${esc(f.category)}</div></div>
          ${isAdmin() ? `<button class="sq" data-delf="${f.id}" aria-label="삭제" style="color:var(--quiet)">${ICON.trash}</button>` : ''}
          ${ok ? `<button class="sq" data-open="${f.id}" aria-label="내려받기">${ICON.down}</button>` : `<span class="sq lock" role="img" aria-label="열람 권한 없음">${ICON.lock}</span>`}
        </li>`;
      }).join('') || '<li class="empty">자료가 없습니다.</li>';
      root.querySelectorAll('[data-open]').forEach((b) => b.onclick = async () => { try { await api.openFile(files.find((x) => x.id === b.dataset.open)); } catch (e) { errMsg(e); } });
      root.querySelectorAll('[data-delf]').forEach((b) => b.onclick = async () => { if (confirm('이 자료를 삭제할까요?')) { try { await api.deleteFile(files.find((x) => x.id === b.dataset.delf)); render(); } catch (e) { errMsg(e); } } });
      root.querySelectorAll('[data-cat]').forEach((c) => c.classList.toggle('on', c.dataset.cat === libCat));
    };
    root.innerHTML = page(`
      <div class="row between"><h1 class="page-title">자료실</h1><span class="small muted">내 등급 ${badge(S.level)}</span></div>
      <label class="row card" style="padding:0 14px;min-height:48px;border-radius:12px">${ICON.search}<input class="grow" id="q" type="search" placeholder="자료 검색" aria-label="자료 검색" value="${esc(libQ)}" style="border:0;outline:0;min-height:46px;background:transparent;font-size:16px"></label>
      <div class="chips">${cats.map((c) => `<button class="chip" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      <ul class="list stack" id="files" style="gap:8px"></ul>
      ${isAdmin() ? `<a class="fab" href="#upload" aria-label="자료 올리기">${ICON.plus}</a>` : ''}`, 'library');
    root.querySelectorAll('[data-cat]').forEach((c) => c.onclick = () => { libCat = c.dataset.cat; draw(); });
    document.getElementById('q').oninput = (e) => { libQ = e.target.value.trim(); draw(); };
    draw();
  };

  VIEWS.upload = async () => {
    if (!isAdmin()) return go('library');
    root.innerHTML = page(`
      ${topbar('자료 올리기', 'library')}
      <form id="f" class="stack">
        <label class="field">제목<input class="input" name="title" required maxlength="100"></label>
        <label class="field">분류<select class="input" name="cat">${C.FILE_CATEGORIES.map((c) => `<option value="${esc(c)}">${c === '기타' ? '기타 (직접 입력)' : esc(c)}</option>`).join('')}</select></label>
        <label class="field" id="cat-other" hidden>분류 이름 직접 입력<input class="input" name="cat_other" maxlength="20" placeholder="예) 교재·홍보물"></label>
        <label class="field">열람 가능 등급<select class="input" name="lvl">${C.TIERS.map((t, i) => `<option value="${i}">${i === 0 ? '전체 회원' : esc(t) + ' 이상'}</option>`).join('')}</select></label>
        <label class="field">파일 (PDF, HWP, 엑셀 등 · 최대 50MB)<input class="input" name="file" type="file" required style="padding:12px"></label>
        ${api.mode === 'demo' ? '<div class="note">체험 모드에서는 1.5MB 이하 파일만 실제로 저장됩니다.</div>' : ''}
        <button class="btn btn-primary btn-block" type="submit">올리기</button>
      </form>`, 'library');
    const f = document.getElementById('f');
    const other = document.getElementById('cat-other');
    f.cat.onchange = () => { other.hidden = f.cat.value !== '기타'; if (!other.hidden) f.cat_other.focus(); };
    f.onsubmit = async (e) => {
      e.preventDefault(); const file = f.file.files[0];
      const category = f.cat.value === '기타' ? (f.cat_other.value.trim() || '기타') : f.cat.value;
      if (file && file.size > 50 * 1024 * 1024) return toast('50MB 이하 파일만 올릴 수 있습니다.');
      const b = f.querySelector('button'); b.disabled = true; b.textContent = '올리는 중…';
      try { await api.uploadFile({ title: f.title.value.trim(), category, min_level: f.lvl.value, file }); toast('올렸습니다.'); go('library'); }
      catch (err) { errMsg(err); b.disabled = false; b.textContent = '올리기'; }
    };
  };

  // ---------- 회비 ----------
  VIEWS.dues = async () => {
    const pays = await api.myPayments();
    const year = new Date().getFullYear();
    const paidThis = pays.some((p) => Number(p.year) === year);
    const amount = duesFor(S.me);
    root.innerHTML = page(`
      ${topbar('회비', 'home')}
      <section class="card stack" style="gap:8px;${paidThis ? '' : 'border-color:var(--accent)'}">
        <span class="small muted">${year}년 연회비</span>
        <div class="row between"><b style="font-size:20px">${paidThis ? '납부 완료' : '미납'}</b>${paidThis ? '<span class="badge l1">확인됨</span>' : '<span class="badge l3">납부 필요</span>'}</div>
        ${amount && !paidThis ? `<span class="muted">연회비 ${won(amount)}</span>` : ''}
      </section>
      ${paidThis ? '' : `<section class="card stack" style="gap:8px"><b>납부 계좌</b><div style="font-size:16px;white-space:pre-line;line-height:1.5">${esc(C.DUES_ACCOUNT)}</div><button class="btn btn-soft btn-sm" id="copy" style="align-self:flex-start">계좌번호 복사</button><div class="small muted">${esc(C.DUES_NOTE)}</div></section>`}
      <section><h2 style="margin:0 0 4px;font-size:17px">납부 내역</h2>
        <ul class="list">${pays.map((p) => `<li style="padding:12px 0" class="row between"><div><b>${esc(p.year)}년 회비</b><div class="small muted">${esc(p.paid_on)} · ${esc(p.method || '')}${p.memo ? ' · ' + esc(p.memo) : ''}</div></div><b>${p.amount ? won(p.amount) : ''}</b></li>`).join('') || '<li class="empty">납부 내역이 없습니다.</li>'}</ul>
      </section>`, 'me');
    const c = document.getElementById('copy');
    if (c) c.onclick = async () => { try { await navigator.clipboard.writeText(C.DUES_ACCOUNT.split('\n')[0]); toast('계좌번호를 복사했습니다.'); } catch (e) { toast(C.DUES_ACCOUNT.split('\n')[0]); } };
  };

  // ---------- 내 정보 ----------
  VIEWS.me = async () => {
    const pushReady = (api.mode === 'demo' || pushKey()) && 'serviceWorker' in navigator && 'PushManager' in window;
    const perm = window.Notification ? Notification.permission : 'unsupported';
    root.innerHTML = page(`
      <h1 class="page-title">내 정보</h1>
      <div class="card"><dl class="info">
        <div><dt>이름</dt><dd>${esc(S.me.name)}</dd></div>
        ${S.me.title ? `<div><dt>직함</dt><dd>${titleTag(S.me.title)}</dd></div>` : ''}<div><dt>등급</dt><dd>${badge(S.level)}</dd></div>
        <div><dt>휴대폰</dt><dd>${esc(fmtPhone(S.me.phone))}</dd></div>
        <div><dt>교습소</dt><dd>${esc(S.me.academy)} · ${esc(S.me.district || '')}</dd></div>${S.me.address ? `<div><dt>주소</dt><dd>${esc(S.me.address)}</dd></div>` : ''}
        <div><dt>가입일</dt><dd>${esc(fmtDate(S.me.created_at))}</dd></div>
      </dl></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <a class="btn btn-ghost btn-sm" href="#me-edit">내 정보 수정</a>
        <a class="btn btn-ghost btn-sm" href="#me-password">비밀번호 변경</a>
      </div>
      <a class="btn btn-soft" href="#dues">${ICON.won} 회비 납부 내역</a>
      <a class="btn btn-soft" href="#inbox">${ICON.bell || ''} 받은 알림함</a>
      <section class="card stack push-card" id="pushcard" style="gap:10px">
        <div class="row between"><b>앱 알림</b><span class="push-state" id="pstate">확인 중…</span></div>
        <span class="small muted" id="pmsg"></span>
        <div class="row" id="pbtns" style="gap:8px;flex-wrap:wrap"></div>
      </section>
      ${installHint()}
      ${isAdmin() ? `<section class="card stack" style="gap:8px"><b>운영진</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <a class="btn btn-soft btn-sm" href="#admin/members">회원 관리</a><a class="btn btn-soft btn-sm" href="#admin/dues">회비 관리</a>
        <a class="btn btn-soft btn-sm" href="#admin/notify">단체 알림</a><a class="btn btn-soft btn-sm" href="#admin/events">일정·신청자</a></div></section>` : ''}
      <button class="btn btn-ghost" id="out">로그아웃</button>
      <p class="small muted" style="text-align:center;margin:0">휴대폰 번호 변경은 운영진에게 요청해 주세요.</p>`, 'me');
    document.getElementById('out').onclick = async () => { await api.signOut(); setMe(null); go('login'); };
    showPushState(pushReady);
    bindInstall();
  };

  // 이 기기의 앱 알림이 실제로 켜져 있는지 확인: 휴대폰 허용 + 이 기기 등록 + 서버에 저장, 세 가지가 모두 되어야 '켜짐'
  async function pushStatus() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !window.Notification) return { state: 'unsupported' };
    if (Notification.permission === 'denied') return { state: 'blocked' };
    if (Notification.permission !== 'granted') return { state: 'off' };
    if (api.mode === 'demo') return { state: 'on' };
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (!sub) return { state: 'off' };
      return (await api.hasPushSubscription(sub.endpoint)) ? { state: 'on', sub } : { state: 'off', sub };
    } catch (e) { return { state: 'off' }; }
  }
  async function showPushState(pushReady) {
    const st = document.getElementById('pstate'), msg = document.getElementById('pmsg'), btns = document.getElementById('pbtns'), card = document.getElementById('pushcard');
    if (!st) return;
    const set = (cls, label, text, buttons) => { st.className = 'push-state ' + cls; st.textContent = label; card.className = 'card stack push-card ' + cls; msg.textContent = text; btns.innerHTML = buttons; };
    if (!pushReady) {
      const ios = isIOS() && !standalone();
      return set('na', '사용 불가', ios ? '아이폰은 먼저 홈 화면에 앱을 추가한 뒤, 추가된 아이콘으로 열어야 알림을 켤 수 있습니다.' : '이 기기(또는 브라우저)에서는 앱 알림을 쓸 수 없습니다.', '');
    }
    const s = await pushStatus();
    if (s.state === 'on') set('on', '● 켜짐', '이 휴대폰으로 공지·일정·개별 알림을 받습니다.', '<button class="btn btn-soft btn-sm" id="ptest">시험 알림 받기</button><button class="btn btn-ghost btn-sm" id="poff">알림 끄기</button>');
    else if (s.state === 'blocked') set('blocked', '● 차단됨', '휴대폰에서 이 앱의 알림이 막혀 있습니다. 휴대폰 설정 → 애플리케이션(또는 크롬) → 알림에서 허용한 뒤 다시 열어 주세요.', '');
    else if (s.state === 'unsupported') set('na', '사용 불가', '이 기기(또는 브라우저)에서는 앱 알림을 쓸 수 없습니다.', '');
    else set('off', '● 꺼짐', '지금은 알림을 받지 않습니다. 켜 두면 공지와 일정, 개별 알림을 바로 받을 수 있습니다.', '<button class="btn btn-primary btn-sm" id="pon">알림 켜기</button>');
    const on = document.getElementById('pon'); if (on) on.onclick = enablePush;
    const off = document.getElementById('poff');
    if (off) off.onclick = async () => {
      if (!confirm('이 휴대폰에서 앱 알림을 끌까요?')) return;
      try { if (s.sub) { await api.deletePushSubscription(s.sub.endpoint); await s.sub.unsubscribe(); } toast('알림을 껐습니다.'); render(); } catch (e) { errMsg(e); }
    };
    const t = document.getElementById('ptest');
    if (t) t.onclick = async () => {
      try { const reg = await navigator.serviceWorker.ready; await reg.showNotification('대구교습소연합회', { body: '알림이 잘 오고 있습니다. 이 알림이 보이면 정상입니다.', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' }); toast('시험 알림을 보냈습니다. 휴대폰 알림창을 확인해 보세요.'); }
      catch (e) { errMsg(e); }
    };
  }

  async function enablePush() {
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') return toast('알림이 허용되지 않았습니다.');
      if (api.mode === 'demo') { toast('체험 모드에서는 알림 연결만 확인합니다.'); return render(); }
      const reg = await navigator.serviceWorker.ready;
      const pk = pushKey(); if (!pk) return toast('알림 준비가 아직 안 되었습니다. 운영진에게 문의해 주세요.');
      const key = Uint8Array.from(atob(pk.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - pk.length % 4) % 4)), (c) => c.charCodeAt(0));
      let sub = await reg.pushManager.getSubscription();
      // 예전 키로 등록된 기기면 새 키로 다시 등록
      if (sub && sub.options && sub.options.applicationServerKey) {
        const old = new Uint8Array(sub.options.applicationServerKey);
        if (old.length !== key.length || old.some((v, i) => v !== key[i])) { await sub.unsubscribe(); sub = null; }
      }
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      await api.savePushSubscription(sub.toJSON());
      toast('알림을 켰습니다.'); render();
    } catch (e) { errMsg(e); }
  }

  // ---------- 운영진: 회원 관리 ----------
  const memberState = { tab: 'pending', q: '', rows: [], total: 0 };
  VIEWS['admin/members'] = async () => {
    const st = memberState;
    const load = async (more) => {
      const r = await api.listMembers({ status: { pending: 'pending', all: 'approved', left: 'left' }[st.tab] || null, q: st.q, offset: more ? st.rows.length : 0, limit: 50 });
      st.rows = more ? st.rows.concat(r.rows) : r.rows; st.total = r.total;
    };
    if (st.keep) st.keep = false; else await load(false);
    const tierSel = (m) => `<select class="input" data-tier="${m.id}" style="min-height:40px;width:auto">${C.TIERS.map((t, i) => `<option value="${i}" ${Number(m.tier) === i ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    const card = (m) => m.status === 'pending' ? `
      <article class="card stack" style="gap:10px">
        <div class="row between"><div><b>${esc(m.name)}</b><div class="small muted">${esc(m.academy)} · ${esc(m.district || '')} · ${esc(fmtPhone(m.phone))}</div></div><span class="small muted">${esc(ago(m.created_at))}</span></div>
        <div class="row small">${m.cert_path ? `<a class="btn btn-soft btn-sm" href="#admin/member/${m.id}">신고증명서 보기</a>` : '<span class="badge l3">신고증명서 없음</span>'}</div>
        <div class="row small">신청: ${badge(m.requested_tier)} <span class="muted" style="margin-left:auto">승인 등급</span> <select class="input" id="t-${m.id}" style="min-height:40px;width:auto">${C.TIERS.map((t, i) => `<option value="${i}" ${Number(m.requested_tier) === i ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
        <div style="display:grid;grid-template-columns:1fr 2fr;gap:8px"><button class="btn btn-ghost btn-sm" data-reject="${m.id}">거절</button><button class="btn btn-primary btn-sm" data-approve="${m.id}">승인</button></div>
      </article>` : `
      <li class="row" style="padding:12px 0;border-bottom:1px solid var(--line)">
        <div class="grow"><b>${esc(m.name)}</b> ${m.status !== 'approved' ? `<span class="badge">${m.status === 'pending' ? '승인 대기' : m.status === 'left' ? '탈퇴' : '거절'}</span>` : ''}<div class="small muted">${esc(m.academy)} · ${esc(fmtPhone(m.phone))}</div>${m.status === 'left' ? `<div class="small" style="color:var(--warn)">${esc(m.leave_reason || '사유 미기록')}${m.left_at ? ' · ' + esc(fmtDate(m.left_at)) : ''}</div>` : ''}</div>
        ${titleTag(m.title)} ${m.status === 'approved' ? badge(m.tier) : ''}
        <a class="btn btn-ghost btn-sm" href="#admin/member/${m.id}">관리</a>
      </li>`;
    root.innerHTML = page(`
      ${topbar('회원 관리', 'home')}
      <a class="btn btn-ghost btn-sm" href="#admin/welcome" style="align-self:flex-start">가입 승인 메시지 설정</a>
      <div class="seg">${[['pending', '승인 대기'], ['all', '이용 회원'], ['left', '탈퇴 회원']].map(([k, t]) => `<button data-mt="${k}" class="${st.tab === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <form id="sf" class="row"><input class="input grow" name="q" type="search" placeholder="이름·교습소·전화번호 검색" value="${esc(st.q)}"><button class="btn btn-dark btn-sm" style="min-height:50px">검색</button></form>
      <div class="small muted">${{ pending: '승인 대기', all: '이용 회원', left: '탈퇴 회원' }[st.tab]} ${st.total}명</div>
      ${st.tab === 'pending' ? `<div class="stack">${st.rows.map(card).join('') || '<div class="empty">승인 대기 중인 신청이 없습니다.</div>'}</div>` : `<ul class="list">${st.rows.map(card).join('') || '<li class="empty">회원이 없습니다.</li>'}</ul>`}
      ${st.rows.length < st.total ? '<button class="btn btn-ghost" id="more">더 보기</button>' : ''}`, 'me');
    root.querySelectorAll('[data-mt]').forEach((b) => b.onclick = () => { st.tab = b.dataset.mt; st.q = ''; render(); });
    document.getElementById('sf').onsubmit = (e) => { e.preventDefault(); st.q = e.target.q.value; render(); };
    const more = document.getElementById('more'); if (more) more.onclick = async () => { await load(true); st.keep = true; render(); };
    const act = async (fn, msg) => { try { await fn(); toast(msg); render(); } catch (e) { errMsg(e); } };
    root.querySelectorAll('[data-approve]').forEach((b) => b.onclick = () => act(async () => { const tier = Number(document.getElementById('t-' + b.dataset.approve).value); await api.updateMember(b.dataset.approve, { status: 'approved', tier }); const row = st.rows.find((x) => x.id === b.dataset.approve); await sendWelcome(row && { ...row, tier }); }, '승인하고 가입 승인 메시지를 보냈습니다.'));
    root.querySelectorAll('[data-reject]').forEach((b) => b.onclick = () => confirm('가입을 거절할까요?') && act(() => api.updateMember(b.dataset.reject, { status: 'rejected' }), '거절했습니다.'));
  };

  // ---------- 운영진: 회원 한 명 관리 (정보 수정·등급·비밀번호 초기화·탈퇴) ----------
  VIEWS['admin/member'] = async (id) => {
    const m = await api.getMember(id);
    if (!m) { root.innerHTML = page(`${topbar('회원 관리', 'admin/members')}<div class="empty">회원을 찾을 수 없습니다.</div>`, 'me'); return; }
    const self = m.id === S.me.id;
    const [sentMsgs, ktpls] = await Promise.all([api.messagesFor(m.id).catch(() => []), api.listKakaoTemplates().catch(() => [])]);
    const statusName = { approved: '이용 중', pending: '승인 대기', rejected: '가입 거절', left: '탈퇴' }[m.status] || m.status;
    root.innerHTML = page(`
      ${topbar(m.name + ' 원장님', 'admin/members')}
      <div class="row small muted">${titleTag(m.title)} ${badge(m.tier)} · ${esc(statusName)} · 가입 ${esc(fmtDate(m.created_at))}</div>
      <form id="info" class="card stack">
        <b>회원 정보 수정</b>
        <label class="field">이름<input class="input" name="name" value="${esc(m.name)}" required maxlength="30"></label>
        <label class="field">교습소명<input class="input" name="academy" value="${esc(m.academy)}" maxlength="50"></label>
        <label class="field">교습소 주소<input class="input" name="address" value="${esc(m.address || '')}" maxlength="100"></label>
        <label class="field">소재지<select class="input" name="district"><option value="">선택 안 함</option>${C.DISTRICTS.map((d) => `<option ${d === m.district ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select></label>
        <label class="field">등급<select class="input" name="tier" ${self ? 'disabled' : ''}>${C.TIERS.map((t, i) => `<option value="${i}" ${Number(m.tier) === i ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
        <label class="field">직함 <span class="small muted" style="font-weight:400">(비워 두면 표시 안 함)</span><input class="input" name="title" list="title-list" value="${esc(m.title || '')}" maxlength="20" placeholder="예) 회장, 부회장, 총무"></label>
        <datalist id="title-list">${(C.TITLES || []).map((t) => `<option value="${esc(t)}"></option>`).join('')}</datalist>
        ${self ? '<span class="small muted">본인 등급은 다른 운영진이 바꿀 수 있습니다.</span>' : ''}
        <button class="btn btn-primary btn-sm">정보 저장</button>
      </form>
      <section class="card stack" style="gap:6px"><b>가입 동의 기록</b>
        <span class="small ${m.agreed_at ? '' : 'muted'}">${m.agreed_at ? `개인정보 수집·이용, 회원 자격 및 탈퇴 규정, 회비 규정(당해년도 회비 반환 불가), 앱 알림 수신에 동의 · ${esc(fmtDate(m.agreed_at))} (약관 ${esc(m.terms_version || '')})` : '동의 기록 없음 (약관 도입 전 가입)'}</span></section>
      <section class="card stack" style="gap:10px"><b>교습소 설립·운영 신고증명서</b>
        ${m.cert_path ? `<img id="cert-img" alt="${esc(m.academy)} 신고증명서" style="width:100%;border-radius:10px;border:1px solid var(--line);background:var(--soft);min-height:120px">
        <span class="small muted">올린 날 ${esc(m.cert_uploaded_at ? fmtDate(m.cert_uploaded_at) : '-')} · 승인하거나 거절하면 다음 주간 백업(일요일 새벽) 때 백업 저장소의 '증명서' 폴더에 '${esc(certName(m))}'로 보관되고 서버에서 지워집니다.</span>
        <button class="btn btn-ghost btn-sm" id="cert-dl">이 기기에 내려받기</button>`
        : `<span class="small muted">${m.cert_removed_at ? `백업 저장소 '증명서' 폴더에 보관 · 서버에서 지움 (${esc(fmtDate(m.cert_removed_at))})` : '올린 증명서가 없습니다.'}</span>`}
      </section>
      ${m.status === 'approved' ? `<form id="dm" class="card stack">
        <b>개별 알림 보내기</b>
        <span class="small muted">이 회원의 '받은 알림함'에 남고, 앱 알림을 켰으면 알림도 갑니다. ${MSG_VARS.map((v) => `#{${v}}`).join(' ')} 를 쓰면 자동으로 바뀝니다.</span>
        <label class="field">제목<input class="input" name="title" required maxlength="60" placeholder="예) 연수 자료 안내"></label>
        <label class="field">내용<textarea class="input" name="body" required style="min-height:110px"></textarea></label>
        ${ktpls.length ? `<label class="check"><input type="checkbox" name="kk">카카오 알림톡도 보내기 (약 13원)</label>
        <div id="kkbox" class="stack" hidden><label class="field">문구 틀<select class="input" name="tpl">${ktpls.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></label><div id="kkvars" class="stack"></div></div>` : ''}
        <button class="btn btn-primary btn-sm">보내기</button>
        ${sentMsgs.length ? `<details><summary class="small" style="cursor:pointer">최근 보낸 알림 ${sentMsgs.length}건</summary><ul class="list">${sentMsgs.map((x) => `<li style="padding:8px 0" class="small"><b>${esc(x.title)}</b> · ${esc(KIND_NAME[x.kind] || '')} · ${esc(fmtDateTime(x.created_at))} · ${x.read_at ? '읽음' : '<span style="color:var(--warn)">안 읽음</span>'}</li>`).join('')}</ul></details>` : ''}
      </form>` : ''}
      <form id="phone" class="card stack">
        <b>휴대폰 번호(로그인 아이디) 변경</b>
        <label class="field"><span class="small muted">현재 ${esc(fmtPhone(m.phone))}</span><input class="input" name="phone" type="tel" inputmode="numeric" placeholder="새 휴대폰 번호" required></label>
        <button class="btn btn-soft btn-sm">번호 변경</button>
      </form>
      <section class="card stack">
        <b>비밀번호 초기화</b>
        <span class="small muted">회원이 비밀번호를 잊었을 때 임시 비밀번호를 만들어 줍니다. 회원에게 알려 주고, 로그인 후 내 정보 → 비밀번호 변경에서 바꾸도록 안내해 주세요.</span>
        <button class="btn btn-soft btn-sm" id="reset">임시 비밀번호 만들기</button>
        <div id="temp" hidden class="addr" style="font-size:18px;font-weight:700;text-align:center;letter-spacing:2px"></div>
      </section>
      ${self ? '' : m.status === 'approved' ? `
      <form id="leave" class="card stack" style="border-color:#E8C4B0">
        <b style="color:var(--warn)">강제 탈퇴</b>
        <span class="small muted">탈퇴 처리하면 이 회원은 바로 앱을 이용할 수 없습니다. 작성한 글과 회비 기록은 그대로 남고, 나중에 다시 승인할 수 있습니다.</span>
        <fieldset style="border:0;padding:0;margin:0" class="stack"><legend class="small" style="font-weight:600;margin-bottom:6px">탈퇴 사유</legend>
          ${(C.LEAVE_REASONS || []).map((r, i) => `<label class="radio-card" style="min-height:48px"><input type="radio" name="reason" value="${esc(r)}" ${i === 0 ? 'checked' : ''}>${esc(r)}</label>`).join('')}
        </fieldset>
        <label class="field">메모 (선택)<input class="input" name="memo" maxlength="100" placeholder="예) 2026.12 폐소 신고 확인, 이사회 의결"></label>
        <button class="btn btn-sm" style="background:var(--alert);color:#fff">탈퇴 처리</button>
      </form>` : m.status === 'left' ? `
      <section class="card stack">
        <b>탈퇴 기록</b>
        <dl class="info">
          <div><dt>사유</dt><dd>${esc(m.leave_reason || '기록 없음')}</dd></div>
          ${m.leave_memo ? `<div><dt>메모</dt><dd>${esc(m.leave_memo)}</dd></div>` : ''}
          <div><dt>처리일</dt><dd>${esc(m.left_at ? fmtDate(m.left_at) : '-')}</dd></div>
        </dl>
        <button class="btn btn-soft btn-sm" id="restore">다시 승인 (회원 복귀)</button>
      </section>` : `<button class="btn btn-soft" id="restore">${m.status === 'pending' ? '가입 승인' : '다시 승인'}</button>`}`, 'me');
    const info = document.getElementById('info');
    info.onsubmit = async (e) => {
      e.preventDefault();
      const patch = { name: info.name.value.trim(), academy: info.academy.value.trim(), address: info.address.value.trim() || null, district: info.district.value || null, title: info.title.value.trim() || null };
      if (!self) patch.tier = Number(info.tier.value);
      try { await api.updateMember(m.id, patch); toast('저장했습니다.'); render(); } catch (err) { errMsg(err); }
    };
    const ph = document.getElementById('phone');
    ph.onsubmit = async (e) => {
      e.preventDefault(); const n = digits(ph.phone.value);
      if (n.length < 10) return toast('휴대폰 번호를 확인해 주세요.');
      if (!confirm(`로그인 아이디가 ${fmtPhone(n)} 로 바뀝니다. 회원에게 꼭 알려 주세요. 바꿀까요?`)) return;
      try { await api.adminChangePhone(m.id, n); toast('번호를 바꿨습니다.'); render(); } catch (err) { errMsg(err); }
    };
    document.getElementById('reset').onclick = async () => {
      if (!confirm(`${m.name} 원장님의 비밀번호를 임시 비밀번호로 바꿀까요?`)) return;
      const temp = String(Math.floor(100000 + Math.random() * 900000)) + 'a';
      try {
        await api.adminResetPassword(m.id, temp);
        const t = document.getElementById('temp'); t.hidden = false;
        t.innerHTML = `임시 비밀번호: ${esc(temp)}<div class="small muted" style="font-weight:400;letter-spacing:0;margin-top:6px">이 화면을 벗어나면 다시 볼 수 없습니다. 회원에게 전달해 주세요.</div>`;
      } catch (err) { errMsg(err); }
    };
    const lv = document.getElementById('leave');
    if (lv) lv.onsubmit = async (e) => {
      e.preventDefault();
      const reason = lv.reason.value, memo = lv.memo.value.trim();
      if (!confirm(`${m.name} 원장님을 탈퇴 처리할까요?\n사유: ${reason}\n\n바로 앱을 이용할 수 없게 됩니다.`)) return;
      try { await api.updateMember(m.id, { status: 'left', leave_reason: reason, leave_memo: memo || null }); toast('탈퇴 처리했습니다.'); render(); } catch (err) { errMsg(err); }
    };
    const rs = document.getElementById('restore');
    if (rs) rs.onclick = async () => {
      if (!confirm(`${m.name} 원장님을 다시 승인할까요? 등급은 위에 저장된 등급으로 복귀합니다.`)) return;
      try { const wasPending = m.status === 'pending'; await api.updateMember(m.id, { status: 'approved' }); if (wasPending) await sendWelcome(m); else toast('승인했습니다.'); render(); } catch (err) { errMsg(err); }
    };
    const dm = document.getElementById('dm');
    if (dm) {
      const kk = dm.kk, box = document.getElementById('kkbox'), vars = document.getElementById('kkvars');
      const drawVars = () => {
        const t = ktpls.find((x) => x.id === dm.tpl.value);
        const names = t ? [...new Set([...t.content.matchAll(/#\{([^}]+)\}/g)].map((x) => x[1]))].filter((n) => !['이름', '교습소명'].includes(n)) : [];
        vars.innerHTML = names.map((n) => `<label class="field">${esc(n)}<input class="input" data-kv="${esc(n)}" required maxlength="100"></label>`).join('');
      };
      if (kk) { kk.onchange = () => { box.hidden = !kk.checked; vars.querySelectorAll('input').forEach((i) => { i.disabled = !kk.checked; }); if (kk.checked) drawVars(); }; dm.tpl.onchange = drawVars; }
      dm.onsubmit = async (e) => {
        e.preventDefault();
        const b = dm.querySelector('button'); b.disabled = true;
        const kakaoVars = {}; vars && vars.querySelectorAll('[data-kv]').forEach((i) => { kakaoVars[i.dataset.kv] = i.value.trim(); });
        try {
          const r = await sendToMember(m, { title: fillVars(dm.title.value.trim(), m), body: fillVars(dm.body.value, m), kind: 'personal', kakaoTpl: kk && kk.checked ? dm.tpl.value : '', kakaoVars });
          toast(`보냈습니다: ${r}`); render();
        } catch (err) { errMsg(err); b.disabled = false; }
      };
    }
    const ci = document.getElementById('cert-img');
    if (ci) api.certUrl(m).then((u) => { ci.src = u; }).catch(() => { ci.alt = '증명서를 불러오지 못했습니다'; });
    const cdl = document.getElementById('cert-dl');
    if (cdl) cdl.onclick = async () => { try { saveBlob(await api.fetchCert(m), certName(m)); } catch (e) { errMsg(e); } };
  };

  // ---------- 회원 본인: 정보 수정·비밀번호 변경 ----------
  VIEWS['me-edit'] = async () => {
    root.innerHTML = page(`
      ${topbar('내 정보 수정', 'me')}
      <form id="f" class="stack">
        <label class="field">이름<input class="input" name="name" value="${esc(S.me.name)}" required maxlength="30"></label>
        <label class="field">교습소명<input class="input" name="academy" value="${esc(S.me.academy)}" maxlength="50"></label>
        <label class="field">교습소 주소<input class="input" name="address" value="${esc(S.me.address || '')}" maxlength="100"></label>
        <label class="field">소재지<select class="input" name="district"><option value="">선택 안 함</option>${C.DISTRICTS.map((d) => `<option ${d === S.me.district ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select></label>
        <div class="note">휴대폰 번호(로그인 아이디)와 등급은 운영진만 바꿀 수 있습니다. 바꿔야 하면 ${S.level >= 1 ? '1:1 문의' : '일반문의'}에 남겨 주세요.</div>
        <button class="btn btn-primary btn-block">저장</button>
      </form>`, 'me');
    const f = document.getElementById('f');
    f.onsubmit = async (e) => {
      e.preventDefault();
      try { await api.updateMyProfile({ name: f.name.value.trim(), academy: f.academy.value.trim(), address: f.address.value.trim() || null, district: f.district.value || null }); await refreshMe(); toast('저장했습니다.'); go('me'); }
      catch (err) { errMsg(err); }
    };
  };

  VIEWS['me-password'] = async () => {
    root.innerHTML = page(`
      ${topbar('비밀번호 변경', 'me')}
      <form id="f" class="stack">
        <label class="field">지금 비밀번호<input class="input" name="cur" type="password" required autocomplete="current-password"></label>
        <label class="field">새 비밀번호 (6자 이상)<input class="input" name="pw" type="password" minlength="6" required autocomplete="new-password"></label>
        <label class="field">새 비밀번호 확인<input class="input" name="pw2" type="password" minlength="6" required autocomplete="new-password"></label>
        <label class="check"><input type="checkbox" id="showpw">비밀번호 보기</label>
        <div class="note">임시 비밀번호를 받으셨다면 "지금 비밀번호"에 임시 비밀번호를 넣으세요.</div>
        <button class="btn btn-primary btn-block">변경</button>
      </form>`, 'me');
    const f = document.getElementById('f');
    document.getElementById('showpw').onchange = (e) => { ['cur', 'pw', 'pw2'].forEach((n) => { f[n].type = e.target.checked ? 'text' : 'password'; }); };
    f.onsubmit = async (e) => {
      e.preventDefault();
      if (f.pw.value !== f.pw2.value) return toast('새 비밀번호가 서로 다릅니다.');
      if (HANGUL.test(f.pw.value)) return toast('비밀번호에 한글이 들어갔습니다. 한/영 키를 확인해 주세요.');
      if (f.pw.value === f.cur.value) return toast('지금과 다른 비밀번호를 넣어 주세요.');
      const b = f.querySelector('button'); b.disabled = true;
      try { await api.changeMyPassword(f.cur.value, f.pw.value); toast('비밀번호를 바꿨습니다.'); go('me'); }
      catch (err) { errMsg(err); b.disabled = false; }
    };
  };

  // ---------- 운영진: 회비 관리 ----------
  const duesState = { year: new Date().getFullYear(), filter: 'unpaid', q: '', shown: 50 };
  const presetChips = (cur) => (C.DUES_PRESETS || []).map((p) => `<button type="button" class="chip ${Number(cur) === p.amount ? 'on-accent' : ''}" data-amt="${p.amount}">${esc(p.label)} ${won(p.amount)}</button>`).join('')
    + `<button type="button" class="chip ${cur && !(C.DUES_PRESETS || []).some((p) => p.amount === Number(cur)) ? 'on-accent' : ''}" data-amt="">기타</button>`;
  VIEWS['admin/dues'] = async () => {
    const st = duesState;
    const [members, pays] = await Promise.all([api.allApprovedMembers(), api.listPaymentsByYear(st.year)]);
    const byMember = new Map(); pays.forEach((p) => { if (!byMember.has(p.member_id)) byMember.set(p.member_id, []); byMember.get(p.member_id).push(p); });
    const paidN = members.filter((m) => byMember.has(m.id)).length;
    let list = members.filter((m) => st.filter === 'all' || (st.filter === 'paid') === byMember.has(m.id));
    if (st.q) list = list.filter((m) => m.name.includes(st.q) || m.academy.includes(st.q) || m.phone.includes(digits(st.q) || st.q));
    const full = list; const total = list.length; list = list.slice(0, st.shown);
    const years = [0, 1, 2].map((d) => new Date().getFullYear() - d);
    const fname = { unpaid: '미납자', paid: '납부자', all: '전체' }[st.filter];
    root.innerHTML = page(`
      ${topbar('회비 관리', 'home')}
      <div class="row"><select class="input" id="yr" style="width:auto">${years.map((y) => `<option ${y === st.year ? 'selected' : ''}>${y}</option>`).join('')}</select>
        <div class="grow small" style="text-align:right">납부 <b>${paidN}</b>명 · 미납 <b style="color:var(--accent)">${members.length - paidN}</b>명</div></div>
      <button class="btn btn-soft" id="xls" ${total ? '' : 'disabled'}>${ICON.excel} ${st.year}년 ${fname} 명단 엑셀 다운로드 (${total}명)</button>
      <div class="seg">${[['unpaid', '미납'], ['paid', '납부'], ['all', '전체']].map(([k, t]) => `<button data-f="${k}" class="${st.filter === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <form id="sf" class="row"><input class="input grow" name="q" type="search" placeholder="이름·교습소·전화번호" value="${esc(st.q)}"><button class="btn btn-dark btn-sm" style="min-height:50px">검색</button></form>
      <ul class="list">${list.map((m) => {
        const ps = byMember.get(m.id) || [];
        return `<li style="padding:12px 0">
          <div class="row"><div class="grow"><b>${esc(m.name)}</b> ${badge(m.tier)}<div class="small muted">${esc(m.academy)} · ${esc(fmtPhone(m.phone))}</div></div>
          <div class="paytoggle" role="group" aria-label="${st.year}년 회비 납부 여부">
            <button type="button" class="${ps.length ? 'on paid' : ''}" data-setpaid="${m.id}" aria-pressed="${!!ps.length}">납부</button>
            <button type="button" class="${ps.length ? '' : 'on unpaid'}" data-setunpaid="${m.id}" aria-pressed="${!ps.length}">미납</button>
          </div></div>
          ${ps.length ? '' : `<a href="#" class="small" data-pay="${m.id}" style="display:inline-block;margin-top:6px">금액·입금일 직접 입력해 납부 등록</a>`}
          ${ps.map((p) => `<div class="row small muted" style="margin-top:6px;flex-wrap:wrap">${esc(p.paid_on)} · <b style="color:var(--ink)">${p.amount ? won(p.amount) : '금액 미입력'}</b> · ${esc(p.method || '')}${p.memo ? ' · ' + esc(p.memo) : ''}<a href="#" data-editpay="${p.id}" style="margin-left:auto">금액 수정</a></div>
          <form class="row editpay" data-pid="${p.id}" hidden style="gap:6px;margin-top:8px;flex-wrap:wrap">
            ${presetChips(p.amount)}
            <input class="input" name="amount" type="number" inputmode="numeric" min="0" step="1000" value="${Number(p.amount) || ''}" style="width:130px;min-height:40px" aria-label="금액(원)">
            <input class="input" name="memo" maxlength="50" value="${esc(p.memo || '')}" placeholder="메모" style="flex:1;min-width:100px;min-height:40px">
            <button class="btn btn-primary btn-sm">저장</button>
          </form>`).join('')}
          <form class="stack payform" data-for="${m.id}" hidden style="gap:8px;margin-top:10px;background:var(--soft);padding:12px;border-radius:12px">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <div class="field small" style="grid-column:1/-1">금액<div class="row" style="gap:6px;flex-wrap:wrap">${presetChips(duesFor(m))}</div></div>
              <label class="field small">금액(원) · 직접 입력 가능<input class="input" name="amount" type="number" inputmode="numeric" min="0" step="1000" value="${duesFor(m) || ''}"></label>
              <label class="field small">입금일<input class="input" name="paid_on" type="date" value="${today()}" required></label>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <label class="field small">방법<select class="input" name="method"><option>계좌이체</option><option>현금</option><option>카드</option><option>기타</option></select></label>
              <label class="field small">메모<input class="input" name="memo" maxlength="50"></label>
            </div>
            <button class="btn btn-primary btn-sm">${st.year}년 회비 납부 저장</button>
          </form></li>`;
      }).join('') || '<li class="empty">해당하는 회원이 없습니다.</li>'}</ul>
      ${total > st.shown ? `<button class="btn btn-ghost" id="more">더 보기 (${total - st.shown}명 남음)</button>` : ''}`, 'me');
    document.getElementById('yr').onchange = (e) => { st.year = Number(e.target.value); render(); };
    root.querySelectorAll('[data-f]').forEach((b) => b.onclick = () => { st.filter = b.dataset.f; st.shown = 50; render(); });
    document.getElementById('sf').onsubmit = (e) => { e.preventDefault(); st.q = e.target.q.value.trim(); st.shown = 50; render(); };
    const more = document.getElementById('more'); if (more) more.onclick = () => { st.shown += 100; render(); };
    document.getElementById('xls').onclick = async (e) => {
      const btn = e.currentTarget; btn.disabled = true;
      const rows = full.map((m, i) => {
        const ps = (byMember.get(m.id) || []).sort((a, b) => String(a.paid_on).localeCompare(String(b.paid_on)));
        return {
          '번호': i + 1, '이름': m.name, '등급': tierName(m.tier), '교습소': m.academy, '소재지': m.district || '', '휴대폰': fmtPhone(m.phone),
          '납부여부': ps.length ? '납부' : '미납',
          '납부금액(원)': ps.length ? ps.reduce((s, p) => s + (Number(p.amount) || 0), 0) : '',
          '입금일': ps.map((p) => p.paid_on).join(', '), '방법': ps.map((p) => p.method || '').join(', '), '메모': ps.map((p) => p.memo || '').filter(Boolean).join(', ')
        };
      });
      const kind = await exportExcel(`${st.year}년_회비_${fname}명단_${today().replace(/-/g, '')}`, `${st.year}년 회비`, rows,
        `${C.APP_NAME} ${st.year}년 회비 ${fname} 명단 (${rows.length}명 · 전체 납부 ${paidN}명 / 미납 ${members.length - paidN}명 · ${today()} 기준)`);
      toast(kind === 'xlsx' ? '엑셀 파일을 내려받았습니다.' : '엑셀에서 열리는 CSV 파일로 내려받았습니다.');
      btn.disabled = false;
    };
    // 납부/미납 바로 선택: 납부 → 기본 금액·오늘 날짜로 기록, 미납 → 그 해 납부 기록 취소
    // 납부 → 금액을 고르는 입력칸을 엽니다 (기본 금액은 직함에 따라 미리 선택됨)
    root.querySelectorAll('[data-setpaid]').forEach((b) => b.onclick = () => {
      const id = b.dataset.setpaid; if ((byMember.get(id) || []).length) return;
      const f = root.querySelector(`form[data-for="${id}"]`); f.hidden = false; f.amount.focus();
    });
    // 금액 버튼: 누르면 금액칸에 채움, '기타'는 금액칸을 비우고 직접 입력
    root.querySelectorAll('[data-amt]').forEach((c) => c.onclick = () => {
      const f = c.closest('form'); f.querySelectorAll('[data-amt]').forEach((x) => x.classList.toggle('on-accent', x === c));
      f.amount.value = c.dataset.amt; if (!c.dataset.amt) f.amount.focus();
    });
    root.querySelectorAll('form [name=amount]').forEach((inp) => inp.oninput = () => {
      inp.form.querySelectorAll('[data-amt]').forEach((x) => x.classList.toggle('on-accent', x.dataset.amt ? Number(x.dataset.amt) === Number(inp.value) : !!inp.value && !(C.DUES_PRESETS || []).some((p) => p.amount === Number(inp.value))));
    });
    root.querySelectorAll('[data-editpay]').forEach((a) => a.onclick = (e) => { e.preventDefault(); const f = root.querySelector(`form[data-pid="${a.dataset.editpay}"]`); f.hidden = !f.hidden; });
    root.querySelectorAll('form.editpay').forEach((f) => f.onsubmit = async (e) => {
      e.preventDefault(); const btn = f.querySelector('button:not([type=button])'); btn.disabled = true;
      try { await api.updatePayment(f.dataset.pid, { amount: Number(f.amount.value) || 0, memo: f.memo.value.trim() }); toast('금액을 수정했습니다.'); render(); }
      catch (err) { errMsg(err); btn.disabled = false; }
    });
    root.querySelectorAll('[data-setunpaid]').forEach((b) => b.onclick = async () => {
      const id = b.dataset.setunpaid; const ps = byMember.get(id) || []; if (!ps.length) return;
      const m = members.find((x) => x.id === id);
      if (!confirm(`${m.name} 님을 ${st.year}년 회비 미납으로 바꿀까요?\n(${st.year}년 납부 기록 ${ps.length}건이 지워집니다)`)) return;
      b.disabled = true;
      try { for (const p of ps) await api.deletePayment(p.id); toast(`${m.name} 님 ${st.year}년 회비 미납으로 표시했습니다.`); render(); }
      catch (err) { errMsg(err); b.disabled = false; }
    });
    root.querySelectorAll('[data-pay]').forEach((b) => b.onclick = (e) => { e.preventDefault(); const f = root.querySelector(`form[data-for="${b.dataset.pay}"]`); f.hidden = !f.hidden; });
    root.querySelectorAll('form.payform').forEach((f) => f.onsubmit = async (e) => {
      e.preventDefault(); const btn = f.querySelector('button:not([type=button])'); btn.disabled = true;
      try { await api.addPayment({ member_id: f.dataset.for, year: st.year, amount: Number(f.amount.value) || 0, paid_on: f.paid_on.value, method: f.method.value, memo: f.memo.value.trim() }); toast('납부를 등록했습니다.'); render(); }
      catch (err) { errMsg(err); btn.disabled = false; }
    });
    root.querySelectorAll('[data-delpay]').forEach((a) => a.onclick = async (e) => { e.preventDefault(); if (confirm('이 납부 기록을 취소할까요?')) { try { await api.deletePayment(a.dataset.delpay); render(); } catch (err) { errMsg(err); } } });
  };

  const pushKey = () => C.VAPID_PUBLIC_KEY || S.vapid || '';

  // ---------- 가입 승인 메시지 ----------
  const WELCOME_DEFAULT = {
    title: '가입을 환영합니다',
    body: '#{이름} 원장님, 대구교습소연합회 앱 회원 가입이 승인되었습니다.\n\n공지사항과 자료실, 일정·연수 신청을 이용해 보세요.\n내 정보에서 앱 알림을 켜 두시면 연합회 소식을 바로 받을 수 있습니다.',
    push: true, kakao: false, kakaoTpl: ''
  };
  const MSG_VARS = ['이름', '교습소명', '등급', '직함'];
  const fillVars = (text, m) => String(text || '').replace(/#\{(이름|교습소명|등급|직함)\}/g, (_, n) => n === '이름' ? (m.name || '') : n === '교습소명' ? (m.academy || '') : n === '등급' ? tierName(m.tier) : (m.title || ''));
  async function welcomeSettings() { return { ...WELCOME_DEFAULT, ...((await api.getSetting('welcome').catch(() => null)) || {}) }; }
  // 개별 메시지: 받은 알림함 + 앱 알림 (+ 알림톡). 결과를 한 줄로 돌려줌
  async function sendToMember(m, { title, body, kind = 'personal', kakaoTpl = '', kakaoVars = {} }) {
    const out = [];
    try { const r = await api.sendPush({ memberIds: [m.id], title, body, kind, url: '#inbox' }); out.push(r.sent ? '앱 알림 전송' : '알림함에 저장'); }
    catch (e) { await api.addMessage({ member_id: m.id, kind, title, body }); out.push('알림함에 저장'); }
    if (kakaoTpl) {
      try { const r = await api.kakao({ templateId: kakaoTpl, memberIds: [m.id], variables: kakaoVars }); out.push(r.sent ? '알림톡 전송' : '알림톡 실패'); }
      catch (e) { out.push('알림톡 실패: ' + (e.message || '')); }
    }
    return out.join(' · ');
  }
  async function sendWelcome(m) {
    if (!m) return;
    const w = await welcomeSettings();
    const fresh = { ...m, status: 'approved' };
    const r = await sendToMember(fresh, { title: fillVars(w.title, fresh), body: fillVars(w.body, fresh), kind: 'welcome', kakaoTpl: w.kakao ? w.kakaoTpl : '' });
    toast(`가입 승인 메시지: ${r}`);
  }

  VIEWS['admin/welcome'] = async () => {
    const [w, tpls] = await Promise.all([welcomeSettings(), api.listKakaoTemplates().catch(() => [])]);
    const sample = { name: '홍길동', academy: '해오름수학교습소', tier: 1, title: '' };
    root.innerHTML = page(`
      ${topbar('가입 승인 메시지', 'admin/members')}
      <p class="small muted" style="margin:0">운영진이 가입을 승인하면 이 메시지가 자동으로 회원에게 갑니다. 회원의 '받은 알림함'에 남고, 앱 알림을 켠 회원에게는 알림도 갑니다.</p>
      <form id="f" class="stack">
        <label class="field">제목<input class="input" name="title" value="${esc(w.title)}" maxlength="60" required></label>
        <label class="field">내용<textarea class="input" name="body" style="min-height:180px" required>${esc(w.body)}</textarea></label>
        <span class="small muted">넣을 수 있는 칸: ${MSG_VARS.map((v) => `<code>#{${v}}</code>`).join(' ')} — 회원마다 자동으로 바뀝니다.</span>
        <div class="field">미리보기<div class="card" style="white-space:pre-wrap" id="prev"></div></div>
        <label class="check"><input type="checkbox" name="push" ${w.push ? 'checked' : ''}>앱 알림도 보내기 (무료)</label>
        <label class="check"><input type="checkbox" name="kakao" ${w.kakao ? 'checked' : ''} ${tpls.length ? '' : 'disabled'}>카카오 알림톡도 보내기 (건당 약 13원)</label>
        ${tpls.length ? `<label class="field">알림톡 문구 틀<select class="input" name="tpl">${tpls.map((t) => `<option value="${t.id}" ${t.id === w.kakaoTpl ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>
        <span class="small muted">알림톡은 카카오 심사를 통과한 문구 그대로 갑니다. #{이름}, #{교습소명} 외의 칸이 있는 문구 틀은 자동 발송에 쓸 수 없습니다.</span>` : '<span class="small muted">알림톡은 단체 알림 → 카카오 알림톡에서 문구 틀을 먼저 등록하면 쓸 수 있습니다.</span>'}
        <button class="btn btn-primary btn-block">저장</button>
      </form>`, 'me');
    const f = document.getElementById('f'), prev = document.getElementById('prev');
    const show = () => { prev.innerHTML = `<b>${esc(fillVars(f.title.value, sample))}</b>\n${esc(fillVars(f.body.value, sample))}`; };
    f.title.oninput = show; f.body.oninput = show; show();
    f.onsubmit = async (e) => {
      e.preventDefault();
      const tpl = f.tpl ? f.tpl.value : '';
      if (f.kakao.checked && tpl) {
        const t = tpls.find((x) => x.id === tpl);
        const extra = [...new Set([...t.content.matchAll(/#\{([^}]+)\}/g)].map((x) => x[1]))].filter((n) => !['이름', '교습소명'].includes(n));
        if (extra.length) return toast(`이 문구 틀에는 직접 채워야 하는 칸(${extra.join(', ')})이 있어 자동 발송에 쓸 수 없습니다.`);
      }
      try { await api.saveSetting('welcome', { title: f.title.value.trim(), body: f.body.value.replace(/\r\n/g, '\n'), push: f.push.checked, kakao: f.kakao.checked && !!tpl, kakaoTpl: tpl }); toast('저장했습니다.'); go('admin/members'); }
      catch (err) { errMsg(err); }
    };
  };

  // ---------- 회원: 받은 알림함 ----------
  const KIND_NAME = { welcome: '가입 승인', personal: '개별 알림', broadcast: '단체 알림' };
  VIEWS.inbox = async () => {
    const msgs = await api.myMessages().catch(() => []);
    root.innerHTML = page(`
      ${topbar('받은 알림', 'me')}
      <ul class="list">${msgs.map((m) => `<li style="padding:14px 0"><div class="row"><b class="grow">${m.read_at ? '' : '<span class="dot-new"></span>'}${esc(m.title)}</b><span class="small muted">${esc(KIND_NAME[m.kind] || '')}</span></div>
        <div style="white-space:pre-wrap;margin-top:6px;line-height:1.6">${esc(m.body || '')}</div><div class="small muted" style="margin-top:6px">${esc(fmtDateTime(m.created_at))}</div></li>`).join('') || '<li class="empty">받은 알림이 없습니다.</li>'}</ul>`, 'me');
    const unread = msgs.filter((m) => !m.read_at).map((m) => m.id);
    if (unread.length) api.markRead(unread).catch(() => {});
  };

  // ---------- 운영진: 단체 알림 ----------
  const notifyState = { levels: new Set(C.TIERS.map((_, i) => i)), tab: 'push', unpaid: false, tpl: '', vars: {} };
  VIEWS['admin/notify'] = async () => {
    const st = notifyState, year = new Date().getFullYear();
    // 앱 알림 키가 아직 없으면 서버가 처음 한 번 만들게 함
    if (api.mode !== 'demo' && !pushKey()) { try { S.vapid = await api.initPush(); } catch (e) { /* 함수 미설치 */ } }
    const [hist, tpls, kstat] = await Promise.all([api.listNotifications(), api.listKakaoTemplates().catch(() => []), api.kakao({ action: 'status' }).catch(() => ({ ready: false, price: 13, missing: true }))]);
    const ready = api.mode === 'demo' || pushKey();
    const tpl = tpls.find((t) => t.id === st.tpl) || tpls[0];
    if (tpl) st.tpl = tpl.id;
    const AUTO = ['이름', '교습소명'];
    const varNames = tpl ? [...new Set([...tpl.content.matchAll(/#\{([^}]+)\}/g)].map((m) => m[1]))] : [];
    const preview = () => tpl ? tpl.content.replace(/#\{([^}]+)\}/g, (_, n) => n === '이름' ? S.me.name : n === '교습소명' ? S.me.academy : (st.vars[n] || `[${n}]`)) : '';
    const levelChips = `<fieldset style="border:0;padding:0;margin:0"><legend class="small" style="font-weight:600;margin-bottom:8px">받는 등급 (여러 개 선택)</legend>
      <div class="chips">${C.TIERS.map((t, i) => `<button type="button" class="chip ${st.levels.has(i) ? 'on-accent' : ''}" aria-pressed="${st.levels.has(i)}" data-lv="${i}">${esc(t)}</button>`).join('')}</div>
      <label class="check" style="margin-top:10px"><input type="checkbox" id="unpaid" ${st.unpaid ? 'checked' : ''}>${year}년 회비 미납자만</label></fieldset>`;
    root.innerHTML = page(`
      ${topbar('단체 알림 보내기', 'home')}
      <div class="seg">${[['push', '앱 알림 (무료)'], ['kakao', '카카오 알림톡']].map(([k, t]) => `<button data-tab="${k}" class="${st.tab === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      ${st.tab === 'push' ? `
      ${ready ? '' : '<div class="warn">앱 알림 서버 기능(send-push)이 아직 설치되지 않았습니다.</div>'}
      <form id="f" class="stack">
        ${levelChips}
        <label class="field">제목<input class="input" name="title" required maxlength="60" placeholder="예) 정기연수 안내"></label>
        <label class="field">내용<textarea class="input" name="body" required maxlength="200" style="min-height:120px"></textarea></label>
        <div class="note">앱에서 알림을 켠 회원에게만 갑니다. 아이폰은 홈 화면에 앱을 추가하고 알림을 켠 경우에만 받습니다. 비용은 들지 않습니다.</div>
        <button class="btn btn-primary btn-block" ${ready ? '' : 'disabled'}>앱 알림 보내기</button>
      </form>` : `
      ${kstat.ready ? '' : `<div class="warn">${kstat.demo ? '체험 모드에서는 알림톡을 실제로 보내지 않습니다.' : '알림톡 설정이 아직 없습니다. 솔라피 가입, 카카오톡 채널 연결, 문구 틀 심사 후 서버에 키를 넣으면 보낼 수 있습니다. (운영 안내서 참고)'}</div>`}
      ${tpls.length ? `<form id="k" class="stack">
        <label class="field">문구 틀<select class="input" name="tpl">${tpls.map((t) => `<option value="${t.id}" ${t.id === st.tpl ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>
        ${varNames.filter((n) => !AUTO.includes(n)).map((n) => `<label class="field">${esc(n)}<input class="input" data-var="${esc(n)}" value="${esc(st.vars[n] || '')}" maxlength="100" required></label>`).join('')}
        ${varNames.some((n) => AUTO.includes(n)) ? '<span class="small muted">#{이름}, #{교습소명} 은 받는 회원마다 자동으로 채워집니다.</span>' : ''}
        <div class="field">미리보기<div class="kakao-bubble" id="kprev">${esc(preview())}</div></div>
        ${levelChips}
        <div class="note" id="kcount">받을 회원 수를 계산하는 중…</div>
        <div style="display:grid;grid-template-columns:1fr 2fr;gap:8px"><button type="button" class="btn btn-ghost btn-sm" id="ktest">나에게 먼저</button><button class="btn btn-primary btn-sm">알림톡 보내기</button></div>
      </form>` : '<div class="empty">등록된 문구 틀이 없습니다. 카카오 심사를 통과한 문구 틀을 아래에서 등록해 주세요.</div>'}
      <details class="card"><summary style="font-weight:700;cursor:pointer">문구 틀 관리 (${tpls.length}개)</summary>
        <ul class="list">${tpls.map((t) => `<li class="row" style="padding:10px 0"><div class="grow"><b>${esc(t.name)}</b><div class="small muted">템플릿 ID ${esc(t.template_id)}</div></div><button class="btn btn-ghost btn-sm" data-deltpl="${t.id}">삭제</button></li>`).join('')}</ul>
        <form id="addtpl" class="stack" style="margin-top:10px">
          <label class="field">이름<input class="input" name="name" required maxlength="30" placeholder="예) 연수 안내"></label>
          <label class="field">템플릿 ID (솔라피에 표시된 값)<input class="input" name="template_id" required maxlength="80"></label>
          <label class="field">문구 (심사 통과한 내용 그대로)<textarea class="input" name="content" required style="min-height:160px" placeholder="#{이름} 원장님, ..."></textarea></label>
          <button class="btn btn-soft btn-sm">문구 틀 등록</button>
        </form>
      </details>`}
      <section><h2 style="margin:0;font-size:17px">보낸 기록</h2>
        <ul class="list">${hist.map((h) => `<li style="padding:12px 0"><b>${esc(h.title)}</b> <span class="badge ${h.channel === 'kakao' ? 'l3' : 'l1'}">${h.channel === 'kakao' ? '알림톡' : '앱 알림'}</span><div class="small muted">${esc(fmtDate(h.created_at))} · ${(h.levels || []).map(tierName).join(', ')} · ${h.sent_count ?? 0}건 발송${h.target_count != null ? ` / 대상 ${h.target_count}명` : ''}</div></li>`).join('') || '<li class="empty">보낸 알림이 없습니다.</li>'}</ul></section>`, 'me');

    root.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { st.tab = b.dataset.tab; render(); });
    const unp = document.getElementById('unpaid');
    const sel = () => ({ levels: [...st.levels], unpaidYear: st.unpaid ? year : null });
    const who = () => `${[...st.levels].sort().map(tierName).join(', ')}${st.unpaid ? ` (${year}년 회비 미납자만)` : ''}`;
    let recount = () => {};
    root.querySelectorAll('[data-lv]').forEach((b) => b.onclick = () => { const v = Number(b.dataset.lv); st.levels.has(v) ? st.levels.delete(v) : st.levels.add(v); b.classList.toggle('on-accent'); b.setAttribute('aria-pressed', st.levels.has(v)); recount(); });
    if (unp) unp.onchange = () => { st.unpaid = unp.checked; recount(); };

    const f = document.getElementById('f');
    if (f) f.onsubmit = async (e) => {
      e.preventDefault(); if (!st.levels.size) return toast('받는 등급을 골라 주세요.');
      if (!confirm(`${who()}에게 앱 알림을 보낼까요?`)) return;
      const b = f.querySelector('button:not([type=button])'); b.disabled = true;
      try { const r = await api.sendPush({ ...sel(), title: f.title.value.trim(), body: f.body.value.trim(), url: '#home' }); toast(r.demo ? `체험 모드: 대상 ${r.targets}명 (실제로는 보내지 않음)` : `${r.sent}건 보냈습니다.`); render(); }
      catch (err) { errMsg(err); b.disabled = false; }
    };

    const k = document.getElementById('k');
    if (k) {
      const cnt = document.getElementById('kcount');
      let n = 0;
      recount = async () => {
        if (!st.levels.size) { cnt.textContent = '받는 등급을 골라 주세요.'; n = 0; return; }
        try { const r = await api.kakao({ action: 'count', ...sel() }); n = r.count; cnt.textContent = `받을 회원 ${n.toLocaleString()}명 · 예상 비용 약 ${(n * r.price).toLocaleString()}원 (부가세 별도, 건당 ${r.price}원)`; }
        catch (e) { cnt.textContent = '받을 회원 수를 계산하지 못했습니다. (send-kakao 서버 기능 설치 필요)'; }
      };
      recount();
      k.tpl.onchange = () => { st.tpl = k.tpl.value; st.vars = {}; render(); };
      k.querySelectorAll('[data-var]').forEach((inp) => inp.oninput = () => { st.vars[inp.dataset.var] = inp.value; document.getElementById('kprev').textContent = preview(); });
      const send = async (test) => {
        const body = { templateId: st.tpl, variables: st.vars, ...sel(), test };
        if (!test) { if (!st.levels.size) return toast('받는 등급을 골라 주세요.'); if (!confirm(`${who()} ${n.toLocaleString()}명에게 알림톡을 보낼까요?\n예상 비용 약 ${(n * (kstat.price || 13)).toLocaleString()}원 (부가세 별도)`)) return; }
        const btns = k.querySelectorAll('button'); btns.forEach((x) => { x.disabled = true; });
        try { const r = await api.kakao(body); toast(`${r.sent}건 보냈습니다${r.failed ? ` · 실패 ${r.failed}건` : ''}${r.errors && r.errors.length ? ` (${r.errors[0]})` : ''}`); if (!test) render(); }
        catch (err) { errMsg(err); }
        btns.forEach((x) => { x.disabled = false; });
      };
      document.getElementById('ktest').onclick = () => { if (!k.reportValidity()) return; send(true); };
      k.onsubmit = (e) => { e.preventDefault(); send(false); };
    }
    const at = document.getElementById('addtpl');
    if (at) at.onsubmit = async (e) => {
      e.preventDefault();
      try { const t = await api.addKakaoTemplate({ name: at.name.value.trim(), template_id: at.template_id.value.trim(), content: at.content.value.replace(/\r\n/g, '\n') }); st.tpl = t.id; toast('문구 틀을 등록했습니다.'); render(); } catch (err) { errMsg(err); }
    };
    root.querySelectorAll('[data-deltpl]').forEach((b) => b.onclick = async () => { if (!confirm('이 문구 틀을 삭제할까요?')) return; try { await api.deleteKakaoTemplate(b.dataset.deltpl); if (st.tpl === b.dataset.deltpl) st.tpl = ''; render(); } catch (err) { errMsg(err); } });
  };

  // ---------- 운영진: 일정 등록 ----------
  // ---------- 운영진: 일정·참석 신청자 ----------
  const pad2 = (n) => String(n).padStart(2, '0');
  const ymdhm = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
  async function downloadRsvps(ev) {
    const list = await api.listRsvps(ev.id);
    if (!list.length) return toast('아직 신청자가 없습니다.');
    const rows = list.map((r, i) => ({
      '번호': i + 1, '이름': r.member.name, '등급': r.member.tier != null ? tierName(r.member.tier) : '', '교습소': r.member.academy || '',
      '소재지': r.member.district || '', '휴대폰': fmtPhone(r.member.phone), '신청일시': ymdhm(r.created_at), '참석확인': ''
    }));
    const d = new Date(ev.starts_at);
    const kind = await exportExcel(`${ev.title.replace(/[\\/:*?"<>|]/g, '')}_참석신청자_${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`, '참석 신청자', rows,
      `${ev.title} 참석 신청자 명단 · ${fmtDateTime(ev.starts_at)}${ev.place ? ' · ' + ev.place : ''} · 총 ${rows.length}명`);
    toast(kind === 'xlsx' ? `신청자 ${rows.length}명을 엑셀로 내려받았습니다.` : '엑셀에서 열리는 CSV 파일로 내려받았습니다.');
  }

  VIEWS['admin/events'] = async () => {
    const events = await api.listAllEvents();
    const now = Date.now();
    root.innerHTML = page(`
      ${topbar('일정·참석 신청자', 'home')}
      <a class="btn btn-primary" href="#event-new">${ICON.plus} 새 일정 등록</a>
      <ul class="list stack" style="gap:10px">${events.map((e) => `
        <li class="card stack" style="gap:8px">
          <div class="row between"><b style="font-size:16px">${esc(e.title)}</b>${new Date(e.starts_at).getTime() < now ? '<span class="badge">지난 일정</span>' : '<span class="badge l1">예정</span>'}</div>
          <span class="small muted">${esc(fmtDateTime(e.starts_at))}${e.place ? ' · ' + esc(e.place) : ''}</span>
          <label class="check"><input type="checkbox" data-open="${e.id}" ${e.rsvp_open !== false ? 'checked' : ''}>참가 신청 받기 ${e.rsvp_open !== false ? '<span class="small muted">(회원 화면에 신청 버튼 표시 중)</span>' : '<span class="small muted">(신청 버튼 숨김)</span>'}</label>
          <div class="row" style="flex-wrap:wrap">
            <b style="margin-right:auto">신청 ${e.rsvp_count}명</b>
            <button class="btn btn-soft btn-sm" data-who="${e.id}">명단 보기</button>
            <button class="btn btn-primary btn-sm" data-xls="${e.id}" ${e.rsvp_count ? '' : 'disabled'}>${ICON.excel} 엑셀</button>
            <button class="btn btn-ghost btn-sm" data-delev="${e.id}">삭제</button>
          </div>
          <ol class="small" id="who-${e.id}" hidden style="margin:0;padding-left:20px;line-height:1.9"></ol>
        </li>`).join('') || '<li class="empty">등록된 일정이 없습니다.</li>'}</ul>`, 'me');
    const find = (id) => events.find((e) => e.id === id);
    root.querySelectorAll('[data-xls]').forEach((b) => b.onclick = async () => { b.disabled = true; try { await downloadRsvps(find(b.dataset.xls)); } catch (e) { errMsg(e); } b.disabled = false; });
    root.querySelectorAll('[data-who]').forEach((b) => b.onclick = async () => {
      const ol = document.getElementById('who-' + b.dataset.who);
      if (!ol.hidden) { ol.hidden = true; return; }
      try {
        const list = await api.listRsvps(b.dataset.who);
        ol.innerHTML = list.map((r) => `<li>${esc(r.member.name)} · ${esc(r.member.academy || '')} · ${esc(fmtPhone(r.member.phone))}</li>`).join('') || '<li class="muted">신청자가 없습니다.</li>';
        ol.hidden = false;
      } catch (e) { errMsg(e); }
    });
    root.querySelectorAll('[data-open]').forEach((c) => c.onchange = async () => {
      try { await api.updateEvent(c.dataset.open, { rsvp_open: c.checked }); toast(c.checked ? '참가 신청을 받습니다.' : '참가 신청 버튼을 숨겼습니다. 기존 신청 명단은 그대로 남아 있습니다.'); render(); }
      catch (e) { errMsg(e); c.checked = !c.checked; }
    });
    root.querySelectorAll('[data-delev]').forEach((b) => b.onclick = async () => { if (confirm('이 일정과 신청 기록을 삭제할까요?')) { try { await api.deleteEvent(b.dataset.delev); render(); } catch (e) { errMsg(e); } } });
  };

  VIEWS['event-new'] = async () => {
    if (!isAdmin()) return go('home');
    root.innerHTML = page(`
      ${topbar('일정 등록', 'home')}
      <form id="f" class="stack">
        <label class="field">제목<input class="input" name="title" required maxlength="60" placeholder="예) 교습자 정기연수"></label>
        <label class="field">일시<input class="input" name="at" type="datetime-local" required></label>
        <label class="field">장소<input class="input" name="place" maxlength="60"></label>
        <label class="field">안내 (선택)<textarea class="input" name="body" style="min-height:100px"></textarea></label>
        <label class="radio-card"><input type="checkbox" name="rsvp" checked><span class="stack" style="gap:2px"><b>참가 신청 받기</b><span class="small muted">끄면 일정만 안내하고 신청 버튼은 보이지 않습니다. 나중에 바꿀 수 있습니다.</span></span></label>
        <button class="btn btn-primary btn-block">등록</button>
      </form>`, 'home');
    const f = document.getElementById('f');
    f.onsubmit = async (e) => { e.preventDefault(); try { await api.createEvent({ title: f.title.value.trim(), starts_at: new Date(f.at.value).toISOString(), place: f.place.value.trim(), body: f.body.value.trim(), rsvp_open: f.rsvp.checked }); toast('일정을 등록했습니다.'); go('admin/events'); } catch (err) { errMsg(err); } };
  };

  // ---------- 시작 ----------
  async function start() {
    root.innerHTML = '<div class="spinner" aria-label="불러오는 중"></div>';
    try { await api.init(); await refreshMe(); try { S.vapid = await api.vapidKey(); } catch (e) { S.vapid = ''; } }
    catch (e) { root.innerHTML = `<main class="screen"><div class="empty">${esc(e.message)}</div><button class="btn btn-primary" onclick="location.reload()">다시 시도</button></main>`; return; }
    window.addEventListener('hashchange', render);
    render();
    if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => { });
  }
  start();
})();

// Netlify 무료 요금제가 화면 오른쪽 아래에 붙이는 "Powered by Netlify" 표시가 하단 메뉴를 가리지 않도록,
// 표시가 있으면 하단 메뉴를 그 높이만큼 위로 올립니다. (표시 자체는 건드리지 않습니다)
(function () {
  const fit = () => {
    const fr = document.getElementById('nl-badge-frame');
    const h = fr && getComputedStyle(fr).display !== 'none' ? Math.ceil(fr.getBoundingClientRect().height) : 0;
    document.documentElement.style.setProperty('--nl-badge-h', h + 'px');
    document.documentElement.classList.toggle('has-nl-badge', h > 0);
  };
  new MutationObserver(fit).observe(document.body, { childList: true });
  window.addEventListener('resize', fit);
  let n = 0; const t = setInterval(() => { fit(); if (++n > 20) clearInterval(t); }, 500);
})();
