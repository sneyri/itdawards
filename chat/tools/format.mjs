import { readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import * as prettier from 'prettier';
import { ESLint } from 'eslint';

const checking = process.argv.includes('--check');
const eslint = new ESLint({
    fix: true,
});
const prettierConfig = await prettier.resolveConfig(resolve('vite.config.ts'));
const files = [];

async function collect(directory) {
    for (const entry of await readdir(directory, {
        withFileTypes: true,
    })) {
        const name = join(directory, entry.name);
        if (entry.isDirectory()) {
            await collect(name);
        } else if (/\.(?:[cm]?js|tsx?)$/.test(entry.name)) {
            files.push(name);
        }
    }
}

for (const directory of [
    'src',
    'tests',
    'tools'
]) {
    await collect(directory);
}
files.push('vite.config.ts', 'eslint.config.js');
let changed = 0;
for (const file of files) {
    const source = await readFile(file, 'utf8');
    const formatted = await prettier.format(source, {
        ...prettierConfig,
        filepath: resolve(file),
    });
    const [
        result
    ] = await eslint.lintText(formatted, {
        filePath: resolve(file),
    });
    const output = (result.output ?? formatted).replace(/[ \t]+$/gm, '');
    if (result.errorCount) {
        throw new Error(`${file}: ${result.messages.map((message) => message.message).join('; ')}`);
    }
    if (source !== output) {
        changed++;
        if (checking) {
            console.error(file);
        } else {
            await writeFile(file, output);
        }
    }
}
if (checking && changed) {
    console.error(`Нужно отформатировать файлов: ${changed}`);
    process.exitCode = 1;
} else {
    console.log(checking ? 'Форматирование проверено.' : `Отформатировано файлов: ${changed}`);
}
