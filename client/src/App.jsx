import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import LandingPage from './pages/common/LandingPage'
import RoleSelection from './pages/common/RoleSelection'
import LoginPage from './pages/auth/LoginPage'
import SignupPage from './pages/auth/SignupPage'
import ForgotPassword from './pages/auth/ForgotPassword'
import ResetPassword from './pages/auth/ResetPassword'
import ProtectedRoute from './components/auth/ProtectedRoute'
import PublicOnlyRoute from './components/auth/PublicOnlyRoute'
import NotFound from './pages/common/NotFound'
import Skeleton from './components/ui/Skeleton'

// Dashboards load when they are opened, so the first page stays light
const TeacherDashboard = lazy(() => import('./pages/dashboards/TeacherDashboard'))
const StudentDashboard = lazy(() => import('./pages/dashboards/StudentDashboard'))
const IndustryExpertDashboard = lazy(() => import('./pages/dashboards/IndustryExpertDashboard'))
const BranchSelection = lazy(() => import('./pages/common/BranchSelection'))
const ProfilePage = lazy(() => import('./pages/common/ProfilePage'))
const HelpPage = lazy(() => import('./pages/common/HelpPage'))
const HomeDashboard = lazy(() => import('./pages/dashboards/HomeDashboard'))
const PortfolioPage = lazy(() => import('./pages/common/PortfolioPage'))
const MyPassportPage = lazy(() => import('./pages/common/SkillPassportPage').then(m => ({ default: m.MyPassportPage })))
const SharedPassportPage = lazy(() => import('./pages/common/SkillPassportPage').then(m => ({ default: m.SharedPassportPage })))

function App() {
  return (
    <Suspense fallback={<div className="page-content"><Skeleton rows={4} /></div>}>
    <Routes>
      {/* Public routes — redirect to dashboard if already authenticated */}
      <Route path="/" element={<PublicOnlyRoute><LandingPage /></PublicOnlyRoute>} />
      <Route path="/role-selection" element={<PublicOnlyRoute><RoleSelection /></PublicOnlyRoute>} />
      <Route path="/login" element={<PublicOnlyRoute><LoginPage /></PublicOnlyRoute>} />
      <Route path="/signup/:role" element={<PublicOnlyRoute><SignupPage /></PublicOnlyRoute>} />
      {/* forgot/reset-password are intentionally always accessible */}
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password/:token" element={<ResetPassword />} />

      {/* A student's shared Skill Passport: anyone with the link */}
      <Route path="/p/:token" element={<SharedPassportPage />} />

      {/* Protected routes */}
      <Route path="/passport" element={<ProtectedRoute allowedRoles={['student']}><MyPassportPage /></ProtectedRoute>} />
      <Route path="/teacher" element={<ProtectedRoute allowedRoles={['teacher', 'admin']}><TeacherDashboard /></ProtectedRoute>} />
      <Route path="/teacher/branches" element={<ProtectedRoute allowedRoles={['teacher', 'admin']}><BranchSelection /></ProtectedRoute>} />
      <Route path="/student" element={<ProtectedRoute allowedRoles={['student']}><StudentDashboard /></ProtectedRoute>} />
      <Route path="/expert" element={<ProtectedRoute allowedRoles={['expert']}><IndustryExpertDashboard /></ProtectedRoute>} />
      <Route path="/home" element={<ProtectedRoute allowedRoles={['student', 'teacher', 'expert', 'admin']}><HomeDashboard /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute allowedRoles={['student', 'teacher', 'expert', 'admin']}><ProfilePage /></ProtectedRoute>} />
      <Route path="/help" element={<ProtectedRoute allowedRoles={['student', 'teacher', 'expert', 'admin']}><HelpPage /></ProtectedRoute>} />
      <Route path="/portfolio/:userId" element={<ProtectedRoute allowedRoles={['student', 'teacher', 'expert', 'admin']}><PortfolioPage /></ProtectedRoute>} />

      <Route path="*" element={<NotFound />} />
    </Routes>
    </Suspense>
  )
}

export default App
