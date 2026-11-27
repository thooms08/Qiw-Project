# PROJECT-STRUCTURE.md

> Dokumentasi lengkap struktur direktori project QIW untuk reference development

---

## 📁 Root Project Structure

```
project/
├── backend/          → Laravel API Backend
├── frontend/         → React SPA Frontend
├── STYLE.md          → Design system & UI guidelines
├── PROJECT-STRUCTURE.md → Dokumentasi ini
└── composer.json     → Monorepo package (opsional)
```

---

## 🔧 Backend (Laravel 13)

**Path:** `/backend`  
**Tech Stack:** PHP 8.5.4, Laravel 13.44.1, MySQL 8.4.13, Sanctum Auth

### Struktur Direktori Backend

```
backend/
├── app/
│   ├── Enums/              → Enum classes (UserRole, dll)
│   ├── Http/
│   │   ├── Controllers/    → API Controllers
│   │   ├── Middleware/     → Custom middleware
│   │   └── Requests/       → Form Request validation
│   ├── Models/             → Eloquent Models
│   └── Providers/          → Service Providers
│
├── config/                 → Konfigurasi aplikasi
│   ├── auth.php           → Authentication config
│   ├── cors.php           → CORS untuk frontend
│   ├── database.php       → Database connections
│   └── sanctum.php        → API token config
│
├── database/
│   ├── migrations/        → Database schema
│   ├── seeders/           → Seed data (DatabaseSeeder.php)
│   └── factories/         → Model factories untuk testing
│
├── routes/
│   ├── api.php            → API routes (/api/*)
│   ├── web.php            → Web routes (jarang dipakai)
│   └── console.php        → Artisan commands
│
├── storage/
│   ├── app/               → File uploads
│   ├── framework/         → Cache, sessions, views
│   └── logs/              → Application logs
│
├── tests/
│   ├── Feature/           → Feature tests (HTTP, DB)
│   └── Unit/              → Unit tests (logic)
│
├── public/                → Document root (index.php, assets)
├── resources/             → Views, raw assets
├── vendor/                → Composer dependencies
│
├── .env                   → Environment config (DB, keys)
├── artisan                → CLI tool
├── composer.json          → PHP dependencies
└── phpunit.xml            → Testing config
```

### File Penting Backend

| File | Fungsi | Kapan Edit |
|---|---|---|
| `.env` | Database, URL, API keys | Setup awal, deploy |
| `app/Models/User.php` | User model | Tambah field user |
| `app/Enums/UserRole.php` | Role enum (customer/partner) | Tambah role baru |
| `app/Http/Controllers/AuthController.php` | Login, register, logout | Auth logic |
| `database/seeders/DatabaseSeeder.php` | Seed test users | Development data |
| `routes/api.php` | Daftar endpoint API | Tambah API baru |
| `config/cors.php` | CORS origins | Ganti URL frontend |

### Commands Backend

```bash
# Development
php artisan serve              # Jalankan server (port 8000)
php artisan migrate            # Jalankan migration
php artisan db:seed            # Seed database
php artisan migrate:fresh --seed  # Reset DB + seed

# Generate code
php artisan make:model Post -mcr  # Model + migration + controller + resource
php artisan make:controller PostController --api
php artisan make:request StorePostRequest
php artisan make:migration create_posts_table

# Testing
php artisan test               # Run PHPUnit tests
php artisan test --filter=AuthTest

# Info
php artisan route:list         # Lihat semua routes
php artisan db:show            # Info database
```

---

## 🎨 Frontend (React + Vite)

**Path:** `/frontend`  
**Tech Stack:** 
- React 19.3.1
- Vite 8.4.0
- Tailwind CSS 3.4.1
- React Router 7.x
- Node.js 24.18.0
- NPM 11.16.0

### Struktur Direktori Frontend

