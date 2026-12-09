// ============================================================
// PARKSPHERE — Unified API Service (Backend + Local Fallback)
// ============================================================

import axios from 'axios';
import { STORAGE_KEYS, seedDatabase } from './mockData';

seedDatabase();

const USE_BACKEND = !!import.meta.env.VITE_API_URL;
const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const axiosInstance = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 8000,
});

axiosInstance.interceptors.request.use((config) => {
  const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
  if (token) {
    config.headers['x-auth-token'] = token;
    config.headers['Authorization'] = `Bearer ${token}`;
  }
  return config;
});

const delay = (ms = 180) => new Promise((r) => setTimeout(r, ms));
const getLS = (key) => JSON.parse(localStorage.getItem(key) || '[]');
const setLS = (key, val) => localStorage.setItem(key, JSON.stringify(val));

const getCurrentUser = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.CURRENT_USER) || 'null');
  } catch {
    return null;
  }
};

// ── Smart Pricing Engine ─────────────────────────────────
export const calculateSmartPrice = (basePrice = 50, hour = new Date().getHours(), bookingCount = 0) => {
  let multiplier = 1.0;
  if (hour >= 8 && hour <= 10) multiplier += 0.25;   // Morning commute
  else if (hour >= 17 && hour <= 21) multiplier += 0.4; // Evening peak
  else if (hour >= 12 && hour <= 14) multiplier += 0.15; // Midday
  else if (hour >= 0 && hour <= 5) multiplier -= 0.25;   // Overnight discount

  const demandScore = Math.min((bookingCount || 0) / 60, 1);
  multiplier += demandScore * 0.15;
  return Math.max(10, Math.round(basePrice * multiplier));
};

export const getPricingLabel = (hour = new Date().getHours()) => {
  if (hour >= 8 && hour <= 10) return { label: 'Morning Peak', tone: 'warning' };
  if (hour >= 17 && hour <= 21) return { label: 'Peak Demand', tone: 'danger' };
  if (hour >= 12 && hour <= 14) return { label: 'Midday Busy', tone: 'info' };
  if (hour >= 0 && hour <= 5) return { label: 'Off-Peak Rate', tone: 'success' };
  return { label: 'Standard Rate', tone: 'neutral' };
};

// ── Distance Calculation (Haversine) ─────────────────────
export const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const dist = calculateDistanceKm(lat1, lon1, lat2, lon2);
  if (dist === null) return null;
  return dist < 1 ? `${Math.round(dist * 1000)} m` : `${dist.toFixed(1)} km`;
};

// ── Normalize slot coordinates across backend & mock ─────
export const getSlotCoords = (slot) => {
  if (!slot) return null;
  if (Array.isArray(slot.coordinates) && slot.coordinates.length === 2) {
    return slot.coordinates;
  }
  if (slot.location?.coordinates?.length === 2) {
    return slot.location.coordinates;
  }
  return null;
};

const enrichSlot = (s) => {
  const hour = new Date().getHours();
  const base = s.pricePerHour || s.basePrice || 50;
  const coords = getSlotCoords(s);
  return {
    ...s,
    basePrice: base,
    pricePerHour: base,
    coordinates: coords,
    parkingType: s.parkingType || 'COVERED',
    isActive: s.isActive !== false,
    blockedDates: s.blockedDates || [],
    smartPrice: calculateSmartPrice(base, hour, s.bookingCount || 0),
    pricingInfo: getPricingLabel(hour),
  };
};

// ── Local Notification Helper ────────────────────────────
const pushLocalNotification = (userId, title, message, type = 'SYSTEM', link = '/dashboard') => {
  if (!userId) return;
  const notifs = getLS(STORAGE_KEYS.NOTIFICATIONS);
  notifs.unshift({
    _id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    userId,
    title,
    message,
    type,
    read: false,
    link,
    createdAt: new Date().toISOString(),
  });
  setLS(STORAGE_KEYS.NOTIFICATIONS, notifs);
};

// ── Slot Lock Engine ─────────────────────────────────────
const LOCK_DURATION_MS = 5 * 60 * 1000;

