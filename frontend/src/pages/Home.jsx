import { useMeta } from '../hooks/useMeta';
import { useEffect, useState } from 'react';
import { api } from '../api/client';
import DailyStrip from '../components/dashboard/DailyStrip';
import Hero from '../components/dashboard/Hero';
import Stats from '../components/dashboard/Stats';
import ProgressCard from '../components/dashboard/ProgressCard';
import DistributionCard from '../components/dashboard/DistributionCard';
import QuickActions from '../components/dashboard/QuickActions';
import ActivityCard from '../components/dashboard/ActivityCard';
import SkillsCard from '../components/dashboard/SkillsCard';
import LeaderboardCard from '../components/dashboard/LeaderboardCard';

export default function Home() {
  useMeta('Dashboard');
  const [range, setRange] = useState('1M');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    api
      .dashboard(range, controller.signal)
      .then(setData)
      .catch((e) => e.name !== 'AbortError' && setError(e.message));
    return () => controller.abort();
  }, [range, attempt]);

  if (error && !data) {
    return (
      <div className="glass panel">
        <p className="err">{error}</p>
        <button className="btn2 primary" type="button" onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </button>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="pagewait" role="status" aria-label="Loading dashboard">
        <div className="lbar wide">
          <i />
        </div>
      </div>
    );
  }

  return (
    <>
      <Hero username={data.user.username} joinedAt={data.user.joinedAt} streak={data.streak} />
      <Stats stats={data.stats} series={data.series} />
      <DailyStrip />
      <section className="row">
        <ProgressCard points={data.progress} range={range} onRange={setRange} />
        <DistributionCard distribution={data.distribution} />
        <QuickActions />
      </section>
      <section className="row2">
        <ActivityCard activity={data.activity} />
        <SkillsCard skills={data.skills} />
        <LeaderboardCard leaders={data.leaders} me={data.me} ranked={data.ranked} />
      </section>
    </>
  );
}