```
frontend/
├── src/
│   ├── auth/                  → Halaman authentication
│   │   ├── Login.jsx         → Login page
│   │   └── Register.jsx      → Register page (jika ada)
│   │
│   ├── customer/             → Aplikasi untuk customer
│   │   └── App.jsx           → Customer dashboard
│   │
│   ├── partner/              → Aplikasi untuk partner
│   │   └── App.jsx           → Partner dashboard
│   │
│   ├── components/           → Reusable components
│   │   ├── layout/           → Layout components
│   │   │   ├── AppBar.jsx    → Top navigation bar
│   │   │   ├── BottomNav.jsx → Bottom navigation (mobile)
│   │   │   └── PageContainer.jsx → Content wrapper
│   │   │
│   │   └── ui/               → UI primitives
│   │       ├── Button.jsx    → Button component (4 variants)
│   │       ├── Input.jsx     → Input field dengan label & error
│   │       ├── Alert.jsx     → Alert box (error, success, info)
│   │       └── icons.jsx     → Icon library
│   │
│   ├── features/             → Feature modules
│   │   └── auth/
│   │       ├── AuthContext.jsx  → Auth state management
│   │       ├── RequireAuth.jsx  → Protected route wrapper
│   │       └── api.js           → Auth API calls
│   │
│   ├── lib/                  → Utilities
│   │   └── axios.js          → Axios instance dengan baseURL
│   │
│   ├── styles/               → Global styles
│   │   └── global.css        → Tailwind directives + CSS vars
│   │
│   ├── App.jsx               → Root component + routing
│   ├── main.jsx              → Entry point
│   └── index.css             → Import global.css
│
├── public/                   → Static assets (favicon, images)
│
├── dist/                     → Build output (git ignored)
│
├── index.html                → HTML template
├── vite.config.js            → Vite config (proxy, plugins)
├── tailwind.config.js        → Tailwind custom tokens
├── postcss.config.js         → PostCSS config
├── package.json              → NPM dependencies
└── .gitignore                → Git ignore (node_modules, dist)
```

### File Penting Frontend

| File | Fungsi | Kapan Edit |
|---|---|---|
| `src/App.jsx` | Root routing & auth wrapper | Tambah route baru |
| `src/features/auth/AuthContext.jsx` | Auth state global | Ubah auth logic |
| `src/lib/axios.js` | API client config | Ganti backend URL |
| `src/styles/global.css` | Tailwind + design tokens | Tambah CSS custom |
| `tailwind.config.js` | Custom colors, fonts, radius | Ubah design token |
| `vite.config.js` | Proxy ke backend | Ganti port backend |
| `index.html` | Font imports, meta tags | PWA config, SEO |

### Commands Frontend

```bash
# Development
npm run dev                # Jalankan dev server (port 5173/5174)
npm run build              # Build production
npm run preview            # Preview production build

# Package management
npm install                # Install dependencies
npm install <package>      # Install package baru
npm update                 # Update packages
```

---

## 🔄 Hubungan Backend ↔ Frontend

### Authentication Flow

```
1. Frontend (Login.jsx)
   ↓ POST /api/login
   
2. Backend (AuthController@login)
   ↓ Validate credentials
   ↓ Generate Sanctum token
   ↓ Return { user, token }
   
3. Frontend (AuthContext)
   ↓ Save token to localStorage
   ↓ Set axios default header
   ↓ Redirect ke dashboard
```

### API Communication

**Backend Routes:**
```php
// routes/api.php
Route::post('/login', [AuthController::class, 'login']);
Route::post('/register', [AuthController::class, 'register']);

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user', fn() => auth()->user());
});
```

**Frontend API Calls:**
```javascript
// src/features/auth/api.js
import axios from '@/lib/axios';

export async function loginRequest({ email, password }) {
  const { data } = await axios.post('/api/login', { email, password });
  return data; // { user, token }
}

export async function logoutRequest() {
  await axios.post('/api/logout');
}
```

### CORS Setup

**Backend:**
```php
// config/cors.php
'paths' => ['api/*', 'sanctum/csrf-cookie'],
'allowed_origins' => [env('FRONTEND_URL', 'http://localhost:5173')],
'supports_credentials' => true,
```

**Frontend:**
```javascript
// src/lib/axios.js
const instance = axios.create({
  baseURL: 'http://localhost:8000',
  withCredentials: true, // Penting untuk Sanctum
});
```

---

## 📂 Folder yang Bisa Dihapus

### Safe to Delete (Development):
- ✅ `backend/vendor/` - Re-generate dengan `composer install`
- ✅ `frontend/node_modules/` - Re-generate dengan `npm install`
- ✅ `frontend/dist/` - Re-generate dengan `npm run build`
- ✅ `backend/storage/logs/*.log` - Log files
- ✅ `backend/.agents/` dan `backend/.claude/` - AI skills (opsional)

