/**
 * The browser says what type an upload is; the first bytes show whether that is
 * plausible. This catches renamed files. It is not a virus scan.
 */
const starts = (...bytes) => (buffer) => buffer.subarray(0, bytes.length).equals(Buffer.from(bytes));
const zip = starts(0x50, 0x4b); // also .docx, .pptx and .xlsx
const oldOffice = starts(0xd0, 0xcf, 0x11, 0xe0);
const text = (buffer) => !buffer.subarray(0, 8192).includes(0);

const CHECKS = {
    'application/pdf': starts(0x25, 0x50, 0x44, 0x46),
    'application/msword': oldOffice,
    'application/vnd.ms-powerpoint': oldOffice,
    'application/vnd.ms-excel': (buffer) => oldOffice(buffer) || text(buffer), // Windows labels .csv this way
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': zip,
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': zip,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': zip,
    'application/zip': zip,
    'application/x-rar-compressed': starts(0x52, 0x61, 0x72, 0x21),
    'image/jpeg': starts(0xff, 0xd8, 0xff),
    'image/png': starts(0x89, 0x50, 0x4e, 0x47),
    'image/gif': starts(0x47, 0x49, 0x46, 0x38),
    'image/webp': (buffer) => buffer.toString('latin1', 8, 12) === 'WEBP',
    'image/svg+xml': text,
    'video/mp4': (buffer) => buffer.toString('latin1', 4, 8) === 'ftyp',
    'application/json': text,
    'application/xml': text,
};

/** Unknown types pass: the list of allowed types is checked separately. */
function contentMatchesType(buffer, mimeType) {
    if (buffer.length === 0) return false;
    const check = CHECKS[mimeType] || (mimeType.startsWith('text/') ? text : null);
    return check ? check(buffer) : true;
}

module.exports = { contentMatchesType };