const expireOldLocks = () => {
  const slots = getLS(STORAGE_KEYS.SLOTS);
  let changed = false;
  slots.forEach((s) => {
    if (s.locked && s.lockExpiry && Date.now() > s.lockExpiry) {
      s.locked = false;
      s.lockExpiry = null;
      s.lockedBy = null;
      changed = true;
    }
  });
  if (changed) setLS(STORAGE_KEYS.SLOTS, slots);
};

const lockSlotLocal = (slotId) => {
  const slots = getLS(STORAGE_KEYS.SLOTS);
  const slot = slots.find((s) => s._id === slotId);
  if (!slot) throw new Error('Parking space not found');
  const currentUser = getCurrentUser();
  if (slot.locked && slot.lockExpiry && Date.now() < slot.lockExpiry && slot.lockedBy !== currentUser?._id) {
    throw new Error('This space is temporarily held by another driver. Please try again in a few minutes.');
  }
  slot.locked = true;
  slot.lockExpiry = Date.now() + LOCK_DURATION_MS;
  slot.lockedBy = currentUser?._id || 'unknown';
  setLS(STORAGE_KEYS.SLOTS, slots);
  return enrichSlot(slot);
};

const unlockSlotLocal = (slotId) => {
  const slots = getLS(STORAGE_KEYS.SLOTS);
  const slot = slots.find((s) => s._id === slotId);
  if (slot) {
    slot.locked = false;
    slot.lockExpiry = null;
    slot.lockedBy = null;
    setLS(STORAGE_KEYS.SLOTS, slots);
  }
  return slot ? enrichSlot(slot) : null;
};

