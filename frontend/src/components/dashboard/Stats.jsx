import { Icon } from '../Icons';
import Sparkline from '../Sparkline';

function Delta({ value }) {
  if (value === null || value === undefined) return null;
  const up = value >= 0;
  return (
    <em style={{ color: up ? '#22d3a0' : '#ff6677' }}>
      {up ? '\u2191 +' : '\u2193 '}
      {value}%
    </em>
  );
}

export default function Stats({ stats, series }) {
  const cards = [
    { cls: 's1', label: 'Total Problems', value: stats.totalProblems.toLocaleString(), delta: stats.totalDelta, icon: 'check', tile: 'linear-gradient(135deg,#1c8a72,#0f4c4d)', glow: '#22d3a0', spark: series.problems, color: '#2dd4d4' },
    { cls: 's2', label: 'Solved', value: stats.solved.toLocaleString(), delta: stats.solvedDelta, icon: 'bars', tile: 'linear-gradient(135deg,#5b49d6,#2c2a7e)', glow: '#7c6cf6', spark: series.solved, color: '#9b88ff' },
    { cls: 's3', label: 'Accuracy', value: `${stats.accuracy}%`, delta: stats.accuracyDelta, icon: 'clock', tile: 'linear-gradient(135deg,#1aa6b4,#0d4558)', glow: '#2dd4d4', spark: series.accuracy, color: '#22d3a0' },
    { cls: 's4', label: 'Rank', value: stats.rank ? `#${stats.rank}` : 'Unranked', delta: null, icon: 'contests', tile: 'linear-gradient(135deg,#c78a1e,#5a3a12)', glow: '#f5a524', spark: null, color: '#f5a524' }
  ];

  return (
    <section className="stats">
      {cards.map((card) => (
        <div key={card.label} className={`glass stat ${card.cls}`}>
          <div className="ico" style={{ background: card.tile, '--gl': `${card.glow}66` }}>
            <Icon name={card.icon} />
          </div>
          <div>
            <small>{card.label}</small>
            <strong>{card.value}</strong>
            <Delta value={card.delta} />
          </div>
          <Sparkline values={card.spark} color={card.color} />
        </div>
      ))}
    </section>
  );
}
