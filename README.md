::: {align="center"}
`<img width="1200" height="475" alt="UB Sport Center" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />`{=html}
```{=html}
<h1>
```
UB Sport Center
```{=html}
</h1>
```
```{=html}
<p>
```
Sistem manajemen pusat olahraga berbasis RFID
```{=html}
</p>
```
:::

# Kelompok 1

   No.  Nama                              NIM
  ----- -------------------------- -----------------
    1   Adrian Maulana Rahman       264140807111024
    2   Adlan Muhammad Arka         264140807111019
    3   Muhammad Salman Alfachri    264140807111022

------------------------------------------------------------------------

## Tentang Proyek

UB Sport Center merupakan aplikasi untuk membantu pengelolaan aktivitas
pusat olahraga. Sistem ini mendukung pencatatan kehadiran menggunakan
RFID, pengelolaan loker, serta pemantauan aktivitas melalui dashboard.

Aplikasi dikembangkan menggunakan TypeScript. Proyek menyediakan backend
Node.js dengan SQLite.



## Teknologi

-   TypeScript
-   Node.js dan npm
-   SQLite
-   Vite

## Persyaratan

Pastikan perangkat sudah memiliki:

-   [Node.js](https://nodejs.org/) versi LTS
-   npm (biasanya sudah termasuk dalam instalasi Node.js)
-   Visual Studio Code (disarankan)

## Instalasi dan Menjalankan Aplikasi

### 1. Unduh proyek

Clone repository atau unduh source code proyek, kemudian buka folder
proyek di Visual Studio Code.

### 2. Instal dependensi

Buka terminal melalui **Terminal → New Terminal**, lalu jalankan:

``` bash
npm install
```

### 3. Atur API key Gemini

Buat atau buka file `.env.local` di folder utama proyek, kemudian isi
API key Gemini:

``` env
GEMINI_API_KEY=masukkan_api_key_gemini
```

Ganti `masukkan_api_key_gemini` dengan API key milik sendiri. Jangan
membagikan API key atau mengunggah file rahasia ke repository publik.

### 4. Jalankan aplikasi

``` bash
npm run dev
```

Secara default, aplikasi Node.js berjalan di:

http://localhost:3000

## Membuat Akun Admin (Backend Node.js + SQLite)

Dashboard memerlukan akun staf. Untuk membuat akun admin pertama,
jalankan perintah berikut melalui PowerShell dari folder utama proyek:

``` powershell
$env:STAFF_NAME = "Admin UB"
$env:STAFF_EMAIL = "admin@ub.ac.id"
$env:STAFF_ROLE = "admin"
$securePassword = Read-Host "Password admin (minimal 10 karakter)" -AsSecureString
$passwordPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)

try {
  $env:STAFF_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPtr)
  npm run create:staff
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPtr)
  Remove-Item Env:STAFF_NAME,Env:STAFF_EMAIL,Env:STAFF_ROLE,Env:STAFF_PASSWORD -ErrorAction SilentlyContinue
}
```

Password diminta melalui prompt dan disimpan dalam bentuk hash. Untuk
membuat akun staf tambahan, ubah nama dan email serta atur `STAFF_ROLE`
menjadi `staff`.

## Implementasi TypeScript dan Pengujian

Implementasi layanan pusat olahraga terdapat pada
`server/gymService.ts`.

Bagian yang diterapkan meliputi:

-   **Variabel dan tipe data:** penggunaan tipe `string`, `number`, dan
    `boolean`, serta definisi `FullAppState` dan `KioskTapOutcome`.
-   **Operator dan ekspresi:** normalisasi UID, penggunaan nilai default
    (`??`), perbandingan status, dan perhitungan durasi sesi.
-   **Seleksi kondisi:** `processKioskTap` menangani kondisi perangkat
    offline, tap duplikat, penolakan, tap masuk, dan tap keluar.
-   **Perulangan dan koleksi:** `getFullState` menyusun data menggunakan
    array dan `Map`; `autoCloseOverdueSessionsDb` memproses sesi yang
    masih terbuka.
-   **Function, parameter, dan return:** `getFullState(db, nowMs)`,
    `processKioskTap(db, input)`, dan
    `autoCloseOverdueSessionsDb(db, actorLabel, nowMs)` memiliki
    tanggung jawab serta hasil yang berbeda.

Untuk menjalankan pengujian dan pemeriksaan kode, gunakan:

``` bash
npm test
npm run lint
```

File pengujian yang tersedia:

-   `server/gymService.test.ts` --- menguji tap masuk dan keluar, batas
    tap harian, ketersediaan loker, dan konfirmasi pengembalian.
-   `server/auth.test.ts` --- menguji akses sebelum login, login gagal
    dan berhasil, serta logout.

------------------------------------------------------------------------

## Catatan

-   Backend aplikasi menggunakan Node.js + SQLite.
-   Pastikan file `.env.local` dan token rahasia tidak dibagikan ke
    publik.
-   Perintah dan konfigurasi di atas ditujukan untuk lingkungan
    pengembangan lokal.