// ── Mock API Router ──────────────────────────────────────
const mockHandlers = {
  // AUTH
  'POST /auth/login': async ({ email, password }) => {
    await delay();
    const users = getLS(STORAGE_KEYS.USERS);
    const user = users.find((u) => u.email.toLowerCase() === email.toLowerCase() && u.password === password);
    if (!user) throw new Error('Invalid email or password');
    if (user.active === false) throw new Error('Your account is suspended. Please contact support.');
    const { password: _, ...safeUser } = user;
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(safeUser));
    localStorage.setItem(STORAGE_KEYS.TOKEN, `mock_token_${user._id}`);
    return { user: safeUser, token: `mock_token_${user._id}` };
  },

  'POST /auth/register': async ({ name, email, password, phone, role }) => {
    await delay();
    const users = getLS(STORAGE_KEYS.USERS);
    if (users.find((u) => u.email.toLowerCase() === email.toLowerCase())) {
      throw new Error('An account with this email already exists');
    }
    const normalizedRole = role === 'OWNER' ? 'OWNER' : 'DRIVER';
    const newUser = {
      _id: `user_${Date.now()}`,
      name,
      email,
      password,
      phone: phone || '',
      role: normalizedRole,
      active: true,
      vehicleNumber: '',
      vehicleType: '',
      favoriteSlots: [],
      notificationsEnabled: true,
      createdAt: new Date().toISOString(),
    };
    users.push(newUser);
    setLS(STORAGE_KEYS.USERS, users);
    const { password: _, ...safeUser } = newUser;
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(safeUser));
    localStorage.setItem(STORAGE_KEYS.TOKEN, `mock_token_${newUser._id}`);
    return { user: safeUser, token: `mock_token_${newUser._id}` };
  },

  // USER PROFILE & FAVORITES
  'GET /users/me': async () => {
    await delay(100);
    const current = getCurrentUser();
    if (!current) throw new Error('Not authenticated');
    const users = getLS(STORAGE_KEYS.USERS);
    const found = users.find((u) => u._id === current._id) || current;
    const { password: _, ...safeUser } = found;
    return safeUser;
  },

  'PUT /users/me': async (body) => {
    await delay();
    const current = getCurrentUser();
    if (!current) throw new Error('Not authenticated');
    const users = getLS(STORAGE_KEYS.USERS);
    const idx = users.findIndex((u) => u._id === current._id);
    if (idx === -1) throw new Error('User not found');
    const updated = {
      ...users[idx],
      ...(body.name !== undefined && { name: body.name }),
      ...(body.phone !== undefined && { phone: body.phone }),
      ...(body.vehicleNumber !== undefined && { vehicleNumber: body.vehicleNumber }),
      ...(body.vehicleType !== undefined && { vehicleType: body.vehicleType }),
      ...(body.notificationsEnabled !== undefined && { notificationsEnabled: body.notificationsEnabled }),
    };
    users[idx] = updated;
    setLS(STORAGE_KEYS.USERS, users);
    const { password: _, ...safeUser } = updated;
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(safeUser));
    return safeUser;
  },

  'PUT /users/me/password': async ({ currentPassword, newPassword }) => {
    await delay();
    const current = getCurrentUser();
    if (!current) throw new Error('Not authenticated');
    const users = getLS(STORAGE_KEYS.USERS);
    const idx = users.findIndex((u) => u._id === current._id);
    if (idx === -1) throw new Error('User not found');
    if (users[idx].password !== currentPassword) throw new Error('Current password is incorrect');
    if (!newPassword || newPassword.length < 6) throw new Error('New password must be at least 6 characters');
    users[idx].password = newPassword;
    setLS(STORAGE_KEYS.USERS, users);
    return { msg: 'Password updated successfully' };
  },

  'POST /users/me/favorites/:slotId': async ({ slotId }) => {
    await delay(100);
    const current = getCurrentUser();
    if (!current) throw new Error('Not authenticated');
    const users = getLS(STORAGE_KEYS.USERS);
    const idx = users.findIndex((u) => u._id === current._id);
    if (idx === -1) throw new Error('User not found');
    const favs = new Set(users[idx].favoriteSlots || []);
    if (favs.has(slotId)) favs.delete(slotId);
    else favs.add(slotId);
    users[idx].favoriteSlots = [...favs];
    setLS(STORAGE_KEYS.USERS, users);
    const { password: _, ...safeUser } = users[idx];
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(safeUser));
    return safeUser;
  },

  // SLOTS
  'GET /slots': async () => {
    await delay(200);
    expireOldLocks();
    return getLS(STORAGE_KEYS.SLOTS).map(enrichSlot);
  },

  'GET /slots/owner': async () => {
    await delay(200);
    expireOldLocks();
    const user = getCurrentUser();
    if (!user) return [];
    return getLS(STORAGE_KEYS.SLOTS)
      .filter((s) => (typeof s.owner === 'string' ? s.owner === user._id : s.owner?._id === user._id))
      .map(enrichSlot);
  },

  'GET /slots/smart-price': async () => {
    await delay(100);
    const hour = new Date().getHours();
    const bookings = getLS(STORAGE_KEYS.BOOKINGS).length;
    const suggestedPrice = calculateSmartPrice(60, hour, bookings);
    return {
      suggestedPrice,
      demandLevel: hour >= 17 && hour <= 21 ? 'PEAK' : hour >= 8 && hour <= 10 ? 'HIGH' : 'NORMAL',
    };
  },

  'GET /slots/:id': async ({ id }) => {
    await delay(150);
    expireOldLocks();
    const slot = getLS(STORAGE_KEYS.SLOTS).find((s) => s._id === id);
    if (!slot) throw new Error('Parking space not found');
    return enrichSlot(slot);
  },

  'POST /slots': async (body) => {
    await delay();
    const user = getCurrentUser();
    if (!user || !['OWNER', 'ADMIN'].includes(user.role)) throw new Error('Unauthorized');
    const coords = body.location?.coordinates || body.coordinates || [77.5946, 12.9716];
    const totalSpots = parseInt(body.totalSpots, 10) || 10;
    const price = parseFloat(body.pricePerHour) || 50;
    const newSlot = {
      _id: `slot_${Date.now()}`,
      name: body.name,
      description: body.description || '',
      address: body.address,
      parkingType: body.parkingType || 'COVERED',
      pricePerHour: price,
      basePrice: price,
      availability: body.availability || { startTime: body.startTime || '06:00', endTime: body.endTime || '23:00' },
      coordinates: coords,
      location: { type: 'Point', coordinates: coords },
      owner: user._id,
      ownerDetails: { _id: user._id, name: user.name, email: user.email, phone: user.phone },
      images: [],
      totalSpots,
      availableSpots: totalSpots,
      amenities: body.amenities || [],
      blockedDates: [],
      rating: 0,
      reviewCount: 0,
      bookingCount: 0,
      locked: false,
      lockExpiry: null,
      isActive: true,
      isAvailable: true,
      createdAt: new Date().toISOString(),
    };
    const slots = getLS(STORAGE_KEYS.SLOTS);
    slots.unshift(newSlot);
    setLS(STORAGE_KEYS.SLOTS, slots);
    return enrichSlot(newSlot);
  },

  'PUT /slots/:id': async ({ id, ...updates }) => {
    await delay();
    const slots = getLS(STORAGE_KEYS.SLOTS);
    const idx = slots.findIndex((s) => s._id === id);
    if (idx === -1) throw new Error('Parking space not found');
    const prev = slots[idx];
    const nextTotal = updates.totalSpots !== undefined ? parseInt(updates.totalSpots, 10) : prev.totalSpots;
    const diff = nextTotal - (prev.totalSpots || 0);
    const nextAvail = updates.availableSpots !== undefined
      ? Math.max(0, Math.min(nextTotal, parseInt(updates.availableSpots, 10)))
      : Math.max(0, Math.min(nextTotal, (prev.availableSpots || 0) + diff));

    const nextCoords = updates.location?.coordinates || updates.coordinates || prev.coordinates;
    slots[idx] = {
      ...prev,
      ...updates,
      basePrice: updates.pricePerHour !== undefined ? parseFloat(updates.pricePerHour) : prev.pricePerHour,
      pricePerHour: updates.pricePerHour !== undefined ? parseFloat(updates.pricePerHour) : prev.pricePerHour,
      totalSpots: nextTotal,
      availableSpots: nextAvail,
      coordinates: nextCoords,
      location: { type: 'Point', coordinates: nextCoords },
    };
    setLS(STORAGE_KEYS.SLOTS, slots);
    return enrichSlot(slots[idx]);
  },

  'POST /slots/:id/block': async ({ id, startDate, endDate, reason }) => {
    await delay();
    const slots = getLS(STORAGE_KEYS.SLOTS);
    const idx = slots.findIndex((s) => s._id === id);
    if (idx === -1) throw new Error('Parking space not found');
    const period = { id: `blk_${Date.now()}`, startDate, endDate, reason: reason || 'Owner blocked' };
    slots[idx].blockedDates = [...(slots[idx].blockedDates || []), period];
    setLS(STORAGE_KEYS.SLOTS, slots);
    return enrichSlot(slots[idx]);
  },

  'DELETE /slots/:id/block/:blockId': async ({ id, blockId }) => {
    await delay();
    const slots = getLS(STORAGE_KEYS.SLOTS);
    const idx = slots.findIndex((s) => s._id === id);
    if (idx === -1) throw new Error('Parking space not found');
    slots[idx].blockedDates = (slots[idx].blockedDates || []).filter((b) => b.id !== blockId);
    setLS(STORAGE_KEYS.SLOTS, slots);
    return enrichSlot(slots[idx]);
  },

  'DELETE /slots/:id': async ({ id }) => {
    await delay();
    const slots = getLS(STORAGE_KEYS.SLOTS);
    setLS(STORAGE_KEYS.SLOTS, slots.filter((s) => s._id !== id));
    return { msg: 'Slot deleted' };
  },

  'POST /slots/:id/lock': async ({ id }) => {
    await delay(100);
    return lockSlotLocal(id);
  },

  'POST /slots/:id/unlock': async ({ id }) => {
    await delay(50);
    return unlockSlotLocal(id);
  },

  // BOOKINGS
  'POST /bookings': async (body) => {
    await delay(300);
    const user = getCurrentUser();
    if (!user) throw new Error('Not authenticated');
    const slotId = body.slotId || body.slot;
    const slots = getLS(STORAGE_KEYS.SLOTS);
    const slot = slots.find((s) => s._id === slotId);
    if (!slot) throw new Error('Parking space not found');
    if (slot.isActive === false) throw new Error('This parking location is currently paused');
    if (slot.availableSpots <= 0) throw new Error('No spots available');

    const start = new Date(body.startTime || Date.now());
    const hours = Math.max(1, parseInt(body.hours, 10) || Math.round((new Date(body.endTime) - start) / 3600000) || 1);
    const end = body.endTime ? new Date(body.endTime) : new Date(start.getTime() + hours * 3600000);

    // Check owner-blocked dates
    if (slot.blockedDates?.length) {
      const sDate = start.toISOString().slice(0, 10);
      const eDate = end.toISOString().slice(0, 10);
      const conflict = slot.blockedDates.find((b) => eDate >= b.startDate.slice(0, 10) && sDate <= b.endDate.slice(0, 10));
      if (conflict) {
        throw new Error(`This parking space is unavailable during those dates (${conflict.reason || 'Blocked by owner'})`);
      }
    }

    const smartPrice = calculateSmartPrice(slot.pricePerHour || slot.basePrice, start.getHours(), slot.bookingCount);
    const totalAmount = body.totalAmount || smartPrice * hours;
    const bookings = getLS(STORAGE_KEYS.BOOKINGS);
    const invoiceNum = `INV-${new Date().getFullYear()}-${String(bookings.length + 1).padStart(4, '0')}`;
    const ownerId = typeof slot.owner === 'string' ? slot.owner : slot.owner?._id;

    const newBooking = {
      _id: `booking_${Date.now()}`,
      slotId: slot._id,
      slot: {
        _id: slot._id,
        name: slot.name,
        address: slot.address,
        pricePerHour: slot.pricePerHour,
        parkingType: slot.parkingType || 'COVERED',
        owner: ownerId,
      },
      driver: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        vehicleNumber: body.vehicleNumber || user.vehicleNumber,
      },
      driverId: user._id,
      startTime: start.toISOString(),
      endTime: end.toISOString(),
      hours,
      totalAmount,
      vehicleNumber: body.vehicleNumber || user.vehicleNumber || '',
      paymentMethod: body.paymentMethod || 'CARD',
      notes: body.notes || '',
      status: 'PENDING',
      invoiceNumber: invoiceNum,
      createdAt: new Date().toISOString(),
    };

    bookings.unshift(newBooking);
    setLS(STORAGE_KEYS.BOOKINGS, bookings);

    slot.bookingCount = (slot.bookingCount || 0) + 1;
    if (slot.availableSpots > 0) slot.availableSpots--;
    slot.locked = false;
    slot.lockExpiry = null;
    slot.lockedBy = null;
    setLS(STORAGE_KEYS.SLOTS, slots);

    pushLocalNotification(user._id, 'Reservation Placed', `Booking ${invoiceNum} at ${slot.name} is pending owner confirmation.`, 'BOOKING', '/my-bookings');
    pushLocalNotification(ownerId, 'New Booking Request', `${user.name} requested ${hours}h at ${slot.name} (${invoiceNum}).`, 'BOOKING', '/dashboard');

    return newBooking;
  },

  'GET /bookings/my-bookings': async () => {
    await delay(150);
    const user = getCurrentUser();
    if (!user) return [];
    return getLS(STORAGE_KEYS.BOOKINGS).filter((b) => b.driverId === user._id || b.driver?._id === user._id);
  },

  'GET /bookings/owner-bookings': async () => {
    await delay(150);
    const user = getCurrentUser();
    if (!user || !['OWNER', 'ADMIN'].includes(user.role)) return [];
    const ownerSlotIds = new Set(
      getLS(STORAGE_KEYS.SLOTS)
        .filter((s) => (typeof s.owner === 'string' ? s.owner === user._id : s.owner?._id === user._id))
        .map((s) => s._id)
    );
    return getLS(STORAGE_KEYS.BOOKINGS).filter((b) => ownerSlotIds.has(b.slotId || b.slot?._id));
  },

  'GET /bookings/slot/:slotId': async ({ slotId }) => {
    await delay(100);
    return getLS(STORAGE_KEYS.BOOKINGS).filter((b) => (b.slotId || b.slot?._id) === slotId);
  },

  'PUT /bookings/:id': async ({ id, ...body }) => {
    await delay();
    const bookings = getLS(STORAGE_KEYS.BOOKINGS);
    const idx = bookings.findIndex((b) => b._id === id);
    if (idx === -1) throw new Error('Booking not found');
    const prevStatus = bookings[idx].status;
    Object.assign(bookings[idx], body);
    setLS(STORAGE_KEYS.BOOKINGS, bookings);

    const nextStatus = bookings[idx].status;
    if (['PENDING', 'CONFIRMED'].includes(prevStatus) && ['REJECTED', 'CANCELLED'].includes(nextStatus)) {
      const slots = getLS(STORAGE_KEYS.SLOTS);
      const slot = slots.find((s) => s._id === (bookings[idx].slotId || bookings[idx].slot?._id));
      if (slot && slot.availableSpots < slot.totalSpots) {
        slot.availableSpots++;
        setLS(STORAGE_KEYS.SLOTS, slots);
      }
    }

    const driverId = bookings[idx].driverId || bookings[idx].driver?._id;
    pushLocalNotification(
      driverId,
      `Booking ${nextStatus}`,
      `Your reservation ${bookings[idx].invoiceNumber} at ${bookings[idx].slot?.name || 'parking lot'} is now ${nextStatus}.`,
      'BOOKING',
      '/my-bookings'
    );
    return bookings[idx];
  },

  'PUT /bookings/:id/cancel': async ({ id }) => {
    await delay();
    const bookings = getLS(STORAGE_KEYS.BOOKINGS);
    const booking = bookings.find((b) => b._id === id);
    if (!booking) throw new Error('Booking not found');
    const prevStatus = booking.status;
    booking.status = 'CANCELLED';
    setLS(STORAGE_KEYS.BOOKINGS, bookings);

    if (['PENDING', 'CONFIRMED'].includes(prevStatus)) {
      const slots = getLS(STORAGE_KEYS.SLOTS);
      const slot = slots.find((s) => s._id === (booking.slotId || booking.slot?._id));
      if (slot && slot.availableSpots < slot.totalSpots) {
        slot.availableSpots++;
        setLS(STORAGE_KEYS.SLOTS, slots);
      }
      const ownerId = typeof slot?.owner === 'string' ? slot.owner : slot?.owner?._id;
      pushLocalNotification(ownerId, 'Reservation Cancelled', `Booking ${booking.invoiceNumber} at ${booking.slot?.name} was cancelled by the driver.`, 'ALERT', '/dashboard');
    }
    return booking;
  },

  'GET /bookings/:id/qr': async ({ id }) => {
    await delay(80);
    return { qr: `PARKSPHERE_PASS:${id}`, qrCode: `PARKSPHERE_PASS:${id}` };
  },

  // REVIEWS
  'GET /reviews/slot/:slotId': async ({ slotId }) => {
    await delay(120);
    return getLS(STORAGE_KEYS.REVIEWS).filter((r) => r.slotId === slotId);
  },

  'POST /reviews/slot/:slotId': async ({ slotId, rating, comment }) => {
    return mockHandlers['POST /reviews']({ slotId, rating, comment });
  },

  'POST /reviews': async (body) => {
    await delay();
    const user = getCurrentUser();
    if (!user) throw new Error('Not authenticated');
    const newReview = {
      _id: `rev_${Date.now()}`,
      slotId: body.slotId,
      userId: user._id,
      user: { id: user._id, name: user.name },
      rating: Number(body.rating),
      comment: body.comment,
      createdAt: new Date().toISOString(),
    };
    const reviews = getLS(STORAGE_KEYS.REVIEWS);
    reviews.unshift(newReview);
    setLS(STORAGE_KEYS.REVIEWS, reviews);

    const slots = getLS(STORAGE_KEYS.SLOTS);
    const slot = slots.find((s) => s._id === body.slotId);
    if (slot) {
      const slotReviews = reviews.filter((r) => r.slotId === body.slotId);
      slot.rating = Math.round((slotReviews.reduce((a, r) => a + r.rating, 0) / slotReviews.length) * 10) / 10;
      slot.reviewCount = slotReviews.length;
      setLS(STORAGE_KEYS.SLOTS, slots);
    }
    return newReview;
  },

  // NOTIFICATIONS
  'GET /notifications': async () => {
    await delay(100);
    const user = getCurrentUser();
    if (!user) return [];
    return getLS(STORAGE_KEYS.NOTIFICATIONS).filter((n) => n.userId === user._id);
  },

  'PUT /notifications/:id/read': async ({ id }) => {
    await delay(50);
    const notifs = getLS(STORAGE_KEYS.NOTIFICATIONS);
    const n = notifs.find((item) => item._id === id);
    if (n) n.read = true;
    setLS(STORAGE_KEYS.NOTIFICATIONS, notifs);
    return n;
  },

  'PUT /notifications/read-all': async () => {
    await delay(50);
    const user = getCurrentUser();
    if (!user) return { msg: 'ok' };
    const notifs = getLS(STORAGE_KEYS.NOTIFICATIONS).map((n) => (n.userId === user._id ? { ...n, read: true } : n));
    setLS(STORAGE_KEYS.NOTIFICATIONS, notifs);
    return { msg: 'All marked as read' };
  },

  // CHAT
  'GET /chat/conversations': async () => {
    await delay(120);
    const user = getCurrentUser();
    if (!user) return [];
    const messages = getLS(STORAGE_KEYS.MESSAGES);
    const users = getLS(STORAGE_KEYS.USERS);

    const peers = new Set();
    messages.forEach((m) => {
      const s = m.sender || m.senderId;
      const r = m.receiver || m.receiverId;
      if (s === user._id && r) peers.add(r);
      if (r === user._id && s) peers.add(s);
    });

    return [...peers].map((peerId) => {
      const peer = users.find((u) => u._id === peerId) || { _id: peerId, name: 'ParkSphere User', role: 'USER' };
      const conv = messages
        .filter((m) => {
          const s = m.sender || m.senderId;
          const r = m.receiver || m.receiverId;
          return (s === user._id && r === peerId) || (s === peerId && r === user._id);
        })
        .sort((a, b) => new Date(b.createdAt || b.timestamp) - new Date(a.createdAt || a.timestamp));
      const latest = conv[0];
      return {
        _id: peerId,
        userId: peerId,
        userName: peer.name,
        userRole: peer.role,
        lastMessage: latest?.content || latest?.message || '',
        lastMessageAt: latest?.createdAt || latest?.timestamp,
        unreadCount: conv.filter((m) => !m.read && (m.receiver || m.receiverId) === user._id).length,
      };
    });
  },

  'GET /chat/messages/:receiverId': async ({ receiverId }) => {
    await delay(100);
    const user = getCurrentUser();
    if (!user) return [];
    const messages = getLS(STORAGE_KEYS.MESSAGES);
    let updated = false;
    const conv = messages
      .filter((m) => {
        const s = m.sender || m.senderId;
        const r = m.receiver || m.receiverId;
        return (s === user._id && r === receiverId) || (s === receiverId && r === user._id);
      })
      .map((m) => {
        const r = m.receiver || m.receiverId;
        if (r === user._id && !m.read) {
          m.read = true;
          updated = true;
        }
        return {
          ...m,
          sender: m.sender || m.senderId,
          receiver: m.receiver || m.receiverId,
          content: m.content || m.message,
          createdAt: m.createdAt || m.timestamp,
        };
      })
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    if (updated) setLS(STORAGE_KEYS.MESSAGES, messages);
    return conv;
  },

  'POST /chat/message': async (body) => {
    await delay(100);
    const user = getCurrentUser();
    if (!user) throw new Error('Not authenticated');
    const newMsg = {
      _id: `msg_${Date.now()}`,
      sender: user._id,
      receiver: body.receiverId,
      content: body.message || body.content,
      createdAt: new Date().toISOString(),
      read: false,
    };
    const messages = getLS(STORAGE_KEYS.MESSAGES);
    messages.push(newMsg);
    setLS(STORAGE_KEYS.MESSAGES, messages);
    return newMsg;
  },

  // ADMIN
  'GET /users': async () => {
    await delay(150);
    return getLS(STORAGE_KEYS.USERS).map(({ password: _, ...u }) => u);
  },

  'PUT /users/:id/status': async ({ id }) => {
    await delay();
    const users = getLS(STORAGE_KEYS.USERS);
    const idx = users.findIndex((u) => u._id === id);
    if (idx === -1) throw new Error('User not found');
    if (users[idx].role === 'ADMIN') throw new Error('Cannot suspend an administrator account');
    users[idx].active = users[idx].active === false;
    setLS(STORAGE_KEYS.USERS, users);
    const { password: _, ...safe } = users[idx];
    return safe;
  },

  'DELETE /users/:id': async ({ id }) => {
    await delay();
    setLS(STORAGE_KEYS.USERS, getLS(STORAGE_KEYS.USERS).filter((u) => u._id !== id));
    return { msg: 'User deleted' };
  },

  'DELETE /admin/users/:id': async ({ id }) => {
    return mockHandlers['DELETE /users/:id']({ id });
  },

  'DELETE /admin/slots/:id': async ({ id }) => {
    return mockHandlers['DELETE /slots/:id']({ id });
  },

  'GET /admin/overview': async () => {
    await delay(150);
    const users = getLS(STORAGE_KEYS.USERS);
    const slots = getLS(STORAGE_KEYS.SLOTS);
    const bookings = getLS(STORAGE_KEYS.BOOKINGS);
    const totalRevenue = bookings
      .filter((b) => b.status === 'CONFIRMED' || b.status === 'COMPLETED')
      .reduce((sum, b) => sum + (b.totalAmount || 0), 0);
    return {
      totalUsers: users.length,
      totalOwners: users.filter((u) => u.role === 'OWNER').length,
      totalDrivers: users.filter((u) => u.role === 'DRIVER').length,
      totalSpaces: slots.length,
      activeSpaces: slots.filter((s) => s.isActive !== false).length,
      totalBookings: bookings.length,
      totalRevenue,
    };
  },

  'GET /admin/bookings': async () => {
    await delay(150);
    return getLS(STORAGE_KEYS.BOOKINGS);
  },
};

