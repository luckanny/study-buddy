import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PinGate } from './PinGate';

// Mock speech synthesis
vi.mock('../speech/speak', () => ({
  speak: vi.fn().mockResolvedValue(undefined),
  stopSpeak: vi.fn(),
}));

describe('PinGate', () => {
  const mockOnAuth = vi.fn();

  beforeEach(() => {
    mockOnAuth.mockClear();
    localStorage.clear();
  });

  it('first_visit_asks_set_pin_then_locks', async () => {
    // No PIN stored yet - should show set PIN screen
    render(<PinGate onAuth={mockOnAuth} />);

    await waitFor(() => {
      expect(screen.getByText(/设置密码/i)).toBeInTheDocument();
    });

    // Enter 6 digits using numeric keypad
    const buttons = screen.getAllByRole('button');
    const digitButtons = buttons.filter(b => /^\d$/.test(b.textContent || ''));
    
    // Enter PIN: 123456
    await userEvent.click(screen.getByRole('button', { name: '1' }));
    await userEvent.click(screen.getByRole('button', { name: '2' }));
    await userEvent.click(screen.getByRole('button', { name: '3' }));
    await userEvent.click(screen.getByRole('button', { name: '4' }));
    await userEvent.click(screen.getByRole('button', { name: '5' }));
    await userEvent.click(screen.getByRole('button', { name: '6' }));

    // Should prompt to confirm PIN
    await waitFor(() => {
      expect(screen.getByText(/确认密码/i)).toBeInTheDocument();
    });

    // Enter same PIN again
    await userEvent.click(screen.getByRole('button', { name: '1' }));
    await userEvent.click(screen.getByRole('button', { name: '2' }));
    await userEvent.click(screen.getByRole('button', { name: '3' }));
    await userEvent.click(screen.getByRole('button', { name: '4' }));
    await userEvent.click(screen.getByRole('button', { name: '5' }));
    await userEvent.click(screen.getByRole('button', { name: '6' }));

    // Should call onAuth
    await waitFor(() => {
      expect(mockOnAuth).toHaveBeenCalled();
    });

    // PIN should be stored in localStorage
    expect(localStorage.getItem('pin')).toBe('123456');
  });

  it('subsequent_visit_verifies_pin', async () => {
    // Pre-set PIN
    localStorage.setItem('pin', '654321');

    render(<PinGate onAuth={mockOnAuth} />);

    await waitFor(() => {
      expect(screen.getByText(/输入密码/i)).toBeInTheDocument();
    });

    // Enter correct PIN
    await userEvent.click(screen.getByRole('button', { name: '6' }));
    await userEvent.click(screen.getByRole('button', { name: '5' }));
    await userEvent.click(screen.getByRole('button', { name: '4' }));
    await userEvent.click(screen.getByRole('button', { name: '3' }));
    await userEvent.click(screen.getByRole('button', { name: '2' }));
    await userEvent.click(screen.getByRole('button', { name: '1' }));

    await waitFor(() => {
      expect(mockOnAuth).toHaveBeenCalled();
    });
  });

  it('wrong_pin_is_rejected', async () => {
    localStorage.setItem('pin', '111111');

    render(<PinGate onAuth={mockOnAuth} />);

    await waitFor(() => {
      expect(screen.getByText(/输入密码/i)).toBeInTheDocument();
    });

    // Enter wrong PIN
    await userEvent.click(screen.getByRole('button', { name: '2' }));
    await userEvent.click(screen.getByRole('button', { name: '2' }));
    await userEvent.click(screen.getByRole('button', { name: '2' }));
    await userEvent.click(screen.getByRole('button', { name: '2' }));
    await userEvent.click(screen.getByRole('button', { name: '2' }));
    await userEvent.click(screen.getByRole('button', { name: '2' }));

    // Should show error, NOT call onAuth
    await waitFor(() => {
      expect(screen.getByText(/密码错误/i)).toBeInTheDocument();
    });
    expect(mockOnAuth).not.toHaveBeenCalled();
  });

  it('shows_numeric_keypad_not_text_input', async () => {
    render(<PinGate onAuth={mockOnAuth} />);

    await waitFor(() => {
      // Should have digit buttons 0-9
      expect(screen.getByRole('button', { name: '0' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '9' })).toBeInTheDocument();
    });

    // Should NOT have a text input for PIN
    const textInputs = screen.queryAllByRole('textbox');
    expect(textInputs).toHaveLength(0);
  });

  it('has_backspace_button_to_delete_digits', async () => {
    render(<PinGate onAuth={mockOnAuth} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /删除/i })).toBeInTheDocument();
    });
  });
});
