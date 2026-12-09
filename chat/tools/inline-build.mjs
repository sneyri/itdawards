import { readFile, readdir, writeFile } from 'node:fs/promises';
const dist = new URL('../dist/', import.meta.url);
const assets = new URL('assets/', dist);
const files = await readdir(assets);
const scripts = files.filter((file) => file.endsWith('.js'));
const styles = files.filter((file) => file.endsWith('.css'));
if (scripts.length !== 1 || styles.length !== 1)
    throw new Error('Для chat.html требуется по одному файлу JS и CSS');
const [
    script,
    style
] = await Promise.all(
    [
        scripts[0],
        styles[0]
    ].map((file) => readFile(new URL(file, assets), 'utf8')),
);
// На сервере обои доступны отдельным файлом, а chat.html остаётся самодостаточным.
const wallpaper = await readFile(new URL('chat-wallpaper.png', dist));
const inlineStyle = style.replace(
    /url\((?:["'])?(?:\.\.\/|\.\/|\/)?chat-wallpaper\.png(?:["'])?\)/g,
    'url(data:image/png;base64,' + wallpaper.toString('base64') + ')',
);
const html = `<!doctype html>
<html lang="ru">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>ИТД · Мессенджер</title>
    <style>${inlineStyle.replace(/<\/style/gi, '<\\/style')}</style>
</head>
<body>
    <div id="root"></div>
    <script type="module">${script.replace(/<\/script/gi, '<\\/script')}</script>
</body>
</html>
`;
await writeFile(new URL('chat.html', dist), html);
