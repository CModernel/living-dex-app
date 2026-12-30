import { Navigate, Route, Routes } from 'react-router'
import Layout from './components/Layout'
import DashboardPage from './pages/DashboardPage'
import HomePage from './pages/HomePage'
import ListsPage from './pages/ListsPage'
import SettingsPage from './pages/SettingsPage'

function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="lists" element={<ListsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        {/* 3.111: the tiers guide is part of the Lists page; old links keep working. */}
        <Route path="tiers" element={<Navigate to="/lists#goals" replace />} />
      </Route>
    </Routes>
  )
}

export default AppRoutes
