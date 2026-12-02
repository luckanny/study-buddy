import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PinGate } from './PinGate';
import { StudyBuddyDB } from '../data/db';
import { setMeta } from '../data/repos';

// Mock speech synthesis
vi.mock('../speech/speak', () => ({
  speak: vi.fn().mockResolvedValue(undefined),
  stopSpeak: vi.fn(),
}));

let db: StudyBuddyDB;

describe('PinGate', () => {
  const mockOnAuth = vi.fn();

  beforeEach(async () => {
    db = new StudyBuddyDB('test-pingate-db-' + Math.random().toString(36).substring(7));
    await db.open();
    mockOnAuth.mockClear();
    sessionStorage.clear();
  });

  it('first_visit_asks_set_pin_then_locks', async () => {
    // No PIN stored yet - should show set PIN screen
    render(<PinGate db={db} onAuth={mockOnAuth} />);

    await waitFor(() => {
      expect(screen.getByText(/设置密码/i)).toBeInTheDocument();
    });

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

    // PIN should be stored in meta.pin
    const storedPin = await db.meta.get('pin');
    expect(storedPin?.value).toBe('123456');
  });

  it('subsequent_visit_verifies_pin', async () => {
    // Pre-set PIN in meta
    await setMeta(db, 'pin', '654321');

    render(<PinGate db={db} onAuth={mockOnAuth} />);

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
    await setMeta(db, 'pin', '111111');

    render(<PinGate db={db} onAuth={mockOnAuth} />);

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
    render(<PinGate db={db} onAuth={mockOnAuth} />);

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
    render(<PinGate db={db} onAuth={mockOnAuth} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /删除/i })).toBeInTheDocument();
    });
  });
});
