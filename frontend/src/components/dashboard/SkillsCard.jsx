import { Icon } from '../Icons';

const FILLS = [
  ['linear-gradient(90deg,#7a5cf5,#5b8cf5)', '#6d5cf055'],
  ['linear-gradient(90deg,#1fb5e8,#4fd0f0)', '#22b8e855'],
  ['linear-gradient(90deg,#a6b820,#cfdc3c)', '#b7c42b55'],
  ['linear-gradient(90deg,#f0794b,#f5a05a)', '#f08a4b55'],
  ['linear-gradient(90deg,#ec3f8a,#f55aa8)', '#ec489955']
];

export default function SkillsCard({ skills }) {
  return (
    <div className="glass">
      <div className="ch">
        <Icon name="star" />
        Top Skills
      </div>
      <div className="list">
        {skills.map((skill, i) => (
          <div className="skill" key={skill.name} title={`${skill.solved} of ${skill.total} solved`}>
            <span>{skill.name}</span>
            <div className="bar">
              <i style={{ width: `${skill.percent}%`, background: FILLS[i % FILLS.length][0], color: FILLS[i % FILLS.length][1] }} />
            </div>
            <b>{skill.percent}%</b>
          </div>
        ))}
      </div>
    </div>
  );
}
