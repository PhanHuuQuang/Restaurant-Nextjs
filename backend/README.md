# Restaurant Backend

NestJS REST API for the Restaurant project. It serves categories, products, users, and orders to the [frontend](../frontend/README.md), uses Prisma 7 as ORM and PostgreSQL 16 (via Docker) as the database. Includes authentication module with JWT and Google OAuth2.

## Tech Stack

- [NestJS](https://docs.nestjs.com) 10 (framework)
- [Prisma](https://www.prisma.io/docs) 7 (ORM + migrations + seed, driver adapter via `@prisma/adapter-pg`)
- PostgreSQL 16 (Docker, see `docker-compose.yml`)
- Swagger for API documentation
- class-validator / class-transformer for request validation
- Passport + JWT (authentication with access/refresh tokens)
- Google OAuth2 (social login)

## Database Models

| Model | Description |
|-------|-------------|
| **Category** | Menu categories (pizzas, burgers, pastas). Fields: `slug`, `title`, `description`, `image`, `color` |
| **Product** | Menu items with price, description, image, and featured flag. Belongs to a Category |
| **ProductOption** | Size/variant options per product (e.g. Small/Medium/Large with additional price) |
| **User** | Customers with email/password or OAuth (`provider`). Roles: `USER`, `ADMIN` |
| **Order** | Customer orders with subtotal, delivery/service costs, total, status, address, phone |
| **OrderItem** | Line items in an order with quantity, selected size option, and price snapshot |

All models support **soft delete** via `deletedAt` timestamp.

## Project Structure

```
backend/
├── docker-compose.yml        # PostgreSQL container definition
├── .env                      # Environment variables (see below)
├── prisma.config.ts          # Prisma 7 config (datasource URL, seed command)
├── prisma/
│   ├── schema.prisma         # Database models + enums
│   ├── migrations/           # Applied SQL migrations
│   ├── seed.ts               # Demo data seeder (categories + products with options)
│   └── generated/prisma/     # Generated Prisma client (do not edit)
└── src/
    ├── main.ts               # App bootstrap (dotenv, CORS, validation, Swagger)
    ├── app.module.ts          # Root module
    ├── prisma/                # PrismaService + PrismaModule (global)
    ├── auth/                  # Authentication module (JWT, Google OAuth2, guards)
    ├── categories/            # Category CRUD module (entity, DTOs, service, controller)
    └── products/              # Product CRUD module (entity, DTOs, service, controller)
```

## Prerequisites

- Node.js >= 20.19 and npm
- Docker (for the database)

## Setup (first time)

Run all commands from the `backend/` directory.

### 1. Install dependencies

```bash
npm install
```

### 2. Start the database

```bash
docker compose up -d
```

This starts a PostgreSQL 16 container (`restaurant-postgres`) with user `restaurant`, password `restaurant`, database `restaurant_dev`.

Existing Docker volumes retain their original databases. If upgrading an existing setup, create `restaurant_dev` explicitly and update your development `DATABASE_URL`; changing the Compose environment does not rename an existing database.

### 3. Create the `.env` file

```env
NODE_ENV=development
DATABASE_URL="postgresql://restaurant:restaurant@localhost:5432/restaurant_dev"
JWT_SECRET_KEY="your_secret_key_here"
JWT_REFRESH_SECRET_KEY="your_refresh_secret_key_here"
GOOGLE_CLIENT_ID="your_google_client_id"
GOOGLE_CLIENT_SECRET="your_google_client_secret"
GOOGLE_CALLBACK_URL="http://localhost:5555/auth/google/callback"
PORT=5555
```

### 4. Run migrations and generate the Prisma client

```bash
npx prisma migrate dev
```

### 5. Seed demo data

```bash
npm run seed:demo
```

This adds 3 categories (pizzas, burgers, pastas) and 14 products with size options (Small/Medium/Large). Existing menu entries, orders, and users are preserved. Reruns skip existing products. The seed never creates an admin.

Demo seeding requires `NODE_ENV=development` and a local PostgreSQL database whose name ends in `_dev` or `_development`. Missing configuration, remote hosts, other environments, and URLs with query parameters are rejected before connecting. `npx prisma db seed` uses this same guarded command.

### 6. Start the dev server

```bash
npm run start:dev
```

The API runs at `http://localhost:5555`.

## Isolated E2E database

E2E tests delete test data. They never fall back to the application's `DATABASE_URL` or load the backend `.env`. Create a disposable local PostgreSQL database named `restaurant_test`, then copy the example configuration:

```bash
cp .env.test.example .env.test.local
```

Edit `TEST_DATABASE_URL` in `.env.test.local` to point to that database. The file is ignored by Git. Environment variables may be supplied directly instead. The test database must be local (`localhost`, `127.0.0.1`, or `::1`), have a name ending in `_test` or `_e2e`, and differ from any inherited application `DATABASE_URL`. Use a PostgreSQL URL without query parameters or a fragment. Use a database role restricted to this disposable database.

```bash
npm run test:e2e:prepare  # Apply migrations to TEST_DATABASE_URL only
npm run test:e2e          # Run serially; clear only the guarded test database
```

Both commands require `NODE_ENV=test` (set automatically when unset). An inherited `NODE_ENV=production` or `development` is rejected; explicitly set `NODE_ENV=test` for the test commands. Missing or unsafe test configuration fails before application startup, migrations, or cleanup. Cleanup checks the active URL again before deleting any rows. Test-only JWT and OAuth values are supplied by the setup; real OAuth credentials are unnecessary.

## Provision an administrator

Admin provisioning is separate from demo data and is available in production. Set `DATABASE_URL`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` explicitly through your deployment environment or secret manager, then run:

```bash
npm run admin:provision
```

There are no fallback admin credentials. The password must contain at least 8 characters and fit within bcrypt's 72 UTF-8 byte limit. The command hashes the supplied password and upserts only the user with the supplied email: it creates an admin or promotes the existing user and sets their password. Other user fields, all menu data, and all orders are preserved. Rerunning deliberately sets that user's password to the newly supplied value. Apply database migrations before provisioning; do not run demo seeding in production.

## API

The frontend admin dashboard is available at `/admin` to users with the `ADMIN` role. Management writes for categories and products, `GET /orders`, and `PATCH /orders/:id/status` require admin authentication. Order details are available to the owning customer or an admin. Authentication checks the current active account and role, so demotion or deletion invalidates administrative access for existing tokens.

COD orders transition from `PENDING` to `DELIVERED` after delivery and cash collection, or to `CANCELLED` before delivery. Marking a pending order `PAID` is rejected. Existing `PAID` orders may transition to `DELIVERED` or `CANCELLED`. Delivered and cancelled orders are terminal; concurrent changes return a conflict instead of overwriting another admin's update.

Category and product deletion endpoints archive records. Archiving a category also archives its active products atomically. Historical orders and their saved prices, sizes, and quantities remain readable. Product size replacement is atomic; size names must be unique, and products must reference an active category.

Interactive documentation (Swagger): `http://localhost:5555/api`

### Categories

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/categories` | Create a category |
| GET | `/categories` | List all categories |
| GET | `/categories/:slug` | Get a category with products |
| PATCH | `/categories/:slug` | Update a category |
| DELETE | `/categories/:slug` | Soft-delete a category |

### Products

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/products` | Create a product (with nested options) |
| GET | `/products` | List products (`?categoryId=`) |
| GET | `/products/featured` | List featured products |
| GET | `/products/:id` | Get one product with options + category |
| PATCH | `/products/:id` | Update a product (replaces options if provided) |
| DELETE | `/products/:id` | Soft-delete a product |

### Auth

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/auth/register` | Register a new user |
| POST | `/auth/login` | Login with email/password, returns JWT tokens |
| POST | `/auth/refresh` | Refresh access token using refresh token |
| GET | `/auth/google` | Initiate Google OAuth2 login |
| GET | `/auth/google/callback` | Google OAuth2 callback URL |
| GET | `/auth/profile` | Get current user profile (requires JWT) |

## Useful Commands

```bash
npm run start:dev        # Dev server with watch mode
npm run build            # Build to dist/
npm run start:prod       # Run the production build
npm run lint             # ESLint (with auto-fix)
npm run format           # Prettier
npm run test             # Unit tests (Jest)

npx prisma studio        # Browse the database in the browser
npx prisma generate      # Regenerate Prisma client (required after schema changes)
npx prisma migrate dev   # Apply migrations in development
npm run seed:demo         # Add missing demo menu entries in development only
npm run admin:provision   # Provision an admin using explicit credentials
npm run test:e2e:prepare  # Migrate the dedicated local test database
npm run test:e2e          # Run isolated E2E tests
npx prisma migrate reset # Reset database and re-apply all migrations
```

## Prisma 7 Notes

- The `DATABASE_URL` is configured in `prisma.config.ts`, **not** in `schema.prisma`
- The generated client lives in `prisma/generated/prisma/` — import from there, not from `@prisma/client`
- PrismaClient requires a **driver adapter** (`PrismaPg`) to connect
- `.env` is loaded manually via `dotenv/config` in `main.ts` and `seed.ts`
- `prisma migrate dev` no longer runs seed automatically — run `npx prisma db seed` separately
- `prisma generate` must be run manually after schema changes

## Authentication

The authentication module supports:
- **Local registration/login** with email and password (bcrypt hashed)
- **JWT tokens** with access and refresh token flow
- **Google OAuth2** for social login

Protected routes require a valid JWT token in the `Authorization: Bearer <token>` header.

## Troubleshooting

- **`P1000: Authentication failed`** — the credentials or port in `DATABASE_URL` do not match the Docker container. Verify with: `docker inspect restaurant-postgres`.
- **`Environment variable not found: DATABASE_URL`** — the `.env` file is missing or you are running the command outside the `backend/` directory.
- **`SASL: SCRAM-SERVER-FIRST-MESSAGE: client password must be a string`** — `dotenv/config` is not loaded. Make sure `import 'dotenv/config'` is at the top of `main.ts`.
- **`PrismaClient was instantiated without any options`** — Prisma 7 requires a driver adapter. See `prisma.service.ts` for the correct `PrismaPg` setup.
- **Port 5432 already in use** — change the host port in `docker-compose.yml` (e.g. `5433:5432`).
