// The addresses of the flag pictures by country code. Emoji flags do not show on Windows.
const files = import.meta.glob('/node_modules/country-flag-icons/3x2/[A-Z][A-Z].svg', { eager: true, query: '?url', import: 'default' });
// Flags in the package that the server does not accept as countries.
const OTHER = ['AC', 'EU', 'IC', 'TA', 'XA', 'XC', 'XO'];
const names = new Intl.DisplayNames(['en'], { type: 'region' });

export const FLAGS = Object.fromEntries(Object.entries(files).map(([path, address]) => [path.slice(-6, -4), address]));

export const countryName = (code) => (FLAGS[code] ? names.of(code) : '');

export const COUNTRIES = Object.keys(FLAGS)
  .filter((code) => !OTHER.includes(code))
  .map((code) => [code, names.of(code)])
  .sort((a, b) => a[1].localeCompare(b[1], 'en'));
