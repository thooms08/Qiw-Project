# Dokumentasi Struktur Project QIW

## 📁 Folder & File Khusus

### 1. `.claude/` dan `.agents/`
**Lokasi:** `/backend/.claude/` dan `/backend/.agents/`

**Fungsi:** 
- Folder konfigurasi untuk **AI Assistants** (Claude AI, Cursor AI, Windsurf, dll)
- Berisi **skills** (kemampuan khusus) yang bisa dipakai AI saat membantu development

**Struktur:**
```
.claude/
└── skills/
    ├── deploying-to-cloud/     → Panduan deploy ke Laravel Cloud
    ├── infer-conventions/      → Panduan baca konvensi project
    ├── laravel-best-practices/ → Best practices Laravel
    ├── tailwindcss-development/→ Panduan Tailwind CSS
    └── testing-best-practices/ → Panduan testing Laravel
```

**Cara Kerja:**
- AI akan membaca file `SKILL.md` di setiap folder
- Skill teraktivasi otomatis saat AI kerja di domain yang relevan
- Contoh: Saat deploy, skill `deploying-to-cloud` aktif otomatis

**Kapan Dipakai:**
- Saat kamu minta AI untuk:
  - Deploy aplikasi
  - Buat test
  - Styling dengan Tailwind
  - Follow Laravel best practices

---

### 2. ~~jora+_db~~ (DIHAPUS - Project Pakai MySQL)
**Status:** ❌ **TIDAK DIPAKAI**

**Dulu:**
- SQLite database untuk development lokal
- Sudah dihapus karena project ini menggunakan MySQL

**Setup Database Sekarang:**
```env
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=qiw_db
DB_USERNAME=thomas
DB_PASSWORD=123456
```

**Tables yang Ada:**
- `users` - User accounts (customer & partner)
- `personal_access_tokens` - Sanctum API tokens
- `sessions` - User sessions
- `cache`, `cache_locks` - Cache storage
- `jobs`, `job_batches`, `failed_jobs` - Queue system
- `migrations` - Migration history
- `password_reset_tokens` - Password reset

**Commands:**
```bash
# Lihat info database
php artisan db:show

# Run migration
php artisan migrate

# Run seeder
php artisan db:seed
```

---

### 3. `opencode.json`
**Lokasi:** `/backend/opencode.json`

**Fungsi:**
- Konfigurasi untuk **MCP (Model Context Protocol)** server
- Menghubungkan AI dengan Laravel application context
- Laravel Boost MCP server configuration

**Isi File:**
```json
{
    "$schema": "https://opencode.ai/config.json",
    "mcp": {
        "laravel-boost": {
            "type": "local",
            "enabled": true,
            "command": ["php", "artisan", "boost:mcp"]
        }
    }
}
```

**Cara Kerja:**
- MCP server menyediakan **tools** khusus Laravel untuk AI:
  - `database-query` - Query database langsung
  - `database-schema` - Inspect table structure
  - `search-docs` - Cari dokumentasi Laravel/packages
  - `browser-logs` - Baca browser logs/errors
  - `get-absolute-url` - Generate URL yang benar

**Kapan Dipakai:**
- Setiap kali AI butuh akses ke Laravel context
- Otomatis aktif saat AI assistants jalan
- Contoh: AI bisa query database tanpa menulis tinker code

---

## 📂 Frontend Components Structure

### 4. `components/layout/`
**Lokasi:** `/frontend/src/components/layout/`

**Fungsi:** Komponen untuk **struktur halaman** (layout, navigation, container)

#### File-file:

**a) `AppBar.jsx`**
```
Fungsi: Top navigation bar dengan back button dan title
Props:
  - title: string (judul halaman)
  - showBack: boolean (tampilkan tombol back)
  - actions: ReactNode (tombol aksi di kanan)
  - className: string (custom styling)

Kapan Pakai:
  - Semua halaman yang butuh header
  - Detail page dengan back button
  - Page dengan action buttons (edit, delete, dll)

Contoh:
  <AppBar title="Detail Pesanan" showBack />
  <AppBar 
    title="Profil" 
    actions={<button>Edit</button>}
  />
```

