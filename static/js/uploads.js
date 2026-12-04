// Mirror these client limits and signature checks on the server when integrating Flask.
export const limits = Object.freeze({ count: 12, each: 10, total: 40 });
const MiB = 1024 ** 2;
const initial = () =>
  ["front", "left", "right"].map((view) => ({ view, photo: null }));
export const slots = initial();
export const photos = () => slots.flatMap((s) => (s.photo ? [s.photo] : []));
function release(photo) {
  if (photo) URL.revokeObjectURL(photo.url);
}
export function removePhoto(index) {
  release(slots[index].photo);
  if (index < 3) slots[index].photo = null;
  else slots.splice(index, 1);
}
export function resetPhotos() {
  slots.forEach((s) => release(s.photo));
  slots.splice(0, slots.length, ...initial());
}

function imageType(bytes) {
  const start = Array.from(bytes.slice(0, 8)).join(",");
  if (start.startsWith("255,216,255,")) return "image/jpeg";
  if (start === "137,80,78,71,13,10,26,10") return "image/png";
  if (
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  )
    return "image/webp";
  return "";
}
async function hash(bytes) {
  if (globalThis.crypto?.subtle) {
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
  }
  return window.sha256(bytes);
}
export async function addFiles(files, target = null) {
  const errors = [];
  let changed = false;
  for (const file of files) {
    const fail = (key) =>
      errors.push({ key, data: { name: file.name, ...limits } });
    const old = target === null ? null : slots[target]?.photo;
    if (file.size > limits.each * MiB) {
      fail("big");
      continue;
    }
    let url;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const type = imageType(bytes);
      if (!type) {
        fail("invalid");
        continue;
      }
      const id = await hash(bytes);
      if (photos().some((p) => p.id === id)) {
        fail("duplicate");
        continue;
      }
      if (!old && photos().length >= limits.count) {
        fail("full");
        continue;
      }
      if (
        photos().reduce((s, p) => s + p.file.size, 0) -
          (old?.file.size || 0) +
          file.size >
        limits.total * MiB
      ) {
        fail("total");
        continue;
      }
      url = URL.createObjectURL(new Blob([bytes], { type }));
      const image = new Image();
      image.src = url;
      await image.decode();
      if (!image.naturalWidth) throw Error();
      const photo = { file, url, id };
      if (target === null) slots.push({ view: null, photo });
      else {
        release(old);
        slots[target].photo = photo;
      }
      changed = true;
      target = null;
      url = null;
    } catch {
      fail("invalid");
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  }
  return { changed, errors };
}
