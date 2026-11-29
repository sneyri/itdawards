DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM settings WHERE id = 1 AND results_published) THEN
        RAISE EXCEPTION 'Published results must be withdrawn before reconciling jury ballots';
    END IF;
END $$;

-- Keep a reversible record of each backfilled or superseded ballot.
CREATE TABLE jury_ballot_migration_log (
    user_id uuid NOT NULL,
    nomination_id integer NOT NULL,
    previous_vote jsonb,
    applied_vote jsonb NOT NULL,
    PRIMARY KEY (user_id, nomination_id)
);

WITH candidates AS MATERIALIZED (
    SELECT j.jury_id AS user_id, j.nomination_id, j.nominee_id,
        COALESCE(v.created_at, j.created_at) AS created_at,
        GREATEST(j.updated_at, v.created_at) AS updated_at,
        CASE WHEN v.voter_role = 'JURY' THEN v.weight ELSE s.jury_weight END AS weight,
        to_jsonb(v) AS previous_vote
    FROM jury_votes j
    CROSS JOIN settings s
    LEFT JOIN votes v ON v.user_id = j.jury_id AND v.nomination_id = j.nomination_id
    WHERE s.id = 1 AND (
        v.voter_role IS DISTINCT FROM 'JURY'
        OR (v.nominee_id <> j.nominee_id AND j.updated_at >= COALESCE(v.updated_at, v.created_at))
    )
), applied AS (
    INSERT INTO votes (user_id, nomination_id, nominee_id, voter_role, weight, created_at, updated_at)
    SELECT user_id, nomination_id, nominee_id, 'JURY', weight, created_at, updated_at
    FROM candidates
    ON CONFLICT (user_id, nomination_id) DO UPDATE SET
        nominee_id = EXCLUDED.nominee_id,
        voter_role = EXCLUDED.voter_role,
        weight = EXCLUDED.weight,
        updated_at = EXCLUDED.updated_at
    RETURNING *
)
INSERT INTO jury_ballot_migration_log (user_id, nomination_id, previous_vote, applied_vote)
SELECT a.user_id, a.nomination_id, c.previous_vote, to_jsonb(a)
FROM applied a JOIN candidates c USING (user_id, nomination_id);
