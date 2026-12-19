import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const sourceImages = path.join(root, 'imgs');
const output = path.join(root, 'dist');
const outputImages = path.join(output, 'imgs');
const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp']);

async function findImages(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await findImages(fullPath));
    } else if (imageExtensions.has(path.extname(entry.name).toLowerCase())) {
      files.push(fullPath);
    }
  }

  return files;
}

function minifyHtml(html) {
  const protectedBlocks = [];
  const markup = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, (block) => {
    const token = `___PROTECTED_BLOCK_${protectedBlocks.length}___`;
    protectedBlocks.push(block);
    return token;
  });

  return markup
    .replace(/<!--([\s\S]*?)-->/g, '')
    .replace(/\r?\n\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/>\s+</g, '><')
    .replace(/___PROTECTED_BLOCK_(\d+)___/g, (_, index) => protectedBlocks[Number(index)])
    .trim();
}

await rm(output, { recursive: true, force: true });
await mkdir(outputImages, { recursive: true });

const imageFiles = await findImages(sourceImages);
const imageMap = new Map();
const imageStemCounts = new Map();

for (const imagePath of imageFiles) {
  const { dir, name } = path.parse(path.relative(sourceImages, imagePath));
  const stem = path.join(dir, name);
  imageStemCounts.set(stem, (imageStemCounts.get(stem) ?? 0) + 1);
}

for (const imagePath of imageFiles) {
  const relativePath = path.relative(sourceImages, imagePath);
  const parsed = path.parse(relativePath);
  const stem = path.join(parsed.dir, parsed.name);
  const outputName = imageStemCounts.get(stem) > 1 ? parsed.base : parsed.name;
  const webpRelativePath = path.join(parsed.dir, `${outputName}.webp`);
  const destination = path.join(outputImages, webpRelativePath);

  await mkdir(path.dirname(destination), { recursive: true });
  await sharp(imagePath)
    .rotate()
    .resize({ width: 1600, withoutEnlargement: true })
    .webp({ quality: 82, effort: 4 })
    .toFile(destination);

  imageMap.set(`./imgs/${relativePath.replaceAll('\\', '/')}`, `./imgs/${webpRelativePath.replaceAll('\\', '/')}`);
}

let html = await readFile(path.join(root, 'index.html'), 'utf8');
for (const [sourcePath, webpPath] of imageMap) {
  html = html.replaceAll(sourcePath, webpPath);
}

await writeFile(path.join(output, 'index.html'), minifyHtml(html), 'utf8');
await writeFile(path.join(output, '.nojekyll'), '', 'utf8');

console.log(`Built dist/ with ${imageFiles.length} optimized WebP image(s).`);
