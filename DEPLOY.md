# Deploy Blazt Go (Ubuntu + Docker + nginx + Cloudflare Tunnel)

Semua proses jalan dari satu `docker-compose.yml`:

| Profile | Service | Isi |
|---|---|---|
| (selalu) | postgres, redis, rabbitmq, minio, typesense, centrifugo, waha-gows | Infrastruktur |
| `app` | migrate, web, scheduler, worker-sender, worker-default, nginx | Aplikasi (satu image, beda perintah) |
| `tunnel` | cloudflared | HTTPS publik tanpa buka port |
| `backup` | backup-postgres, backup-minio | Backup otomatis tiap 24 jam |
| `ops` | logs (Dozzle) | Lihat log semua container di browser |

## 1. Siapkan server

```bash
# Ubuntu 24.04: install Docker Engine + compose plugin
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER   # logout lalu login lagi

git clone <repo> blazt-go && cd blazt-go
cp .env.example .env            # nilai untuk docker compose
cp web/.env.example web/.env    # nilai untuk aplikasi
```

Isi kedua file `.env`. Semua password dan secret dibuat baru untuk production, misalnya dengan `openssl rand -base64 32`. Bagian yang wajib diubah:

**`.env` (root)**
- `DB_PASSWORD`, `REDIS_PASSWORD`, `RABBITMQ_PASSWORD`, `MINIO_SECRET_KEY`, `TYPESENSE_API_KEY`, semua `CENTRIFUGO_*`, `WAHA_GOWS_API_KEY`, `WAHA_GOWS_DASHBOARD_PASSWORD`
- `APP_DOMAIN=app.domainkamu.com` dan `S3_DOMAIN=s3.domainkamu.com`
- `CENTRIFUGO_ALLOWED_ORIGINS=https://app.domainkamu.com`
- `CLOUDFLARE_TUNNEL_TOKEN` (langkah 3)

**`web/.env`**
- `NODE_ENV=production`, `APP_KEY` baru (`node ace generate:key` atau `openssl rand -base64 32`)
- `APP_URL=https://app.domainkamu.com`
- `CENTRIFUGO_WS_URL=wss://app.domainkamu.com/connection/websocket`
- `MINIO_PUBLIC_URL=https://s3.domainkamu.com`, dipakai browser untuk upload media
- `SESSION_DRIVER=cookie`, `LIMITER_STORE=redis`
- Password DB, Redis, RabbitMQ, MinIO dan kunci WAHA harus sama dengan `.env` root

Host internal (postgres, redis, minio, dan lainnya) tidak perlu diubah: compose sudah mengarahkannya ke nama service di jaringan docker.

## 2. Jalankan

```bash
docker compose up -d                         # infrastruktur
docker compose --profile app up -d --build   # build image, migrate, lalu web + worker + nginx
docker compose ps                            # semua harus "running" / "healthy"
```

Admin pertama dibuat dari `DEFAULT_ADMIN_EMAIL` / `DEFAULT_ADMIN_PASSWORD` di `web/.env`:

```bash
docker compose --profile app run --rm web node ace db:seed
```

Ganti password admin setelah login pertama.

Update versi baru:

```bash
git pull
docker compose --profile app up -d --build   # migrate jalan otomatis sebelum web/worker start
```

Jumlah worker bisa ditambah kalau antrean sering menumpuk (lihat Admin, Kesehatan sistem):

```bash
docker compose --profile app up -d --scale worker-default=2
```

Untuk itu, hapus dulu `container_name` di service yang mau di-scale.

## 3. Cloudflare Tunnel (HTTPS publik)

1. Di Cloudflare Zero Trust buka **Networks → Tunnels → Create a tunnel → Cloudflared**, beri nama `blazt-go`, lalu salin **token**-nya ke `CLOUDFLARE_TUNNEL_TOKEN` di `.env` root.
2. Di tab **Public Hostname** tambahkan dua hostname, dua-duanya ke nginx:
   - `app.domainkamu.com` → `http://nginx:80`
   - `s3.domainkamu.com` → `http://nginx:80`
3. Jalankan tunnel:

```bash
docker compose --profile app --profile tunnel up -d
```

