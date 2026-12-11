import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (id, size = 18) => `<svg width="${size}" height="${size}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const initials = n => (n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
const fmtDate = d => d ? new Date(d + (d.length === 10 ? 'T12:00:00' : '')).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const today = () => new Date().toISOString().slice(0, 10);
const safeUrl = u => { try { const x = new URL(u); return ['http:', 'https:', 'mailto:'].includes(x.protocol) ? x.href : null; } catch { return null; } };
const FORM_REVIEW = 'https://forms.gle/BvVBwQxq2BHjSUFW7', FORM_LOG = 'https://forms.gle/C7fGaHZegWxUPxuN8';
const EMAIL = 'jiepartnershipandedu@gmail.com';
const LEVELS = ['Not started', 'Developing', 'Competent', 'Evidence ready'];
const LEVEL_SHORT = ['None', 'Developing', 'Competent', 'Ready'];
const DISCIPLINES = ['Civil', 'Structural', 'Mechanical', 'Electrical', 'Electronics & Telecoms', 'Chemical / Process', 'Environmental', 'Geotechnical', 'Agricultural', 'Industrial', 'Computer / Software', 'Other'];

const state = { session: null, me: null, mentees: [], mentor: null, view: null };

/* ---------- toast & dialog ---------- */
let tt;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2400); }
function fail(error, fallback = 'Something went wrong. Please try again.') { console.error(error); toast(error?.message || fallback); }

function dialog(title, bodyHtml, submitLabel = 'Save') {
  const dlg = $('#dlg'), form = $('#dlg-form');
  form.innerHTML = `<h3>${esc(title)}</h3><div class="form">${bodyHtml}<div class="dlg-actions"><button class="btn btn-line" value="cancel" formnovalidate>Cancel</button><button class="btn btn-teal" value="ok">${esc(submitLabel)}</button></div></div>`;
  dlg.showModal();
  setTimeout(() => form.querySelector('input,textarea,select')?.focus(), 30);
  return new Promise(res => {
    dlg.addEventListener('close', () => {
      if (dlg.returnValue !== 'ok') return res(null);
      res(Object.fromEntries(new FormData(form)));
    }, { once: true });
  });
}
async function confirmBox(title, text, label = 'Confirm') { return !!(await dialog(title, `<p style="color:var(--muted);margin:0">${esc(text)}</p>`, label)); }

/* ---------- reveal ---------- */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); } }), { threshold: .1 });
function animateIn(root = app) { $$('.reveal', root).forEach((el, i) => { el.dataset.d = String(Math.min(i, 3)); io.observe(el); }); }
function mount(html) { app.innerHTML = `<div class="view">${html}</div>`; animateIn(); window.scrollTo({ top: 0, behavior: 'auto' }); }

/* ---------- auth screens ---------- */
function authShell(inner) {
  $('#tabs').hidden = true; $('#bottombar').hidden = true; $('#menu').hidden = true;
  document.body.style.paddingBottom = '0';
  app.innerHTML = `<div class="auth-wrap view">
    <aside class="auth-side">
      <svg class="gear" aria-hidden="true"><use href="#i-gear"/></svg>
      <div><p class="kicker"><i></i>Members only</p>
        <h1>Your road to PERB registration, with a mentor beside you.</h1>
        <p>The JIE–PERB Cohort Two portal for mentees, mentors and the JIE programme team.</p></div>
      <ul>
        <li>${icon('target', 22)}<span>Rate yourself on EC1–EC13 and pick your priorities</span></li>
        <li>${icon('chat', 22)}<span>Log meetings and track actions with your mentor</span></li>
        <li>${icon('book', 22)}<span>Members-only guides, templates and announcements</span></li>
      </ul>
    </aside>
    <section class="auth-card">${inner}</section></div>`;
}
const msgBox = () => `<div class="msg" id="msg" role="alert"></div>`;
function showMsg(text, kind = 'err') { const m = $('#msg'); if (!m) return toast(text); m.className = `msg show ${kind}`; m.textContent = text; }
async function busy(btn, fn) { const html = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="spinner"></span>`; try { await fn(); } finally { btn.disabled = false; btn.innerHTML = html; } }

function renderSignIn(mode = 'signin') {
  const isUp = mode === 'signup';
  authShell(`
    <div class="seg" role="group" aria-label="Account">
      <button type="button" data-mode="signin" aria-pressed="${!isUp}">Sign in</button>
      <button type="button" data-mode="signup" aria-pressed="${isUp}">Create account</button>
    </div>
    <h2>${isUp ? 'Join the programme' : 'Welcome back'}</h2>
    <p class="sub">${isUp ? 'A JIE admin will approve your account before you can see members-only content.' : 'Sign in with the email you registered with.'}</p>
    <form class="form" id="auth-form" novalidate>
      ${isUp ? `
      <div class="field"><span class="lbl">I’m joining as a…</span>
        <div class="pick">
          <label><input type="radio" name="requested_role" value="mentee" checked><b>Mentee</b><span>Working toward PERB registration</span></label>
          <label><input type="radio" name="requested_role" value="mentor"><b>Mentor</b><span>Registered engineer guiding a mentee</span></label>
        </div></div>
      <div class="field"><label for="f-name">Full name</label><input class="input" id="f-name" name="full_name" autocomplete="name" required></div>` : ''}
      <div class="field"><label for="f-email">Email</label><input class="input" id="f-email" name="email" type="email" autocomplete="email" required></div>
      <div class="field"><label for="f-pass">Password</label><input class="input" id="f-pass" name="password" type="password" autocomplete="${isUp ? 'new-password' : 'current-password'}" minlength="8" required>${isUp ? '<small>At least 8 characters.</small>' : ''}</div>
      ${isUp ? `
      <div class="row">
        <div class="field"><label for="f-jie">JIE membership no. <small>(optional)</small></label><input class="input" id="f-jie" name="jie_member_no"></div>
        <div class="field"><label for="f-disc">Discipline</label><select class="input" id="f-disc" name="discipline"><option value="">Choose…</option>${DISCIPLINES.map(d => `<option>${esc(d)}</option>`).join('')}</select></div>
      </div>
      <div class="row">
        <div class="field"><label for="f-emp">Employer <small>(optional)</small></label><input class="input" id="f-emp" name="employer" autocomplete="organization"></div>
        <div class="field"><label for="f-phone">Phone <small>(optional)</small></label><input class="input" id="f-phone" name="phone" type="tel" autocomplete="tel"></div>
      </div>` : ''}
      ${msgBox()}
      <button class="btn btn-teal btn-block" type="submit">${isUp ? 'Create account' : 'Sign in'} ${icon('arrow')}</button>
      ${isUp ? '' : `<p style="text-align:center;margin:0"><button type="button" class="link" id="forgot">Forgot your password?</button></p>`}
    </form>`);
  $$('[data-mode]').forEach(b => b.onclick = () => renderSignIn(b.dataset.mode));
  $('#forgot')?.addEventListener('click', renderForgot);
  $('#auth-form').addEventListener('submit', e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    if (!f.email || !/^\S+@\S+\.\S+$/.test(f.email)) return showMsg('Enter a valid email address.');
    if (!f.password || f.password.length < 8) return showMsg('Your password needs at least 8 characters.');
    if (isUp && !f.full_name?.trim()) return showMsg('Please enter your full name.');
    busy(e.submitter || $('#auth-form button[type=submit]'), async () => {
      if (isUp) {
        const { email, password, ...meta } = f;
        Object.keys(meta).forEach(k => { meta[k] = meta[k].trim(); if (!meta[k]) delete meta[k]; });
        const { data, error } = await sb.auth.signUp({ email: email.trim(), password, options: { data: meta, emailRedirectTo: location.origin + '/portal' } });
        if (error) return showMsg(error.message);
        if (!data.session) {
          authShell(`<div class="pending" style="margin:0"><div class="ico-big">${icon('chat', 40)}</div><h1>Check your email</h1>
            <p>We sent a confirmation link to <b>${esc(email)}</b>. Open it to finish creating your account, then sign in here.</p>
            <p style="margin-top:22px"><button class="btn btn-line" id="back">Back to sign in</button></p></div>`);
          $('#back').onclick = () => renderSignIn();
        }
      } else {
        const { error } = await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
        if (error) return showMsg(error.message === 'Invalid login credentials' ? 'That email and password don’t match. Try again or reset your password.' : error.message);
      }
    });
  });
}

