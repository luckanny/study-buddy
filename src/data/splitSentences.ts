/**
 * Split text into sentences by Chinese/English punctuation and newlines.
 * Handles messy input: blank lines, trailing spaces, mixed punctuation.
 * 
 * Splits by: 。！？；，\n (Chinese) and .!?;,\n (English)
 * Compresses whitespace and removes empty sentences.
 */
export function splitSentences(raw: string): string[] {
  if (!raw || raw.trim().length === 0) {
    return [];
  }

  // Split by Chinese and English punctuation, plus newlines
  // Using regex to split on multiple delimiters
  const parts = raw
    .split(/[。！？；，\n.!?;,]/)
    .map(s => s.trim()) // Trim each part
    .filter(s => s.length > 0); // Remove empty strings

  return parts;
}
