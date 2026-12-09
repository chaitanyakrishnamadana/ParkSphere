# ParkSphere – Smart Parking Management Platform

ParkSphere is a full-stack smart parking discovery, reservation, and facility management platform built with **Spring Boot 4 (Java 21)**, **PostgreSQL**, and **React + Vite**.

## Key Features

- **Driver Workspace**: Interactive Leaflet map & split-list discovery, advanced filters (location, price range, availability, parking type, distance, amenities), availability calendar, 5-minute reservation holds, contactless QR entry passes, tax invoices, saved favourites, and profile/vehicle settings.
- **Parking Owner Console**: Multi-location management, hourly & dynamic demand pricing, operating hours, date blocking, booking approval/rejection, revenue ledger with CSV export, and analytics charts (daily bookings, monthly revenue, utilization, top spaces).
- **Platform Administration**: Centralized KPI overview, user/owner status management, parking listing moderation, and platform-wide booking oversight.
- **PostgreSQL Persistence & Concurrency**: Normalized relational schema with JPA/Hibernate, `@Transactional` reservation workflows, pessimistic row-level locking (`SELECT ... FOR UPDATE`), and time-interval overlap prevention.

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

See [parksmart/.env.example](parksmart/.env.example) for a template.

## Local Setup

### 1. Create PostgreSQL Databases
```bash
createdb parksmart
createdb parksmart_test
```

### 2. Run Spring Boot Backend
```bash
cd parksmart
DB_URL=jdbc:postgresql://localhost:5432/parksmart \
DB_USERNAME=postgres \
DB_PASSWORD=your_password \
mvn spring-boot:run
```
Hibernate initializes/updates the schema automatically, and [schema.sql](parksmart/src/main/resources/db/schema.sql) documents the full PostgreSQL DDL.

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

## Testing

Run backend unit, JPA, HTTP integration, and multi-threaded concurrency tests:

```bash
cd parksmart
mvn test
```

Build the React frontend:

```bash
cd client
npm run build
```
