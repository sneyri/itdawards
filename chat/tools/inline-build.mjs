import { readFile, readdir, writeFile } from 'node:fs/promises'

const dist = new URL('../dist/', import.meta.url)
const assets = new URL('assets/', dist)
const files = await readdir(assets)
const scripts = files.filter(file => file.endsWith('.js'))
const styles = files.filter(file => file.endsWith('.css'))
if (scripts.length !== 1 || styles.length !== 1) throw new Error('Для chat.html требуется по одному файлу JS и CSS')
const [script, style] = await Promise.all([scripts[0], styles[0]].map(file => readFile(new URL(file, assets), 'utf8')))
const html = `<!doctype html>
<html lang="ru">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Полночный эфир · ИТД Awards</title>
    <style>${style.replace(/<\/style/gi, '<\\/style')}</style>
</head>
<body>
    <div id="root"></div>
    <script type="module">${script.replace(/<\/script/gi, '<\\/script')}</script>
</body>
</html>
`
await writeFile(new URL('chat.html', dist), html)
