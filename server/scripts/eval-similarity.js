/**
 * npm run eval:similarity
 * Picks the thresholds on the "tune" pairs and measures them on the "check"
 * pairs. The set is small and invented by hand, so the result describes this
 * set and nothing more.
 */
const { buildIndex, findSimilar, COSINE_THRESHOLD, TITLE_THRESHOLD } = require('../src/services/similarity');
const pairs = require('../test/fixtures/similar-titles.json');

// Word weights depend on the collection, so all earlier projects form one index
const titles = [...new Map(pairs.map((p) => [p.earlier.title, p.earlier])).values()];
const index = buildIndex(titles.map((doc) => ({ ...doc, id: doc.title })));

function measure(set, thresholds) {
    const result = { warned: 0, missed: 0, falseWarnings: 0, quiet: 0, mistakes: [] };
    for (const pair of pairs.filter((p) => p.set === set)) {
        const warned = findSimilar(index, pair.idea, { ...thresholds, limit: Infinity }).some((m) => m.id === pair.earlier.title);
        const key = pair.similar ? (warned ? 'warned' : 'missed') : (warned ? 'falseWarnings' : 'quiet');
        result[key] += 1;
        if (pair.similar !== warned) result.mistakes.push(`${key === 'missed' ? 'missed' : 'false warning'}: "${pair.idea.title}" / "${pair.earlier.title}"`);
    }
    const denominator = 2 * result.warned + result.missed + result.falseWarnings;
    result.f1 = denominator ? (2 * result.warned) / denominator : 0;
    return result;
}

/** The best F1 on the tune pairs; of equally good settings, the middle one, which leaves most room for error. */
function tune() {
    const settings = [];
    for (let cosine = 20; cosine <= 80; cosine += 5) {
        for (let title = 60; title <= 95; title += 5) {
            const thresholds = { cosine: cosine / 100, title: title / 100 };
            settings.push({ ...thresholds, f1: measure('tune', thresholds).f1 });
        }
    }
    const bestF1 = Math.max(...settings.map((s) => s.f1));
    const best = settings.filter((s) => s.f1 === bestF1);
    const middle = (key) => {
        const values = [...new Set(best.map((s) => s[key]))].sort((a, b) => a - b);
        return values[Math.floor((values.length - 1) / 2)];
    };
    const cosine = middle('cosine');
    const title = [...best.filter((s) => s.cosine === cosine)].map((s) => s.title).sort((a, b) => a - b);
    return { cosine, title: title[Math.floor((title.length - 1) / 2)], f1: bestF1 };
}

if (require.main === module) {
    const best = tune();
    console.log(`Best on the tune pairs: cosine ${best.cosine}, title ${best.title}`);
    console.log(`In use:                 cosine ${COSINE_THRESHOLD}, title ${TITLE_THRESHOLD}`);
    for (const set of ['tune', 'check']) {
        const r = measure(set, { cosine: COSINE_THRESHOLD, title: TITLE_THRESHOLD });
        console.log(`\n${set}: ${r.warned + r.missed} similar pairs, ${r.warned} warned, ${r.missed} missed; `
            + `${r.quiet + r.falseWarnings} different pairs, ${r.falseWarnings} false warnings`);
        r.mistakes.forEach((line) => console.log(`  ${line}`));
    }
}

module.exports = { measure, tune };
