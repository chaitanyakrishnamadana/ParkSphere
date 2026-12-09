import React, { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import AdminDashboard from '../components/AdminDashboard';
import OwnerDashboard from '../components/OwnerDashboard';
import DriverDashboard from '../components/DriverDashboard';
import './Dashboard.css';

const Dashboard = () => {
  const { user } = useContext(AuthContext);

  if (user?.role === 'ADMIN') return <AdminDashboard />;
  if (user?.role === 'OWNER') return <OwnerDashboard />;
  return <DriverDashboard />;
};

export default Dashboard;
