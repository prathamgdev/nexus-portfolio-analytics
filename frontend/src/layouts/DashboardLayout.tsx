import { Outlet } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import Header from '../components/Header'

export default function DashboardLayout() {
  return (
    <div className="min-h-screen bg-background">
      <Sidebar />

      <div className="ml-14 min-h-screen lg:ml-56">
        <Header />

        <main className="min-w-0 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