**b) `BottomNav.jsx`**
```
Fungsi: Bottom navigation untuk mobile (4-5 menu utama)
Props:
  - items: array of { to, label, icon }

Kapan Pakai:
  - Main navigation di mobile
  - 4-5 menu utama (Beranda, Riwayat, Bantuan, Profil)
  - Otomatis hidden di desktop (lg:hidden)

Contoh:
  const navItems = [
    { to: '/', label: 'Beranda', icon: <HomeIcon /> },
    { to: '/riwayat', label: 'Riwayat', icon: <HistoryIcon /> },
  ];
  <BottomNav items={navItems} />
```

**c) `PageContainer.jsx`**
```
Fungsi: Container untuk konten halaman dengan padding & max-width
Props:
  - children: ReactNode (konten halaman)
  - className: string (custom styling)

Kapan Pakai:
  - Semua halaman untuk wrap konten
  - Otomatis responsive:
    - Mobile: max-w-screen-sm
    - Desktop: max-w-screen-xl
  - Sudah include padding dan spacing untuk bottom nav

Contoh:
  <PageContainer>
    <h1>Konten Halaman</h1>
    <p>Lorem ipsum...</p>
  </PageContainer>
```

---

### 5. `components/ui/`
**Lokasi:** `/frontend/src/components/ui/`

**Fungsi:** Komponen **reusable UI elements** (button, input, alert, icons)

#### File-file:

**a) `Button.jsx`**
```
Fungsi: Tombol dengan 4 variants sesuai STYLE.md
Props:
  - variant: 'primary' | 'secondary' | 'ghost' | 'destructive'
  - isLoading: boolean (tampilkan spinner)
  - fullWidth: boolean (lebar penuh)
  - disabled: boolean
  - onClick: function
  - type: 'button' | 'submit' | 'reset'

Variants:
  - primary: bg-brand (merah) untuk aksi utama
  - secondary: bg-link-light (biru muda) untuk aksi sekunder
  - ghost: tanpa background, hanya teks link
  - destructive: bg-brand-light (merah muda) untuk hapus/cancel

Kapan Pakai:
  - Semua tombol di aplikasi
  - Form submit
  - Action buttons
  - Destructive actions (dengan konfirmasi)

Contoh:
  <Button variant="primary" fullWidth>
    Simpan
  </Button>
  <Button variant="secondary" onClick={handleCancel}>
    Batal
  </Button>
  <Button variant="destructive" isLoading={loading}>
    Hapus Akun
  </Button>
```

**b) `Input.jsx`**
```
Fungsi: Text input field dengan label, error state, hint
Props:
  - id: string
  - label: string (label di atas input)
  - type: 'text' | 'email' | 'password' | 'tel' | 'number'
  - error: string (pesan error, tampilkan dengan ikon)
  - hint: string (helper text di bawah input)
  - required: boolean (tampilkan * merah)
  - value, onChange, placeholder, dll (standard input props)

Features:
  - Label selalu di atas (bukan placeholder)
  - Error dengan ikon warning merah
  - Focus ring biru (ring-link)
  - Height 48px (h-12)
  - Font 16px (mencegah zoom di iOS)

Kapan Pakai:
  - Semua form input
  - Login/register form
  - Profile edit
  - Search bar (pakai type="search")

Contoh:
  <Input
    label="Email"
    type="email"
    required
    value={email}
    onChange={(e) => setEmail(e.target.value)}
    error={errors.email}
    hint="Pakai email yang masih aktif"
  />
```

