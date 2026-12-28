/**
 * Sinkronisasi otomatis folder Google Drive ke folder lokal media/
 * Menggunakan Node.js 20+ (tanpa library tambahan)
 *
 * Env yang dibutuhkan:
 *   GDRIVE_API_KEY   : Google Drive API Key (wajib)
 *   GDRIVE_FOLDER_ID : ID Folder Google Drive (default: 1ByH0RUdSP5jXRON37vvwGLBM44xvdLBt)
 */

const fs = require("fs");
const path = require("path");
const { Readable } = require("stream");
const { finished } = require("stream/promises");

const DEFAULT_FOLDER_ID = "1ByH0RUdSP5jXRON37vvwGLBM44xvdLBt";
const API_KEY = (process.env.GDRIVE_API_KEY || "").trim();
const ROOT_FOLDER_ID = (process.env.GDRIVE_FOLDER_ID || DEFAULT_FOLDER_ID).trim();
const MEDIA_DIR = path.join(__dirname, "media");
const MAX_FILE_BYTES = 25 * 1024 * 1024; // Batas maksimal per file Cloudflare Pages (25 MB)
const DOWNLOAD_DELAY_MS = 350; // Jeda agar tidak terkena limit anti-bot Google

if (!API_KEY) {
  console.error("ERROR: GDRIVE_API_KEY belum disetel.");
  console.error("Tambahkan GDRIVE_API_KEY di GitHub Settings -> Secrets and variables -> Actions.");
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function sanitizeName(name) {
  return String(name || "untitled")
    .replace(/[\\/:*?"<>|#%]/g, "_")
    .trim();
}

async function listDriveFiles(folderId) {
  const files = [];
  let pageToken = "";

  do {
    const url = new URL("https://www.googleapis.com/drive/v3/files");
    url.searchParams.set("q", `'${folderId}' in parents and trashed = false`);
    url.searchParams.set("key", API_KEY);
    url.searchParams.set("fields", "nextPageToken, files(id, name, mimeType, size)");
    url.searchParams.set("pageSize", "1000");
    url.searchParams.set("supportsAllDrives", "true");
    url.searchParams.set("includeItemsFromAllDrives", "true");
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    const res = await fetch(url);
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Drive API list error (${res.status}): ${errText}`);
    }

    const data = await res.json();
    if (Array.isArray(data.files)) {
      files.push(...data.files);
    }
    pageToken = data.nextPageToken || "";
  } while (pageToken);

  return files;
}

class RateLimitError extends Error {
  constructor(message) {
    super(message);
    this.name = "RateLimitError";
  }
}

async function downloadDriveFile(fileId, destPath) {
  const url = new URL(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`);
  url.searchParams.set("alt", "media");
  url.searchParams.set("key", API_KEY);
  url.searchParams.set("supportsAllDrives", "true");

  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url);
    if (res.ok) {
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      const tempPath = `${destPath}.tmp`;
      const fileStream = fs.createWriteStream(tempPath);
      await finished(Readable.fromWeb(res.body).pipe(fileStream));
      fs.renameSync(tempPath, destPath);
      return;
    }

    const errText = await res.text();
    const isGoogleSorry =
      res.status === 403 &&
      (errText.includes("automated queries") || errText.includes("Sorry..."));

    if (isGoogleSorry) {
      throw new RateLimitError(
        `Google sementara membatasi download beruntun (403) pada file ${fileId}.`
      );
    }

    if ((res.status === 429 || res.status >= 500) && attempt < 3) {
      await sleep(attempt * 3000);
      continue;
    }

    throw new Error(`Gagal download ${fileId} (${res.status}): ${errText}`);
  }
}

const stats = {
  downloaded: 0,
  skipped: 0,
  oversized: 0,
  folders: 0,
  rateLimited: false,
};

async function syncFolder(folderId, localDir) {
  if (stats.rateLimited) return;
  fs.mkdirSync(localDir, { recursive: true });
  const items = await listDriveFiles(folderId);

  for (const item of items) {
    if (stats.rateLimited) return;

    const safeName = sanitizeName(item.name);
    if (!safeName || safeName.startsWith(".")) continue;

    if (item.mimeType === "application/vnd.google-apps.folder") {
      stats.folders++;
      await syncFolder(item.id, path.join(localDir, safeName));
      continue;
    }

    const isImage = item.mimeType && item.mimeType.startsWith("image/");
    const isPdf = item.mimeType === "application/pdf";
    if (!isImage && !isPdf) continue;

    const remoteSize = Number(item.size || 0);
    if (remoteSize > MAX_FILE_BYTES) {
      stats.oversized++;
      console.warn(
        `SKIP (>25 MB batas Cloudflare): ${safeName} (${(remoteSize / 1024 / 1024).toFixed(2)} MB)`
      );
      continue;
    }

    const destPath = path.join(localDir, safeName);
    if (fs.existsSync(destPath)) {
      const localSize = fs.statSync(destPath).size;
      if (remoteSize > 0 && localSize === remoteSize) {
        stats.skipped++;
        continue;
      }
    }

    console.log(`Downloading: ${path.relative(MEDIA_DIR, destPath)}`);
    try {
      await downloadDriveFile(item.id, destPath);
      stats.downloaded++;
      await sleep(DOWNLOAD_DELAY_MS);
    } catch (err) {
      if (err instanceof RateLimitError) {
        console.warn(err.message);
        console.warn(
          "Menyimpan semua file yang sudah berhasil diunduh sejauh ini. Sisa file akan dilanjutkan pada run berikutnya."
        );
        stats.rateLimited = true;
        return;
      }
      throw err;
    }
  }
}

(async () => {
  console.log(`Mulai sinkronisasi Google Drive Folder ID: ${ROOT_FOLDER_ID}`);
  await syncFolder(ROOT_FOLDER_ID, MEDIA_DIR);
  console.log(
    `Selesai! Folder: ${stats.folders}, Diunduh baru: ${stats.downloaded}, Sudah ada (skip): ${stats.skipped}, Terlalu besar (>25MB): ${stats.oversized}`
  );
  if (stats.rateLimited && stats.downloaded === 0) {
    console.warn("Belum ada file baru yang bisa diunduh karena limit sementara Google. Coba lagi beberapa saat.");
  }
})().catch((err) => {
  console.error("Sync gagal:", err.message || err);
  process.exit(1);
});
