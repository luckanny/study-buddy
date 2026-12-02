import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { describe, it, expect } from 'vitest';

describe('App', () => {
  it('renders_kid_home_placeholder', () => {
    render(
      <MemoryRouter initialEntries={['/kid']}>
        <App />
      </MemoryRouter>
    );
    expect(screen.getByText('开始')).toBeInTheDocument();
  });

  it('renders_parent_login_placeholder', () => {
    render(
      <MemoryRouter initialEntries={['/parent']}>
        <App />
      </MemoryRouter>
    );
    expect(screen.getByPlaceholderText('PIN')).toBeInTheDocument();
  });
});
