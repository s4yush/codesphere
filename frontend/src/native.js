// What a phone can do and a browser cannot. This is the version for the website, where most of it does nothing.
// The phone app replaces this file with mobile/src/native.js, see vite.config.js.
export const APP = '';
export const googleSignIn = false;
export const sessionHeaders = () => ({});
export const keepSession = () => {};
export const forget = () => {};
export const savedPage = () => undefined;
export const savePage = () => {};
export const buzz = () => {};
export const paintBars = () => {};
export const listen = () => () => {};
export const reminder = null;

export async function share({ url }) {
  await navigator.clipboard.writeText(url);
  return 'Link copied';
}
