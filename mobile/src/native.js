// What the phone app can do and the website cannot. It has the same exports as frontend/src/native.js.
import { SecureStorage } from '@aparajita/capacitor-secure-storage';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { Haptics, NotificationType } from '@capacitor/haptics';
import { Keyboard } from '@capacitor/keyboard';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';

export const APP = Capacitor.getPlatform();
const quiet = () => {};

// The session is a token in the keychain of the phone.
const SESSION = 'session';
let token = SecureStorage.getItem(SESSION).catch(() => null);

export async function sessionHeaders() {
  const value = await token;
  return value ? { Authorization: `Bearer ${value}` } : {};
}

export function keepSession(value) {
  if (!value) return;
  token = Promise.resolve(value);
  SecureStorage.setItem(SESSION, value).catch(quiet);
}

export function forget() {
  token = Promise.resolve(null);
  SecureStorage.removeItem(SESSION).catch(quiet);
  pages('readwrite', (store) => store.clear()).catch(quiet);
}

// Every page that was loaded once can be read again without a connection.
let database;
function pages(mode, use) {
  database ??= new Promise((resolve, reject) => {
    const open = indexedDB.open('pages', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('pages');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  return database.then(
    (db) =>
      new Promise((resolve, reject) => {
        const request = use(db.transaction('pages', mode).objectStore('pages'));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      })
  );
}
export const savedPage = (path) => pages('readonly', (store) => store.get(path)).catch(() => undefined);
export const savePage = (path, data) => pages('readwrite', (store) => store.put(data, path)).catch(quiet);

// Google does not allow its sign-in inside an app, so it opens in the browser of the phone. The browser comes
// back with a ticket that only works together with the secret that stayed here.
const SECRET = 'google-secret';
const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

// Apple asks for "Sign in with Apple" in every iPhone app that offers Google, so there it is email only for now.
export const googleSignIn =
  APP === 'android' &&
  (async (address) => {
    const secret = base64url(crypto.getRandomValues(new Uint8Array(32)));
    const hash = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))));
    await SecureStorage.setItem(SECRET, secret);
    await Browser.open({ url: address(hash) });
  });

export const buzz = (good) => Haptics.notification({ type: good ? NotificationType.Success : NotificationType.Error }).catch(quiet);

export const paintBars = (theme) => SystemBars.setStyle({ style: theme === 'light' ? SystemBarsStyle.Light : SystemBarsStyle.Dark }).catch(quiet);

export async function share({ title, url }) {
  try {
    await Share.share({ title, url });
  } catch {
    // The person closed the list without choosing an app.
  }
  return '';
}

const REMINDER = 'cs_reminder';
const DAILY = { id: 1 };
export const reminder = {
  get: () => localStorage.getItem(REMINDER) || '',
  // set('19:30') asks once a day, set('') never again.
  async set(time) {
    await LocalNotifications.cancel({ notifications: [DAILY] });
    if (time) {
      const { display } = await LocalNotifications.requestPermissions();
      if (display !== 'granted') throw new Error('Allow notifications for CodeSphere in the settings of your phone.');
      if (APP === 'android') await LocalNotifications.createChannel({ id: 'daily', name: 'Daily reminder', importance: 3 });
      const [hour, minute] = time.split(':').map(Number);
      await LocalNotifications.schedule({
        notifications: [{ ...DAILY, title: "Time for today's problem", body: 'One problem a day keeps your streak alive.', channelId: 'daily', isExactNotification: false, schedule: { on: { hour, minute }, allowWhileIdle: true } }]
      });
    }
    localStorage.setItem(REMINDER, time);
  }
};

function closeWhatIsOpen() {
  const dialog = [...document.querySelectorAll('dialog[open]')].at(-1);
  if (dialog) {
    if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close();
    return true;
  }
  if (document.querySelector('.popbox')) {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    return true;
  }
  return false;
}

// open(path) shows a page. signIn({ ticket, secret }) finishes a Google sign-in.
export function listen({ open, signIn }) {
  const follow = async (address) => {
    const url = new URL(address);
    if (url.host !== 'auth' && url.pathname !== '//auth') return;
    Browser.close().catch(quiet);
    const ticket = url.searchParams.get('ticket');
    const path = url.searchParams.get('path') || '';
    try {
      if (ticket) await signIn({ ticket, secret: await SecureStorage.getItem(SECRET) });
      await SecureStorage.removeItem(SECRET);
      open(/^\/(?![/\\])/.test(path) ? path : '/dashboard');
    } catch {
      open('/login?google=expired');
    }
  };
  const handles = [
    App.addListener('appUrlOpen', ({ url }) => follow(url)),
    App.addListener('backButton', ({ canGoBack }) => {
      if (closeWhatIsOpen()) return;
      if (canGoBack && !['/', '/dashboard'].includes(window.location.pathname)) window.history.back();
      else App.minimizeApp();
    }),
    LocalNotifications.addListener('localNotificationActionPerformed', () => open('/dashboard')),
    // The row of pages at the bottom would cover what is being written.
    Keyboard.addListener('keyboardWillShow', () => document.documentElement.classList.add('typing')),
    Keyboard.addListener('keyboardWillHide', () => document.documentElement.classList.remove('typing'))
  ];
  // Some phones forget reminders when they close an app for good. Opening it brings the reminder back.
  if (reminder.get()) LocalNotifications.checkPermissions().then(({ display }) => display === 'granted' && reminder.set(reminder.get())).catch(quiet);
  SplashScreen.hide({ fadeOutDuration: 200 }).catch(quiet);
  return () => handles.forEach((handle) => handle.then((h) => h.remove()));
}
