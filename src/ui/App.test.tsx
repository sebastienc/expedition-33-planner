// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { STORAGE_KEY } from '../logic/storage';
import { App } from './App';

beforeEach(() => {
  localStorage.clear();
  window.scrollTo = () => {};
});
afterEach(cleanup);

it('marks a Picto found then learned, remembers it, and suggests it', async () => {
  const user = userEvent.setup();
  const first = render(<App />);
  await user.type(screen.getByRole('searchbox'), 'recovery');
  await user.click(screen.getByRole('button', { name: /^Recovery: Not found/ }));
  await user.click(screen.getByRole('button', { name: /^Recovery: Found/ }));
  expect(screen.getByRole('button', { name: /^Recovery: Learned/ })).toBeTruthy();
  expect(localStorage.getItem(STORAGE_KEY)).toContain('"recovery":{"found":true,"learned":true');

  first.unmount();
  render(<App />);
  await user.click(screen.getByRole('button', { name: 'Builds' }));
  const gustave = screen.getByRole('article', { name: 'Gustave' });
  expect(within(gustave).getByText('Recovery')).toBeTruthy();
}, 30000);
