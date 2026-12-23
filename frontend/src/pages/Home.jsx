import { useState } from 'react';
import { api } from '../api/client';
import DailyCard, { QuickLink } from '../components/DailyCard';
import ErrorNote from '../components/ErrorNote';
import Heatmap from '../components/Heatmap';
import MonthCard from '../components/MonthCard';
import Skeleton from '../components/Skeleton';
import SolvedRing from '../components/SolvedRing';
import ActivityCard from '../components/dashboard/ActivityCard';
import Hero from '../components/dashboard/Hero';
import LeaderboardCard from '../components/dashboard/LeaderboardCard';
import ProgressCard from '../components/dashboard/ProgressCard';
import SkillsCard from '../components/dashboard/SkillsCard';
import { useLoad } from '../hooks/useLoad';
import { useMeta } from '../hooks/useMeta';

export default function Home() {
  useMeta('Dashboard');
  const [range, setRange] = useState('1M');
  const { data, error, retry } = useLoad((signal) => api.dashboard(range, signal), [range]);
  const problems = useLoad((signal) => api.problems({}, signal), []).data;

  if (!data) {
    return (
      <div className="stack">
        {error ? (
          <section className="glass panel">
            <ErrorNote message={error} onRetry={retry} />
          </section>
        ) : (
          <Skeleton rows={7} tall label="Loading your dashboard" />
        )}
      </div>
    );
  }

  return (
    <div className="stack">
      <Hero username={data.user.username} stats={data.stats} streak={data.streak} problems={problems} />
      <ErrorNote message={error} onRetry={retry} />
      <div className="cols3">
        <DailyCard problems={problems} />
        <QuickLink icon="roadmap" title="Follow the roadmap" text="Topics in the right order" to="/roadmap" />
        <QuickLink icon="discuss" title="Ask and answer" text="Community" to="/discuss" />
      </div>
      <div className="cols3">
        <section className="glass">
          <div className="ch">
            <h2>Solved problems</h2>
          </div>
          <SolvedRing solved={data.solvedBy} available={data.distribution} />
        </section>
        <SkillsCard skills={data.skills} />
        <MonthCard days={data.calendar.days} streak={data.streak} />
      </div>
      <Heatmap calendar={data.calendar} streak={data.streak} />
      <ProgressCard points={data.progress} range={range} onRange={setRange} />
      <div className="cols2">
        <ActivityCard activity={data.activity} />
        <LeaderboardCard leaders={data.leaders} me={data.me} ranked={data.ranked} />
      </div>
    </div>
  );
}
