const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
(async () => {
    const browser = await chromium.launch({
        channel: process.env.BROWSER_CHANNEL || 'msedge',
        headless: true,
    });
    try {
        const reducedMotion = process.env.REDUCED_MOTION === '1';
        const page = await browser.newPage({
            viewport: reducedMotion
                ? {
                    width: 390,
                    height: 844,
                }
                : {
                    width: 1200,
                    height: 860,
                },
            reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
        });
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.clock.install();
        await page.goto(
            require('node:url').pathToFileURL(
                require('node:path').resolve(__dirname, '../dist/chat.html'),
            ).href,
        );
        const button = (t) =>
            page.getByRole('button', {
                name: t,
                exact: true,
            });
        const assert = require('node:assert/strict');
        const canvas = page.locator('.particle-stage');
        const gallery = button('Ёлка');
        assert.equal(await canvas.count(), 0);
        assert.equal(
            await page
                .getByText('Полночный эфир', {
                    exact: true,
                })
                .count(),
            0,
        );
        assert.equal(await button('Мастерская').count(), 0);
        const pick = async (t) => {
            await button(t).click();
            await page.clock.runFor(2100);
        };
        const openPeer = async (name) => {
            const back = button('К списку чатов');
            if (await back.isVisible()) {
                await back.click();
            }
            await page
                .locator('.contact .character-name-text')
                .filter({
                    hasText: name,
                })
                .click();
        };
        await openPeer('паплин');
        await page.screenshot({
            path: require('node:os').tmpdir() + '/itd-restored-chat.png',
        });
        assert.equal(await canvas.count(), 0);
        const litPixels = () =>
            canvas.evaluate((element) => {
                const pixels = element
                    .getContext('2d')
                    .getImageData(0, 0, element.width, element.height).data;
                let lit = 0;
                for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 36) lit++;
                return lit;
            });
        for (let entry = 0; entry < 2; entry++) {
            await gallery.click();
            await canvas.waitFor();
            await page
                .getByText('Собрано 0 из 3', {
                    exact: true,
                })
                .waitFor();
            await page.clock.runFor(180);
            const early = await litPixels();
            await page.clock.runFor(1650);
            if (reducedMotion) {
                assert.equal(await litPixels(), early);
            } else {
                assert.ok(
                    (await litPixels()) > early * 3 + 500,
                    'Ёлка постепенно появляется при каждом открытии',
                );
            }
            await button('К перепискам').click();
            assert.equal(await canvas.count(), 0);
            await button('Беру дежурство. С кого начать?').waitFor();
        }
        await pick('Беру дежурство. С кого начать?');
        await pick('Проверим праздничный микрофон?');
        await pick('Дзынь. Проверка связи, приём!');
        await pick('Познакомишь с декоратором?');
        await openPeer('Вика Вилка');
        await pick('Помочь со снежинкой?');
        await pick('Оставь. У такой точно есть автор.');
        await openPeer('паплин');
        await pick('Где редакция эфира?');
        await openPeer('ИТД STATUS');
        await pick('Вычитаем титры праздничного эфира?');
        await pick('Сразу ставь отмену!');
        const messengerTop = (await page.locator('#messenger').boundingBox()).y;
        await button('Сверил. Эфир пройдёт в чате.').click();
        assert.equal(
            await page
                .getByText('Сообщение доставлено', {
                    exact: true,
                })
                .count(),
            0,
        );
        const reward = page.locator('.reward-art[data-fresh="true"]');
        for (let step = 0; step < 35 && !(await reward.count()); step++) {
            await page.clock.runFor(120);
        }
        await reward.waitFor();
        const rewardMessage = page.locator('.timeline .message').filter({
            has: reward,
        });
        assert.equal(await rewardMessage.count(), 1);
        assert.match(await rewardMessage.innerText(), /Звезда с заставки — твоя/);
        assert.equal((await page.locator('#messenger').boundingBox()).y, messengerTop);
        const treeAction = rewardMessage.getByRole('button', {
            name: 'К ёлке',
        });
        assert.equal(
            await treeAction.evaluate((element) => getComputedStyle(element).backgroundColor),
            'rgba(0, 0, 0, 0)',
        );
        const visual = reward.locator('canvas');
        assert.equal(
            await visual.evaluate((element) => getComputedStyle(element).animationName),
            reducedMotion ? 'none' : 'reward-reveal',
        );
        await page
            .getByText('Звезда эфира', {
                exact: true,
            })
            .first()
            .waitFor();
        await page.waitForTimeout(390);
        await page.screenshot({
            path:
                require('node:os').tmpdir() +
                (reducedMotion ? '/itd-ornament-reward-mobile.png' : '/itd-ornament-reward.png'),
        });
        await page.clock.runFor(5500);
        await page.reload();
        assert.equal(await reward.count(), 0, 'Сохранённая награда не проигрывается повторно');
        await openPeer('ИТД STATUS');
        await page
            .locator('.timeline .ornament-reward')
            .getByText('Звезда эфира', {
                exact: true,
            })
            .waitFor();
        if (!reducedMotion) {
            const oldSave = await page.evaluate(() => {
                const key = Object.keys(localStorage).find((key) =>
                    key.startsWith('itd.winter.progress.'),
                );
                const saved = JSON.parse(localStorage.getItem(key));
                delete saved.state.scenario.ornamentMessages;
                return {
                    key,
                    value: JSON.stringify(saved),
                };
            });
            const oldPage = await browser.newPage();
            try {
                await oldPage.addInitScript(
                    ({ key, value }) => localStorage.setItem(key, value),
                    oldSave,
                );
                await oldPage.goto(page.url());
                await oldPage
                    .locator('.contact .character-name-text')
                    .filter({
                        hasText: 'ИТД STATUS',
                    })
                    .click();
                await oldPage
                    .locator('.timeline .ornament-reward')
                    .getByText('Звезда эфира', {
                        exact: true,
                    })
                    .waitFor();
                assert.equal(await oldPage.locator('.reward-art[data-fresh="true"]').count(), 0);
            } finally {
                await oldPage.close();
            }
        }
        await page
            .locator('.timeline .ornament-reward')
            .getByRole('button', {
                name: 'К ёлке',
            })
            .click();
        await page
            .getByText('Собрано 3 из 3', {
                exact: true,
            })
            .waitFor();
        for (let i = 0; i < 3; i++) await button('Повесить').first().click();
        console.log('Final', await page.locator('blockquote').innerText());
        await page.clock.runFor(1600);
        if (!reducedMotion)
            await page.screenshot({
                path: require('node:os').tmpdir() + '/itd-winter-tree.png',
                animations: 'disabled',
            });
        await page.clock.runFor(5200);
        await page.reload();
        await gallery.click();
        await page
            .getByText('Собрано 3 из 3', {
                exact: true,
            })
            .waitFor();
        assert.equal(
            await page
                .getByText('На ёлке', {
                    exact: true,
                })
                .count(),
            3,
        );
        await page.setViewportSize({
            width: 390,
            height: 844,
        });
        await page.clock.runFor(1800);
        await page.screenshot({
            path: require('node:os').tmpdir() + '/itd-winter-mobile.png',
            animations: 'disabled',
        });
        await button('К перепискам').click();
        assert.equal(await canvas.count(), 0);
        console.log('Chat, repeated tree reveal and saved ornaments passed, errors', errors);
        if (errors.length) throw Error(errors);
    } finally {
        await browser.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