const dispatchMock = async (method, path, data) => {
  const routes = Object.keys(mockHandlers);
  for (const route of routes) {
    const [routeMethod, routePath] = route.split(' ');
    if (routeMethod !== method.toUpperCase()) continue;

    const paramNames = [];
    const regexStr = routePath.replace(/:([^/]+)/g, (_, name) => {
      paramNames.push(name);
      return '([^/]+)';
    });
    const regex = new RegExp(`^${regexStr}$`);
    const match = path.match(regex);
    if (!match) continue;

    const params = {};
    paramNames.forEach((name, i) => {
      params[name] = match[i + 1];
    });

    try {
      const result = await mockHandlers[route](method === 'GET' ? params : { ...params, ...data }, data);
      return { data: result };
    } catch (err) {
      throw { response: { data: { msg: err.message }, status: 400 } };
    }
  }
  throw { response: { data: { msg: `Route not found: ${method} ${path}` }, status: 404 } };
};

// Helper: fall back cleanly to local storage only if backend is unreachable (network error)
const requestWithFallback = async (method, path, data) => {
  if (!USE_BACKEND) return dispatchMock(method, path, data);
  try {
    const res =
      method === 'GET'
        ? await axiosInstance.get(path)
        : method === 'POST'
          ? await axiosInstance.post(path, data)
          : method === 'PUT'
            ? await axiosInstance.put(path, data)
            : await axiosInstance.delete(path);

    if (method === 'GET' && (path === '/slots' || path === '/slots/owner' || path.match(/^\/slots\/[^/]+$/))) {
      if (Array.isArray(res.data)) {
        res.data = res.data.map(enrichSlot);
      } else if (res.data && res.data._id) {
        res.data = enrichSlot(res.data);
      }
    }
    return res;
  } catch (err) {
    if (!err.response && (err.code === 'ERR_NETWORK' || err.code === 'ECONNABORTED')) {
      return dispatchMock(method, path, data);
    }
    throw err;
  }
};

const api = {
  get: (path) => requestWithFallback('GET', path, null),
  post: (path, data) => requestWithFallback('POST', path, data),
  put: (path, data) => requestWithFallback('PUT', path, data),
  delete: (path) => requestWithFallback('DELETE', path, null),
};

export { expireOldLocks };
export default api;
