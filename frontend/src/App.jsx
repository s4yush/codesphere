import { Route, Routes } from 'react-router-dom';
import { lazy } from 'react';
import CookieBanner from './components/CookieBanner';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Tracker from './components/Tracker';
import Analytics from './pages/Analytics';
import ComingSoon from './pages/ComingSoon';
import ForgotPassword from './pages/ForgotPassword';
import Home from './pages/Home';
import Landing from './pages/Landing';
import LegalPage from './pages/LegalPage';
import Leaderboard from './pages/Leaderboard';
import Login from './pages/Login';
import NotFound from './pages/NotFound';
import ProblemList from './pages/ProblemList';
import Profile from './pages/Profile';
import PublicProfile from './pages/PublicProfile';
import ResetPassword from './pages/ResetPassword';
import VerifyEmail from './pages/VerifyEmail';
import Register from './pages/Register';

const ProblemDetail = lazy(() => import('./pages/ProblemDetail'));
const Admin = lazy(() => import('./pages/Admin'));

export default function App() {
  return (
    <>
      <Tracker />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/u/:username" element={<PublicProfile />} />
        <Route path="/privacy" element={<LegalPage kind="privacy" />} />
        <Route path="/terms" element={<LegalPage kind="terms" />} />
        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route path="dashboard" element={<Home />} />
          <Route path="problems" element={<ProblemList />} />
          <Route path="problems/:slug" element={<ProblemDetail />} />
          <Route path="leaderboard" element={<Leaderboard />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="settings" element={<Profile />} />
          <Route path="contests" element={<ComingSoon />} />
          <Route path="discuss" element={<ComingSoon />} />
          <Route path="roadmap" element={<ComingSoon />} />
          <Route path="mock" element={<ComingSoon />} />
          <Route path="premium" element={<ComingSoon />} />
          <Route
            path="admin"
            element={
              <ProtectedRoute admin>
                <Admin />
              </ProtectedRoute>
            }
          />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
      <CookieBanner />
    </>
  );
}
