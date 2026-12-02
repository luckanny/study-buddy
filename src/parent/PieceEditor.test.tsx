import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PieceEditor } from './PieceEditor';
import type { Piece } from '../data/types';

describe('PieceEditor', () => {
  const mockOnSave = vi.fn();

  beforeEach(() => {
    mockOnSave.mockClear();
  });

  it('renders_textarea_for_pasting_text', () => {
    render(<PieceEditor onSave={mockOnSave} />);

    const textarea = screen.getByLabelText(/粘贴课文内容/);
    expect(textarea).toBeInTheDocument();
  });

  it('shows_preview_of_split_sentences', async () => {
    render(<PieceEditor onSave={mockOnSave} />);

    const textarea = screen.getByLabelText(/粘贴课文内容/);
    await userEvent.type(textarea, '床前明月光。疑是地上霜。');

    // Should show preview of split sentences
    await waitFor(() => {
      expect(screen.getByText('床前明月光')).toBeInTheDocument();
      expect(screen.getByText('疑是地上霜')).toBeInTheDocument();
    });
  });

  it('allows_editing_individual_sentences', async () => {
    render(<PieceEditor onSave={mockOnSave} />);

    const textarea = screen.getByLabelText(/粘贴课文内容/);
    await userEvent.type(textarea, '床前明月光。疑是地上霜。');

    await waitFor(() => {
      expect(screen.getByText('床前明月光')).toBeInTheDocument();
    });

    // Edit the first sentence
    const firstSentence = screen.getByText('床前明月光');
    await userEvent.dblClick(firstSentence);

    const editInput = screen.getByDisplayValue('床前明月光');
    await userEvent.clear(editInput);
    await userEvent.type(editInput, '床前看月光');
    await userEvent.tab(); // Blur to save

    await waitFor(() => {
      expect(screen.getByText('床前看月光')).toBeInTheDocument();
    });
  });

  it('calls_onSave_with_piece_data', async () => {
    render(<PieceEditor onSave={mockOnSave} />);

    const textarea = screen.getByLabelText(/粘贴课文内容/);
    await userEvent.type(textarea, '床前明月光。疑是地上霜。');

    await waitFor(() => {
      expect(screen.getByText('床前明月光')).toBeInTheDocument();
    });

    const saveButton = screen.getByRole('button', { name: /保存/i });
    await userEvent.click(saveButton);

    expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({
        sentences: expect.arrayContaining(['床前明月光', '疑是地上霜']),
      })
    );
  });

  it('handles_empty_input_gracefully', async () => {
    render(<PieceEditor onSave={mockOnSave} />);

    const saveButton = screen.getByRole('button', { name: /保存/i });
    await userEvent.click(saveButton);

    // Should not call onSave with empty sentences
    expect(mockOnSave).not.toHaveBeenCalled();
  });

  it('can_delete_a_sentence', async () => {
    render(<PieceEditor onSave={mockOnSave} />);

    const textarea = screen.getByLabelText(/粘贴课文内容/);
    await userEvent.type(textarea, '床前明月光。疑是地上霜。举头望明月。');

    await waitFor(() => {
      expect(screen.getByText('床前明月光')).toBeInTheDocument();
      expect(screen.getByText('疑是地上霜')).toBeInTheDocument();
    });

    // Delete the second sentence
    const deleteButtons = screen.getAllByRole('button', { name: /删除/i });
    await userEvent.click(deleteButtons[1]);

    await waitFor(() => {
      expect(screen.queryByText('疑是地上霜')).not.toBeInTheDocument();
    });
  });

  it('can_add_a_new_sentence', async () => {
    render(<PieceEditor onSave={mockOnSave} />);

    const textarea = screen.getByLabelText(/粘贴课文内容/);
    await userEvent.type(textarea, '床前明月光。');

    await waitFor(() => {
      expect(screen.getByText('床前明月光')).toBeInTheDocument();
    });

    // Add a new sentence
    const addButton = screen.getByRole('button', { name: /添加/i });
    await userEvent.click(addButton);

    const newSentenceInput = screen.getByPlaceholderText(/新句子/i);
    await userEvent.type(newSentenceInput, '疑是地上霜');
    await userEvent.tab();

    await waitFor(() => {
      expect(screen.getByText('疑是地上霜')).toBeInTheDocument();
    });
  });
});
