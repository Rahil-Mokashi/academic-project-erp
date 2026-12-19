// Canonical schemas live in /shared/validation/schemas.js so the client and
// server can never validate requests differently. This just re-exports them
// into CommonJS via Node's require(esm) support (stable since Node 22.12).
module.exports = require('../../../shared/validation/schemas.js');
