import React from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, Link } from 'react-router-dom';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import SlotDetails from './pages/SlotDetails';
import BookingPage from './pages/BookingPage';
import Payment from './pages/Payment';
import AddParking from './pages/AddParking';
import MyBookings from './pages/MyBookings';
import ProfileSettings from './pages/ProfileSettings';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import './index.css';

const RouterWrapper = () => {
  const location = useLocation();

  return (
    <div key={location.pathname} className="animate-fade w-full h-full">
      <Routes location={location}>
        {/* Public */}
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />

        {/* Protected: Any authenticated user */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/slot/:id"
          element={
            <ProtectedRoute>
              <SlotDetails />
            </ProtectedRoute>
          }
        />
        <Route
          path="/book/:slotId"
          element={
            <ProtectedRoute>
              <BookingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/payment"
          element={
            <ProtectedRoute>
              <Payment />
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-bookings"
          element={
            <ProtectedRoute>
              <MyBookings />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfileSettings />
            </ProtectedRoute>
          }
        />

        {/* Protected: Owner / Admin */}
        <Route
          path="/add-parking"
          element={
            <ProtectedRoute roles={['OWNER', 'ADMIN']}>
              <AddParking />
            </ProtectedRoute>
          }
        />
        <Route
          path="/edit-parking/:id"
          element={
            <ProtectedRoute roles={['OWNER', 'ADMIN']}>
              <AddParking />
            </ProtectedRoute>
          }
        />

        {/* Fallback */}
        <Route
          path="*"
          element={
            <div className="flex justify-center flex-col items-center min-h-screen text-center pt-header p-6">
              <h1 className="text-3xl font-bold mb-2">404 — Page Not Found</h1>
              <p className="text-sm text-muted mb-5">The page you are looking for does not exist.</p>
              <Link to="/" className="btn btn-primary btn-sm">
                Return Home
              </Link>
            </div>
          }
        />
      </Routes>
    </div>
  );
};

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider>
          <Router>
            <Navbar />
            <main className="flex-1 w-full" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
              <RouterWrapper />
            </main>
          </Router>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
