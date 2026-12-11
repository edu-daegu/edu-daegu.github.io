// 체험 모드: 서버 없이 이 기기(브라우저)에만 저장되는 연습용 데이터.
// 서버 모드(api-supabase.js)와 똑같은 함수를 제공하고, 같은 권한 규칙을 흉내 냅니다.
(function () {
  const { C, digits, uid } = window.U;
  const KEY = 'assocDemo_v3', SKEY = 'assocDemo_session';
  const ADMIN = C.ADMIN_LEVEL, EXEC = C.EXEC_LEVEL;

  const daysAgo = (d, h = 10) => { const t = new Date(); t.setDate(t.getDate() - d); t.setHours(h, 0, 0, 0); return t.toISOString(); };
  const daysLater = (d, h = 14) => { const t = new Date(); t.setDate(t.getDate() + d); t.setHours(h, 0, 0, 0); return t.toISOString(); };

  function seed() {
    const m = (id, name, phone, academy, district, tier, status, created) => ({ id, name, phone, academy, district, tier, requested_tier: tier, status, password: 'demo1234', created_at: created });
    const members = [
      Object.assign(m('admin', '운영진 체험', '01000000000', '연합회 사무국', '수성구', 4, 'approved', daysAgo(200)), { title: '사무국장' }),
      m('u1', '정회원 체험', '01011112222', '해오름수학교습소', '수성구', 1, 'approved', daysAgo(120)),
      m('u2', '준회원 체험', '01033334444', '푸른영어교습소', '달서구', 0, 'approved', daysAgo(90)),
      Object.assign(m('u3', '임원 체험', '01055556666', '새봄국어교습소', '북구', 3, 'approved', daysAgo(150)), { title: '부회장' }),
      m('p1', '김신청', '01077778888', '별빛과학교습소', '동구', 1, 'pending', daysAgo(0, 9)),
      m('p2', '이신청', '01099990000', '하늘미술교습소', '남구', 0, 'pending', daysAgo(1))
    ];
    const post = (id, board, title, body, author, pinned, created) => {
      const a = members.find((x) => x.id === author);
      return { id, board, title, body, author_id: author, author_name: a.name, author_tier: a.tier, author_title: a.title || null, pinned, created_at: created };
    };
    const posts = [
      post('n1', 'notice', '법정의무교육 이수 안내', '올해 법정의무교육은 온라인으로 이수할 수 있습니다.\n이수 방법은 자료실의 "법정의무교육 이수 방법" 파일을 참고해 주세요.', 'admin', true, daysAgo(2)),
      post('n2', 'notice', '교습자 정기연수 참석 신청', '홈 화면의 일정에서 참석 신청을 눌러 주세요.', 'admin', true, daysAgo(5)),
      post('n3', 'notice', '교습비 게시 기준 정리', '교습비 게시 기준을 정리한 자료를 자료실에 올렸습니다.', 'admin', false, daysAgo(9)),
      post('q1', 'qna', '변경신고는 언제까지 해야 하나요?', '교습 과목을 하나 추가하려고 하는데 신고 기한이 궁금합니다.', 'u2', false, daysAgo(1)),
      post('s1', 'private', '회비 영수증 발급 문의', '작년 회비 영수증을 받을 수 있을까요?', 'u1', false, daysAgo(3)),
      post('e1', 'exec', '다음 임원회의 안건', '세미나 일정과 강사 섭외를 논의합니다.', 'u3', false, daysAgo(4))
    ];
    const comments = [
      { id: 'c1', post_id: 'q1', body: '변경 사유가 생긴 날부터 정해진 기한 안에 신고해야 합니다. 자세한 내용은 자료실 "학원법 주요 조항 정리"를 확인해 주세요.', author_id: 'admin', author_name: '운영진 체험', author_tier: 4, author_title: '사무국장', created_at: daysAgo(0, 8) }
    ];
    const f = (id, title, category, min_level, name, created) => ({ id, title, category, min_level, file_name: name, size: 0, path: null, created_at: created });
    const files = [
      f('f1', '학원법 주요 조항 정리', '학원법·행정', 0, '학원법_주요조항.pdf', daysAgo(10)),
      f('f2', '교습소 변경신고 서식 모음', '학원법·행정', 1, '변경신고_서식.hwp', daysAgo(12)),
      f('f3', '강사 근로계약서 양식', '세무·노무', 1, '근로계약서.hwp', daysAgo(14)),
      f('f4', '법정의무교육 이수 방법', '법정의무교육', 0, '의무교육_안내.pdf', daysAgo(3)),
      f('f5', '정기 세미나 발표 자료', '세미나', 2, '세미나자료.pdf', daysAgo(20)),
      f('f6', '임원회의 회의록', '세미나', 3, '회의록.pdf', daysAgo(25))
    ];
    const events = [{ id: 'ev1', title: '교습자 정기연수', starts_at: daysLater(10), place: '[장소]', body: '', created_at: daysAgo(5) }];
    const year = new Date().getFullYear();
    const payments = [
      { id: 'pay1', member_id: 'u1', year, amount: 0, paid_on: daysAgo(30).slice(0, 10), method: '계좌이체', memo: '', created_at: daysAgo(30) },
      { id: 'pay2', member_id: 'u1', year: year - 1, amount: 0, paid_on: daysAgo(400).slice(0, 10), method: '계좌이체', memo: '', created_at: daysAgo(400) },
      { id: 'pay3', member_id: 'u3', year, amount: 0, paid_on: daysAgo(40).slice(0, 10), method: '계좌이체', memo: '', created_at: daysAgo(40) }
    ];
    return { members, posts, comments, files, events, rsvps: [], payments, notifications: [], subs: [] };
  }

  let db;
  const load = () => { try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; } if (!db) { db = seed(); save(); } };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* 저장 공간 부족 등 */ } };
  const sid = () => { try { return localStorage.getItem(SKEY); } catch (e) { return null; } };
  const setSid = (v) => { try { v ? localStorage.setItem(SKEY, v) : localStorage.removeItem(SKEY); } catch (e) { } };
  const wait = (v) => new Promise((r) => setTimeout(() => r(v), 60));
  const fail = (msg) => { throw new Error(msg); };

  const me = () => db.members.find((x) => x.id === sid()) || null;
  const level = () => { const m = me(); return m && m.status === 'approved' ? m.tier : -1; };
  const isAdmin = () => level() >= ADMIN;
  const pub = (m) => { if (!m) return null; const { password, cert_data, ...rest } = m; return { ...rest }; };

  // 권한 규칙 (서버의 schema.sql 과 같은 내용)
  const canSeePost = (p) => {
    const l = level(); if (l < 0) return false;
    if (p.board === 'exec') return l >= EXEC;
    if (p.board === 'private') return l >= ADMIN || p.author_id === sid();
    return true;
  };
  const canWrite = (board) => {
    const l = level();
    if (board === 'notice') return l >= ADMIN;
    if (board === 'qna') return l >= 0;
    if (board === 'private') return l >= 1;
    if (board === 'exec') return l >= EXEC;
    return false;
  };

  const api = {
    mode: 'demo',
    async init() { load(); },
    reset() { localStorage.removeItem(KEY); setSid(null); load(); },

    async currentMember() { return wait(pub(me())); },
    async signIn(phone, password) {
      const m = db.members.find((x) => x.phone === digits(phone));
      if (!m || m.password !== password) fail('휴대폰 번호 또는 비밀번호가 맞지 않습니다.');
      setSid(m.id); return wait(pub(m));
    },
    async signUp(d) {
      const phone = digits(d.phone);
      if (db.members.some((x) => x.phone === phone)) fail('이미 가입된 휴대폰 번호입니다.');
      const m = { id: uid(), name: d.name, phone, academy: d.academy, address: d.address, terms_version: d.terms_version, agreed_at: d.terms_version ? new Date().toISOString() : null, district: d.district, requested_tier: d.requested_tier, tier: 0, status: 'pending', password: d.password, created_at: new Date().toISOString() };
      db.members.push(m); save(); setSid(m.id);
      if (d.cert) await api.uploadCert(d.cert);
      return wait(pub(m));
    },
    async signOut() { setSid(null); },

    // 게시판
    async listPosts(board) {
      const list = db.posts.filter((p) => p.board === board && canSeePost(p))
        .map((p) => ({ ...p, comment_count: db.comments.filter((c) => c.post_id === p.id).length }))
        .sort((a, b) => (b.pinned - a.pinned) || b.created_at.localeCompare(a.created_at));
      return wait(list);
    },
    async getPost(id) { const p = db.posts.find((x) => x.id === id); return wait(p && canSeePost(p) ? { ...p } : null); },
    async createPost({ board, title, body, pinned }) {
      if (!canWrite(board)) fail('이 게시판에 글을 쓸 권한이 없습니다.');
      const m = me();
      const p = { id: uid(), board, title, body, pinned: !!(pinned && isAdmin()), author_id: m.id, author_name: m.name, author_tier: m.tier, author_title: m.title || null, created_at: new Date().toISOString() };
      db.posts.push(p); save(); return wait(p);
    },
    async updatePost(id, { title, body }) { const p = db.posts.find((x) => x.id === id); const m = me(); if (!p || !(isAdmin() || p.author_id === sid())) fail('권한이 없습니다.'); Object.assign(p, { title, body, edited_at: new Date().toISOString(), edited_by_name: m && m.name }); save(); return wait(p); },
    async setPinned(id, pinned) { if (!isAdmin()) fail('권한이 없습니다.'); const p = db.posts.find((x) => x.id === id); p.pinned = pinned; save(); return wait(true); },
    async deletePost(id) {
      const p = db.posts.find((x) => x.id === id);
      if (!p || !(isAdmin() || p.author_id === sid())) fail('삭제 권한이 없습니다.');
      db.posts = db.posts.filter((x) => x.id !== id); db.comments = db.comments.filter((c) => c.post_id !== id); save(); return wait(true);
    },
    async listComments(postId) {
      const p = db.posts.find((x) => x.id === postId); if (!p || !canSeePost(p)) return [];
      return wait(db.comments.filter((c) => c.post_id === postId).sort((a, b) => a.created_at.localeCompare(b.created_at)));
    },
    async addComment(postId, body) {
      const p = db.posts.find((x) => x.id === postId); if (!p || !canSeePost(p)) fail('권한이 없습니다.');
      const m = me(); const c = { id: uid(), post_id: postId, body, author_id: m.id, author_name: m.name, author_tier: m.tier, author_title: m.title || null, created_at: new Date().toISOString() };
      db.comments.push(c); save(); return wait(c);
    },
    async deleteComment(id) {
      const c = db.comments.find((x) => x.id === id);
      if (!c || !(isAdmin() || c.author_id === sid())) fail('삭제 권한이 없습니다.');
      db.comments = db.comments.filter((x) => x.id !== id); save(); return wait(true);
    },

    // 자료실
    async listFiles() { if (level() < 0) return []; return wait([...db.files].sort((a, b) => b.created_at.localeCompare(a.created_at))); },
    async uploadFile({ title, category, min_level, file }) {
      if (!isAdmin()) fail('운영진만 올릴 수 있습니다.');
      let dataUrl = null;
      if (file && file.size <= 1.5 * 1024 * 1024) dataUrl = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
      const f = { id: uid(), title, category, min_level: Number(min_level), file_name: file ? file.name : '', size: file ? file.size : 0, path: null, dataUrl, created_at: new Date().toISOString() };
      db.files.push(f); save(); return wait(f);
    },
    async openFile(f) {
      if (level() < f.min_level) fail('열람 권한이 없습니다.');
      if (!f.dataUrl) fail('체험 모드의 예시 자료라 실제 파일은 없습니다.');
      const a = document.createElement('a'); a.href = f.dataUrl; a.download = f.file_name; a.click();
    },
    async deleteFile(f) { if (!isAdmin()) fail('권한이 없습니다.'); db.files = db.files.filter((x) => x.id !== f.id); save(); return wait(true); },

    // 일정
    async listEvents() { if (level() < 0) return []; const now = Date.now() - 86400000; return wait(db.events.filter((e) => new Date(e.starts_at).getTime() > now).sort((a, b) => a.starts_at.localeCompare(b.starts_at))); },
    async createEvent(e) { if (!isAdmin()) fail('권한이 없습니다.'); const ev = { id: uid(), ...e, created_at: new Date().toISOString() }; db.events.push(ev); save(); return wait(ev); },
    async deleteEvent(id) { if (!isAdmin()) fail('권한이 없습니다.'); db.events = db.events.filter((e) => e.id !== id); db.rsvps = db.rsvps.filter((r) => r.event_id !== id); save(); },
    async myRsvps() { return wait(new Set(db.rsvps.filter((r) => r.member_id === sid()).map((r) => r.event_id))); },
    async updateEvent(id, patch) { if (!isAdmin()) fail('권한이 없습니다.'); Object.assign(db.events.find((e) => e.id === id), patch); save(); return wait(true); },
    async toggleRsvp(eventId, on) {
      const ev = db.events.find((e) => e.id === eventId);
      if (on && ev && ev.rsvp_open === false) fail('참가 신청을 받지 않는 일정입니다.');
      db.rsvps = db.rsvps.filter((r) => !(r.event_id === eventId && r.member_id === sid()));
      if (on) db.rsvps.push({ event_id: eventId, member_id: sid(), created_at: new Date().toISOString() });
      save(); return wait(true);
    },
    async rsvpCount(eventId) { if (!isAdmin()) return null; return wait(db.rsvps.filter((r) => r.event_id === eventId).length); },
    async listAllEvents() { if (!isAdmin()) fail('권한이 없습니다.'); return wait([...db.events].sort((a, b) => b.starts_at.localeCompare(a.starts_at)).map((e) => ({ ...e, rsvp_count: db.rsvps.filter((r) => r.event_id === e.id).length }))); },
    async listRsvps(eventId) {
      if (!isAdmin()) fail('권한이 없습니다.');
      return wait(db.rsvps.filter((r) => r.event_id === eventId).sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((r) => ({ created_at: r.created_at, member: pub(db.members.find((m) => m.id === r.member_id)) || { name: '(탈퇴 회원)' } })));
    },

    // 회원 관리 (운영진)
    async listMembers({ status, q, offset = 0, limit = 50 } = {}) {
      if (!isAdmin()) fail('권한이 없습니다.');
      let list = db.members.filter((m) => !status || m.status === status);
      if (q) { const k = q.trim(); list = list.filter((m) => m.name.includes(k) || m.academy.includes(k) || m.phone.includes(digits(k) || k)); }
      list = list.sort((a, b) => b.created_at.localeCompare(a.created_at));
      return wait({ rows: list.slice(offset, offset + limit).map(pub), total: list.length });
    },
    async countPending() { if (!isAdmin()) return 0; return db.members.filter((m) => m.status === 'pending').length; },
    async updateMember(id, patch) {
      if (!isAdmin()) fail('권한이 없습니다.');
      const m = db.members.find((x) => x.id === id);
      if (patch.status === 'left' && m.status !== 'left') { patch.left_at = new Date().toISOString(); patch.left_by = sid(); }
      if (patch.status === 'approved' && m.status !== 'approved') Object.assign(patch, { approved_at: new Date().toISOString(), leave_reason: null, leave_memo: null, left_at: null, left_by: null });
      Object.assign(m, patch); save(); return wait(pub(m));
    },
    async getMember(id) { if (!isAdmin()) fail('권한이 없습니다.'); return wait(pub(db.members.find((m) => m.id === id))); },
    async adminResetPassword(id, password) { if (!isAdmin()) fail('권한이 없습니다.'); db.members.find((m) => m.id === id).password = password; save(); return wait(true); },
    async adminChangePhone(id, phone) {
      if (!isAdmin()) fail('권한이 없습니다.');
      if (db.members.some((m) => m.phone === phone && m.id !== id)) fail('이미 다른 회원이 쓰는 번호입니다.');
      db.members.find((m) => m.id === id).phone = phone; save(); return wait(true);
    },
    async updateMyProfile({ name, academy, address, district }) { const m = me(); if (!m) fail('로그인이 필요합니다.'); Object.assign(m, { name, academy, address, district }); save(); return wait(pub(m)); },
    async changeMyPassword(cur, pw) { const m = me(); if (!m || m.password !== cur) fail('지금 비밀번호가 맞지 않습니다.'); m.password = pw; save(); return wait(true); },
    async allApprovedMembers() { if (!isAdmin()) fail('권한이 없습니다.'); return wait(db.members.filter((m) => m.status === 'approved').map(pub)); },

    // 회비
    async myPayments() { return wait(db.payments.filter((p) => p.member_id === sid()).sort((a, b) => b.paid_on.localeCompare(a.paid_on))); },
    async listPaymentsByYear(year) { if (!isAdmin()) fail('권한이 없습니다.'); return wait(db.payments.filter((p) => p.year === Number(year))); },
    async uploadCert(blob) {
      const m = me(); if (!m) fail('로그인이 필요합니다.');
      const data = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
      Object.assign(m, { cert_path: 'demo/' + Date.now() + '.jpg', cert_data: data, cert_uploaded_at: new Date().toISOString() }); save(); return wait(true);
    },
    async certUrl(m) { const x = db.members.find((y) => y.id === m.id); return wait(x && x.cert_data); },
    async fetchCert(m) { const u = await api.certUrl(m); return (await fetch(u)).blob(); },
    async removeCert(m) { if (!isAdmin()) fail('권한이 없습니다.'); const x = db.members.find((y) => y.id === m.id); Object.assign(x, { cert_path: null, cert_data: null, cert_removed_at: new Date().toISOString() }); save(); return wait(true); },
    async backupAll() {
      if (!isAdmin()) fail('권한이 없습니다.');
      const strip = (m) => { const { password, cert_data, ...rest } = m; return rest; };
      return wait({ members: db.members.map(strip), payments: [...db.payments], posts: [...db.posts], comments: [...db.comments],
        events: [...db.events], rsvps: [...(db.rsvps || [])], files: db.files.map(({ data, ...f }) => f) });
    },
    async addPayment(p) { if (!isAdmin()) fail('권한이 없습니다.'); const row = { id: uid(), ...p, created_at: new Date().toISOString() }; db.payments.push(row); save(); return wait(row); },
    async updatePayment(id, patch) { if (!isAdmin()) fail('권한이 없습니다.'); const p = db.payments.find((x) => x.id === id); if (p) Object.assign(p, patch); save(); return wait(true); },
    async deletePayment(id) { if (!isAdmin()) fail('권한이 없습니다.'); db.payments = db.payments.filter((p) => p.id !== id); save(); return wait(true); },

    // 알림
    async hasPushSubscription(endpoint) { return wait((db.subs || []).some((s) => s.endpoint === endpoint && s.member_id === sid())); },
    async deletePushSubscription(endpoint) { db.subs = (db.subs || []).filter((s) => s.endpoint !== endpoint); save(); return wait(true); },
    async savePushSubscription(sub) { db.subs = db.subs.filter((s) => s.endpoint !== sub.endpoint); db.subs.push({ ...sub, member_id: sid() }); save(); },
    async vapidKey() { return wait('demo'); },
    async initPush() { return wait('demo'); },
    async kakao(b) {
      if (!isAdmin()) fail('권한이 없습니다.');
      if (b.action === 'status') return wait({ ready: false, price: 13, demo: true });
      const yr = Number(b.unpaidYear || 0);
      const n = b.test ? 1 : db.members.filter((m) => m.status === 'approved' && (b.levels || []).includes(m.tier) && !(yr && db.payments.some((p) => p.member_id === m.id && Number(p.year) === yr))).length;
      if (b.action === 'count') return wait({ count: n, price: 13 });
      fail('체험 모드에서는 알림톡을 보내지 않습니다. (대상 ' + n + '명)');
    },
    async listKakaoTemplates() { return wait([...(db.kakaoTpl || [])]); },
    async addKakaoTemplate(t) { if (!isAdmin()) fail('권한이 없습니다.'); db.kakaoTpl = db.kakaoTpl || []; const row = { id: uid(), ...t, created_at: new Date().toISOString() }; db.kakaoTpl.push(row); save(); return wait(row); },
    async deleteKakaoTemplate(id) { db.kakaoTpl = (db.kakaoTpl || []).filter((t) => t.id !== id); save(); return wait(true); },
    async myMessages() { return wait((db.msgs || []).filter((m) => m.member_id === sid()).sort((a, b) => b.created_at.localeCompare(a.created_at))); },
    async markRead(ids) { (db.msgs || []).forEach((m) => { if (ids.includes(m.id)) m.read_at = new Date().toISOString(); }); save(); return wait(true); },
    async messagesFor(memberId) { return wait((db.msgs || []).filter((m) => m.member_id === memberId).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 10)); },
    async addMessage(m) { if (!isAdmin()) fail('권한이 없습니다.'); db.msgs = db.msgs || []; const row = { id: uid(), ...m, sent_by: sid(), created_at: new Date().toISOString(), read_at: null }; db.msgs.push(row); save(); return wait(row); },
    async getSetting(key) { return wait((db.settings || {})[key] ?? null); },
    async saveSetting(key, value) { if (!isAdmin()) fail('권한이 없습니다.'); db.settings = db.settings || {}; db.settings[key] = value; save(); return wait(true); },
    async sendPush(b) {
      if (!isAdmin()) fail('권한이 없습니다.');
      if (b.memberIds && b.memberIds.length) {
        db.msgs = db.msgs || [];
        b.memberIds.forEach((id) => db.msgs.push({ id: uid(), member_id: id, kind: b.kind || 'personal', title: b.title, body: b.body || '', sent_by: sid(), created_at: new Date().toISOString(), read_at: null }));
        save(); return wait({ sent: 0, targets: b.memberIds.length, inbox: b.memberIds.length, demo: true });
      }
      return api.sendPushLevels(b);
    },
    async sendPushLevels({ levels, title, body }) {
      if (!isAdmin()) fail('권한이 없습니다.');
      const targets = db.members.filter((m) => m.status === 'approved' && levels.includes(m.tier)).length;
      db.notifications.unshift({ id: uid(), title, body, levels, channel: 'push', sent_count: 0, target_count: targets, created_at: new Date().toISOString() }); save();
      return wait({ sent: 0, targets, demo: true });
    },
    async listNotifications() { if (!isAdmin()) return []; return wait(db.notifications.slice(0, 20)); }
  };

  window.DemoAPI = api;
})();
