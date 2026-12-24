import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import manifest from "@/lib/hibaGalleryManifest.json";

export const dynamic = "force-dynamic";

const GALLERY_DIR = path.join(process.cwd(), "public/hiba/gallery");
const ORDER_PATH = path.join(process.cwd(), "src/lib/hibaGalleryOrder.json");

// מערבב תמונות בין המקורות (לא מקבץ לפי הופעה) - תור סבב (round-robin).
function interleaveBySource(items) {
  const groups = new Map();
  for (const item of items) {
    if (!groups.has(item.source)) groups.set(item.source, []);
    groups.get(item.source).push(item);
  }
  const queues = [...groups.values()];
  const result = [];
  let remaining = items.length;
  let i = 0;
  while (remaining > 0) {
    const q = queues[i % queues.length];
    if (q.length > 0) {
      result.push(q.shift());
      remaining--;
    }
    i++;
  }
  return result;
}

export async function POST(request) {
  const body = await request.json();
  const selectedIds = Array.isArray(body?.selected) ? body.selected : [];
  if (selectedIds.length === 0) {
    return NextResponse.json({ error: "לא נבחרו תמונות" }, { status: 400 });
  }

  const byId = new Map(manifest.map((m) => [m.id, m]));
  const selectedItems = selectedIds.map((id) => byId.get(id)).filter(Boolean);
  const ordered = interleaveBySource(selectedItems);

  // מנקים את הגלריה הקודמת ומעתיקים את הנבחרות לפי הסדר החדש.
  for (const f of fs.readdirSync(GALLERY_DIR)) {
    if (f.startsWith("gallery-")) fs.unlinkSync(path.join(GALLERY_DIR, f));
  }

  ordered.forEach((item, i) => {
    const srcPath = path.join(process.cwd(), "public", item.src.replace(/^\//, ""));
    const destPath = path.join(GALLERY_DIR, `gallery-${String(i + 1).padStart(2, "0")}.jpg`);
    fs.copyFileSync(srcPath, destPath);
  });

  fs.writeFileSync(ORDER_PATH, JSON.stringify({ count: ordered.length }, null, 2) + "\n", "utf-8");

  return NextResponse.json({ ok: true, count: ordered.length });
}
