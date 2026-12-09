-- ParkSphere PostgreSQL Relational Schema Reference

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(180) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    phone VARCHAR(40),
    role VARCHAR(20) NOT NULL DEFAULT 'DRIVER',
    active BOOLEAN NOT NULL DEFAULT TRUE,
    vehicle_number VARCHAR(40),
    vehicle_type VARCHAR(60),
    notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

CREATE TABLE IF NOT EXISTS parking_slots (
    id UUID PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(160) NOT NULL,
    description TEXT,
    address VARCHAR(300) NOT NULL,
    parking_type VARCHAR(30) NOT NULL DEFAULT 'COVERED',
    price_per_hour NUMERIC(10, 2) NOT NULL CHECK (price_per_hour >= 0),
    total_spots INTEGER NOT NULL DEFAULT 1 CHECK (total_spots >= 1),
    available_spots INTEGER NOT NULL DEFAULT 1 CHECK (available_spots >= 0),
    open_time VARCHAR(10),
    close_time VARCHAR(10),
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    locked BOOLEAN NOT NULL DEFAULT FALSE,
    lock_expiry BIGINT,
    locked_by UUID,
    rating NUMERIC(3, 2) NOT NULL DEFAULT 0.00,
    review_count INTEGER NOT NULL DEFAULT 0,
    booking_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_parking_slots_owner ON parking_slots(owner_id);
CREATE INDEX IF NOT EXISTS idx_parking_slots_active ON parking_slots(is_active);
CREATE INDEX IF NOT EXISTS idx_parking_slots_type ON parking_slots(parking_type);

CREATE TABLE IF NOT EXISTS parking_slot_amenities (
    slot_id UUID NOT NULL REFERENCES parking_slots(id) ON DELETE CASCADE,
    amenity VARCHAR(80) NOT NULL
);

CREATE TABLE IF NOT EXISTS parking_slot_images (
    slot_id UUID NOT NULL REFERENCES parking_slots(id) ON DELETE CASCADE,
    image_url TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS blocked_periods (
    id UUID PRIMARY KEY,
    slot_id UUID NOT NULL REFERENCES parking_slots(id) ON DELETE CASCADE,
    start_date VARCHAR(32) NOT NULL,
    end_date VARCHAR(32) NOT NULL,
    reason VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_blocked_periods_slot ON blocked_periods(slot_id);

CREATE TABLE IF NOT EXISTS bookings (
    id UUID PRIMARY KEY,
    slot_id UUID NOT NULL REFERENCES parking_slots(id) ON DELETE CASCADE,
    driver_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    hours INTEGER NOT NULL DEFAULT 1 CHECK (hours >= 1),
    total_amount NUMERIC(10, 2) NOT NULL CHECK (total_amount >= 0),
    invoice_number VARCHAR(40) UNIQUE,
    vehicle_number VARCHAR(40),
    payment_method VARCHAR(30),
    notes TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_booking_interval CHECK (end_time > start_time)
);

CREATE INDEX IF NOT EXISTS idx_bookings_driver ON bookings(driver_id, created_at);
CREATE INDEX IF NOT EXISTS idx_bookings_slot_window ON bookings(slot_id, status, start_time, end_time);

CREATE TABLE IF NOT EXISTS favourites (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    slot_id UUID NOT NULL REFERENCES parking_slots(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_favourites_user_slot UNIQUE (user_id, slot_id)
);

CREATE INDEX IF NOT EXISTS idx_favourites_user ON favourites(user_id);

CREATE TABLE IF NOT EXISTS reviews (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    slot_id UUID NOT NULL REFERENCES parking_slots(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reviews_slot_created ON reviews(slot_id, created_at);

CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(160) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(30) NOT NULL DEFAULT 'SYSTEM',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    link VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON notifications(user_id, created_at);

CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY,
    sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    receiver_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    slot_id UUID REFERENCES parking_slots(id) ON DELETE SET NULL,
    content TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_participants ON messages(sender_id, receiver_id, created_at);
