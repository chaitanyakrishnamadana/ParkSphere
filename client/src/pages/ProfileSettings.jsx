import React, { useState, useContext, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Car, Bell, Lock, Sun, Moon, Save, ArrowLeft } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import { ThemeContext } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const ProfileSettings = () => {
  const { user, updateUserState, refreshProfile } = useContext(AuthContext);
  const { theme, setTheme } = useContext(ThemeContext);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [profile, setProfile] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    vehicleNumber: user?.vehicleNumber || '',
    vehicleType: user?.vehicleType || '',
    notificationsEnabled: user?.notificationsEnabled !== false,
  });

  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    refreshProfile().then((fresh) => {
      if (fresh) {
        setProfile({
          name: fresh.name || '',
          phone: fresh.phone || '',
          vehicleNumber: fresh.vehicleNumber || '',
          vehicleType: fresh.vehicleType || '',
          notificationsEnabled: fresh.notificationsEnabled !== false,
        });
      }
    });
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.put('/users/me', profile);
      updateUserState(res.data);
      showToast('Profile settings saved', 'success');
    } catch (err) {
      showToast(err?.response?.data?.msg || 'Failed to update profile', 'error');
    }
    setSavingProfile(false);
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirmPassword) {
      showToast('New passwords do not match', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await api.put('/users/me/password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      showToast('Password updated successfully', 'success');
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      showToast(err?.response?.data?.msg || 'Failed to update password', 'error');
    }
    setSavingPassword(false);
  };

  return (
    <div className="pt-header pb-12">
      <div className="container max-w-4xl">
        <button type="button" onClick={() => navigate('/dashboard')} className="btn btn-outline btn-sm mb-4">
          <ArrowLeft size={15} /> Back to Dashboard
        </button>

        <div className="mb-6">
          <h1 className="text-2xl font-bold">Profile & Account Settings</h1>
          <p className="text-sm text-muted">
            Manage your contact information, vehicle preferences, appearance, and security.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 items-start">
          {/* Personal & Vehicle Info */}
          <form onSubmit={handleSaveProfile} className="card">
            <div className="flex items-center gap-2 mb-4 pb-3" style={{ borderBottom: '1px solid var(--border-color)' }}>
              <User size={18} className="text-primary" />
              <h2 className="text-base font-bold">Personal & Vehicle Details</h2>
            </div>

            <div className="input-group">
              <label className="input-label">Full Name</label>
              <input
                type="text"
                className="input-field"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                required
              />
            </div>

            <div className="input-group">
              <label className="input-label">Email Address</label>
              <input type="email" className="input-field" value={user?.email || ''} disabled />
            </div>

            <div className="input-group">
              <label className="input-label">Phone Number</label>
              <input
                type="text"
                className="input-field"
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                placeholder="+91 98765 43210"
              />
            </div>

            {user?.role === 'DRIVER' && (
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div>
                  <label className="input-label flex items-center gap-1">
                    <Car size={13} /> Vehicle Plate
                  </label>
                  <input
                    type="text"
                    className="input-field"
                    value={profile.vehicleNumber}
                    onChange={(e) => setProfile({ ...profile, vehicleNumber: e.target.value.toUpperCase() })}
                    placeholder="KA-01-AB-1234"
                  />
                </div>
                <div>
                  <label className="input-label">Vehicle Type</label>
                  <select
                    className="input-field"
                    value={profile.vehicleType}
                    onChange={(e) => setProfile({ ...profile, vehicleType: e.target.value })}
                  >
                    <option value="">Select type</option>
                    <option value="Sedan">Sedan</option>
                    <option value="SUV">SUV</option>
                    <option value="Electric (EV)">Electric (EV)</option>
                    <option value="Hatchback">Hatchback</option>
                    <option value="Two-Wheeler">Two-Wheeler</option>
                  </select>
                </div>
              </div>
            )}

            <label
              className="flex items-center justify-between p-3 rounded-lg mb-4 cursor-pointer"
              style={{ backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}
            >
              <span className="flex items-center gap-2 text-sm font-medium">
                <Bell size={16} className="text-accent" /> Booking & Alert Notifications
              </span>
              <input
                type="checkbox"
                checked={profile.notificationsEnabled}
                onChange={(e) => setProfile({ ...profile, notificationsEnabled: e.target.checked })}
              />
            </label>

            <button type="submit" disabled={savingProfile} className="btn btn-primary w-full">
              <Save size={15} /> {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </form>

          {/* Appearance & Security */}
          <div className="flex flex-col gap-6">
            <div className="card">
              <div className="flex items-center gap-2 mb-4 pb-3" style={{ borderBottom: '1px solid var(--border-color)' }}>
                {theme === 'dark' ? <Moon size={18} className="text-primary" /> : <Sun size={18} className="text-warning" />}
                <h2 className="text-base font-bold">Interface Theme</h2>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`btn ${theme === 'light' ? 'btn-primary' : 'btn-outline'}`}
                >
                  <Sun size={15} /> Light Theme
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`btn ${theme === 'dark' ? 'btn-primary' : 'btn-outline'}`}
                >
                  <Moon size={15} /> Dark Theme
                </button>
              </div>
            </div>

            <form onSubmit={handleChangePassword} className="card">
              <div className="flex items-center gap-2 mb-4 pb-3" style={{ borderBottom: '1px solid var(--border-color)' }}>
                <Lock size={18} className="text-primary" />
                <h2 className="text-base font-bold">Change Password</h2>
              </div>

              <div className="input-group">
                <label className="input-label">Current Password</label>
                <input
                  type="password"
                  className="input-field"
                  value={passwords.currentPassword}
                  onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                  required
                />
              </div>
              <div className="input-group">
                <label className="input-label">New Password</label>
                <input
                  type="password"
                  className="input-field"
                  minLength={6}
                  value={passwords.newPassword}
                  onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                  required
                />
              </div>
              <div className="input-group">
                <label className="input-label">Confirm New Password</label>
                <input
                  type="password"
                  className="input-field"
                  minLength={6}
                  value={passwords.confirmPassword}
                  onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
                  required
                />
              </div>
              <button type="submit" disabled={savingPassword} className="btn btn-outline w-full">
                {savingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileSettings;
