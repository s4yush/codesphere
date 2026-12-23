export default function LanguageSelect({ languages, value, onChange }) {
  return (
    <select className="field select" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Language">
      {languages.map((language) => (
        <option key={language.id} value={language.id}>
          {language.name}
        </option>
      ))}
    </select>
  );
}