Catatan:
- Tidak ada port yang perlu dibuka di firewall. Semua port di compose hanya terbuka di `127.0.0.1`.
- Webhook WAHA tetap lewat jaringan docker internal (`http://web:3333`), tidak lewat internet.
- Webhook Meta (WABA) diisi di Meta Developer dengan `https://app.domainkamu.com/webhooks/meta`.
- Callback Google login: `https://app.domainkamu.com/oauth/google/callback` (sesuaikan `GOOGLE_CALLBACK_URL`).
- MinIO punya domain sendiri (bukan path) karena URL upload ditandatangani untuk host tersebut.

## 4. Backup

```bash
docker compose --profile backup up -d        # backup tiap 24 jam, simpan 14 hari
docker compose --profile backup run --rm backup-postgres once   # backup sekarang
docker compose --profile backup run --rm backup-minio once
```

Hasilnya ada di `./backups` (atur dengan `BACKUP_DIR`, `BACKUP_KEEP_DAYS`, `BACKUP_INTERVAL_HOURS`):

- `backups/postgres/<waktu>/`: satu file `.dump` per database (aplikasi dan sesi WAHA) plus `globals.sql` (role)
- `backups/minio/current/`: salinan semua bucket. File yang berubah atau terhapus disimpan di `backups/minio/history/<waktu>/`

Salin folder `backups` ke tempat lain secara rutin (rclone ke Google Drive/S3, atau rsync ke server lain). Backup yang hanya ada di server yang sama tidak menolong kalau disknya rusak.

**Restore Postgres** (contoh database aplikasi):

```bash
docker compose --profile app stop web scheduler worker-sender worker-default
docker exec -i blazt-go-postgres dropdb -U postgres --force blazt-go
docker exec -i blazt-go-postgres createdb -U postgres blazt-go
docker exec -i blazt-go-postgres pg_restore -U postgres -d blazt-go --no-owner < backups/postgres/<waktu>/blazt-go.dump
docker compose --profile app start web scheduler worker-sender worker-default
```

Sesi WhatsApp (`waha_gows*.dump`) di-restore dengan cara yang sama, dengan WAHA dihentikan dulu.

**Restore MinIO:**

```bash
docker compose --profile backup run --rm --entrypoint rclone backup-minio copy /backups/minio/current minio:
```

Lalu bangun ulang index pencarian:

```bash
docker compose --profile app run --rm web node ace search:reindex
```

## 5. Log

- Setiap proses menulis log JSON satu baris per kejadian. Setiap baris memuat `role` (web, scheduler, worker-sender, ...) dan request HTTP memuat `request_id`. Response juga membawa header `X-Request-Id` untuk melacak error yang dilaporkan user.
- Lihat dari terminal: `docker compose logs -f web worker-sender`
- Lihat dari browser: `docker compose --profile ops up -d logs`, lalu buka `http://localhost:8080` lewat SSH tunnel (`ssh -L 8080:localhost:8080 user@server`)
- Log dirotasi otomatis: 10 MB x 3 file per container
- Kalau perlu simpan ke file, set `LOG_FILE=/app/tmp/logs/app.log` di `web/.env`

## 6. Keamanan yang sudah aktif

- Rate limit:
  - login, signup dan reset password: 8 kali per menit per IP, lalu diblok 15 menit
  - semua request aplikasi: 600 per menit per user
  - aksi berat (import, export, mulai validator atau campaign, upload, tambah device, sync WABA): 30 per menit per user
  - webhook Meta: 3000 per menit per IP
- IP asli user dibaca dari header proxy, hanya kalau request datang dari jaringan privat (nginx/cloudflared)
- Cookie `secure` di production, CSRF aktif, password/token/cookie tidak pernah ditulis ke log
- Semua aksi penting tercatat di Admin, Audit log

## 7. Test

```bash
cd web
node ace test            # unit + functional
node ace test unit       # hanya unit (tanpa database)
```

Test memakai database Postgres sendiri (`blazt_go_test`, dibuat otomatis), Redis DB 7 dan port 3339. Jadi aman dijalankan sambil server dev menyala. Test menolak jalan kalau nama database-nya tidak mengandung kata "test".
