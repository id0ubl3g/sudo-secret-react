import { useAuth } from './lib/auth'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'

export default function App() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="splash">
        <span className="spinner" aria-label="Carregando" />
      </div>
    )
  }

  return user ? <DashboardPage /> : <LoginPage />
}
