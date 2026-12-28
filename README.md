# IPT KATALOG — Cloudflare Pages + GitHub (Akses Aman di Cina)

Website katalog foto, subfolder, dan PDF tanpa bergantung pada Google Drive API, sehingga foto dan PDF **bisa dibuka di Cina tanpa VPN**.

---

## 📁 Struktur Folder

```text
.
├── index.html                        # Tampilan katalog (baca catalog.json)
├── catalog.json                      # Daftar isi otomatis (dibuat oleh script)
├── generate-catalog.js               # Script pembuat catalog.json
├── .github/workflows/update-catalog.yml  # GitHub Actions otomatis
└── media/                            # Taruh folder, foto & PDF di sini
```

---

## 🚀 Langkah 1: Push ke GitHub

Upload semua file di folder ini (termasuk folder `media/` dan `.github/`) ke repository GitHub Anda (branch `main`).

> Pastikan di GitHub: **Settings → Actions → General → Workflow permissions** disetel ke **Read and write permissions**, supaya GitHub Actions bisa meng-update `catalog.json` otomatis.

---

## ☁️ Langkah 2: Deploy Gratis ke Cloudflare Pages

1. Buka [dash.cloudflare.com](https://dash.cloudflare.com) dan login/daftar gratis.
2. Masuk ke **Workers & Pages → Create → Pages → Connect to Git**.
3. Pilih repository GitHub katalog Anda.
4. Di pengaturan build:
   - **Framework preset:** `None`
   - **Build command:** *(kosongkan)*
   - **Build output directory:** `/` *(atau titik `.`)*
5. Klik **Save and Deploy**.
6. Tunggu ±1 menit. Website Anda langsung online di `https://nama-project.pages.dev` (atau bisa hubungkan custom domain sendiri agar makin stabil di Cina).

---

## 📤 Langkah 3: Cara Upload Foto & PDF Nanti

### Cara A: Langsung lewat Website GitHub (HP / Laptop)
1. Buka repository GitHub Anda → masuk ke folder `media/`.
   - Untuk membuat subfolder baru: klik **Add file → Create new file**, ketik `media/NamaFolder/.gitkeep`, lalu commit.
2. Klik **Add file → Upload files**.
3. Drag & drop foto (`.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`, `.bmp`, `.avif`) atau file `.pdf`.
4. Klik **Commit changes**.
5. **Selesai!** GitHub Actions otomatis menjalankan `generate-catalog.js` untuk meng-update `catalog.json`, lalu Cloudflare Pages otomatis men-deploy ulang dalam ±1 menit.

### Cara B: Lewat Laptop (GitHub Desktop / Git)
1. Masukkan folder, foto, dan PDF ke dalam folder `media/` di komputer.
2. *(Opsional)* Jalankan `node generate-catalog.js` di terminal untuk memperbarui `catalog.json` secara lokal.
3. Commit dan Push ke GitHub.

---

### Cara C: Sync Otomatis dari Google Drive (Tanpa Download/Upload Manual)
1. Pastikan folder Google Drive (`1ByH0RUdSP5jXRON37vvwGLBM44xvdLBt`) disetel ke **"Siapa saja yang memiliki link" (Viewer)**.
2. Di GitHub repo Anda: buka **Settings → Secrets and variables → Actions → New repository secret**:
   - **Name:** `GDRIVE_API_KEY`
   - **Secret:** masukkan Google Drive API Key Anda (`AIzaSy...`)
3. Robot GitHub Actions (`Sync Google Drive to Catalog`) akan otomatis berjalan **setiap 6 jam**, atau bisa Anda jalankan kapan saja dari tab **Actions → Sync Google Drive to Catalog → Run workflow**.

---

## ⚠️ Batas & Tips

- **Ukuran file:** Maks. **25 MB per file** di Cloudflare Pages. Kompres foto ke ±150–300 KB agar cepat terbuka di HP & jaringan Cina.
- **Nama file:** Bebas (mendukung spasi dan huruf Mandarin/中文), hindari karakter khusus seperti `#`, `?`, atau `%`.
- **Preview PDF di HP:** Jika browser HP tidak menampilkan preview PDF di dalam modal, pengunjung bisa menekan tombol **Buka File** atau ikon **Download** di kanan atas.
