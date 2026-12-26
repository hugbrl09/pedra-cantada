// Gera a textura de papel: relevo de fibras iluminado de cima, em mosaico sem
// emendas. Só sombra e brilho com transparência, para servir sobre qualquer cor.
import sharp from 'sharp';

const SIZE = 384;
const wrap = (value) => ((value % SIZE) + SIZE) % SIZE;

// Sorteio com semente fixa: rodar de novo gera o mesmo papel.
let seed = 75;
const random = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

/** Média móvel nas duas direções, dando a volta nas bordas. */
function blur(source, radius) {
  const pass = (from, dx, dy) =>
    from.map((_, index) => {
      const x = index % SIZE;
      const y = Math.floor(index / SIZE);
      let sum = 0;
      for (let step = -radius; step <= radius; step += 1) {
        sum += from[wrap(y + dy * step) * SIZE + wrap(x + dx * step)];
      }
      return sum / (2 * radius + 1);
    });
  return pass(pass(source, 1, 0), 0, 1);
}

function normalize(values) {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const deviation = Math.sqrt(
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length,
  );
  return values.map((value) => (value - mean) / deviation);
}

const noise = () => Float32Array.from({ length: SIZE * SIZE }, random);

const fibers = new Float32Array(SIZE * SIZE);
for (let count = 0; count < 900; count += 1) {
  let x = random() * SIZE;
  let y = random() * SIZE;
  let angle = random() * Math.PI * 2;
  const height = random() < 0.5 ? 1 : -0.8;
  for (let step = 0; step < 10 + random() * 26; step += 1) {
    fibers[wrap(Math.round(y)) * SIZE + wrap(Math.round(x))] += height;
    angle += (random() - 0.5) * 0.35;
    x += Math.cos(angle);
    y += Math.sin(angle);
  }
}

const layers = [
  [normalize(noise()), 0.35],
  [normalize(blur(noise(), 1)), 1],
  [normalize(blur(noise(), 2)), 0.35],
  [normalize(blur(fibers, 1)), 0.6],
];
const relief = new Float32Array(SIZE * SIZE).map((_, index) =>
  layers.reduce((sum, [layer, weight]) => sum + layer[index] * weight, 0),
);
const lit = normalize(
  relief.map((value, index) => {
    const x = index % SIZE;
    const y = Math.floor(index / SIZE);
    return value - relief[wrap(y - 1) * SIZE + wrap(x - 1)];
  }),
);
// Manchas largas e fracas, para o papel não parecer uma cor chapada.
const blotches = normalize(blur(blur(noise(), 14), 14));

const pixels = Buffer.alloc(SIZE * SIZE * 4);
lit.forEach((value, index) => {
  const shade = value * 0.042 + blotches[index] * 0.012;
  const tone = shade > 0 ? 255 : 0;
  // Brilho pesa mais que sombra sobre uma cor clara.
  const alpha = Math.min(0.32, Math.abs(shade) * (shade > 0 ? 2 : 1));
  pixels.set([tone, tone, tone, Math.round(alpha * 255)], index * 4);
});

const info = await sharp(pixels, { raw: { width: SIZE, height: SIZE, channels: 4 } })
  .webp({ quality: 40, alphaQuality: 45, effort: 6 })
  .toFile('src/assets/papel.webp');
console.log(`papel.webp: ${Math.round(info.size / 1024)} KB`);
