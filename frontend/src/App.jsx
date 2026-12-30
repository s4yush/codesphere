import { Navigate, Route, Routes } from 'react-router-dom';
import { APP } from '#native';
import { Suspense, lazy } from 'react';
import AppBridge from './components/AppBridge';
import CookieBanner from './components/CookieBanner';
import ErrorBoundary from './components/ErrorBoundary';
import Layout from './components/Layout';
import Loader from './components/Loader';
import ProtectedRoute, { OpenRoute } from './components/ProtectedRoute';
import Tracker from './components/Tracker';
import Discuss from './pages/Discuss';
import ForgotPassword from './pages/ForgotPassword';
import GetApp from './pages/GetApp';
import Home from './pages/Home';
import Landing from './pages/Landing';
import LegalPage from './pages/LegalPage';
import Leaderboard from './pages/Leaderboard';
import Login from './pages/Login';
import MockTest from './pages/MockTest';
import MockTests from './pages/MockTests';
import NewThread from './pages/NewThread';
import NotFound from './pages/NotFound';
import ProblemList from './pages/ProblemList';
import Profile from './pages/Profile';
import PublicProfile from './pages/PublicProfile';
import ResetPassword from './pages/ResetPassword';
import Roadmap from './pages/Roadmap';
import Submissions from './pages/Submissions';
import Thread from './pages/Thread';
import VerifyEmail from './pages/VerifyEmail';
import Register from './pages/Register';
import Welcome from './pages/Welcome';

const ProblemDetail = lazy(() => import('./pages/ProblemDetail'));
const Admin = lazy(() => import('./pages/Admin'));

export default function App() {
  return (
    <>
      <Tracker />
      <AppBridge />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route
          path="/welcome"
          element={
            <ProtectedRoute>
              <Welcome />
            </ProtectedRoute>
          }
        />
        <Route path="/u/:username" element={<PublicProfile />} />
        {!APP && <Route path="/app" element={<GetApp />} />}
        <Route path="/privacy" element={<LegalPage kind="privacy" />} />
        <Route path="/delete-account" element={<LegalPage kind="deletion" />} />
        <Route path="/terms" element={<LegalPage kind="terms" />} />
        <Route element={<OpenRoute />}>
          <Route
            path="/problems/:slug"
            element={
              <ErrorBoundary>
                <Suspense fallback={<Loader />}>
                  <ProblemDetail />
                </Suspense>
              </ErrorBoundary>
            }
          />
        </Route>
        <Route element={<Layout />}>
          <Route element={<OpenRoute />}>
            <Route path="problems" element={<ProblemList />} />
            <Route path="leaderboard" element={<Leaderboard />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route path="dashboard" element={<Home />} />
            <Route path="submissions" element={<Submissions />} />
            <Route path="analytics" element={<Navigate to="/submissions" replace />} />
            <Route path="settings" element={<Profile />} />
            <Route path="discuss" element={<Discuss />} />
            <Route path="discuss/new" element={<NewThread />} />
            <Route path="discuss/:id" element={<Thread />} />
            <Route path="roadmap" element={<Roadmap />} />
            <Route path="mock" element={<MockTests />} />
            <Route path="mock/:id" element={<MockTest />} />
          </Route>
          <Route element={<ProtectedRoute admin />}>
            <Route path="admin" element={<Admin />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
      <CookieBanner />
    </>
  );
}
