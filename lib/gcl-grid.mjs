// Source pixels on world.webp. Share the same tile grid between build and browser.
export function grid(bounds) {
  const tiles = new Set();
  for (const [x, y, w, h] of Object.values(bounds)) {
    for (let i = Math.floor((x - 48) / 128); i * 128 < x + w + 48; i++)
      for (let j = Math.floor((y - 48) / 128); j * 128 < y + h + 48; j++)
        tiles.add(i + "-" + j);
  }
  return [...tiles];
}
