import Progress from '../Progress';

export default function SkillsCard({ skills }) {
  return (
    <section className="glass">
      <div className="ch">
        <h2>Areas</h2>
      </div>
      <ul className="skills">
        {skills.map((skill) => (
          <li key={skill.name}>
            <span>{skill.name}</span>
            <span className="num">
              {skill.solved}
              <small>/{skill.total}</small>
            </span>
            <Progress done={skill.solved} total={skill.total} label={`${skill.name}: ${skill.solved} of ${skill.total} solved`} />
          </li>
        ))}
      </ul>
    </section>
  );
}
