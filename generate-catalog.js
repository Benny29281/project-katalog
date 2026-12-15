/**
 * Otomatis memindai folder media/ dan membuat catalog.json
 * Jalankan dengan: node generate-catalog.js
 */

const fs = require("fs");
const path = require("path");

const ROOT_DIR = __dirname;
const MEDIA_DIR = path.join(ROOT_DIR, "media");
const OUTPUT_FILE = path.join(ROOT_DIR, "catalog.json");

const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".avif", ".svg"]);
const PDF_EXTS = new Set([".pdf"]);

const naturalSort = (a, b) =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

function toPublicUrl(relativePath) {
  return relativePath
    .split(path.sep)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function scanDirectory(dirPath, name) {
  const result = {
    name,
    folders: [],
    photos: [],
    pdfs: [],
  };

  if (!fs.existsSync(dirPath)) {
    return result;
  }

  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  entries.sort((a, b) => naturalSort(a.name, b.name));

  for (const entry of entries) {
    // Abaikan file/folder tersembunyi seperti .gitkeep atau .DS_Store
    if (entry.name.startsWith(".")) continue;

    const fullPath = path.join(dirPath, entry.name);
    const relPath = path.relative(ROOT_DIR, fullPath);

    if (entry.isDirectory()) {
      result.folders.push(scanDirectory(fullPath, entry.name));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      const stats = fs.statSync(fullPath);

      if (IMAGE_EXTS.has(ext)) {
        result.photos.push({
          name: entry.name,
          url: toPublicUrl(relPath),
          size: stats.size,
        });
      } else if (PDF_EXTS.has(ext)) {
        result.pdfs.push({
          name: entry.name,
          url: toPublicUrl(relPath),
          size: stats.size,
        });
      }
    }
  }

  return result;
}

function countItems(node) {
  let folders = node.folders.length;
  let photos = node.photos.length;
  let pdfs = node.pdfs.length;
  for (const child of node.folders) {
    const sub = countItems(child);
    folders += sub.folders;
    photos += sub.photos;
    pdfs += sub.pdfs;
  }
  return { folders, photos, pdfs };
}

const catalog = scanDirectory(MEDIA_DIR, "IPT KATALOG");
catalog.updatedAt = new Date().toISOString();

fs.writeFileSync(OUTPUT_FILE, JSON.stringify(catalog, null, 2) + "\n", "utf8");

const total = countItems(catalog);
console.log(
  `catalog.json selesai dibuat: ${total.folders} folder, ${total.photos} foto, ${total.pdfs} PDF.`
);
