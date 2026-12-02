import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WordListEditor } from './WordListEditor';
import type { WordList } from '../data/types';

describe('WordListEditor', () => {
  const mockOnSave = vi.fn();

  beforeEach(() => {
    mockOnSave.mockClear();
  });

  it('renders_textarea_for_entering_words', () => {
    render(<WordListEditor onSave={mockOnSave} />);

    const textarea = screen.getByLabelText(/输入词语/);
    expect(textarea).toBeInTheDocument();
  });

  it('parses_words_separated_by_newlines', async () => {
    render(<WordListEditor onSave={mockOnSave} />);

    const textarea = screen.getByLabelText(/输入词语/);
    await userEvent.type(textarea, '苹果\n香蕉\n橙子');

    // Should show preview of parsed words
    await waitFor(() => {
      expect(screen.getByText('苹果')).toBeInTheDocument();
      expect(screen.getByText('香蕉')).toBeInTheDocument();
      expect(screen.getByText('橙子')).toBeInTheDocument();
    });
  });

  it('parses_words_separated_by_commas', async () => {
    render(<WordListEditor onSave={mockOnSave} />);

    const textarea = screen.getByLabelText(/输入词语/);
    await userEvent.type(textarea, '苹果,香蕉,橙子');

    // Should show preview of parsed words
    await waitFor(() => {
      expect(screen.getByText('苹果')).toBeInTheDocument();
      expect(screen.getByText('香蕉')).toBeInTheDocument();
      expect(screen.getByText('橙子')).toBeInTheDocument();
    });
  });

  it('handles_mixed_separators', async () => {
    render(<WordListEditor onSave={mockOnSave} />);

    const textarea = screen.getByLabelText(/输入词语/);
    await userEvent.type(textarea, '苹果,香蕉\n橙子,葡萄');

    // Should show all words
    await waitFor(() => {
      expect(screen.getByText('苹果')).toBeInTheDocument();
      expect(screen.getByText('香蕉')).toBeInTheDocument();
      expect(screen.getByText('橙子')).toBeInTheDocument();
      expect(screen.getByText('葡萄')).toBeInTheDocument();
    });
  });

  it('trims_whitespace_from_words', async () => {
    render(<WordListEditor onSave={mockOnSave} />);

    const textarea = screen.getByLabelText(/输入词语/);
    await userEvent.type(textarea, ' 苹果 , 香蕉 , 橙子 ');

    // Should show trimmed words
    await waitFor(() => {
      expect(screen.getByText('苹果')).toBeInTheDocument();
      expect(screen.getByText('香蕉')).toBeInTheDocument();
      expect(screen.getByText('橙子')).toBeInTheDocument();
    });
  });

  it('filters_empty_words', async () => {
    render(<WordListEditor onSave={mockOnSave} />);

    const textarea = screen.getByLabelText(/输入词语/);
    await userEvent.type(textarea, '苹果,,香蕉,\n,橙子');

    // Should show only non-empty words
    await waitFor(() => {
      const words = screen.getAllByText(/苹果|香蕉|橙子/);
      expect(words).toHaveLength(3);
    });
  });

  it('calls_onSave_with_word_list_data', async () => {
    render(<WordListEditor onSave={mockOnSave} />);

    const textarea = screen.getByLabelText(/输入词语/);
    await userEvent.type(textarea, '苹果\n香蕉\n橙子');

    await waitFor(() => {
      expect(screen.getByText('苹果')).toBeInTheDocument();
    });

    const saveButton = screen.getByRole('button', { name: /保存/i });
    await userEvent.click(saveButton);

    expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        words: expect.arrayContaining(['苹果', '香蕉', '橙子']),
      })
    );
  });

  it('does_not_call_onSave_with_empty_words', async () => {
    render(<WordListEditor onSave={mockOnSave} />);

    const saveButton = screen.getByRole('button', { name: /保存/i });
    await userEvent.click(saveButton);

    // Should not call onSave with empty words
    expect(mockOnSave).not.toHaveBeenCalled();
  });

  it('shows_word_count_in_preview', async () => {
    render(<WordListEditor onSave={mockOnSave} />);

    const textarea = screen.getByLabelText(/输入词语/);
    await userEvent.type(textarea, '苹果\n香蕉\n橙子');

    // Should show word count
    await waitFor(() => {
      expect(screen.getByText(/共 3 个词/i)).toBeInTheDocument();
    });
  });

  it('accepts_initial_word_list', () => {
    const initialWordList: WordList = {
      id: 'wordlist-1',
      name: '测试词表',
      words: ['苹果', '香蕉', '橙子'],
      updatedAt: new Date().toISOString(),
      deleted: false,
    };

    render(<WordListEditor onSave={mockOnSave} initialWordList={initialWordList} />);

    // Should show initial words in preview
    expect(screen.getByText('苹果')).toBeInTheDocument();
    expect(screen.getByText('香蕉')).toBeInTheDocument();
    expect(screen.getByText('橙子')).toBeInTheDocument();
  });

  it('disables_save_button_when_no_words', () => {
    render(<WordListEditor onSave={mockOnSave} />);

    const saveButton = screen.getByRole('button', { name: /保存/i });
    expect(saveButton).toBeDisabled();
  });

  it('enables_save_button_when_words_exist', async () => {
    render(<WordListEditor onSave={mockOnSave} />);

    const textarea = screen.getByLabelText(/输入词语/);
    await userEvent.type(textarea, '苹果');

    const saveButton = screen.getByRole('button', { name: /保存/i });
    expect(saveButton).toBeEnabled();
  });
});
