export const breeds = [
  "Gir",
  "Sahiwal",
  "Kankrej",
  "Holstein_Friesian",
  "Jersey",
];
export const singleImageThreshold = 0.5330211;
// Integration boundary: return one vector in this order per photo, preserving request order.
// A Flask adapter can send the files and return calibrated per-image vectors instead.
export async function predictPhotos(photos) {
  await new Promise((resolve) => setTimeout(resolve, 520));
  return photos.map(({ id }) => {
    const weights = breeds.map(
      (_, i) => 1 + (Number.parseInt(id.slice(i * 2, i * 2 + 2), 16) % 19),
    );
    weights[parseInt(id.slice(12, 14), 16) % 5] +=
      parseInt(id.slice(14, 16), 16) % 120;
    const sum = weights.reduce((a, b) => a + b, 0);
    return weights.map((w) => w / sum);
  });
}