### JANGAN Dihapus:
- ❌ `backend/app/` - Application code
- ❌ `backend/database/migrations/` - Database schema
- ❌ `frontend/src/` - Source code
- ❌ `backend/.env` - Environment config
- ❌ `.git/` - Git history

---

## 🗄️ Database (MySQL)

### Tables Schema

```
qiw_db
├── users                    → Customer & partner accounts
├── personal_access_tokens   → Sanctum API tokens
├── sessions                 → User sessions
├── cache / cache_locks      → Application cache
├── jobs / job_batches       → Queue system
├── failed_jobs              → Failed queue jobs
├── migrations               → Migration history
└── password_reset_tokens    → Password reset
```

### Database Connection

```env
# backend/.env
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=qiw_db
DB_USERNAME=thomas
DB_PASSWORD=123456
```

---

## 🚀 Development Workflow

### 1. Setup Awal

```bash
# Backend
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate:fresh --seed

# Frontend
cd frontend
npm install
```

### 2. Development Servers

```bash
# Terminal 1 - Backend
cd backend
php artisan serve
# → http://localhost:8000

# Terminal 2 - Frontend
cd frontend
npm run dev
# → http://localhost:5174
```

### 3. Test Login

- Buka: http://localhost:5174/login
- Email: `customer@qiw.test`
- Password: `password`

---

## 📝 Naming Conventions

### Backend (Laravel)
- **Models:** `User`, `Order`, `LaundryService` (singular, PascalCase)
- **Controllers:** `AuthController`, `OrderController` (PascalCase + Controller)
- **Migrations:** `2024_01_01_create_users_table` (snake_case)
- **Routes:** `/api/orders`, `/api/laundry-services` (kebab-case)
- **Database:** `users`, `laundry_services` (snake_case, plural)

### Frontend (React)
- **Components:** `Button.jsx`, `AppBar.jsx` (PascalCase)
- **Hooks:** `useAuth.js`, `useFetch.js` (camelCase, starts with 'use')
- **Utils:** `formatDate.js`, `api.js` (camelCase)
- **Folders:** `components/`, `features/`, `lib/` (lowercase)
- **CSS:** `global.css`, `tailwind.config.js` (kebab-case atau camelCase)

---

## 🔍 Quick Reference

### Tambah Halaman Baru (Frontend)

1. Buat component: `src/customer/OrderHistory.jsx`
2. Tambah route di `src/App.jsx`:
   ```jsx
   <Route path="/riwayat" element={<OrderHistory />} />
   ```
3. Tambah link di navigation

### Tambah API Endpoint (Backend)

1. Buat controller:
   ```bash
   php artisan make:controller OrderController --api
   ```
2. Tambah route di `routes/api.php`:
   ```php
   Route::get('/orders', [OrderController::class, 'index']);
   ```
3. Test dengan Postman atau frontend

### Tambah Database Table

1. Buat migration:
   ```bash
   php artisan make:migration create_orders_table
   ```
2. Edit `database/migrations/xxxx_create_orders_table.php`
3. Jalankan:
   ```bash
   php artisan migrate
   ```

---

## 📚 Resources

- **Laravel 13 Docs:** https://laravel.com/docs/13.x
- **React Docs:** https://react.dev
- **Tailwind CSS Docs:** https://tailwindcss.com/docs
- **Vite Docs:** https://vite.dev
- **STYLE.md:** Panduan desain UI/UX aplikasi QIW

---

## 🔖 Tech Stack Summary

| Component | Version | Released |
|---|---|---|
| **Backend** | | |
| PHP | 8.5.4 | 2026 |
| Laravel Framework | 13.44.1 | 2026 |
| MySQL | 8.4.13 | 2024 |
| **Frontend** | | |
| Node.js | 24.18.0 | 2026 |
| NPM | 11.16.0 | 2026 |
| React | 19.3.1 | 2024 |
| Vite | 8.4.0 | 2026 |
| Tailwind CSS | 3.4.1 | 2024 |
| React Router | 7.x | 2024 |

> **Note:** Project ini menggunakan versi cutting-edge (Laravel 13, PHP 8.5, Vite 8, Node 24) yang masih dalam development/early release di tahun 2026.

---

**Last Updated:** 27 November 2024  
**Project:** QIW - Aplikasi Laundry Marketplace
