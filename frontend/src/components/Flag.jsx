import { FLAGS, countryName } from '../utils/countries';

// With plain set, the name of the country already stands next to the flag.
export default function Flag({ code, plain = false }) {
  if (!FLAGS[code]) return null;
  const name = countryName(code);
  return <img className="flag" src={FLAGS[code]} alt={plain ? '' : name} title={plain ? undefined : name} width="20" height="14" loading="lazy" />;
}
