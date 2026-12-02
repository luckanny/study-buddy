import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TaskEditor } from './TaskEditor';

// Mock speech synthesis
vi.mock('../speech/speak', () => ({
  speak: vi.fn().mockResolvedValue(undefined),
  stopSpeak: vi.fn(),
}));

describe('TaskEditor', () => {
  const mockOnSave = vi.fn();
  const mockOnCancel = vi.fn();

  beforeEach(() => {
    mockOnSave.mockClear();
    mockOnCancel.mockClear();
  });

  it('renders_form_with_title_type_and_content', async () => {
    render(<TaskEditor onSave={mockOnSave} onCancel={mockOnCancel} today="2026-12-02" />);

    expect(screen.getByLabelText(/标题/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/类型/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /保存/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /取消/i })).toBeInTheDocument();
  });

  it('shows_textarea_for_recite_type', async () => {
    render(<TaskEditor onSave={mockOnSave} onCancel={mockOnCancel} today="2026-12-02" />);

    const typeSelect = screen.getByLabelText(/类型/i);
    await userEvent.selectOptions(typeSelect, 'recite');

    await waitFor(() => {
      expect(screen.getByLabelText(/内容/i)).toBeInTheDocument();
    });
  });

  it('shows_textarea_for_dictation_type', async () => {
    render(<TaskEditor onSave={mockOnSave} onCancel={mockOnCancel} today="2026-12-02" />);

    const typeSelect = screen.getByLabelText(/类型/i);
    await userEvent.selectOptions(typeSelect, 'dictation');

    await waitFor(() => {
      expect(screen.getByLabelText(/内容/i)).toBeInTheDocument();
    });
  });

  it('previews_split_sentences_for_recite', async () => {
    render(<TaskEditor onSave={mockOnSave} onCancel={mockOnCancel} today="2026-12-02" />);

    const typeSelect = screen.getByLabelText(/类型/i);
    await userEvent.selectOptions(typeSelect, 'recite');

    const contentTextarea = screen.getByLabelText(/内容/i);
    await userEvent.type(contentTextarea, '床前明月光。疑是地上霜。');

    await waitFor(() => {
      // Check that the preview section appears
      const preview = screen.getByText(/分句预览/);
      expect(preview).toBeInTheDocument();
      // Check that sentences appear in the preview (may also appear in textarea)
      expect(screen.getAllByText(/床前明月光/).length).toBeGreaterThan(0);
      expect(screen.getAllByText(/疑是地上霜/).length).toBeGreaterThan(0);
    });
  });

  it('previews_words_for_dictation', async () => {
    render(<TaskEditor onSave={mockOnSave} onCancel={mockOnCancel} today="2026-12-02" />);

    const typeSelect = screen.getByLabelText(/类型/i);
    await userEvent.selectOptions(typeSelect, 'dictation');

    const contentTextarea = screen.getByLabelText(/内容/i);
    await userEvent.type(contentTextarea, 'apple, banana, cherry');

    await waitFor(() => {
      expect(screen.getByText('apple')).toBeInTheDocument();
      expect(screen.getByText('banana')).toBeInTheDocument();
      expect(screen.getByText('cherry')).toBeInTheDocument();
    });
  });

  it('calls_onSave_with_task_data', async () => {
    render(<TaskEditor onSave={mockOnSave} onCancel={mockOnCancel} today="2026-12-02" />);

    const titleInput = screen.getByLabelText(/标题/i);
    await userEvent.type(titleInput, '静夜思');

    const typeSelect = screen.getByLabelText(/类型/i);
    await userEvent.selectOptions(typeSelect, 'recite');

    const contentTextarea = screen.getByLabelText(/内容/i);
    await userEvent.type(contentTextarea, '床前明月光。');

    const saveButton = screen.getByRole('button', { name: /保存/i });
    await userEvent.click(saveButton);

    await waitFor(() => {
      expect(mockOnSave).toHaveBeenCalledWith(
        expect.objectContaining({
          date: '2026-12-02',
          type: 'recite',
          title: '静夜思',
        })
      );
    });
  });

  it('calls_onCancel_when_cancel_clicked', async () => {
    render(<TaskEditor onSave={mockOnSave} onCancel={mockOnCancel} today="2026-12-02" />);

    const cancelButton = screen.getByRole('button', { name: /取消/i });
    await userEvent.click(cancelButton);

    expect(mockOnCancel).toHaveBeenCalled();
  });

  it('all_buttons_have_aria_labels', async () => {
    render(<TaskEditor onSave={mockOnSave} onCancel={mockOnCancel} today="2026-12-02" />);

    const buttons = screen.getAllByRole('button');
    buttons.forEach(button => {
      expect(button).toHaveAttribute('aria-label');
    });
  });
});
