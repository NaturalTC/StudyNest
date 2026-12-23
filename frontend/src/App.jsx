import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import { FullPageSpinner, ConnectionProblem } from './components/ui'
import Home from './pages/Home'
import Login from './pages/Login'
const Register = lazy(() => import('./pages/Register'))
const Profile = lazy(() => import('./pages/Profile'))
const SetupProfile = lazy(() => import('./pages/SetupProfile'))
const StudyGroups = lazy(() => import('./pages/StudyGroups'))
const GroupChat = lazy(() => import('./pages/GroupChat'))
const GroupChatIndex = lazy(() => import('./pages/GroupChatIndex'))
const ResetPassword = lazy(() => import('./pages/ResetPassword'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const ChangePassword = lazy(() => import('./pages/ChangePassword'))
const VerifyPending = lazy(() => import('./pages/VerifyPending'))
const VerifySuccess = lazy(() => import('./pages/VerifySuccess'))
const VerifyError = lazy(() => import('./pages/VerifyError'))
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'))
const Leaderboard = lazy(() => import('./pages/Leaderboard'))
const Meetings = lazy(() => import('./pages/Meetings'))
const Friends = lazy(() => import('./pages/Friends'))
const CourseStudents = lazy(() => import('./pages/CourseStudents'))
const DirectMessage = lazy(() => import('./pages/DirectMessage'))
const Feed = lazy(() => import('./pages/Feed'))

// Requires a token, but blocks users who already have a profile
// (prevents someone from re-running setup and overwriting their data)
function SetupRoute({ children }) {
  const { profile, loading, loadError, retry } = useAuth()
  const token = localStorage.getItem('token')

  if (loading) {
    return <FullPageSpinner />
  }

  if (!token) return <Navigate to="/login" replace />
  if (loadError) return <ConnectionProblem onRetry={retry} />
  if (profile) return <Navigate to="/profile" replace />
  return children
}

function App() {
  return (
    // Pages load on first visit; Home and Login ship in the main bundle
    <Suspense fallback={<FullPageSpinner />}>
      <Routes>
        <Route path="/"                    element={<Home />}           />
        <Route path="/login"               element={<Login />}          />
        <Route path="/register"            element={<Register />}       />
        <Route path="/forgot-password"     element={<ForgotPassword />} />
        <Route path="/reset-password"      element={<ResetPassword />}  />
        <Route path="/verify"          element={<VerifyEmail />}    />
        <Route path="/verify-pending"  element={<VerifyPending />}  />
        <Route path="/verify-success"  element={<VerifySuccess />}  />
        <Route path="/verify-error"    element={<VerifyError />}    />

        <Route path="/setup-profile"       element={<SetupRoute><SetupProfile /></SetupRoute>} />

        <Route path="/home"                element={<ProtectedRoute><Feed /></ProtectedRoute>}         />
        <Route path="/profile"             element={<ProtectedRoute><Profile /></ProtectedRoute>}      />
        <Route path="/study-groups"        element={<ProtectedRoute><StudyGroups /></ProtectedRoute>}  />
        <Route path="/group-chat"           element={<ProtectedRoute><GroupChatIndex /></ProtectedRoute>} />
        <Route path="/group-chat/:groupId" element={<ProtectedRoute><GroupChat /></ProtectedRoute>}    />
        <Route path="/change-password"     element={<ProtectedRoute><ChangePassword /></ProtectedRoute>} />
        <Route path="/leaderboard"                element={<ProtectedRoute><Leaderboard /></ProtectedRoute>}     />
        <Route path="/meetings"                   element={<ProtectedRoute><Meetings /></ProtectedRoute>}       />
        <Route path="/friends"                    element={<ProtectedRoute><Friends /></ProtectedRoute>}        />
        <Route path="/courses/:courseId/students" element={<ProtectedRoute><CourseStudents /></ProtectedRoute>} />
        <Route path="/dm/:profileId"              element={<ProtectedRoute><DirectMessage /></ProtectedRoute>}  />
      </Routes>
    </Suspense>
  )
}

export default App
