# ParkSphere – Smart Parking Management Platform

ParkSphere is a full-stack smart parking discovery, reservation, and facility management platform built with **Spring Boot 4 (Java 21)**, **PostgreSQL**, and **React + Vite**.

## Architecture & Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 19, Vite 7, React Router 7, Recharts, Leaflet, Lucide Icons | Role-based workspaces, interactive maps, availability calendars, QR passes, analytics |
| **Backend API** | Spring Boot 4.0.5 (Java 21), Spring Security, JJWT | Stateless JWT authentication, RESTful endpoints, server-side pricing & validation |
| **Persistence** | PostgreSQL 14+, Spring Data JPA, Hibernate ORM | Normalized relational schema (`users`, `parking_slots`, `bookings`, `favourites`, `reviews`, `notifications`, `messages`, `blocked_periods`) |
| **Containerization** | Docker, Docker Compose | Local and production PostgreSQL + backend orchestration |

## Project Structure

- `client/` – React frontend application (Driver, Owner, and Admin workspaces, Leaflet maps, QR passes, invoices)
- `backend/` – Spring Boot REST API, JPA entities, PostgreSQL schema, security, and integration tests
- `docker-compose.yml` – Multi-container setup for PostgreSQL 16 and the Spring Boot API

## Key Features

### Driver Workspace
- **Discovery & Interactive Map**: Split-list and full-screen Leaflet map view with live price markers and current-location distance calculation.
- **Advanced Filtering**: Filter by location/keyword, price range, real-time spot availability, parking type (`Covered`, `Open Air`, `Multi-Level`, `Underground`, `EV Hub`, `Valet`), distance radius, and amenities.
- **Availability Calendar & Checkout**: Inspect hourly availability and owner-blocked dates, hold a slot for 5 minutes during checkout, and complete reservations via Card, UPI, or Wallet.
- **Passes, Invoices & Favourites**: Generate contactless QR entry passes, print GST-ready tax invoices, save favourite locations, cancel bookings, and manage vehicle/profile settings.

### Parking Owner Console
- **Facility Management**: Add and edit parking locations with an interactive map coordinate picker, hourly rates, dynamic pricing suggestions, operating hours, pause/activate toggles, and date blocking.
- **Reservation Operations**: Review customer booking details, approve or reject pending requests, and track current vs. upcoming reservations.
- **Analytics & Revenue**: Recharts visualizations for daily bookings, monthly revenue, bay utilization, and top-performing spaces, plus a transaction ledger with CSV export.

### Platform Administration
- **Centralized Oversight**: Platform KPIs (total users, parking owners, spaces, bookings, and gross revenue), user status moderation (suspend/reactivate), listing moderation, and full booking/invoice access.

## Concurrency & Booking Integrity

Reservations are protected at the database level inside `@Transactional` service boundaries:
- **Pessimistic Row Locking**: `SELECT ... FOR UPDATE` (`LockModeType.PESSIMISTIC_WRITE`) serializes concurrent booking attempts on the same parking facility.
- **Time-Interval Overlap Validation**: Prevents overlapping `PENDING` / `CONFIRMED` reservations beyond a facility's `total_spots` (`start_time < requested_end AND end_time > requested_start`).
- **Server-Side Pricing**: Reservation duration and totals (`BigDecimal`) are computed server-side from the facility's hourly rate and demand tier.

## Core API Overview

| Domain | Endpoints |
| :--- | :--- |
| **Authentication** | `POST /api/auth/register`, `POST /api/auth/login` |
| **User Profile & Favourites** | `GET/PUT /api/users/me`, `PUT /api/users/me/password`, `POST /api/users/me/favorites/{slotId}` |
| **Parking Spaces** | `GET/POST /api/slots`, `GET /api/slots/owner`, `GET/PUT/DELETE /api/slots/{id}`, `POST/DELETE /api/slots/{id}/block`, `POST /api/slots/{id}/lock`, `POST /api/slots/{id}/unlock` |
| **Bookings & QR Pass** | `POST /api/bookings`, `GET /api/bookings/my-bookings`, `GET /api/bookings/owner-bookings`, `GET /api/bookings/slot/{slotId}`, `PUT /api/bookings/{id}`, `PUT /api/bookings/{id}/cancel`, `GET /api/bookings/{id}/qr` |
| **Reviews & Messaging** | `GET/POST /api/reviews/slot/{slotId}`, `GET /api/chat/conversations`, `GET /api/chat/messages/{userId}`, `POST /api/chat/message` |
| **Notifications & Admin** | `GET /api/notifications`, `PUT /api/notifications/{id}/read`, `PUT /api/notifications/read-all`, `GET /api/admin/overview`, `GET /api/admin/bookings`, `GET /api/users`, `PUT /api/users/{id}/status` |

## Prerequisites

- **Java 21+** and **Maven 3.9+**
- **PostgreSQL 14+** (or Docker + Docker Compose)
- **Node.js 20+** and **npm**

## Environment Configuration

Configure PostgreSQL and JWT settings through environment variables (never commit `.env` files or secrets):

```bash
export DB_URL=jdbc:postgresql://localhost:5432/parksmart
export DB_USERNAME=postgres
export DB_PASSWORD=your_password
export JWT_SECRET=your_256_bit_jwt_secret
```

See [backend/.env.example](backend/.env.example) for a full template.

## Local Setup

### 1. Create PostgreSQL Databases
```bash
createdb parksmart
createdb parksmart_test
```

### 2. Run Spring Boot Backend
```bash
cd backend
DB_URL=jdbc:postgresql://localhost:5432/parksmart \
DB_USERNAME=postgres \
DB_PASSWORD=your_password \
mvn spring-boot:run
```
Hibernate initializes/updates the schema automatically, and [schema.sql](backend/src/main/resources/db/schema.sql) documents the full PostgreSQL DDL.

### 3. Run React Frontend
```bash
cd client
npm install
npm run dev
```

## Docker Compose Setup

```bash
DB_PASSWORD=postgres JWT_SECRET=your_256_bit_secret docker-compose up --build
```

## Testing & Verification

Run backend unit, JPA, HTTP integration, and multi-threaded concurrency tests:

```bash
cd backend
mvn test
```

Build the React frontend for production:

```bash
cd client
npm run build
```