function renderForgot() {
  authShell(`<h2>Reset your password</h2><p class="sub">We’ll email you a link to set a new one.</p>
    <form class="form" id="fp"><div class="field"><label for="fp-email">Email</label><input class="input" id="fp-email" name="email" type="email" required autocomplete="email"></div>
    ${msgBox()}<button class="btn btn-teal btn-block" type="submit">Send reset link</button>
    <p style="text-align:center;margin:0"><button type="button" class="link" id="back">Back to sign in</button></p></form>`);
  $('#back').onclick = () => renderSignIn();
  $('#fp').addEventListener('submit', e => {
    e.preventDefault();
    const email = new FormData(e.target).get('email').trim();
    busy(e.submitter, async () => {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/portal#reset' });
      error ? showMsg(error.message) : showMsg('If that email has an account, a reset link is on its way.', 'ok');
    });
  });
}

function renderNewPassword() {
  authShell(`<h2>Choose a new password</h2><p class="sub">You’re signed in from your reset link.</p>
    <form class="form" id="np"><div class="field"><label for="np-pass">New password</label><input class="input" id="np-pass" name="password" type="password" minlength="8" required autocomplete="new-password"></div>
    ${msgBox()}<button class="btn btn-teal btn-block" type="submit">Save password</button></form>`);
  $('#np').addEventListener('submit', e => {
    e.preventDefault();
    const password = new FormData(e.target).get('password');
    if (password.length < 8) return showMsg('Your password needs at least 8 characters.');
    busy(e.submitter, async () => {
      const { error } = await sb.auth.updateUser({ password });
      if (error) return showMsg(error.message);
      toast('Password updated'); history.replaceState(null, '', '#home'); boot();
    });
  });
}

/* ---------- pending / suspended ---------- */
function renderWaiting() {
  const me = state.me, susp = me.status === 'suspended';
  shell(false);
  mount(`<div class="pending">
    <div class="ico-big">${icon(susp ? 'shield' : 'clock', 40)}</div>
    <h1>${susp ? 'Your access is paused' : `Thanks, ${esc(me.full_name.split(' ')[0] || 'there')}! You’re on the list.`}</h1>
    <p>${susp ? `Please contact the programme team at <a class="link" href="mailto:${EMAIL}">${EMAIL}</a>.` :
      `A JIE admin will review your account and approve you as a <b>${esc(me.role)}</b>. You’ll see the full portal the next time you sign in after that.`}</p>
    <p style="margin-top:24px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
      <button class="btn btn-teal" id="recheck">Check again</button>
      <a class="btn btn-line" href="/">Back to the public site</a></p></div>`);
  $('#recheck').onclick = boot;
}