**c) `Alert.jsx`**
```
Fungsi: Alert box untuk notifikasi inline (bukan toast)
Props:
  - variant: 'error' | 'success' | 'info' | 'warning'
  - children: string (pesan alert)
  - className: string

Variants & Warna:
  - error: bg-brand-light + text-danger (merah)
  - success: bg-green-50 + text-success (hijau)
  - info: bg-link-light + text-link-dark (biru)
  - warning: bg-accent-light + text-accent-dark (kuning)

Features:
  - Ikon otomatis sesuai variant
  - Border + background tint
  - Rounded corners (rounded-btn)

Kapan Pakai:
  - Error messages di form
  - Success confirmation
  - Info banner
  - Warning sebelum aksi destructive

Contoh:
  {generalError && (
    <Alert variant="error">
      {generalError}
    </Alert>
  )}
  
  <Alert variant="info">
    Email verifikasi sudah dikirim. Cek inbox kamu.
  </Alert>
```

**d) `icons.jsx`**
```
Fungsi: Library ikon custom untuk aplikasi
Available Icons:
  - HomeIcon - Beranda
  - HistoryIcon - Riwayat
  - HelpIcon - Bantuan
  - UserIcon - Profil/User
  - StoreIcon - Toko/Laundry
  - LogoutIcon - Keluar
  - ChevronRightIcon - Panah kanan
  - MailIcon - Email
  - LockIcon - Password
  - InfoIcon - Informasi

Props:
  - size: number (default 20, bisa 24)
  - label: string (accessibility label)
  - className: string

Features:
  - Stroke 2px (modern & clean)
  - Inherit currentColor (ikut warna teks parent)
  - Accessible (aria-label)

Kapan Pakai:
  - Bottom navigation icons
  - Form field icons
  - List item icons
  - Button icons

Contoh:
  <HomeIcon size={22} />
  <MailIcon className="text-link" />
  <ChevronRightIcon size={18} />
```

---

## 📋 Kapan Pakai Komponen Apa?

### Layout Components (Use Every Page)
```jsx
function MyPage() {
  return (
    <div className="flex flex-col min-h-dvh bg-canvas">
      <AppBar title="Judul Halaman" showBack />
      
      <PageContainer>
        {/* Konten halaman di sini */}
      </PageContainer>
      
      <BottomNav items={navItems} />
    </div>
  );
}
```

### Form Pattern
```jsx
<form onSubmit={handleSubmit}>
  {generalError && (
    <Alert variant="error">{generalError}</Alert>
  )}
  
  <Input
    label="Email"
    type="email"
    value={email}
    onChange={(e) => setEmail(e.target.value)}
    error={errors.email}
  />
  
  <Input
    label="Password"
    type="password"
    value={password}
    onChange={(e) => setPassword(e.target.value)}
    error={errors.password}
  />
  
  <Button
    type="submit"
    variant="primary"
    fullWidth
    isLoading={isSubmitting}
  >
    Masuk
  </Button>
</form>
```

### List Item Pattern
```jsx
<ul className="divide-y divide-line">
  {items.map(item => (
    <li key={item.id}>
      <a href={`/item/${item.id}`} className="flex items-center gap-4 py-4">
        <StoreIcon size={22} className="text-link" />
        <div className="flex-1">
          <h3 className="font-semibold text-ink-900">{item.name}</h3>
          <p className="text-sm text-ink-500">{item.description}</p>
        </div>
        <ChevronRightIcon size={18} className="text-ink-300" />
      </a>
    </li>
  ))}
</ul>
```

---

## 🎯 Summary

| Folder/File | Fungsi | Kapan Dipakai |
|---|---|---|
| `.claude/` & `.agents/` | AI skills & guidelines | Otomatis saat AI membantu development |
| ~~`jora+_db`~~ | ❌ Dihapus - Project pakai MySQL | - |
| `opencode.json` | MCP server config | AI tools untuk Laravel (query, schema, docs) |
| `components/layout/` | Layout structure (AppBar, BottomNav, Container) | Setiap halaman butuh struktur |
| `components/ui/` | Reusable UI (Button, Input, Alert, Icons) | Form, actions, notifications |

**Rule of Thumb:**
- **Layout components** = struktur halaman (header, nav, container)
- **UI components** = elemen yang dipakai berulang (button, input, alert)
- **AI folders** = panduan & tools untuk AI assistants
- **Config files** = sambungan AI dengan Laravel context
