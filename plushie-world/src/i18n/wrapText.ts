/** Cuts a text into lines that fit, where its language allows it: some put no spaces between words. */
export function wrapText(text: string, fits: (line: string) => boolean, code: string): string[] {
  const lines: string[] = [];
  let line = '';
  for (const piece of piecesOf(text, code)) {
    if (line && !fits((line + piece).trimEnd())) {
      lines.push(line.trimEnd());
      line = piece.trimStart();
    } else {
      line += piece;
    }
  }
  return [...lines, line.trimEnd()];
}

/** The words, each with the spaces and the punctuation after it. */
function piecesOf(text: string, code: string): string[] {
  const pieces: string[] = [];
  for (const { segment, isWordLike } of segmentsOf(text, code)) {
    if (isWordLike || pieces.length === 0) pieces.push(segment);
    else pieces[pieces.length - 1] += segment;
  }
  return pieces;
}

function segmentsOf(text: string, code: string): Iterable<{ segment: string; isWordLike?: boolean }> {
  // Where words have spaces, those alone say where to cut: an apostrophe or a hyphen does not.
  const spaced = text.split(/(?<=\s)/);
  const unspaced = /^(zh|ja|th|my|km)/.test(code);
  // Older browsers have no Segmenter.
  if (!unspaced || !('Segmenter' in Intl)) return spaced.map((segment) => ({ segment, isWordLike: true }));
  return new Intl.Segmenter(code, { granularity: 'word' }).segment(text);
}
