// Review scoring, shared by the client (preview) and the server (what is saved).

/**
 * Turn rubric scores (each 0 to 10) into 1 to 5 stars: half the average,
 * rounded, and never below one star. Returns null when nothing was scored.
 */
export function starsFromRubric(scores) {
    const values = Object.values(scores || {}).filter((v) => typeof v === 'number' && Number.isFinite(v));
    if (values.length === 0) return null;
    const average = values.reduce((sum, v) => sum + v, 0) / values.length;
    return Math.min(5, Math.max(1, Math.round(average / 2)));
}
