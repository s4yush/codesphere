export default function LanguageSelect({ languages, value, onChange }) {
  // Keep the current choice visible while the list loads, or if it fails to.
  const options = languages.length > 0 ? languages : [{ id: value, name: value }];
  return (
    <select className="field select" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Language">
      {options.map((language) => (
        <option key={language.id} value={language.id}>
          {language.name}
        </option>
      ))}
    </select>
  );
}
