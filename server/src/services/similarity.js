/**
 * "Has this been done here?" Finds earlier projects close to a new idea.
 * Plain JavaScript, so every warning can be explained by the words behind it.
 *
 * Two methods, because they fail in different ways:
 *   TF-IDF cosine   shared unusual words, in any order ("face recognition attendance")
 *   edit distance   nearly the same title letter by letter, so typos still match
 *
 * Cost, for N projects with T words each and a query of Q words:
 *   building the inverted index   O(N * T), once per request
 *   cosine search                 O(sum of the posting lists of the Q query words),
 *                                 so projects that share no word are never touched
 *   title edit distance           O(N * L^2) for titles of length L in the worst case;
 *                                 titles whose lengths differ too much are skipped
 * That is comfortable for the thousands of projects a college has. For far more,
 * keep the index in memory between requests.
 */

// Chosen on the "tune" half of test/fixtures/similar-titles.json: npm run eval:similarity
const COSINE_THRESHOLD = 0.65;
const TITLE_THRESHOLD = 0.85;

const STOP_WORDS = new Set((
    'a an and are as at be by for from how in into is it its of on or that the their this to using via with '
    + 'based project system'
).split(' '));

/** Lower-cased words of any script, without filler words, plural "s" removed. */
function tokenize(text) {
    const words = String(text || '').normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];
    return words
        .filter((word) => !STOP_WORDS.has(word))
        .map((word) => (/^[a-z]{4,}$/.test(word) && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word));
}

const countTerms = (terms) => terms.reduce((counts, term) => counts.set(term, (counts.get(term) || 0) + 1), new Map());

/** Inverted index: term -> [{ id, weight }], with vectors scaled to length 1. */
function buildFieldIndex(docs) {
    const counts = docs.map((doc) => ({ id: doc.id, terms: countTerms(doc.terms) }));
    const documentFrequency = new Map();
    for (const { terms } of counts) {
        for (const term of terms.keys()) documentFrequency.set(term, (documentFrequency.get(term) || 0) + 1);
    }
    const idf = (term) => Math.log(1 + docs.length / (documentFrequency.get(term) || 1));
    const vector = (terms) => {
        const weights = [...terms].map(([term, count]) => [term, (1 + Math.log(count)) * idf(term)]);
        const length = Math.sqrt(weights.reduce((sum, [, w]) => sum + w * w, 0)) || 1;
        return weights.map(([term, w]) => [term, w / length]);
    };

    const postings = new Map();
    for (const { id, terms } of counts) {
        for (const [term, weight] of vector(terms)) {
            if (!postings.has(term)) postings.set(term, []);
            postings.get(term).push({ id, weight });
        }
    }
    return { postings, vector };
}

/** Cosine similarity of the query with every document that shares a term. */
function cosineScores({ postings, vector }, queryTerms) {
    const scores = new Map();
    for (const [term, queryWeight] of vector(countTerms(queryTerms))) {
        for (const { id, weight } of postings.get(term) || []) {
            scores.set(id, (scores.get(id) || 0) + queryWeight * weight);
        }
    }
    return scores;
}

/** 1 for equal strings, 0 for nothing in common: 1 - Levenshtein distance / longer length. */
function titleSimilarity(a, b, floor = 0) {
    const [x, y] = [[...a], [...b]];
    const longest = Math.max(x.length, y.length);
    if (longest === 0) return 0;
    if (1 - Math.abs(x.length - y.length) / longest < floor) return 0; // cannot reach the floor
    let previous = Array.from({ length: y.length + 1 }, (_, i) => i);
    for (let i = 1; i <= x.length; i += 1) {
        const current = [i];
        for (let j = 1; j <= y.length; j += 1) {
            current[j] = Math.min(
                previous[j] + 1,
                current[j - 1] + 1,
                previous[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1),
            );
        }
        previous = current;
    }
    return 1 - previous[y.length] / longest;
}

/** @param {Array} docs { id, title, description } */
function buildIndex(docs) {
    const prepared = docs.map((doc) => {
        const title = tokenize(doc.title);
        return { id: doc.id, title, all: [...title, ...tokenize(doc.description)], plainTitle: title.join(' ') };
    });
    return {
        docs: prepared,
        byId: new Map(prepared.map((doc) => [doc.id, doc])),
        titles: buildFieldIndex(prepared.map(({ id, title }) => ({ id, terms: title }))),
        texts: buildFieldIndex(prepared.map(({ id, all }) => ({ id, terms: all }))),
    };
}

/**
 * Best matches first. Titles are compared with titles, and whole texts with
 * whole texts, because a long description would drown a short title.
 * @returns {Array<{ id, cosine, title, sharedTerms }>}
 */
function findSimilar(index, query, { limit = 3, cosine: minCosine = COSINE_THRESHOLD, title: minTitle = TITLE_THRESHOLD } = {}) {
    const titleTerms = tokenize(query.title);
    if (titleTerms.length === 0) return [];
    const allTerms = [...titleTerms, ...tokenize(query.description)];
    const plainTitle = titleTerms.join(' ');

    const byTitle = cosineScores(index.titles, titleTerms);
    const byText = cosineScores(index.texts, allTerms);
    const wanted = new Set(allTerms);

    return index.docs
        .map((doc) => ({
            id: doc.id,
            cosine: Math.max(byTitle.get(doc.id) || 0, byText.get(doc.id) || 0),
            title: titleSimilarity(plainTitle, doc.plainTitle, minTitle),
            sharedTerms: [...new Set(doc.all)].filter((term) => wanted.has(term)).slice(0, 8),
        }))
        .filter((match) => match.cosine >= minCosine || match.title >= minTitle)
        .sort((a, b) => Math.max(b.cosine, b.title) - Math.max(a.cosine, a.title))
        .slice(0, limit);
}

module.exports = { tokenize, titleSimilarity, buildIndex, findSimilar, COSINE_THRESHOLD, TITLE_THRESHOLD };
