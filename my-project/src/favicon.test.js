const fs = require('fs');
const path = require('path');

const publicDirectory = path.resolve(__dirname, '../public');
const html = fs.readFileSync(path.join(publicDirectory, 'index.html'), 'utf8');
const manifest = JSON.parse(fs.readFileSync(path.join(publicDirectory, 'manifest.json'), 'utf8'));

test('HTML metadata uses only the PrepGenius favicon assets', () => {
  expect(html).toContain('prepgenius-favicon.ico');
  expect(html).toContain('prepgenius-favicon-32.png');
  expect(html).toContain('prepgenius-favicon-16.png');
  expect(html).toContain('prepgenius-apple-touch-icon.png');
  expect(html.match(/rel="icon"/g)).toHaveLength(3);
  expect(html).not.toContain('%PUBLIC_URL%/favicon.ico');
  expect(html).not.toContain('%PUBLIC_URL%/logo192.png');
  expect(html).not.toContain('%PUBLIC_URL%/logo512.png');
});

test('manifest icons exist in the advertised PWA sizes', () => {
  expect(manifest.icons).toEqual(expect.arrayContaining([
    expect.objectContaining({ src: 'prepgenius-icon-192.png', sizes: '192x192' }),
    expect.objectContaining({ src: 'prepgenius-icon-512.png', sizes: '512x512' }),
  ]));
  manifest.icons.forEach(({ src }) => {
    expect(fs.existsSync(path.join(publicDirectory, src))).toBe(true);
  });
});

test('React starter icon files are removed', () => {
  ['favicon.ico', 'logo192.png', 'logo512.png'].forEach((file) => {
    expect(fs.existsSync(path.join(publicDirectory, file))).toBe(false);
  });
  expect(fs.existsSync(path.resolve(__dirname, 'logo.svg'))).toBe(false);
});
