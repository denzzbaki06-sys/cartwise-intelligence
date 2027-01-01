# CartWise Intelligence

### AI-Powered Retail & Wardrobe Intelligence Platform

[![Java 21](https://img.shields.io/badge/Java-21-ED8B00?logo=openjdk&logoColor=white)](https://openjdk.org/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.1.1-6DB33F?logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)

CartWise Intelligence is a full-stack fashion and retail intelligence platform that combines digital wardrobe management, explainable outfit recommendations, shopping intelligence, spending analytics, budgeting, wishlist management, and wardrobe image infrastructure.

Built with Java 21, Spring Boot, React, PostgreSQL, Spring Security, JWT, Flyway, Docker, Maven, and Vite.

## Project Overview

Traditional shopping applications focus on transactions. CartWise Intelligence focuses on decision-making.

The platform is designed to help users answer practical questions such as:

- What should I wear?
- Should I buy this?
- How efficiently am I using my wardrobe?
- Where is my fashion budget going?
- Which pieces are underused?

It combines a personal wardrobe with transparent, rule-based intelligence so recommendations can be understood rather than treated as a black box.

## Core Features

- JWT authentication with refresh tokens
- Digital wardrobe management with wear tracking and cost-per-wear
- Local wardrobe image upload and authenticated, owner-only delivery
- Explainable outfit recommendation engine
- Personal AI Stylist interface built on the existing recommendation engine
- Shopping intelligence for purchase decisions
- Monthly budget tracking
- Wishlist and purchase tracking
- Spending and wardrobe analytics
- Dashboard summaries
- REST API with PostgreSQL persistence
- Flyway database migrations
- Service-level unit tests
- Docker Compose full-stack setup (PostgreSQL, Spring Boot, and nginx-served frontend)

> **About AI Stylist:** CartWise does not currently use an LLM, external AI API, or computer-vision API. The Stylist experience uses the platform's rule-based, explainable outfit recommendation engine and the user's own wardrobe data.

## System Architecture

~~~mermaid
flowchart TD
    U[User] --> F[React + Vite Frontend]
    F -->|REST / JSON| S[Spring Boot API]
    S --> SEC[Spring Security + JWT]
    SEC --> C[Controllers]
    C --> SV[Application Services]
    SV --> R[JPA Repositories]
    R --> DB[(PostgreSQL)]

    U -->|multipart image| F
    F -->|POST /api/wardrobe/{id}/image| S
    S --> IS[Wardrobe Image Storage Service]
    IS --> FS[Local uploads/wardrobe/]
    FS -->|read image| IS
    S -->|authenticated image response| F
~~~

Image uploads are validated, stored locally with generated filenames, associated with a wardrobe item, and delivered through an authenticated owner-checked endpoint. The existing stored relative URL remains valid with a bearer token.

## Technology Stack

### Frontend

- React 19
- Vite
- Axios
- React Router
- lucide-react

### Backend

- Java 21
- Spring Boot 4.1.1
- Spring MVC
- Spring Data JPA
- Spring Security
- JJWT
- Bean Validation
- Flyway

### Data and Infrastructure

- PostgreSQL 17 (Docker Compose)
- Docker Compose
- Maven Wrapper

### Testing

- JUnit 5
- Mockito
- Spring Boot test starters

## Native mobile client

The separate [mobile workspace](mobile/README.md) uses React Native/Expo and TypeScript with the existing Java API, original CartWise palette, and platform secure refresh-token storage. Phase 2B begins with authenticated navigation, data-backed dashboard, read-only wardrobe browsing and the existing rule-based Stylist. It does not replace the web client. Native installation/device testing and later features remain follow-up work.

## Application Modules

| Module | Description |
| --- | --- |
| Authentication | Registration, login, refresh-token rotation, logout, and JWT-backed authentication. |
| Wardrobe | Creates and lists a user's wardrobe items, records wears, calculates cost-per-wear, and supports image uploads. |
| Outfit Intelligence | Builds complete outfits from season- and occasion-compatible wardrobe pieces and returns a score breakdown with reasons. |
| AI Stylist | Provides a premium frontend session and a focused API entry point over the same explainable outfit engine. |
| Shopping Intelligence | Analyses a proposed purchase against budget, wishlist, category, color, and wardrobe compatibility signals. |
| Analytics | Produces wardrobe utilization and monthly spending analytics. |
| Budget | Stores a user's monthly budget. |
| Wishlist | Tracks saved potential purchases. |
| Purchases | Records purchases and provides monthly spending totals. |
| Products | Provides catalog product CRUD and filtering. |
| Dashboard | Aggregates summary signals for the signed-in user. |
| Security | Configures stateless JWT security, CORS, password hashing, refresh tokens, and API error handling. |

## API Overview

All API paths below are implemented by the current controllers. Except for authentication and minimal health routes, API routes require a valid access token. Wardrobe image delivery also requires authentication and ownership.

| Module | Method | Endpoint | Purpose |
| --- | --- | --- | --- |
| Health | GET | /api/health/live, /api/health/ready | Minimal public runtime and database readiness status |
| Auth | POST | /api/auth/register | Register a user |
| Auth | POST | /api/auth/login | Authenticate and issue tokens |
| Auth | POST | /api/auth/refresh | Refresh an access token |
| Auth | POST | /api/auth/logout | Invalidate a refresh token |
| Dashboard | GET | /api/dashboard | Get dashboard summary |
| Products | GET / POST | /api/products | List (any authenticated user) or create (staff only) shared catalog products |
| Products | GET / PUT / DELETE | /api/products/{id} | Read (any authenticated user), update/delete (staff only) |
| Wardrobe | GET / POST | /api/wardrobe | List or add wardrobe items |
| Wardrobe | POST | /api/wardrobe/{id}/wear | Record an item wear |
| Wardrobe | POST | /api/wardrobe/{id}/image | Upload a JPEG, PNG, or WEBP image |
| Wardrobe | GET | /uploads/wardrobe/{filename} | Serve an uploaded wardrobe image to its authenticated owner |
| Wardrobe | GET | /api/wardrobe/images/{filename} | Owner-only image delivery alias for API clients |
| Outfit | POST | /api/outfits/recommend | Generate an explainable outfit recommendation |
| Stylist | POST | /api/stylist/recommend | Generate a personal stylist recommendation |
| Shopping | POST | /api/shopping/analyze | Analyse a potential purchase |
| Analytics | GET | /api/analytics/wardrobe | Get wardrobe analytics |
| Analytics | GET | /api/analytics/spending?year={year}&month={month} | Get monthly spending analytics |
| Budget | PUT | /api/budgets | Create or update a monthly budget |
| Wishlist | GET / POST | /api/wishlist | List or add wishlist items |
| Purchases | GET / POST | /api/purchases | List or record purchases |
| Purchases | GET | /api/purchases/monthly-spending?year={year}&month={month} | Get monthly purchase spending |

## Security

- Access tokens are issued as JWTs; refresh tokens are persisted and handled through dedicated refresh and logout flows.
- Passwords are hashed with BCrypt.
- The application uses stateless Spring Security sessions.
- All non-authentication API routes are protected by default.
- Uploaded wardrobe images require authentication, persistent registered ownership and a current wardrobe link. The web UI requests private images through the authenticated API and uses temporary object URLs. Private image responses are not cached.
- Wardrobe image uploads enforce ownership checks. A signed-in user cannot upload an image to another user's wardrobe item.
- Accepted image types are JPEG, PNG, and WEBP, with a 5 MB application limit and matching file-signature checks.
- CORS uses exact configurable origins; local Vite defaults are preserved and the production profile allows only explicitly configured HTTPS origins. Bearer tokens do not require cross-origin cookies.
- The domain includes CUSTOMER, STORE_MANAGER, and ADMIN roles, and the JWT filter exposes the corresponding authority in the security context. Admin routes require ADMIN; other routes require authentication, and user-owned image delivery additionally verifies ownership. The existing product catalogue is shared: authenticated users can read it, while ADMIN and STORE_MANAGER can create, update and delete entries. Private purchases, wishlist and wardrobe retain their existing per-user behavior.

### Secrets

Never commit production secrets. Development defaults remain in application.properties for local use only. The `prod` profile rejects missing, weak or obvious placeholder secrets, and requires an explicit database configuration and absolute uploads path. Generate separate random values for JWT_SECRET and DB_PASSWORD. See [release setup](docs/phase-2a-release-hardening.md).

## Database

PostgreSQL is the persistence layer, with schema evolution managed by Flyway. The repository currently contains migrations **V1 through V11** for users, refresh tokens, products, wardrobe items, private image ownership, wishlist items, monthly budgets, and purchases.

Key relationships include:

- A user owns wardrobe items, wishlist items, purchases, budgets, and refresh tokens.
- Wardrobe items include category, season, price, wear history, and an optional image_url.
- Purchases and wishlist items retain product-related decision data.

Existing migration history should be treated as immutable. Add future schema changes as new migrations rather than editing applied migration files.

## Testing

The current test suite covers:

- DashboardService
- PurchaseService
- ShoppingIntelligenceService
- OutfitRecommendationService
- WardrobeImageStorageService
- WardrobeImageUploadService

The wardrobe image tests cover valid storage, unsupported or mismatched content types, missing wardrobe items, and attempts to upload to another user's item. Private media integration tests cover unauthenticated requests, owner and non-owner retrieval, ambiguous legacy references, and admin authorization.

## Run Locally

### Prerequisites

- Java 21
- Docker and Docker Compose
- Node.js and npm

### 1. Start the full stack with Docker

    docker compose up --build

This starts PostgreSQL, the Spring Boot backend, and the React production build served by nginx.

- Frontend: http://localhost:5173
- Backend API: http://localhost:8081/api
- PostgreSQL: localhost:5433

The frontend proxies /api and /uploads requests to the backend, so browser requests stay on the frontend origin in Docker. PostgreSQL data remains in the existing cartwise_intelligence_data named volume.

For detached execution:

    docker compose up --build -d

### 2. Run backend and frontend outside Docker

Docker Compose also keeps the PostgreSQL development port available. Its local settings are:

    Database: cartwise_intelligence
    User:     cartwise
    Password: cartwise
    Host:     localhost:5433

    ./mvnw clean test
    ./mvnw spring-boot:run

The backend runs on http://localhost:8080, and the API base URL is http://localhost:8080/api.

    cd frontend
    npm install
    npm run dev

Vite serves the frontend at http://localhost:5173 by default. In development it defaults to the local backend API; set VITE_API_URL if a different API base URL is needed.

## Release preparation

A standalone `compose.prod.yaml` uses the `prod` profile, a loopback-only frontend and non-published database/API ports. It is a release template, not a live deployment. Configure an HTTPS reverse proxy before external access and follow [the release guide](docs/phase-2a-release-hardening.md). The local `compose.yaml` remains unchanged.

## Environment Variables

| Variable | Purpose |
| --- | --- |
| JWT_SECRET | Signing secret; the prod profile requires a random value of at least 48 bytes. |
| SPRING_PROFILES_ACTIVE | Use `prod` for non-local release deployments. |
| DB_URL | Explicit PostgreSQL JDBC URL in production. |
| CORS_ALLOWED_ORIGINS | Comma-separated exact origins; HTTPS only in prod. |
| WARDROBE_UPLOAD_DIR | Absolute persistent wardrobe directory required in prod. |
| WEB_PORT | Production Compose frontend loopback port (default 5173). |
| DB_NAME | Docker PostgreSQL database name. |
| DB_USERNAME | Docker and backend database username. |
| DB_PASSWORD | Docker and backend database password. |
| VITE_API_URL | Optional frontend API base URL. Production defaults to /api; Vite development defaults to http://localhost:8080/api. |

Do not place production credentials, tokens, or cloud keys in source control.

## Project Structure

    cartwise-intelligence/
    ├── src/
    │   ├── main/
    │   └── test/
    ├── frontend/
    │   ├── src/
    │   └── public/
    ├── mobile/\n    ├── compose.yaml
    ├── pom.xml
    ├── mvnw
    └── README.md

## Design Philosophy

CartWise Intelligence combines fashion-editorial aesthetics, data-driven decision-making, explainable recommendations, and personal wardrobe intelligence. The frontend is designed as a fashion-tech product experience rather than a generic admin dashboard.

## Roadmap

The following are future possibilities, not current features:

- Computer-vision-based garment recognition
- Advanced LLM stylist assistance
- Cloud object storage
- Redis caching
- Managed production deployment with TLS, storage backups and monitoring
- Advanced demand forecasting

## Limitations

- The current recommendation engine is rule-based and explainable; it is not backed by an LLM.
- The image system provides upload and local storage infrastructure, not automatic garment classification.
- Local development uses PostgreSQL through Docker Compose.
- A separate production Compose template and smoke checks are included; remote hosting, TLS termination, registry, durable backups and monitoring still require setup.

## Screenshots

Screenshots will be added here.

## Author / Project

Built as a software engineering portfolio project focused on full-stack development, backend architecture, security, data-driven recommendation systems, and modern frontend engineering.
