import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { Pool } from 'pg';
import pool, { transaction } from '../../database/db.js';
import { migrate } from '../../database/migrate.js';
import { hashSession } from '../auth/sessions.js';
import { publicOrigin, secureCookies } from '../../config.js';
import { createApp } from '../../app.js';

const databaseUrl = process.env.ITD_TEST_DATABASE_URL;
const cookieName = secureCookies ? '__Host-itd_session' : 'itd_session';

test('jury ballots, the admin profile and official tallies share one recorded vote', { skip: !databaseUrl }, async () => {
    const schema = `itd_jury_test_${randomUUID().replaceAll('-', '')}`;
    const adminPool = new Pool({ connectionString: databaseUrl });
    await adminPool.query(`CREATE SCHEMA "${schema}"`);
    const testPool = new Pool({ connectionString: databaseUrl, options: `-c search_path=${schema}` });
    const originalQuery = pool.query;
    const originalConnect = pool.connect;
    let server;

    try {
        await transaction(migrate, testPool);
        pool.query = testPool.query.bind(testPool);
        pool.connect = testPool.connect.bind(testPool);

        const { rows: users } = await testPool.query(`
            INSERT INTO users (telegram_id, display_name, role) VALUES
                (201, 'Член жюри', 'JURY'), (202, 'Участник', 'USER'),
                (203, 'Менеджер', 'MANAGER'), (204, 'Владелец', 'SUPERADMIN')
            RETURNING id, role
        `);
        const account = Object.fromEntries(users.map(user => [user.role, user.id]));
        const session = {};
        for (const user of users) {
            const token = randomBytes(32).toString('hex');
            session[user.role] = token;
            await testPool.query(`
                INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '1 day')
            `, [hashSession(token), user.id]);
        }

        const { rows: [nomination, other] } = await testPool.query(`
            INSERT INTO nominations (title, status) VALUES ('Трек года', 'open'), ('KING ITD', 'open') RETURNING id
        `);
        const { rows: [first, second, outsider] } = await testPool.query(`
            INSERT INTO nominees (nomination_id, name) VALUES ($1, 'Первый'), ($1, 'Второй'), ($2, 'Чужой') RETURNING id
        `, [nomination.id, other.id]);

        server = createApp().listen(0, '127.0.0.1');
        await new Promise(resolve => server.once('listening', resolve));
        const origin = `http://127.0.0.1:${server.address().port}`;
        const send = (path, role, body, method = body === undefined ? 'GET' : 'POST') => fetch(origin + '/api' + path, {
            method,
            headers: {
                origin: publicOrigin || origin,
                ...(body === undefined ? {} : { 'content-type': 'application/json' }),
                ...(role ? { cookie: `${cookieName}=${session[role]}` } : {}),
            },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
        const ballot = (nomineeId) => ({ nomination_id: nomination.id, nominee_id: nomineeId, justification: 'Обоснование' });
        const put = (nomineeId) => send('/jury/votes', 'JURY', ballot(nomineeId));
        const updateSettings = (fields) => send('/admin/settings', 'SUPERADMIN', { ...fields, confirmed: true }, 'PATCH');
        async function expect(response, status, code) {
            assert.equal(response.status, status);
            const body = await response.json();
            if (code) assert.equal(body.error.code, code);
            return body.data;
        }

        await expect(await send(`/jury/votes/${nomination.id}`), 401, 'login_required');
        await expect(await send('/jury/votes', 'USER', ballot(first.id)), 404, 'forbidden');
        await expect(await send('/jury/votes', 'JURY', { ...ballot(first.id), justification: ' '.repeat(2) }), 400, 'invalid_jury_vote');
        await expect(await send('/jury/votes', 'JURY', { ...ballot(first.id), justification: 'x'.repeat(1001) }), 400, 'invalid_jury_vote');
        await expect(await send('/votes', 'JURY', ballot(first.id)), 409, 'jury_form_required');
        await expect(await send('/jury/votes', 'MANAGER', ballot(first.id)), 404, 'forbidden');
        await expect(await put(first.id), 200);
        await expect(await send('/votes', 'USER', ballot(first.id)), 409, 'voting_unavailable');

        await testPool.query('UPDATE settings SET voting_open = true WHERE id = 1');
        await expect(await put(outsider.id), 404, 'nominee_not_found');
        await expect(await send('/votes', 'USER', ballot(first.id)), 201);
        await expect(await send('/votes', 'USER', ballot(second.id)), 409, 'already_voted');
        await expect(await updateSettings({ allow_vote_changes: true }), 200);

        const longJustification = 'я'.repeat(1000);
        await expect(await send('/jury/votes', 'JURY', { ...ballot(first.id), justification: longJustification }), 200);
        await expect(await send('/jury/votes', 'JURY', {
            ...ballot(second.id), justification: longJustification,
        }), 200);
        const ownVote = await expect(await send(`/jury/votes/${nomination.id}`, 'JURY'), 200);
        assert.equal(ownVote.nominee_id, second.id);
        assert.equal(ownVote.justification, longJustification);

        const beforeWeightChange = await expect(await send('/admin/results', 'SUPERADMIN'), 200);
        assert.equal(beforeWeightChange.find(row => row.id === first.id).weighted_score, 1);
        await expect(await updateSettings({ allow_vote_changes: true, jury_weight: 9 }), 200);
        const afterWeightChange = await expect(await send('/admin/results', 'SUPERADMIN'), 200);
        assert.equal(afterWeightChange.find(row => row.id === first.id).weighted_score, 1);
        assert.equal(afterWeightChange.find(row => row.id === first.id).vote_count, 1);

        await expect(await put(second.id), 200);
        const history = await expect(await send('/votes/me', 'JURY'), 200);
        assert.deepEqual(history.map(row => row.nominee_name), ['Второй']);
        const profile = await expect(await send(`/admin/users/${account.JURY}`, 'MANAGER'), 200);
        assert.deepEqual(profile.participation.map(row => row.nominee_name), ['Второй']);
        const admin = await expect(await send('/admin/jury-votes?nomination_id=' + nomination.id, 'MANAGER'), 200);
        assert.equal(admin.votes[0].author_name, 'Член жюри');
        assert.equal(admin.votes[0].nominee_id, second.id);
        assert.equal(admin.counts.find(row => row.nominee_id === second.id).vote_count, 1);
        const results = await expect(await send('/admin/results', 'SUPERADMIN'), 200);
        assert.equal(results.find(row => row.id === second.id).jury_votes, 1);
        assert.equal(results.find(row => row.id === second.id).weighted_score, 9);
        assert.equal(results.find(row => row.id === first.id).jury_votes, 0);
        assert.equal(results.find(row => row.id === first.id).user_votes, 1);

        await testPool.query(`
            INSERT INTO votes (user_id, nomination_id, nominee_id, voter_role, weight)
            VALUES ($1, $2, $3, 'JURY', 7)
        `, [account.JURY, other.id, outsider.id]);
        const legacyVote = await expect(await send(`/jury/votes/${other.id}`, 'JURY'), 200);
        assert.equal(legacyVote.nominee_id, outsider.id);
        assert.equal(legacyVote.justification, null);

        await expect(await updateSettings({ jury_weight: 1 }), 200);
        const currentStats = await expect(await send('/admin/stats', 'SUPERADMIN'), 200);
        assert.equal(currentStats.weighted_score, 3);
        assert.equal(currentStats.votes, 3);
        assert.equal(currentStats.jury_votes, 2);
        const exported = await expect(await send('/admin/results.json', 'SUPERADMIN'), 200);
        assert.deepEqual(exported.map(row => row.weighted_score), [1, 1, 1]);
        const csv = await send('/admin/results.csv', 'SUPERADMIN');
        assert.equal(csv.status, 200);
        assert.match(await csv.text(), /"Второй","false","1","0","1","1"/);
        const { rows: storedWeights } = await testPool.query("SELECT weight FROM votes WHERE voter_role = 'JURY' ORDER BY weight");
        assert.deepEqual(storedWeights.map(row => row.weight), [5, 7]);

        await testPool.query("UPDATE settings SET opens_at = now() - interval '1 day', closes_at = now() - interval '1 hour' WHERE id = 1");
        await expect(await put(first.id), 200);
        assert.equal((await testPool.query('SELECT count(*)::int AS n FROM jury_votes')).rows[0].n, 1);

        const publicPath = `/nominations/${nomination.id}/results`;
        await expect(await send(publicPath), 409, 'results_hidden');
        await testPool.query(`
            WITH accounts AS (
                INSERT INTO users (telegram_id) VALUES (205), (206) RETURNING id
            )
            INSERT INTO votes (user_id, nomination_id, nominee_id, voter_role, weight)
            SELECT accounts.id, $1, $2, 'USER', 1 FROM accounts
        `, [nomination.id, first.id]);
        const { rows: [archived] } = await testPool.query(`
            WITH account AS (
                INSERT INTO users (telegram_id, role) VALUES (207, 'JURY') RETURNING id
            ), nominee AS (
                INSERT INTO nominees (nomination_id, name, archived) VALUES ($1, 'Архив', true) RETURNING id
            )
            INSERT INTO votes (user_id, nomination_id, nominee_id, voter_role, weight)
            SELECT account.id, $1, nominee.id, 'JURY', 5 FROM account CROSS JOIN nominee
            RETURNING nominee_id AS id
        `, [nomination.id]);
        const adminWithArchive = await expect(await send('/admin/results', 'SUPERADMIN'), 200);
        assert.equal(adminWithArchive.find(row => row.id === second.id).weighted_score, 1);
        assert.equal(adminWithArchive.find(row => row.id === archived.id).weighted_score, 0);
        await expect(await updateSettings({ voting_open: false }), 200);
        await expect(await updateSettings({ results_published: true }), 200);
        const publicResults = await expect(await send(publicPath), 200);
        assert.deepEqual(publicResults.map(row => [row.id, row.vote_count, row.weighted_score]),
            [[second.id, 1, 1], [first.id, 3, 3]]);

        await expect(await send('/jury/votes', 'SUPERADMIN', {
            ...ballot(first.id), justification: 'Рецензия владельца',
        }), 200);
        const ownerVote = await expect(await send(`/jury/votes/${nomination.id}`, 'SUPERADMIN'), 200);
        assert.equal(ownerVote.nominee_id, first.id);
        assert.equal(ownerVote.justification, 'Рецензия владельца');
        await expect(await send('/jury/votes', 'SUPERADMIN', {
            ...ballot(second.id), justification: 'Рецензия обновлена',
        }), 200);
        const updatedOwnerVote = await expect(await send(`/jury/votes/${nomination.id}`, 'SUPERADMIN'), 200);
        assert.equal(updatedOwnerVote.nominee_id, second.id);
        assert.equal(updatedOwnerVote.justification, 'Рецензия обновлена');
        await expect(await send('/votes', 'USER', ballot(first.id)), 409, 'voting_unavailable');
    } finally {
        pool.query = originalQuery;
        pool.connect = originalConnect;
        if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
        await testPool.end();
        await adminPool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
        await adminPool.end();
    }
});
