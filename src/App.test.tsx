import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { describe, it, expect } from 'vitest';
import 'fake-indexeddb/auto';

describe('App', () => {
  it('renders_kid_home_placeholder', async () => {
    render(
      <MemoryRouter initialEntries={['/kid']}>
        <App />
      </MemoryRouter>
    );
    // KidHome now renders PlanPage instead of placeholder
    await waitFor(() => {
      expect(screen.getByText('今天的计划')).toBeInTheDocument();
    });
  });

  it('renders_parent_home_directly', async () => {
    render(
      <MemoryRouter initialEntries={['/parent']}>
        <App />
      </MemoryRouter>
    );
    // ParentHome now renders directly without PIN gate
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: '计划编辑' })).toBeInTheDocument();
    });
  });
});
