// 서버 모드: Supabase 에 연결합니다. 권한 검사는 서버의 규칙(schema.sql)이 최종적으로 합니다.
(function () {
  const { C, digits } = window.U;
  let sb = null, session = null;

  // 휴대폰 번호를 로그인용 아이디로 바꿉니다. (문자 인증 비용 없이 휴대폰 번호로 로그인)
  const toEmail = (phone) => `p${digits(phone)}@example.com`;
  const must = ({ data, error }) => { if (error) throw new Error(korean(error.message)); return data; };
  const korean = (m) => {
    if (/Invalid login credentials/i.test(m)) return '휴대폰 번호 또는 비밀번호가 맞지 않습니다.';
    if (/already registered|already been registered/i.test(m)) return '이미 가입된 휴대폰 번호입니다.';
    if (/Password should be at least/i.test(m)) return '비밀번호는 6자 이상이어야 합니다.';
    if (/row-level security|permission denied/i.test(m)) return '권한이 없습니다.';
    if (/Email not confirmed|is invalid|not authorized|confirmation (mail|email)|sending/i.test(m)) return '서버 설정에서 "Confirm email" 을 꺼 주세요. (Supabase > Authentication > Sign In / Providers > Email)';
    if (/Database error saving new user/i.test(m)) return '서버에 schema.sql 이 아직 실행되지 않았거나, 이미 가입된 번호입니다.';
    if (/Signups not allowed/i.test(m)) return '서버 설정에서 "Allow new users to sign up" 을 켜 주세요.';
    if (/Failed to fetch|NetworkError/i.test(m)) return '서버에 연결하지 못했습니다. config.js 의 SUPABASE_URL 을 확인해 주세요.';
    if (/Invalid API key/i.test(m)) return 'config.js 의 SUPABASE_ANON_KEY 가 맞지 않습니다.';
    return m;
  };
  const uidNow = () => session?.user?.id;

  // 1000건이 넘는 목록도 끝까지 가져오기
  async function fetchAll(build) {
    const out = []; const size = 1000;
    for (let from = 0; ; from += size) {
      const rows = must(await build().range(from, from + size - 1));
      out.push(...rows); if (rows.length < size) break;
    }
    return out;
  }

  // 운영진 전용 서버 함수(admin-member): 비밀번호 초기화, 로그인 번호 변경
  async function adminCall(body) {
    const { data, error } = await sb.functions.invoke('admin-member', { body });
    if (error) {
      let msg = '';
      try { msg = (await error.context.json()).error; } catch (e) { }
      throw new Error(msg || '실패했습니다. 서버에 admin-member 함수가 설치되어 있는지 확인해 주세요. (설치 가이드 참고)');
    }
    return data;
  }

  // 서버 함수 호출 (오류 문구를 한국어로)
  async function fnCall(name, body) {
    const { data, error } = await sb.functions.invoke(name, { body });
    if (error) {
      let msg = '';
      try { msg = (await error.context.json()).error; } catch (e) { }
      throw new Error(msg || `서버 함수(${name})에 연결하지 못했습니다. 설치되어 있는지 확인해 주세요.`);
    }
    return data;
  }

  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('서버 연결 라이브러리를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.')); document.head.appendChild(s); });
  }

  const api = {
    mode: 'server',
    async init() {
      if (!window.supabase) await loadScript('js/vendor/supabase.min.js');
      sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
      session = must(await sb.auth.getSession()).session;
      sb.auth.onAuthStateChange((_e, s) => { session = s; });
    },

    async currentMember() {
      if (!uidNow()) return null;
      const { data } = await sb.from('members').select('*').eq('id', uidNow()).maybeSingle();
      return data || null;
    },
    async signIn(phone, password) {
      const d = must(await sb.auth.signInWithPassword({ email: toEmail(phone), password }));
      session = d.session; return api.currentMember();
    },
    async signUp(d) {
      const res = must(await sb.auth.signUp({
        email: toEmail(d.phone), password: d.password,
        options: { data: { name: d.name, phone: digits(d.phone), academy: d.academy, address: d.address, district: d.district, requested_tier: d.requested_tier, terms_version: d.terms_version } }
      }));
      if (!res.session) throw new Error('서버 설정에서 "Confirm email" 을 꺼 주세요. (설치 가이드 참고)');
      session = res.session;
      if (d.cert) { try { await api.uploadCert(d.cert); } catch (e) { /* 승인 대기 화면에서 다시 올릴 수 있음 */ } }
      return api.currentMember();
    },

    // 교습소 설립·운영 신고증명서 사진 (비공개 'certs' 보관함, 본인과 운영진만 볼 수 있음)
    async uploadCert(blob) {
      const me = await api.currentMember();
      const path = `${uidNow()}/cert-${Date.now()}.jpg`;
      must(await sb.storage.from('certs').upload(path, blob, { contentType: 'image/jpeg' }));
      must(await sb.from('members').update({ cert_path: path }).eq('id', uidNow()));
      if (me && me.cert_path && me.cert_path !== path) await sb.storage.from('certs').remove([me.cert_path]);
      return true;
    },
    async certUrl(m) { return must(await sb.storage.from('certs').createSignedUrl(m.cert_path, 300)).signedUrl; },
    async fetchCert(m) {
      const r = await fetch(await api.certUrl(m));
      if (!r.ok) throw new Error('증명서 사진을 내려받지 못했습니다.');
      return r.blob();
    },
    async removeCert(m) {
      must(await sb.storage.from('certs').remove([m.cert_path]));
      must(await sb.from('members').update({ cert_path: null }).eq('id', m.id));
      return true;
    },
    async signOut() { await sb.auth.signOut(); session = null; },

    // 게시판
    async listPosts(board) {
      return must(await sb.from('posts').select('*, comments(count)').eq('board', board)
        .order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(200))
        .map((p) => ({ ...p, comment_count: p.comments?.[0]?.count ?? 0 }));
    },
    async getPost(id) { return must(await sb.from('posts').select('*').eq('id', id).maybeSingle()); },
    async createPost({ board, title, body, pinned }) {
      return must(await sb.from('posts').insert({ board, title, body, pinned: !!pinned, author_id: uidNow() }).select().single());
    },
    async updatePost(id, { title, body }) { return must(await sb.from('posts').update({ title, body }).eq('id', id).select().single()); },
    async setPinned(id, pinned) { must(await sb.from('posts').update({ pinned }).eq('id', id)); return true; },
    async deletePost(id) { must(await sb.from('posts').delete().eq('id', id)); return true; },
    async listComments(postId) { return must(await sb.from('comments').select('*').eq('post_id', postId).order('created_at')); },
    async addComment(postId, body) { return must(await sb.from('comments').insert({ post_id: postId, body, author_id: uidNow() }).select().single()); },
    async deleteComment(id) { must(await sb.from('comments').delete().eq('id', id)); return true; },

    // 자료실
    async listFiles() { return must(await sb.from('files').select('*').order('created_at', { ascending: false }).limit(1000)); },
    async uploadFile({ title, category, min_level, file }) {
      const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `${new Date().getFullYear()}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
      must(await sb.storage.from('library').upload(path, file, { contentType: file.type || 'application/octet-stream' }));
      return must(await sb.from('files').insert({ title, category, min_level: Number(min_level), path, file_name: file.name, size: file.size, uploaded_by: uidNow() }).select().single());
    },
    async openFile(f) {
      const d = must(await sb.storage.from('library').createSignedUrl(f.path, 300, { download: f.file_name }));
      window.location.href = d.signedUrl;
    },
    async deleteFile(f) {
      if (f.path) await sb.storage.from('library').remove([f.path]);
      must(await sb.from('files').delete().eq('id', f.id)); return true;
    },

    // 일정
    async listEvents() {
      const since = new Date(Date.now() - 86400000).toISOString();
      return must(await sb.from('events').select('*').gte('starts_at', since).order('starts_at').limit(20));
    },
    async createEvent(e) { return must(await sb.from('events').insert({ ...e, created_by: uidNow() }).select().single()); },
    async updateEvent(id, patch) { must(await sb.from('events').update(patch).eq('id', id)); return true; },
    async deleteEvent(id) { must(await sb.from('events').delete().eq('id', id)); },
    async myRsvps() { return new Set(must(await sb.from('event_rsvps').select('event_id').eq('member_id', uidNow())).map((r) => r.event_id)); },
    async toggleRsvp(eventId, on) {
      if (on) must(await sb.from('event_rsvps').insert({ event_id: eventId, member_id: uidNow() }));
      else must(await sb.from('event_rsvps').delete().eq('event_id', eventId).eq('member_id', uidNow()));
      return true;
    },
    async rsvpCount(eventId) {
      const { count, error } = await sb.from('event_rsvps').select('*', { count: 'exact', head: true }).eq('event_id', eventId);
      return error ? null : count;
    },
    async listAllEvents() {
      return must(await sb.from('events').select('*, event_rsvps(count)').order('starts_at', { ascending: false }).limit(100))
        .map((e) => ({ ...e, rsvp_count: e.event_rsvps?.[0]?.count ?? 0 }));
    },
    async listRsvps(eventId) {
      return fetchAll(() => sb.from('event_rsvps').select('created_at, member:members(name, phone, academy, district, tier)').eq('event_id', eventId).order('created_at'))
        .then((rows) => rows.map((r) => ({ ...r, member: r.member || { name: '(탈퇴 회원)' } })));
    },

    // 회원 관리 (운영진)
    async listMembers({ status, q, offset = 0, limit = 50 } = {}) {
      let query = sb.from('members').select('*', { count: 'exact' }).order('created_at', { ascending: false }).range(offset, offset + limit - 1);
      if (status) query = query.eq('status', status);
      if (q && q.trim()) { const k = q.trim().replace(/[%,()]/g, ''); const dk = digits(k); query = query.or(`name.ilike.%${k}%,academy.ilike.%${k}%${dk ? `,phone.ilike.%${dk}%` : ''}`); }
      const { data, error, count } = await query; if (error) throw new Error(korean(error.message));
      return { rows: data, total: count ?? data.length };
    },
    async countPending() {
      const { count } = await sb.from('members').select('*', { count: 'exact', head: true }).eq('status', 'pending');
      return count || 0;
    },
    async updateMember(id, patch) { return must(await sb.from('members').update(patch).eq('id', id).select().single()); },
    async getMember(id) { return must(await sb.from('members').select('*').eq('id', id).maybeSingle()); },
    async adminResetPassword(id, password) { return adminCall({ action: 'reset_password', member_id: id, password }); },
    async adminChangePhone(id, phone) { return adminCall({ action: 'change_phone', member_id: id, phone: digits(phone) }); },
    async updateMyProfile({ name, academy, address, district }) {
      return must(await sb.from('members').update({ name, academy, address, district }).eq('id', uidNow()).select().single());
    },
    async changeMyPassword(cur, pw) {
      const me = await api.currentMember();
      const { error } = await sb.auth.signInWithPassword({ email: toEmail(me.phone), password: cur });
      if (error) throw new Error('지금 비밀번호가 맞지 않습니다.');
      must(await sb.auth.updateUser({ password: pw })); return true;
    },
    async allApprovedMembers() { return fetchAll(() => sb.from('members').select('*').eq('status', 'approved').order('name')); },

    // 전체 백업 (운영진): 서버 규칙상 운영진만 모든 기록을 볼 수 있습니다
    async backupAll() {
      const t = (name, order) => fetchAll(() => sb.from(name).select('*').order(order));
      const [members, payments, posts, comments, events, rsvps, files] = await Promise.all([
        t('members', 'created_at'), t('payments', 'paid_on'), t('posts', 'created_at'), t('comments', 'created_at'),
        t('events', 'starts_at'), t('event_rsvps', 'created_at'), t('files', 'created_at')]);
      return { members, payments, posts, comments, events, rsvps, files };
    },

    // 회비
    async myPayments() { return must(await sb.from('payments').select('*').eq('member_id', uidNow()).order('paid_on', { ascending: false })); },
    async listPaymentsByYear(year) { return fetchAll(() => sb.from('payments').select('*').eq('year', Number(year)).order('paid_on')); },
    async addPayment(p) { return must(await sb.from('payments').insert({ ...p, created_by: uidNow() }).select().single()); },
    async updatePayment(id, patch) { must(await sb.from('payments').update(patch).eq('id', id)); return true; },
    async deletePayment(id) { must(await sb.from('payments').delete().eq('id', id)); return true; },

    // 알림
    async hasPushSubscription(endpoint) { const { data } = await sb.from('push_subscriptions').select('id').eq('endpoint', endpoint).eq('member_id', uidNow()).maybeSingle(); return !!data; },
    async deletePushSubscription(endpoint) { must(await sb.from('push_subscriptions').delete().eq('endpoint', endpoint)); return true; },
    async savePushSubscription(sub) {
      must(await sb.from('push_subscriptions').upsert({ member_id: uidNow(), endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth }, { onConflict: 'endpoint' }));
    },
    async sendPush(b) { return fnCall('send-push', b); },
    // 받은 알림함
    async myMessages() { return must(await sb.from('member_messages').select('*').eq('member_id', uidNow()).order('created_at', { ascending: false }).limit(50)); },
    async markRead(ids) { if (ids.length) must(await sb.from('member_messages').update({ read_at: new Date().toISOString() }).in('id', ids)); return true; },
    async messagesFor(memberId) { return must(await sb.from('member_messages').select('*').eq('member_id', memberId).order('created_at', { ascending: false }).limit(10)); },
    async addMessage(m) { return must(await sb.from('member_messages').insert({ ...m, sent_by: uidNow() }).select().single()); },
    // 운영진 설정
    async getSetting(key) { const { data } = await sb.from('app_settings').select('value').eq('key', key).maybeSingle(); return data ? data.value : null; },
    async saveSetting(key, value) { must(await sb.from('app_settings').upsert({ key, value, updated_at: new Date().toISOString() })); return true; },
    async vapidKey() { const { data } = await sb.rpc('vapid_public_key'); return data || ''; },
    async initPush() { return (await fnCall('send-push', { action: 'init' })).publicKey || ''; },
    // 카카오 알림톡
    async kakao(body) { return fnCall('send-kakao', body); },
    async listKakaoTemplates() { return must(await sb.from('kakao_templates').select('*').order('created_at')); },
    async addKakaoTemplate(t) { return must(await sb.from('kakao_templates').insert(t).select().single()); },
    async deleteKakaoTemplate(id) { must(await sb.from('kakao_templates').delete().eq('id', id)); return true; },
    async listNotifications() { return must(await sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(30)); }
  };

  window.ServerAPI = api;
})();
