import test from 'node:test';
import assert from 'node:assert/strict';
import { cosineSimilarity, similarityToPercent, rankBySimilarity, formatFileSize } from './math';
import { resolveDocumentFormat, validateDocumentFile, normalizeMediaMimeType } from './documentTypes';

test('cosineSimilarity handles identical, orthogonal, opposite, and invalid vectors', () => {
  assert.equal(Math.round(cosineSimilarity([1, 2, 3], [1, 2, 3]) * 1000) / 1000, 1);
  assert.equal(Math.round(cosineSimilarity([1, 0], [0, 1]) * 1000) / 1000, 0);
  assert.equal(Math.round(cosineSimilarity([1, 0], [-1, 0]) * 1000) / 1000, -1);
  assert.equal(cosineSimilarity([], []), 0);
  assert.equal(cosineSimilarity([1, 2], [1, 2, 3]), 0);
  assert.equal(cosineSimilarity([0, 0], [1, 2]), 0);
});

test('similarityToPercent clamps and rounds nicely', () => {
  assert.equal(similarityToPercent(0.8765), 87.7);
  assert.equal(similarityToPercent(1.2), 100);
  assert.equal(similarityToPercent(-0.3), 0);
  assert.equal(similarityToPercent(Number.NaN), 0);
});

test('rankBySimilarity sorts descending and honors limit', () => {
  const ranked = rankBySimilarity(
    [1, 0],
    [
      { item: 'low', vector: [0, 1] },
      { item: 'high', vector: [0.9, 0.1] },
      { item: 'mid', vector: [0.5, 0.5] },
    ],
    2
  );
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].item, 'high');
  assert.equal(ranked[1].item, 'mid');
  assert.ok(ranked[0].score > ranked[1].score);
});

test('formatFileSize formats bytes, KB, and MB in Arabic units', () => {
  assert.equal(formatFileSize(500), '500 بايت');
  assert.equal(formatFileSize(2048), '2.0 كيلوبايت');
  assert.equal(formatFileSize(2 * 1024 * 1024), '2.00 ميجابايت');
});

test('resolveDocumentFormat resolves pdf, docx, xlsx, pptx by extension or MIME', () => {
  assert.equal(resolveDocumentFormat('report.pdf')?.kind, 'pdf');
  assert.equal(resolveDocumentFormat('notes.DOCX')?.kind, 'docx');
  assert.equal(resolveDocumentFormat('sheet.xlsx')?.kind, 'xlsx');
  assert.equal(resolveDocumentFormat('deck.pptx')?.kind, 'pptx');
  assert.equal(
    resolveDocumentFormat('unnamed', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')?.kind,
    'xlsx'
  );
  assert.equal(resolveDocumentFormat('malware.exe'), null);
});

test('validateDocumentFile rejects invalid types, empty files, and oversized files', () => {
  const good = validateDocumentFile({ name: 'contract.pdf', size: 1024, type: 'application/pdf' });
  assert.equal(good.ok, true);

  const badType = validateDocumentFile({ name: 'photo.bmp', size: 1024, type: 'image/bmp' });
  assert.equal(badType.ok, false);

  const empty = validateDocumentFile({ name: 'empty.docx', size: 0 });
  assert.equal(empty.ok, false);

  const tooBig = validateDocumentFile({ name: 'huge.pptx', size: 30 * 1024 * 1024 });
  assert.equal(tooBig.ok, false);
});

test('normalizeMediaMimeType normalizes audio and image aliases', () => {
  assert.equal(normalizeMediaMimeType('audio/mp3', 'audio/mpeg'), 'audio/mpeg');
  assert.equal(normalizeMediaMimeType('audio/x-wav', 'audio/wav'), 'audio/wav');
  assert.equal(normalizeMediaMimeType('image/jpg', 'image/jpeg'), 'image/jpeg');
});
