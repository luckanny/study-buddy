import { describe, it, expect } from 'vitest';
import { splitSentences } from './splitSentences';

describe('splitSentences', () => {
  it('splits_messy_paste_with_blank_lines_and_fullwidth_marks', () => {
    // Review Focus #3 sample: messy input with blank lines, trailing spaces, mixed punctuation
    const messyInput = `静夜思
  
  床前明月光，
  疑是地上霜。  
  
  举头望明月；
  低头思故乡！

  `;

    const result = splitSentences(messyInput);

    // Should not have empty sentences
    expect(result.every(s => s.length > 0)).toBe(true);

    // Should not lose content - all actual text preserved
    const joined = result.join('');
    expect(joined).toContain('床前明月光');
    expect(joined).toContain('疑是地上霜');
    expect(joined).toContain('举头望明月');
    expect(joined).toContain('低头思故乡');

    // Should split by Chinese punctuation
    expect(result).toContain('床前明月光');
    expect(result).toContain('疑是地上霜');
    expect(result).toContain('举头望明月');
    expect(result).toContain('低头思故乡');
  });

  it('splits_by_chinese_punctuation', () => {
    const input = '床前明月光，疑是地上霜。举头望明月；低头思故乡！';
    const result = splitSentences(input);

    expect(result).toEqual([
      '床前明月光',
      '疑是地上霜',
      '举头望明月',
      '低头思故乡',
    ]);
  });

  it('splits_by_newlines', () => {
    const input = '第一行\n第二行\n第三行';
    const result = splitSentences(input);

    expect(result).toEqual(['第一行', '第二行', '第三行']);
  });

  it('handles_mixed_english_and_chinese_punctuation', () => {
    const input = 'Hello world. 你好世界！How are you? 你好吗？';
    const result = splitSentences(input);

    expect(result.length).toBeGreaterThan(0);
    expect(result.every(s => s.length > 0)).toBe(true);
  });

  it('compresses_whitespace_and_trims', () => {
    const input = '  床前明月光  ，  疑是地上霜  。  ';
    const result = splitSentences(input);

    expect(result).toEqual(['床前明月光', '疑是地上霜']);
  });

  it('handles_empty_input', () => {
    const result = splitSentences('');
    expect(result).toEqual([]);
  });

  it('handles_only_whitespace', () => {
    const result = splitSentences('   \n\n   ');
    expect(result).toEqual([]);
  });

  it('handles_consecutive_punctuation', () => {
    const input = '真的吗？！是的。';
    const result = splitSentences(input);

    // Should not create empty sentences from consecutive punctuation
    expect(result.every(s => s.length > 0)).toBe(true);
    expect(result).toContain('真的吗');
    expect(result).toContain('是的');
  });

  it('preserves_content_without_punctuation', () => {
    const input = '床前明月光';
    const result = splitSentences(input);

    expect(result).toEqual(['床前明月光']);
  });
});
