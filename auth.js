// Sign-in with Firebase Authentication: "Continue with Google", or a sign-in link sent by email.
// The Admin button appears only for the admin account. This only changes what the page shows:
// anyone can still read admin.html's code, so never put passwords or private data on this site.
import { firebaseConfig } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.4.0/';
// SHA-256 of the admin's email address, so the address itself isn't published in this file
const ADMIN = '71d6f2dbdff683418eed061976114801c4ed15e7378fb1356afbcaa97eea169e';
const EMAIL_KEY = 'citrus-signin-email';

const root = document.documentElement;
const btn = document.getElementById('signin');
const adminLink = document.getElementById('admin-link');
const ready = Boolean(firebaseConfig && firebaseConfig.apiKey);

document.body.insertAdjacentHTML('beforeend', `
<dialog class="dlg" id="signin-dlg" aria-labelledby="signin-title">
  <button class="x" type="button" aria-label="Close">×</button>
  <h2 id="signin-title">Sign in</h2>
  <button class="btn" id="google" type="button">Continue with Google</button>
  <p class="or">or get a sign-in link by email</p>
  <form id="linkform">
    <label class="sr" for="linkemail">Email address</label>
    <input id="linkemail" type="email" placeholder="you@example.com" required autocomplete="email">
    <button class="btn ghost" type="submit">Email me a link</button>
  </form>
  <p id="signin-msg" role="status"></p>
</dialog>`);
const dlg = document.getElementById('signin-dlg');
const msg = document.getElementById('signin-msg');
const emailInput = document.getElementById('linkemail');
const say = text => { msg.textContent = text; };
dlg.querySelector('.x').addEventListener('click', () => dlg.close());

let fb = null;
const load = async () => {
  if (!fb) {
    const [{ initializeApp }, A] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js')]);
    fb = { A, auth: A.getAuth(initializeApp(firebaseConfig)) };
  }
  return fb;
};

const problem = e => {
  const c = (e && e.code) || '';
  if (c.includes('popup-closed') || c.includes('cancelled-popup')) return 'Sign-in was cancelled.';
  if (c.includes('popup-blocked')) return 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.';
  if (c.includes('unauthorized-domain') || c.includes('unauthorized-continue-uri')) return "This web address isn't allowed to sign in yet. Add it in Firebase under Authentication, Settings, Authorized domains.";
  if (c.includes('quota')) return 'No more sign-in emails can be sent today. Try Continue with Google instead.';
  if (c.includes('invalid-email')) return "That email address doesn't look right.";
  if (c.includes('invalid-action-code') || c.includes('expired-action-code')) return 'That sign-in link has expired or was already used. Ask for a new one.';
  if (!c) return "Sign-in couldn't load here. Check your connection and try again.";
  return 'Sign-in failed (' + c + ').';
};

const sha = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))]
  .map(b => b.toString(16).padStart(2, '0')).join('');

let user = null;
const show = async u => {
  user = u;
  btn.textContent = u ? 'Sign out' : 'Sign in';
  btn.title = u ? 'Signed in as ' + (u.email || 'you') : '';
  let admin = false;
  try { admin = Boolean(u && u.email && u.emailVerified && await sha(u.email.trim().toLowerCase()) === ADMIN); } catch (e) {}
  adminLink.hidden = !admin;
  if (admin) root.dataset.admin = ''; else delete root.dataset.admin;
  const who = document.getElementById('admin-who');
  if (who) who.textContent = admin ? 'Signed in as ' + u.email : '';
};

// When someone opens the emailed link, finish signing them in on this page
let finishing = false;
const finish = async email => {
  try {
    const { A, auth } = await load();
    await A.signInWithEmailLink(auth, email, location.href);
    try { localStorage.removeItem(EMAIL_KEY); } catch (e) {}
    history.replaceState(null, '', location.pathname);
    finishing = false;
    if (dlg.open) dlg.close();
  } catch (e) {
    say(problem(e));
    if (!dlg.open) dlg.showModal();
  }
};

btn.addEventListener('click', async () => {
  if (user) {
    try { const { A, auth } = await load(); await A.signOut(auth); } catch (e) {}
    return;
  }
  say(ready ? '' : "Sign-in isn't switched on yet.");
  for (const el of dlg.querySelectorAll('#google, #linkform input, #linkform button')) el.disabled = !ready;
  dlg.showModal();
});

document.getElementById('google').addEventListener('click', async () => {
  say('');
  try {
    const { A, auth } = await load();
    await A.signInWithPopup(auth, new A.GoogleAuthProvider());
    dlg.close();
  } catch (e) { say(problem(e)); }
});

document.getElementById('linkform').addEventListener('submit', async e => {
  e.preventDefault();
  const email = emailInput.value.trim();
  if (finishing) { await finish(email); return; }
  say('Sending…');
  try {
    const { A, auth } = await load();
    await A.sendSignInLinkToEmail(auth, email, { url: location.origin + location.pathname, handleCodeInApp: true });
    try { localStorage.setItem(EMAIL_KEY, email); } catch (err) {}
    say('Check your inbox for a sign-in link, and open it on this device.');
  } catch (err) { say(problem(err)); }
});

if (ready) {
  load().then(({ A, auth }) => {
    A.onAuthStateChanged(auth, show);
    if (A.isSignInWithEmailLink(auth, location.href)) {
      let email = null;
      try { email = localStorage.getItem(EMAIL_KEY); } catch (e) {}
      if (email) finish(email);
      else {
        finishing = true;
        say('To finish signing in, enter the email address the link was sent to.');
        dlg.showModal();
      }
    }
  }).catch(() => { btn.title = "Sign-in couldn't load"; });
}