/* ---------- app shell ---------- */
const NAV = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'competencies', label: 'Competencies', icon: 'target' },
  { id: 'meetings', label: 'Meetings & actions', short: 'Meetings', icon: 'chat' },
  { id: 'resources', label: 'Resources', icon: 'book' },
  { id: 'admin', label: 'Admin', icon: 'shield', admin: true }
];
function shell(full = true) {
  const me = state.me;
  $('#menu').hidden = false;
  $('#avatar').textContent = initials(me.full_name || me.email);
  $('#me-name').textContent = me.full_name || 'Your account';
  $('#me-email').textContent = me.email;
  const items = full ? NAV.filter(n => !n.admin || me.role === 'admin') : [];
  const tabs = $('#tabs'), bb = $('#bottombar');
  tabs.hidden = !full; bb.hidden = !full;
  document.body.style.paddingBottom = '';
  tabs.innerHTML = '<span class="tab-pill" aria-hidden="true"></span>' + items.map(n => `<a href="#${n.id}" data-page="${n.id}">${n.label}</a>`).join('');
  bb.style.gridTemplateColumns = `repeat(${items.length || 1},1fr)`;
  bb.innerHTML = items.map(n => `<a href="#${n.id}" data-page="${n.id}">${icon(n.icon, 22)}${n.short || n.label}</a>`).join('');
}
function markNav(page) {
  $$('[data-page]').forEach(a => a.dataset.page === page ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const tabs = $('#tabs'), pill = $('.tab-pill', tabs), act = $('[aria-current]', tabs);
  if (pill && act && tabs.offsetParent) { pill.style.width = act.offsetWidth + 'px'; pill.style.transform = `translateX(${act.offsetLeft}px)`; }
}
addEventListener('resize', () => markNav(state.view));

const menuBtn = $('#avatar'), pop = $('#menu-pop');
menuBtn.addEventListener('click', e => { e.stopPropagation(); const o = pop.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', String(o)); });
document.addEventListener('click', e => { if (!pop.contains(e.target)) { pop.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape') pop.classList.remove('open'); });
$('#signout').addEventListener('click', async () => { pop.classList.remove('open'); await sb.auth.signOut(); toast('Signed out'); });

/* ---------- data helpers ---------- */
async function loadPeople() {
  const me = state.me;
  state.mentees = []; state.mentor = null;
  if (me.role === 'admin') {
    const { data } = await sb.from('profiles').select('id,full_name,email,discipline,role,status').eq('role', 'mentee').eq('status', 'approved').order('full_name');
    state.mentees = data || [];
    return;
  }
  const { data: pairs } = await sb.from('pairings').select('mentor_id,mentee_id').eq('active', true);
  const ids = (pairs || []).map(p => me.role === 'mentor' ? p.mentee_id : p.mentor_id).filter(id => id !== me.id);
  if (!ids.length) return;
  const { data: people } = await sb.from('profiles').select('id,full_name,email,discipline,employer,phone,role').in('id', ids);
  if (me.role === 'mentor') state.mentees = (people || []).sort((a, b) => a.full_name.localeCompare(b.full_name));
  else state.mentor = (people || [])[0] || null;
}
// which mentee's records are shown: mentees see their own; mentors/admins pick
function subjectId() {
  if (state.me.role === 'mentee') return state.me.id;
  const saved = sessionStorage.getItem('jie-perb-subject');
  return state.mentees.find(m => m.id === saved)?.id || state.mentees[0]?.id || null;
}
function subjectPicker() {
  if (state.me.role === 'mentee') return '';
  if (!state.mentees.length) return '';
  const cur = subjectId();
  return `<label class="sr-only" for="subject">Mentee</label><select class="input" id="subject">${state.mentees.map(m => `<option value="${m.id}" ${m.id === cur ? 'selected' : ''}>${esc(m.full_name || m.email)}</option>`).join('')}</select>`;
}
function bindSubject(rerender) { $('#subject')?.addEventListener('change', e => { sessionStorage.setItem('jie-perb-subject', e.target.value); rerender(); }); }

/* ---------- HOME ---------- */
async function viewHome() {
  const me = state.me, first = esc((me.full_name || '').split(' ')[0] || 'there');
  const sid = subjectId();
  const roleLine = { mentee: 'Here’s where your PERB journey stands.', mentor: 'Here’s how your mentees are getting on.', admin: 'Here’s what’s happening across the cohort.' }[me.role];
  mount(`<div class="welcome reveal"><div><p class="eyebrow">${esc(me.role)} · Cohort Two</p><h1>Hi ${first} 👋</h1><p>${roleLine}</p></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn btn-gold" href="${me.role === 'mentor' ? FORM_LOG : FORM_REVIEW}" target="_blank" rel="noopener">${me.role === 'mentor' ? 'Log a meeting (Form)' : 'Competency review (Form)'} ${icon('arrow')}</a></div></div>
    <div class="stats" id="stats">${'<div class="stat reveal"><div class="skeleton" style="width:100%"></div></div>'.repeat(3)}</div>
    <div class="grid2">
      <div class="stack">
        <section class="panel reveal" id="ann-panel"><div class="panel-head"><h3>Announcements</h3>${me.role === 'admin' ? `<button class="btn btn-line btn-sm" id="add-ann">${icon('plus', 16)}Post</button>` : ''}</div><div class="list" id="ann-list"><div class="skeleton"></div></div></section>
        <section class="panel reveal"><div class="panel-head"><h3>Open actions</h3><a class="link" href="#meetings">See all</a></div><div class="list" id="home-actions"><div class="skeleton"></div></div></section>
      </div>
      <div class="stack">
        <section class="panel reveal" id="people-panel"></section>
        <section class="panel reveal"><div class="panel-head"><h3>Cohort milestones</h3></div>
          <ol class="steps is-visible"><span class="fill" aria-hidden="true"></span>
            <li><div><strong>Intake and development plan</strong><span>Weeks 1–2</span></div></li>
            <li><div><strong>Monthly check-ins</strong><span>Months 1–5</span></div></li>
            <li><div><strong>Midpoint review</strong><span>Month 3</span></div></li>
            <li><div><strong>Portfolio closeout</strong><span>Month 6</span></div></li></ol></section>
      </div>
    </div>`);

  // people panel
  const pp = $('#people-panel');
  if (me.role === 'mentee') {
    pp.innerHTML = `<div class="panel-head"><h3>Your mentor</h3></div>` + (state.mentor
      ? `<div class="person"><span class="avatar">${initials(state.mentor.full_name)}</span><div><b>${esc(state.mentor.full_name)}</b><span>${esc(state.mentor.discipline || 'Mentor')}</span></div></div>
         <p style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-line btn-sm" href="mailto:${esc(state.mentor.email)}">Email</a>${state.mentor.phone ? `<a class="btn btn-line btn-sm" href="tel:${esc(state.mentor.phone)}">Call</a>` : ''}</p>`
      : `<div class="empty">You haven’t been paired with a mentor yet. The programme team will match you soon.</div>`);
  } else if (me.role === 'mentor') {
    pp.innerHTML = `<div class="panel-head"><h3>Your mentees</h3></div>` + (state.mentees.length
      ? `<div class="list">${state.mentees.map(m => `<div class="person"><span class="avatar">${initials(m.full_name)}</span><div><b>${esc(m.full_name)}</b><span>${esc(m.discipline || 'Mentee')} · <a class="link" href="mailto:${esc(m.email)}">Email</a></span></div></div>`).join('')}</div>`
      : `<div class="empty">No mentees assigned yet. The programme team will pair you soon.</div>`);
  } else {
    pp.innerHTML = `<div class="panel-head"><h3>Admin shortcuts</h3></div><div class="list">
      <a class="item" href="#admin/members" style="text-decoration:none"><span class="grow"><h4>Approve new members</h4><span class="meta" id="pend-count">Checking…</span></span>${icon('arrow')}</a>
      <a class="item" href="#admin/pairings" style="text-decoration:none"><span class="grow"><h4>Pair mentors and mentees</h4><span class="meta">Match people and end pairings</span></span>${icon('arrow')}</a>
      <a class="item" href="#resources" style="text-decoration:none"><span class="grow"><h4>Post resources</h4><span class="meta">Guides, templates and links</span></span>${icon('arrow')}</a></div>`;
    sb.from('profiles').select('id', { count: 'exact', head: true }).eq('status', 'pending').then(({ count }) => { const el = $('#pend-count'); if (el) el.textContent = `${count || 0} waiting for approval`; });
  }

  // stats
  const stats = $('#stats');
  if (me.role === 'admin') {
    const [{ count: members }, { count: pending }, { count: pairs }] = await Promise.all([
      sb.from('profiles').select('id', { count: 'exact', head: true }).eq('status', 'approved'),
      sb.from('profiles').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      sb.from('pairings').select('id', { count: 'exact', head: true }).eq('active', true)]);
    stats.innerHTML = [['Approved members', members], ['Waiting for approval', pending], ['Active pairings', pairs]]
      .map(([l, n]) => `<div class="stat reveal"><span class="big" data-count="${n || 0}">0</span><span class="lbl"><b>${l}</b></span></div>`).join('');
  } else if (sid) {
    const [{ data: comps }, { data: acts }, { data: meets }] = await Promise.all([
      sb.from('competencies').select('level').eq('user_id', sid),
      sb.from('actions').select('id').eq('mentee_id', sid).eq('status', 'open'),
      sb.from('meetings').select('met_on').eq('mentee_id', sid).order('met_on', { ascending: false }).limit(1)]);
    const rated = (comps || []).filter(c => c.level > 0).length, pct = Math.round((comps || []).reduce((s, c) => s + c.level, 0) / 39 * 100);
    stats.innerHTML = `<div class="stat reveal"><span class="ring" style="--p:${pct}"><b>${pct}%</b></span><span class="lbl"><b>Competency progress</b>${rated} of 13 rated</span></div>
      <div class="stat reveal"><span class="big" data-count="${acts?.length || 0}">0</span><span class="lbl"><b>Open actions</b>${me.role === 'mentor' ? 'for this mentee' : 'on your list'}</span></div>
      <div class="stat reveal"><span class="big" style="font-size:1.25rem;min-width:auto">${meets?.[0] ? fmtDate(meets[0].met_on) : '—'}</span><span class="lbl"><b>Last meeting</b>${meets?.[0] ? 'logged in the portal' : 'none logged yet'}</span></div>`;
  } else {
    stats.innerHTML = `<div class="stat reveal" style="grid-column:1/-1"><span class="lbl"><b>No mentee selected</b>Stats appear here once you’re paired.</span></div>`;
  }
  animateIn(stats); countUp(stats);

  // announcements
  const { data: anns } = await sb.from('announcements').select('*').order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(6);
  $('#ann-list').innerHTML = (anns || []).length ? anns.map(a => `<div class="item ann"><span class="grow"><span class="meta">${a.pinned ? '📌 Pinned · ' : ''}${fmtDate(a.created_at.slice(0, 10))}</span><h4>${esc(a.title)}</h4><p>${esc(a.body)}</p></span>
      ${me.role === 'admin' ? `<span class="acts"><button class="icon-btn danger" data-del-ann="${a.id}" aria-label="Delete announcement">${icon('trash')}</button></span>` : ''}</div>`).join('')
    : `<div class="empty">No announcements yet.</div>`;
  $$('[data-del-ann]').forEach(b => b.onclick = async () => {
    if (!await confirmBox('Delete announcement?', 'This removes it for everyone.', 'Delete')) return;
    const { error } = await sb.from('announcements').delete().eq('id', b.dataset.delAnn); error ? fail(error) : (toast('Deleted'), viewHome());
  });
  $('#add-ann')?.addEventListener('click', async () => {
    const f = await dialog('Post an announcement', `<div class="field"><label for="a-t">Title</label><input class="input" id="a-t" name="title" required></div>
      <div class="field"><label for="a-b">Message</label><textarea class="input" id="a-b" name="body"></textarea></div>
      <label style="display:flex;gap:8px;align-items:center;font-size:.92rem"><input type="checkbox" name="pinned"> Pin to the top</label>`, 'Post');
    if (!f || !f.title?.trim()) return;
    const { error } = await sb.from('announcements').insert({ title: f.title.trim(), body: (f.body || '').trim(), pinned: !!f.pinned });
    error ? fail(error) : (toast('Announcement posted'), viewHome());
  });

  // open actions
  const ha = $('#home-actions');
  if (me.role === 'admin') { ha.closest('.panel').remove(); return; }
  if (!sid) { ha.innerHTML = `<div class="empty">Nothing here yet.</div>`; return; }
  const { data: open } = await sb.from('actions').select('*').eq('mentee_id', sid).eq('status', 'open').order('due_on', { ascending: true, nullsFirst: false }).limit(5);
  ha.innerHTML = (open || []).length ? open.map(actionItem).join('') : `<div class="empty">No open actions. Nice work!</div>`;
  bindActionChecks(ha, viewHome);
}
function countUp(root) {
  $$('[data-count]', root).forEach(el => {
    const n = +el.dataset.count; if (reduce || !n) { el.textContent = n; return; }
    const t0 = performance.now(); const step = t => { const p = Math.min(1, (t - t0) / 900); el.textContent = Math.round(n * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
  });
}

/* ---------- COMPETENCIES ---------- */
async function viewCompetencies() {
  const me = state.me, sid = subjectId(), mine = sid === me.id;
  if (!sid) return mount(noMentee('competencies'));
  mount(`<div class="welcome reveal"><div><p class="eyebrow">Competencies</p><h1>${mine ? 'Your EC1–EC13 self-assessment' : 'Competency progress'}</h1>
      <p>${mine ? 'Rate each competency, star up to three priorities and note your evidence. It saves as you go.' : 'Your mentee’s self-ratings, priorities and evidence notes.'}</p></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">${subjectPicker()}<a class="btn btn-gold" href="${FORM_REVIEW}" target="_blank" rel="noopener">Dated review (Form) ${icon('arrow')}</a></div></div>
    <section class="panel reveal" style="margin-bottom:18px"><div class="panel-head"><h3>Overall progress</h3><span class="badge" id="prio-count"></span></div>
      <div class="bar"><i id="bar"></i></div>
      <div class="legend">${LEVELS.map((l, i) => `<span><b style="color:var(--ink)">${i}</b> ${l}</span>`).join('')}</div></section>
    <div class="ec-grid" id="ecs"></div>`);
  bindSubject(viewCompetencies);
  const { data, error } = await sb.from('competencies').select('*').eq('user_id', sid);
  if (error) return fail(error);
  const byEc = Object.fromEntries((data || []).map(r => [r.ec, r]));
  const rows = Array.from({ length: 13 }, (_, i) => byEc[i + 1] || { ec: i + 1, level: 0, priority: false, evidence: '' });
  const grid = $('#ecs');
  const paint = () => {
    const total = rows.reduce((s, r) => s + r.level, 0);
    requestAnimationFrame(() => $('#bar').style.width = Math.round(total / 39 * 100) + '%');
    $('#prio-count').textContent = `${rows.filter(r => r.priority).length}/3 priorities`;
  };
  grid.innerHTML = rows.map(r => `<article class="ec reveal ${r.priority ? 'prio' : ''}" data-ec="${r.ec}">
      <div class="ec-top"><b>EC${r.ec}</b><button class="star" ${mine ? '' : 'disabled'} aria-pressed="${r.priority}" aria-label="Priority for EC${r.ec}">${icon('star', 19)}</button></div>
      <div class="levels" role="group" aria-label="EC${r.ec} level">${LEVEL_SHORT.map((l, i) => `<button type="button" data-l="${i}" ${mine ? '' : 'disabled'} aria-pressed="${r.level === i}" title="${LEVELS[i]}">${l}</button>`).join('')}</div>
      ${mine ? `<textarea class="input" placeholder="Evidence references (e.g. EV-03 site report)" aria-label="Evidence for EC${r.ec}">${esc(r.evidence || '')}</textarea>`
      : `<p style="margin:0;font-size:.88rem;color:var(--muted)">${r.evidence ? esc(r.evidence) : 'No evidence noted yet.'}</p>`}
    </article>`).join('');
  animateIn(grid); paint();
  if (!mine) return;
  const save = async r => {
    const { error } = await sb.from('competencies').upsert({ user_id: sid, ec: r.ec, level: r.level, priority: r.priority, evidence: r.evidence || null });
    error ? fail(error) : toast(`EC${r.ec} saved`);
  };
  $$('.ec', grid).forEach(card => {
    const r = rows[+card.dataset.ec - 1];
    $$('.levels button', card).forEach(b => b.onclick = () => {
      r.level = +b.dataset.l; $$('.levels button', card).forEach(x => x.setAttribute('aria-pressed', String(x === b))); paint(); save(r);
    });
    $('.star', card).onclick = e => {
      if (!r.priority && rows.filter(x => x.priority).length >= 3) return toast('You can pick up to three priorities');
      r.priority = !r.priority; e.currentTarget.setAttribute('aria-pressed', String(r.priority)); card.classList.toggle('prio', r.priority); paint(); save(r);
    };
    let t; $('textarea', card).addEventListener('input', e => { r.evidence = e.target.value; clearTimeout(t); t = setTimeout(() => save(r), 900); });
  });
}
const noMentee = what => `<div class="pending"><div class="ico-big">${icon('user', 40)}</div><h1>No mentee to show yet</h1>
  <p>${state.me.role === 'admin' ? 'There are no approved mentees yet. Approve members in the Admin area first.' : `Once the programme team pairs you with a mentee, their ${what} will appear here.`}</p></div>`;

/* ---------- MEETINGS & ACTIONS ---------- */
function actionItem(a) {
  const overdue = a.status === 'open' && a.due_on && a.due_on < today();
  return `<div class="item ${a.status === 'done' ? 'done' : ''}"><button class="check" role="checkbox" aria-checked="${a.status === 'done'}" data-act="${a.id}" aria-label="Mark ${esc(a.title)} ${a.status === 'done' ? 'open' : 'done'}">${icon('check', 15)}</button>
    <span class="grow"><h4>${esc(a.title)}</h4><span class="meta ${overdue ? 'overdue' : ''}">${a.due_on ? `${overdue ? 'Overdue · ' : 'Due '}${fmtDate(a.due_on)}` : 'No due date'}</span></span>
    ${a.created_by === state.me.id || state.me.role === 'admin' ? `<span class="acts"><button class="icon-btn danger" data-del-act="${a.id}" aria-label="Delete action">${icon('trash')}</button></span>` : ''}</div>`;
}
function bindActionChecks(root, rerender) {
  $$('[data-act]', root).forEach(b => b.onclick = async () => {
    const done = b.getAttribute('aria-checked') !== 'true';
    b.setAttribute('aria-checked', String(done)); b.closest('.item').classList.toggle('done', done);
    const { error } = await sb.from('actions').update({ status: done ? 'done' : 'open' }).eq('id', b.dataset.act);
    if (error) return fail(error);
    toast(done ? 'Action completed 🎉' : 'Action reopened');
    if (rerender === viewHome && done) setTimeout(viewHome, 700);
  });
  $$('[data-del-act]', root).forEach(b => b.onclick = async () => {
    if (!await confirmBox('Delete this action?', 'It will be removed from the log.', 'Delete')) return;
    const { error } = await sb.from('actions').delete().eq('id', b.dataset.delAct); error ? fail(error) : (toast('Deleted'), rerender());
  });
}
async function viewMeetings() {
  const sid = subjectId();
  if (!sid) return mount(noMentee('meetings and actions'));
  mount(`<div class="welcome reveal"><div><p class="eyebrow">Meetings &amp; actions</p><h1>Every check-in, on the record.</h1>
      <p>Log meetings and keep track of agreed actions. Your mentor and the programme team can see them too.</p></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">${subjectPicker()}<a class="btn btn-line" href="${FORM_LOG}" target="_blank" rel="noopener">Official log (Form) ${icon('arrow')}</a></div></div>
    <div class="grid2" style="margin-top:0">
      <section class="panel reveal"><div class="panel-head"><h3>Actions</h3><button class="btn btn-teal btn-sm" id="add-act">${icon('plus', 16)}Add action</button></div>
        <div class="tabs-sub" role="group" aria-label="Filter actions"><button data-f="open" aria-pressed="true">Open</button><button data-f="done" aria-pressed="false">Done</button><button data-f="all" aria-pressed="false">All</button></div>
        <div class="list" id="acts"><div class="skeleton"></div></div></section>
      <section class="panel reveal"><div class="panel-head"><h3>Meetings</h3><button class="btn btn-teal btn-sm" id="add-meet">${icon('plus', 16)}Log meeting</button></div>
        <div class="list" id="meets"><div class="skeleton"></div></div></section>
    </div>`);
  bindSubject(viewMeetings);
  let filter = 'open';
  const loadActs = async () => {
    let q = sb.from('actions').select('*').eq('mentee_id', sid).order('status').order('due_on', { ascending: true, nullsFirst: false });
    if (filter !== 'all') q = q.eq('status', filter);
    const { data, error } = await q; if (error) return fail(error);
    const el = $('#acts'); el.innerHTML = data.length ? data.map(actionItem).join('') : `<div class="empty">${filter === 'open' ? 'No open actions.' : 'Nothing here yet.'}</div>`;
    bindActionChecks(el, loadActs);
  };
  const loadMeets = async () => {
    const { data, error } = await sb.from('meetings').select('*').eq('mentee_id', sid).order('met_on', { ascending: false });
    if (error) return fail(error);
    const el = $('#meets');
    el.innerHTML = data.length ? data.map(m => `<div class="item"><span class="grow"><span class="meta">${fmtDate(m.met_on)} · ${esc(m.kind)}</span><p>${esc(m.summary) || '<i>No notes</i>'}</p></span>
      ${m.created_by === state.me.id || state.me.role === 'admin' ? `<span class="acts"><button class="icon-btn danger" data-del-meet="${m.id}" aria-label="Delete meeting">${icon('trash')}</button></span>` : ''}</div>`).join('')
      : `<div class="empty">No meetings logged yet.</div>`;
    $$('[data-del-meet]', el).forEach(b => b.onclick = async () => {
      if (!await confirmBox('Delete this meeting?', 'It will be removed from the log.', 'Delete')) return;
      const { error } = await sb.from('meetings').delete().eq('id', b.dataset.delMeet); error ? fail(error) : (toast('Deleted'), loadMeets());
    });
  };
  $$('[data-f]').forEach(b => b.onclick = () => { filter = b.dataset.f; $$('[data-f]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); loadActs(); });
  $('#add-act').onclick = async () => {
    const f = await dialog('Add an action', `<div class="field"><label for="x-t">What needs to happen?</label><input class="input" id="x-t" name="title" required></div>
      <div class="field"><label for="x-d">Due date</label><input class="input" id="x-d" name="due_on" type="date"></div>`, 'Add action');
    if (!f || !f.title?.trim()) return;
    const { error } = await sb.from('actions').insert({ mentee_id: sid, title: f.title.trim(), due_on: f.due_on || null, created_by: state.me.id });
    error ? fail(error) : (toast('Action added'), loadActs());
  };
  $('#add-meet').onclick = async () => {
    const f = await dialog('Log a meeting', `<div class="form row"><div class="field"><label for="m-d">Date</label><input class="input" id="m-d" name="met_on" type="date" value="${today()}" required></div>
      <div class="field"><label for="m-k">Type</label><select class="input" id="m-k" name="kind"><option>Check-in</option><option>Intake</option><option>Midpoint review</option><option>Closeout</option><option>Site visit</option><option>Other</option></select></div></div>
      <div class="field"><label for="m-s">Notes</label><textarea class="input" id="m-s" name="summary" placeholder="What you discussed and agreed"></textarea></div>`, 'Save meeting');
    if (!f) return;
    const { error } = await sb.from('meetings').insert({ mentee_id: sid, met_on: f.met_on || today(), kind: f.kind, summary: (f.summary || '').trim(), created_by: state.me.id });
    error ? fail(error) : (toast('Meeting logged'), loadMeets());
  };
  loadActs(); loadMeets();
}

/* ---------- RESOURCES ---------- */
async function viewResources() {
  const admin = state.me.role === 'admin';
  mount(`<div class="welcome reveal"><div><p class="eyebrow">Members only</p><h1>Guides, templates and links.</h1>
      <p>Programme documents shared by the JIE team. Keep supporting documents in your authorised portfolio folder and use evidence IDs in the Forms.</p></div>
      ${admin ? `<button class="btn btn-teal" id="add-res">${icon('plus', 16)}Add resource</button>` : ''}</div>
    <div class="tabs-sub reveal" id="cats"></div>
    <div class="docs" id="res" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr))"></div>
    <div class="contact reveal" style="margin-top:22px"><div><h2>Need something that isn’t here?</h2><p>Email <span class="email">${EMAIL}</span></p></div>
      <div class="contact-actions"><a class="btn btn-gold" href="mailto:${EMAIL}">Contact the programme team</a></div></div>`);
  const { data, error } = await sb.from('resources').select('*').order('category').order('created_at', { ascending: false });
  if (error) return fail(error);
  const cats = ['All', ...new Set(data.map(r => r.category))];
  let cur = 'All';
  const draw = () => {
    const list = data.filter(r => cur === 'All' || r.category === cur);
    $('#res').innerHTML = list.length ? list.map(r => {
      const url = safeUrl(r.url);
      return `<article class="card doc reveal">
        <span style="display:flex;justify-content:space-between;align-items:center"><span class="ico">${icon(r.category === 'Form' ? 'link' : 'book', 26)}</span><span class="badge ${r.audience === 'all' ? 'grey' : 'gold'}">${r.audience === 'all' ? esc(r.category) : 'For ' + esc(r.audience)}</span></span>
        <h3>${esc(r.title)}</h3><p>${esc(r.description || '')}</p>
        <span style="display:flex;justify-content:space-between;align-items:center;margin-top:auto">
          ${url ? `<a class="go" href="${esc(url)}" target="_blank" rel="noopener">Open ${icon('arrow')}</a>` : '<span></span>'}
          ${admin ? `<button class="icon-btn danger" data-del-res="${r.id}" aria-label="Delete ${esc(r.title)}">${icon('trash')}</button>` : ''}</span></article>`;
    }).join('') : `<div class="empty" style="grid-column:1/-1">No resources here yet.</div>`;
    animateIn($('#res'));
    $$('[data-del-res]').forEach(b => b.onclick = async () => {
      if (!await confirmBox('Delete resource?', 'Members will no longer see it.', 'Delete')) return;
      const { error } = await sb.from('resources').delete().eq('id', b.dataset.delRes); error ? fail(error) : (toast('Deleted'), viewResources());
    });
  };
  $('#cats').innerHTML = cats.length > 2 ? cats.map(c => `<button data-cat="${esc(c)}" aria-pressed="${c === cur}">${esc(c)}</button>`).join('') : '';
  $$('[data-cat]').forEach(b => b.onclick = () => { cur = b.dataset.cat; $$('[data-cat]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); });
  draw();
  $('#add-res')?.addEventListener('click', async () => {
    const f = await dialog('Add a resource', `<div class="field"><label for="r-t">Title</label><input class="input" id="r-t" name="title" required></div>
      <div class="field"><label for="r-u">Link</label><input class="input" id="r-u" name="url" type="url" placeholder="https://… (Google Drive, website, form)"></div>
      <div class="field"><label for="r-d">Short description</label><textarea class="input" id="r-d" name="description" style="min-height:70px"></textarea></div>
      <div class="form row"><div class="field"><label for="r-c">Category</label><select class="input" id="r-c" name="category"><option>Guide</option><option>Template</option><option>Form</option><option>PERB info</option><option>Reading</option><option>Event</option></select></div>
      <div class="field"><label for="r-a">Who can see it</label><select class="input" id="r-a" name="audience"><option value="all">All members</option><option value="mentees">Mentees only</option><option value="mentors">Mentors only</option></select></div></div>`, 'Add resource');
    if (!f || !f.title?.trim()) return;
    if (f.url && !safeUrl(f.url)) return toast('That link doesn’t look right. Use a full https:// address.');
    const { error } = await sb.from('resources').insert({ title: f.title.trim(), url: f.url || null, description: (f.description || '').trim(), category: f.category, audience: f.audience });
    error ? fail(error) : (toast('Resource added'), viewResources());
  });
}

/* ---------- PROFILE ---------- */
function viewProfile() {
  const me = state.me;
  mount(`<div class="welcome reveal"><div><p class="eyebrow">My profile</p><h1>${esc(me.full_name || 'Your profile')}</h1><p><span class="badge">${esc(me.role)}</span> <span class="badge grey">${esc(me.email)}</span></p></div></div>
    <section class="panel reveal" style="max-width:720px"><form class="form" id="pf">
      <div class="field"><label for="p-n">Full name</label><input class="input" id="p-n" name="full_name" value="${esc(me.full_name)}" required></div>
      <div class="form row"><div class="field"><label for="p-j">JIE membership no.</label><input class="input" id="p-j" name="jie_member_no" value="${esc(me.jie_member_no || '')}"></div>
        <div class="field"><label for="p-d">Discipline</label><select class="input" id="p-d" name="discipline"><option value="">Choose…</option>${DISCIPLINES.map(d => `<option ${d === me.discipline ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select></div></div>
      <div class="form row"><div class="field"><label for="p-e">Employer</label><input class="input" id="p-e" name="employer" value="${esc(me.employer || '')}"></div>
        <div class="field"><label for="p-p">Phone</label><input class="input" id="p-p" name="phone" type="tel" value="${esc(me.phone || '')}"></div></div>
      <div class="field"><label for="p-b">About you</label><textarea class="input" id="p-b" name="bio" placeholder="Your experience, interests and what you want from the programme">${esc(me.bio || '')}</textarea></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-teal" type="submit">Save profile</button><button class="btn btn-line" type="button" id="pw">Change password</button></div>
    </form></section>`);
  $('#pf').addEventListener('submit', e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    Object.keys(f).forEach(k => f[k] = f[k].trim() || null);
    if (!f.full_name) return toast('Please enter your name');
    busy(e.submitter, async () => {
      const { data, error } = await sb.from('profiles').update(f).eq('id', me.id).select().single();
      if (error) return fail(error);
      state.me = data; shell(); markNav(null); toast('Profile saved');
    });
  });
  $('#pw').onclick = async () => {
    const f = await dialog('Change password', `<div class="field"><label for="np2">New password</label><input class="input" id="np2" name="password" type="password" minlength="8" required autocomplete="new-password"></div>`, 'Update password');
    if (!f) return; if ((f.password || '').length < 8) return toast('Use at least 8 characters');
    const { error } = await sb.auth.updateUser({ password: f.password }); error ? fail(error) : toast('Password updated');
  };
}

/* ---------- ADMIN ---------- */
async function viewAdmin(sub = 'members') {
  if (state.me.role !== 'admin') return go('home');
  mount(`<div class="welcome reveal"><div><p class="eyebrow">Admin</p><h1>Manage the portal.</h1><p>Approve members, set roles and pair mentors with mentees.</p></div></div>
    <div class="tabs-sub reveal" role="group" aria-label="Admin sections">
      <button data-sub="members" aria-pressed="${sub === 'members'}">Members <span class="count" id="pc" hidden></span></button>
      <button data-sub="pairings" aria-pressed="${sub === 'pairings'}">Pairings</button>
      <button data-sub="admins" aria-pressed="${sub === 'admins'}">Admin emails</button></div>
    <div id="admin-body"></div>`);
  $$('[data-sub]').forEach(b => b.onclick = () => { history.replaceState(null, '', '#admin/' + b.dataset.sub); viewAdmin(b.dataset.sub); });
  const { data: people, error } = await sb.from('profiles').select('*').order('created_at', { ascending: false });
  if (error) return fail(error);
  const pending = people.filter(p => p.status === 'pending').length;
  if (pending) { $('#pc').hidden = false; $('#pc').textContent = pending; }
  const body = $('#admin-body');

  if (sub === 'members') {
    let filter = pending ? 'pending' : 'all', q = '';
    body.innerHTML = `<section class="panel reveal"><div class="toolbar"><div class="tabs-sub" style="margin:0" id="mf">
        ${['pending', 'approved', 'suspended', 'all'].map(s => `<button data-mf="${s}" aria-pressed="${s === filter}">${s[0].toUpperCase() + s.slice(1)}</button>`).join('')}</div>
        <input class="input" id="mq" type="search" placeholder="Search name, email, discipline" aria-label="Search members"></div>
      <div class="table-wrap"><table><thead><tr><th>Member</th><th>Discipline</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody id="mt"></tbody></table></div></section>`;
    animateIn(body);
    const draw = () => {
      const rows = people.filter(p => (filter === 'all' || p.status === filter) && (!q || `${p.full_name} ${p.email} ${p.discipline || ''} ${p.employer || ''}`.toLowerCase().includes(q)));
      $('#mt').innerHTML = rows.length ? rows.map(p => `<tr data-id="${p.id}">
        <td><div class="person"><span class="avatar" style="width:34px;height:34px;font-size:.8rem">${initials(p.full_name || p.email)}</span><div><b>${esc(p.full_name || '—')}</b><span>${esc(p.email)}${p.jie_member_no ? ' · JIE ' + esc(p.jie_member_no) : ''}</span></div></div></td>
        <td>${esc(p.discipline || '—')}${p.employer ? `<br><small style="color:var(--muted)">${esc(p.employer)}</small>` : ''}</td>
        <td><select class="input" data-role ${p.id === state.me.id ? 'disabled' : ''} aria-label="Role">${['mentee', 'mentor', 'admin'].map(r => `<option ${r === p.role ? 'selected' : ''}>${r}</option>`).join('')}</select></td>
        <td><span class="badge ${p.status === 'approved' ? '' : p.status === 'pending' ? 'gold' : 'red'}">${p.status}</span></td>
        <td style="white-space:nowrap;text-align:right">${p.id === state.me.id ? '<small style="color:var(--muted)">You</small>' :
          p.status === 'approved' ? `<button class="btn btn-line btn-sm" data-status="suspended">Suspend</button>` :
          `<button class="btn btn-teal btn-sm" data-status="approved">${p.status === 'pending' ? 'Approve' : 'Restore'}</button>`}</td></tr>`).join('')
        : `<tr><td colspan="5"><div class="empty" style="border:0">${filter === 'pending' ? 'No one is waiting for approval.' : 'No members match.'}</div></td></tr>`;
      $$('#mt tr[data-id]').forEach(tr => {
        const p = people.find(x => x.id === tr.dataset.id);
        $('[data-role]', tr)?.addEventListener('change', async e => {
          const { error } = await sb.from('profiles').update({ role: e.target.value }).eq('id', p.id);
          if (error) { e.target.value = p.role; return fail(error); }
          p.role = e.target.value; toast(`${p.full_name || p.email} is now a ${p.role}`);
        });
        $('[data-status]', tr)?.addEventListener('click', async e => {
          const s = e.currentTarget.dataset.status;
          if (s === 'suspended' && !await confirmBox('Suspend member?', `${p.full_name || p.email} will lose access until restored.`, 'Suspend')) return;
          const { error } = await sb.from('profiles').update({ status: s }).eq('id', p.id);
          if (error) return fail(error);
          p.status = s; toast(s === 'approved' ? `Approved ${p.full_name || p.email} ✅` : 'Member suspended');
          const n = people.filter(x => x.status === 'pending').length; $('#pc').hidden = !n; $('#pc').textContent = n;
          draw();
        });
      });
    };
    $$('[data-mf]').forEach(b => b.onclick = () => { filter = b.dataset.mf; $$('[data-mf]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); });
    $('#mq').addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); draw(); });
    draw();
  }

  if (sub === 'pairings') {
    const mentors = people.filter(p => p.role === 'mentor' && p.status === 'approved');
    const mentees = people.filter(p => p.role === 'mentee' && p.status === 'approved');
    const { data: pairs, error: pe } = await sb.from('pairings').select('*').eq('active', true).order('created_at', { ascending: false });
    if (pe) return fail(pe);
    const name = id => { const p = people.find(x => x.id === id); return p ? esc(p.full_name || p.email) : 'Unknown'; };
    const paired = new Set(pairs.map(p => p.mentee_id));
    const unpaired = mentees.filter(m => !paired.has(m.id));
    body.innerHTML = `<div class="grid2" style="margin-top:0">
      <section class="panel reveal"><div class="panel-head"><h3>Active pairings</h3><span class="badge">${pairs.length}</span></div>
        <div class="list">${pairs.length ? pairs.map(p => `<div class="item"><span class="grow"><h4>${name(p.mentor_id)} <span style="color:var(--muted);font-weight:500">mentors</span> ${name(p.mentee_id)}</h4><span class="meta">Since ${fmtDate(p.created_at.slice(0, 10))}</span></span>
          <span class="acts"><button class="btn btn-line btn-sm" data-end="${p.id}">End</button></span></div>`).join('') : '<div class="empty">No pairings yet.</div>'}</div></section>
      <section class="panel reveal"><div class="panel-head"><h3>New pairing</h3></div>
        ${mentors.length && unpaired.length ? `<form class="form" id="np-form">
          <div class="field"><label for="pm">Mentor</label><select class="input" id="pm" name="mentor_id">${mentors.map(m => `<option value="${m.id}">${esc(m.full_name || m.email)}${m.discipline ? ' · ' + esc(m.discipline) : ''}</option>`).join('')}</select></div>
          <div class="field"><label for="pe">Mentee</label><select class="input" id="pe" name="mentee_id">${unpaired.map(m => `<option value="${m.id}">${esc(m.full_name || m.email)}${m.discipline ? ' · ' + esc(m.discipline) : ''}</option>`).join('')}</select></div>
          <button class="btn btn-teal" type="submit">${icon('plus', 16)}Pair them</button></form>
          <p style="color:var(--muted);font-size:.88rem;margin-top:14px">${unpaired.length} approved mentee${unpaired.length === 1 ? '' : 's'} without a mentor.</p>`
          : `<div class="empty">${!mentors.length ? 'Approve at least one mentor first.' : 'Every approved mentee already has a mentor.'}</div>`}</section></div>`;
    animateIn(body);
    $('#np-form')?.addEventListener('submit', async e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      const { error } = await sb.from('pairings').insert(f);
      error ? fail(error) : (toast('Paired 🤝'), viewAdmin('pairings'));
    });
    $$('[data-end]').forEach(b => b.onclick = async () => {
      if (!await confirmBox('End this pairing?', 'Their meeting history stays; the mentor will no longer see this mentee.', 'End pairing')) return;
      const { error } = await sb.from('pairings').update({ active: false }).eq('id', b.dataset.end);
      error ? fail(error) : (toast('Pairing ended'), viewAdmin('pairings'));
    });
  }

  if (sub === 'admins') {
    const { data: emails, error: ae } = await sb.from('admin_emails').select('email').order('email');
    if (ae) return fail(ae);
    body.innerHTML = `<section class="panel reveal" style="max-width:720px"><div class="panel-head"><h3>Admin emails</h3></div>
      <p style="color:var(--muted);margin-top:-4px">Anyone who signs up with one of these emails becomes an approved admin automatically. To make an existing member an admin, change their role on the Members tab.</p>
      <form class="toolbar" id="ae-form" style="margin-top:14px"><input class="input" name="email" type="email" placeholder="name@example.com" aria-label="Admin email" required style="flex:1"><button class="btn btn-teal btn-sm" type="submit">${icon('plus', 16)}Add</button></form>
      <div class="list">${emails.length ? emails.map(r => `<div class="item"><span class="grow"><h4>${esc(r.email)}</h4></span><span class="acts"><button class="icon-btn danger" data-del-ae="${esc(r.email)}" aria-label="Remove ${esc(r.email)}">${icon('trash')}</button></span></div>`).join('') : '<div class="empty">No admin emails yet.</div>'}</div></section>`;
    animateIn(body);
    $('#ae-form').addEventListener('submit', async e => {
      e.preventDefault();
      const email = new FormData(e.target).get('email').trim().toLowerCase();
      const { error } = await sb.from('admin_emails').insert({ email }); error ? fail(error) : (toast('Admin email added'), viewAdmin('admins'));
    });
    $$('[data-del-ae]').forEach(b => b.onclick = async () => {
      const { error } = await sb.from('admin_emails').delete().eq('email', b.dataset.delAe); error ? fail(error) : (toast('Removed'), viewAdmin('admins'));
    });
  }
}

/* ---------- router ---------- */
const ROUTES = { home: viewHome, competencies: viewCompetencies, meetings: viewMeetings, resources: viewResources, profile: viewProfile, admin: viewAdmin };
function go(page) { location.hash = page; }
async function route() {
  if (!state.me || state.me.status !== 'approved') return;
  const [page, sub] = (location.hash.slice(1) || 'home').split('/');
  const fn = ROUTES[page] || viewHome;
  state.view = ROUTES[page] ? page : 'home';
  markNav(state.view);
  try { await fn(sub); } catch (e) { fail(e); }
}
addEventListener('hashchange', () => { if (location.hash === '#reset') return; route(); });

/* ---------- boot ---------- */
let booting = false;
async function boot() {
  if (booting) return; booting = true;
  try {
    const { data: { session } } = await sb.auth.getSession();
    state.session = session;
    if (!session) { state.me = null; return renderSignIn(location.hash === '#signup' ? 'signup' : 'signin'); }
    const { data: me, error } = await sb.from('profiles').select('*').eq('id', session.user.id).single();
    if (error || !me) { await sb.auth.signOut(); return renderSignIn(); }
    state.me = me;
    if (me.status !== 'approved') return renderWaiting();
    await loadPeople();
    shell();
    await route();
  } finally { booting = false; }
}
sb.auth.onAuthStateChange((event) => {
  if (event === 'PASSWORD_RECOVERY') return renderNewPassword();
  if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') setTimeout(boot, 0);
});
if (!SUPABASE_URL || SUPABASE_URL.includes('YOUR_')) app.innerHTML = '<div class="pending"><h1>Portal not configured</h1><p>Add the Supabase URL and key in assets/config.js.</p></div>';
else boot();
