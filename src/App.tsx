import { BrowserRouter, Route, Routes } from 'react-router'
import { HomePage } from './app/HomePage.tsx'
import { NotFoundPage } from './app/NotFoundPage.tsx'
import { RequireSession } from './app/RequireSession.tsx'
import { LoginPage } from './features/auth/LoginPage.tsx'
import { RequireRole } from './features/auth/RequireRole.tsx'
import { SessionProvider } from './features/auth/SessionProvider.tsx'
import { UsersPage } from './features/users/UsersPage.tsx'

export default function App() {
  return (
    <SessionProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<RequireSession />}>
            <Route index element={<HomePage />} />
            <Route
              path="users"
              element={
                <RequireRole allow="admin">
                  <UsersPage />
                </RequireRole>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </SessionProvider>
  )
}
