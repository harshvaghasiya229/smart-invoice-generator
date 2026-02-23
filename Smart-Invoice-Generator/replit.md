# SmartInvoice - GST Invoice Generator

## Overview

SmartInvoice is a cross-platform GST invoice generation application built for "Harsh Enterprise," a small/medium business in India. It digitizes billing operations by automating GST-compliant invoice creation, customer/product management, PDF generation, and sales reporting. The app calculates CGST, SGST, and IGST automatically based on transaction type (intra-state vs inter-state), generates professionally formatted PDF invoices, and provides monthly sales/tax reports.

The application runs as an Expo React Native app (supporting iOS, Android, and Web) with an Express.js backend server. Data is currently stored client-side using AsyncStorage, with a PostgreSQL database configured via Drizzle ORM for server-side storage (though server-side routes are mostly scaffolded and not yet fully implemented).

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend (Expo / React Native)

- **Framework**: Expo SDK 54 with React Native 0.81, using expo-router for file-based routing
- **Navigation**: Tab-based layout with 5 main tabs (Dashboard, Invoices, Customers, Products, Settings) plus standalone screens for invoice creation, invoice detail view, customer/product forms, and reports
- **Routing Structure**:
  - `app/(tabs)/` — Main tab screens (index/dashboard, invoices, customers, products, settings)
  - `app/create.tsx` — Invoice creation form
  - `app/invoice/[id].tsx` — Invoice detail view with PDF generation and sharing
  - `app/customer-form.tsx` — Add/edit customer
  - `app/product-form.tsx` — Add/edit product
  - `app/reports.tsx` — Monthly GST sales reports
- **State Management**: React Query (`@tanstack/react-query`) is set up for server data fetching, but currently most data operations use AsyncStorage directly via helper functions
- **Fonts**: DM Sans (Regular, Medium, SemiBold, Bold) loaded via `@expo-google-fonts/dm-sans`
- **UI**: Custom components with a consistent color scheme defined in `constants/colors.ts`. Uses Ionicons for icons, expo-haptics for tactile feedback, and platform-aware styling (web vs native)

### Client-Side Data Storage

- **Primary storage**: `@react-native-async-storage/async-storage` — All invoices, customers, products, settings, and counters are stored as JSON strings in AsyncStorage
- **Storage module**: `lib/invoice-storage.ts` provides CRUD operations for all entities
- **Key prefixes**: `@smartinvoice_invoices`, `@smartinvoice_customers`, `@smartinvoice_products`, `@smartinvoice_counter`, `@smartinvoice_settings`
- This means data is local to each device/browser. There is no server-side persistence for business data yet.

### Backend (Express.js)

- **Framework**: Express 5 running on Node.js
- **Entry point**: `server/index.ts`
- **Routes**: `server/routes.ts` — Currently scaffolded with no business API routes implemented. Only creates an HTTP server.
- **Storage layer**: `server/storage.ts` — In-memory storage (`MemStorage`) with a basic User CRUD interface. Not connected to actual business logic yet.
- **CORS**: Configured to allow Replit domains and localhost origins for development
- **Static serving**: In production, serves a built web bundle; in development, proxies to the Expo Metro bundler
- **Build**: Server is bundled with esbuild (`server:build` script) for production

### Database (PostgreSQL + Drizzle ORM)

- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Schema**: `shared/schema.ts` — Currently only defines a `users` table with id, username, and password fields
- **Migrations**: Output to `./migrations/` directory
- **Config**: `drizzle.config.ts` reads `DATABASE_URL` environment variable
- **Validation**: Uses `drizzle-zod` for generating Zod schemas from Drizzle table definitions
- **Status**: The database schema is minimal (just users). Business entities (invoices, customers, products) are NOT yet in the database — they live in client-side AsyncStorage. Migrating these to PostgreSQL would be a natural next step.

### GST Business Logic

- **Module**: `lib/gst-utils.ts` — Contains all GST calculation logic, type definitions, and utility functions
- **Key types**: `Customer`, `Product`, `InvoiceItem`, `InvoiceData`
- **Calculations**: Item amounts, subtotals, GST (CGST/SGST for intra-state, IGST for inter-state), grand totals
- **Features**: GSTIN validation, amount-to-words conversion, GST slab support (0%, 5%, 12%, 18%, 28%), payment modes and statuses
- **PDF generation**: `lib/invoice-pdf.ts` generates HTML templates for invoices, used with `expo-print` for PDF creation and `expo-sharing` for sharing

### Development Workflow

- **Dev mode**: Two processes — `expo:dev` for the Expo Metro bundler and `server:dev` for the Express server (using tsx for TypeScript execution)
- **Production build**: `expo:static:build` builds the web bundle, `server:build` bundles the server, `server:prod` runs it
- **Database migrations**: `db:push` uses drizzle-kit to push schema changes
- **Path aliases**: `@/*` maps to project root, `@shared/*` maps to `./shared/*`

## External Dependencies

### Core Framework
- **Expo SDK 54** — Cross-platform app framework
- **React 19.1 / React Native 0.81** — UI library
- **Express 5** — Backend HTTP server

### Database
- **PostgreSQL** — Server-side database (via `DATABASE_URL` environment variable)
- **Drizzle ORM** — TypeScript ORM for PostgreSQL
- **pg** — PostgreSQL client driver

### Key Libraries
- **expo-router** — File-based routing with typed routes
- **@tanstack/react-query** — Server state management (configured but underutilized)
- **AsyncStorage** — Client-side persistent storage (primary data store currently)
- **expo-print** — PDF generation from HTML
- **expo-sharing** — Native sharing functionality
- **expo-image-picker** — Image selection (likely for company logo)
- **Zod** — Schema validation (via drizzle-zod)
- **http-proxy-middleware** — Dev server proxying to Metro bundler

### UI/UX
- **@expo-google-fonts/dm-sans** — Typography
- **@expo/vector-icons (Ionicons)** — Icons
- **expo-haptics** — Haptic feedback on native
- **expo-blur / expo-glass-effect** — Visual effects
- **expo-linear-gradient** — Gradient backgrounds
- **react-native-gesture-handler** — Touch gestures
- **react-native-reanimated** — Animations
- **react-native-keyboard-controller** — Keyboard-aware scrolling