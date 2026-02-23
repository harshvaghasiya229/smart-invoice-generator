# SmartInvoice - GST Invoice Generator

## Overview

SmartInvoice is a cross-platform GST invoice generation application built for "Harsh Enterprise," a small/medium business in India. It digitizes billing operations by automating GST-compliant invoice creation, PDF generation, customer/product management, and monthly sales reporting.

The application runs as an Expo React Native app (supporting iOS, Android, and Web) with an Express.js backend server. Data is currently stored client-side using AsyncStorage, with a PostgreSQL database and Drizzle ORM configured but not yet connected to business logic.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend (Expo / React Native)

- **Framework**: Expo SDK 54 with React Native 0.81, using expo-router for file-based routing
- **Navigation**: Tab-based layout with 5 main tabs (Dashboard, Invoices, Customers, Products, Settings) plus standalone screens for invoice creation, invoice detail view, customer/product forms, reports, and bulk bill downloads
- **Routing Structure**:
  - `app/(tabs)/` — Main tab screens (index/dashboard, invoices, customers, products, settings)
  - `app/create.tsx` — Invoice creation form
  - `app/invoice/[id].tsx` — Invoice detail view with PDF generation and sharing
  - `app/customer-form.tsx` — Add/edit customer
  - `app/product-form.tsx` — Add/edit product
  - `app/reports.tsx` — Monthly GST sales reports
  - `app/download-bills.tsx` — Bulk PDF download by month
- **State Management**: React Query (`@tanstack/react-query`) is set up for server data fetching, but currently most data operations use AsyncStorage directly via helper functions
- **Fonts**: DM Sans (Regular, Medium, SemiBold, Bold) loaded via `@expo-google-fonts/dm-sans`
- **UI**: Custom components with a consistent color scheme defined in `constants/colors.ts`. Uses Ionicons for icons, expo-haptics for tactile feedback, and platform-aware styling (web vs native)
- **PDF Generation**: Uses `expo-print` and `expo-sharing` to generate and share invoice PDFs from HTML templates (`lib/invoice-pdf.ts`)

### Client-Side Data Storage

- **Primary storage**: `@react-native-async-storage/async-storage` — All invoices, customers, products, settings, and counters are stored as JSON strings in AsyncStorage
- **Storage module**: `lib/invoice-storage.ts` provides CRUD operations for all entities
- **Key prefixes**: `@smartinvoice_invoices`, `@smartinvoice_customers`, `@smartinvoice_products`, `@smartinvoice_counter`, `@smartinvoice_settings`
- This means data is local to each device/browser. There is no server-side persistence for business data yet.

### Business Logic

- **GST calculations**: `lib/gst-utils.ts` contains all invoice-related types (Customer, Product, InvoiceItem, InvoiceData) and utility functions for calculating item amounts, subtotals, GST (CGST/SGST/IGST), grand totals, currency formatting, amount-to-words conversion, and GSTIN validation
- **GST slabs**: Supports standard Indian GST rates
- **Inter-state vs intra-state**: Determines whether to apply CGST+SGST or IGST
- **Payment tracking**: Supports multiple payment modes and payment statuses (Paid, Pending, Partial)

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
- **Schema validation**: Uses `drizzle-zod` for generating Zod schemas from Drizzle table definitions
- **Migration**: Uses `drizzle-kit push` command (`db:push` script) to sync schema to the database
- **Status**: The database schema does not yet include tables for invoices, customers, products, or settings. All business data lives in AsyncStorage on the client side.

### Key Development Scripts

- `npm run expo:dev` — Start Expo dev server (configured for Replit)
- `npm run server:dev` — Start Express backend in development mode
- `npm run db:push` — Push Drizzle schema to PostgreSQL
- `npm run server:build` — Bundle server for production with esbuild
- `npm run server:prod` — Run production server
- `npm run expo:static:build` — Build static web bundle

### Path Aliases

- `@/*` maps to the project root
- `@shared/*` maps to `./shared/*`

## External Dependencies

- **PostgreSQL**: Required for the database (configured via `DATABASE_URL` environment variable). Currently only has a users table; business data tables need to be added.
- **Expo SDK 54**: Core mobile/web framework with numerous Expo modules (expo-print, expo-sharing, expo-image-picker, expo-haptics, expo-location, etc.)
- **AsyncStorage**: `@react-native-async-storage/async-storage` for client-side data persistence
- **Drizzle ORM + drizzle-kit**: Database ORM and migration tooling for PostgreSQL
- **React Query**: `@tanstack/react-query` for server state management (set up but underutilized)
- **express**: v5 for the backend HTTP server
- **http-proxy-middleware**: Used in development to proxy requests to Expo Metro bundler
- **pg**: PostgreSQL client for Node.js
- **expo-print / expo-sharing**: For PDF invoice generation and sharing
- **patch-package**: Applied via postinstall for any dependency patches