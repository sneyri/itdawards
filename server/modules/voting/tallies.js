export const activeVoting = `
    s.voting_open AND (s.opens_at IS NULL OR s.opens_at <= clock_timestamp())
    AND (s.closes_at IS NULL OR s.closes_at > clock_timestamp())
`;

export const voteCounts = `
    count(v.id)::int AS vote_count,
    count(v.id) FILTER (WHERE v.voter_role <> 'JURY')::int AS user_votes,
    count(v.id) FILTER (WHERE v.voter_role = 'JURY')::int AS jury_votes
`;

export const juryShareScore = (ordinary, jury, ordinaryTotal, juryTotal, juryWeight = '5') => `
    CASE WHEN ${ordinaryTotal} = 0 OR ${juryTotal} = 0 THEN ${ordinary} + ${jury}
         ELSE ${ordinary} + ${jury} * (${juryWeight})::numeric
    END
`;
