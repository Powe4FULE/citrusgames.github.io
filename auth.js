// Admin sign-in with Firebase Authentication (Google). Visitors never see a sign-in button:
// the admin signs in once on admin.html, and after that the Admin button shows by itself on
// every page in that browser. Other visitors' browsers don't load Firebase at all.
// This only changes what the page shows: anyone can still read admin.html's code,
// so never put passwords or private data on this site.
import { firebaseConfig } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.4.0/';
// SHA-256 of the admin's email address, so the address itself isn't published in this file
const ADMIN = '71d6f2dbdff683418eed061976114801c4ed15e7378fb1356afbcaa97eea169e';
const FLAG = 'citrus-admin'; // set in this browser once the admin has signed in

const root = document.documentElement;
const adminLink = document.getElementById('admin-link');
const signin = document.getElementById('admin-signin');
const signout = document.getElementById('admin-signout');
const onAdminPage = Boolean(signin);
const ready = Boolean(firebaseConfig && firebaseConfig.apiKey);

const remembered = () => { try { return localStorage.getItem(FLAG) === '1'; } catch (e) { return false; } };
const remember = on => { try { if (on) localStorage.setItem(FLAG, '1'); else localStorage.removeItem(FLAG); } catch (e) {} };
const status = text => { const el = document.getElementById('admin-status'); if (el) el.textContent = text; };

const setAdmin = (on, email) => {
  adminLink.hidden = !on;
  if (on) root.dataset.admin = ''; else delete root.dataset.admin;
  const who = document.getElementById('admin-who');
  if (who) who.textContent = on && email ? 'Signed in as ' + email : '';
};

const sha = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))]
  .map(b => b.toString(16).padStart(2, '0')).join('');
const isAdmin = async u => {
  try { return Boolean(u && u.email && u.emailVerified && await sha(u.email.trim().toLowerCase()) === ADMIN); }
  catch (e) { return false; }
};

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
  if (c.includes('unauthorized-domain')) return "This web address isn't allowed to sign in yet. Add it in Firebase under Authentication, Settings, Authorized domains.";
  if (c.includes('admin-restricted-operation')) return "Only the studio's admin account can sign in here.";
  if (!c) return "Sign-in couldn't load. Check your connection and try again.";
  return 'Sign-in failed (' + c + ').';
};

// In a browser the admin has used before, show the Admin button straight away; Firebase confirms it below
if (remembered()) setAdmin(true);

if (ready && (onAdminPage || remembered())) {
  load().then(({ A, auth }) => {
    A.onAuthStateChanged(auth, async u => {
      const admin = await isAdmin(u);
      if (u && !admin) {
        await A.signOut(auth);
        status("That account isn't the studio's admin, so it was signed out.");
      }
      remember(admin);
      setAdmin(admin, u && u.email);
    });
  }).catch(() => status(problem(null)));
}

if (onAdminPage) {
  if (!ready) {
    signin.disabled = true;
    status("Sign-in isn't switched on yet.");
  }
  signin.addEventListener('click', async () => {
    status('');
    try {
      const { A, auth } = await load();
      const google = new A.GoogleAuthProvider();
      google.setCustomParameters({ prompt: 'select_account' });
      await A.signInWithPopup(auth, google);
    } catch (e) { status(problem(e)); }
  });
  signout.addEventListener('click', async () => {
    try { const { A, auth } = await load(); await A.signOut(auth); } catch (e) {}
    remember(false);
    setAdmin(false);
  });
}
