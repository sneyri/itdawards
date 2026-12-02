import { sendError } from '../../middleware/errorHandler.js';
import { parseId } from '../../middleware/parseId.js';
import pool from '../../database/db.js';
import { juryShareScore, voteCounts } from './tallies.js';
import { sendCsv } from '../admin/exportCsv.js';

async function readResults(nominationId = null) {
    const { rows } = await pool.query(`
        WITH counts AS (
            SELECT n.id AS nomination_id, n.title, m.id, m.name, m.archived, s.results_published, s.jury_weight,
                n.sort_order AS nomination_order, m.sort_order AS nominee_order, ${voteCounts}
            FROM nominations n CROSS JOIN settings s
            LEFT JOIN nominees m ON m.nomination_id = n.id
                AND ($1::integer IS NULL OR (NOT m.archived AND s.results_published))
            LEFT JOIN votes v ON v.nomination_id = n.id AND v.nominee_id = m.id AND v.voter_role IS NOT NULL
            WHERE s.id = 1 AND ($1::integer IS NULL OR (n.id = $1 AND NOT n.archived AND n.status <> 'draft'))
            GROUP BY n.id, m.id, s.results_published, s.jury_weight
        ), totals AS (
            SELECT *,
                coalesce(sum(user_votes) FILTER (WHERE NOT archived) OVER by_nomination, 0) AS ordinary_total,
                coalesce(sum(jury_votes) FILTER (WHERE NOT archived) OVER by_nomination, 0) AS jury_total
            FROM counts WINDOW by_nomination AS (PARTITION BY nomination_id)
        )
        SELECT nomination_id, title, id, name, archived, results_published, vote_count, user_votes, jury_votes,
            CASE WHEN NOT archived THEN ${juryShareScore('user_votes', 'jury_votes', 'ordinary_total', 'jury_total', 'jury_weight')}
                 ELSE 0 END AS weighted_score
        FROM totals
        ORDER BY nomination_order, nomination_id, weighted_score DESC, nominee_order, id
    `, [nominationId]);
    return rows;
}

async function adminResults() {
    return (await readResults()).filter(row => row.id !== null)
        .map(({ results_published, weighted_score, ...row }) => ({ ...row, weighted_score: Number(weighted_score) }));
}

export async function getAdminResults(_req, res) {
    res.json({ data: await adminResults() });
}

export async function exportResultsCsv(_req, res) {
    const rows = await adminResults();
    const columns = ['nomination_id', 'title', 'id', 'name', 'archived', 'vote_count', 'user_votes', 'jury_votes', 'weighted_score'];
    sendCsv(res, 'itd-awards-results.csv', columns, rows);
}

export async function exportResultsJson(_req, res) {
    res.attachment('itd-awards-results.json').json({ data: await adminResults() });
}

export async function getResults(req, res) {
    const id = parseId(req.params.id);
    if (id === null) return sendError(res, 400, 'invalid_id', 'Некорректный идентификатор.');
    const rows = await readResults(id);
    if (!rows.length) return sendError(res, 404, 'nomination_not_found', 'Номинация не найдена.');
    if (!rows[0].results_published) {
        return sendError(res, 409, 'results_hidden', 'Результаты пока не опубликованы.');
    }
    return res.json({
        data: rows.filter((row) => row.id !== null)
            .map(({ id, name, vote_count, user_votes, jury_votes, weighted_score }) =>
                ({ id, name, vote_count, user_votes, jury_votes, weighted_score: Number(weighted_score) })),
    });
}
