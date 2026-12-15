import { BrowserRouter, Route, Routes } from 'react-router'
import { HomePage } from './app/HomePage.tsx'
import { NotFoundPage } from './app/NotFoundPage.tsx'
import { RequireSession } from './app/RequireSession.tsx'
import { AuditPage } from './features/audit/AuditPage.tsx'
import { CustomerDetailPage } from './features/customers/CustomerDetailPage.tsx'
import { CustomersPage } from './features/customers/CustomersPage.tsx'
import { LoginPage } from './features/auth/LoginPage.tsx'
import { NewOrderPage } from './features/orders/NewOrderPage.tsx'
import { OrderDetailPage } from './features/orders/OrderDetailPage.tsx'
import { OrdersPage } from './features/orders/OrdersPage.tsx'
import { RequireRole } from './features/auth/RequireRole.tsx'
import { SessionProvider } from './features/auth/SessionProvider.tsx'
import { UsersPage } from './features/users/UsersPage.tsx'
import { VehiclesPage } from './features/vehicles/VehiclesPage.tsx'
import { WorkersPage } from './features/workers/WorkersPage.tsx'

export default function App() {
  return (
    <SessionProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<RequireSession />}>
            <Route index element={<HomePage />} />
            <Route path="orders" element={<OrdersPage />} />
            <Route path="orders/new" element={<NewOrderPage />} />
            <Route path="orders/:orderId" element={<OrderDetailPage />} />
            <Route path="customers" element={<CustomersPage />} />
            <Route path="customers/:customerId" element={<CustomerDetailPage />} />
            <Route path="vehicles" element={<VehiclesPage />} />
            <Route path="workers" element={<WorkersPage />} />
            <Route
              path="users"
              element={
                <RequireRole allow="admin">
                  <UsersPage />
                </RequireRole>
              }
            />
            <Route
              path="audit"
              element={
                <RequireRole allow="admin">
                  <AuditPage />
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
