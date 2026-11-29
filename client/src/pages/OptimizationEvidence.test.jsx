import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import CatalogPage from './CatalogPage';
import { materialsApi } from '../api/endpoints';

const comparison = vi.hoisted(() => ({ noDebounce: false }));
vi.mock('../hooks/useDebouncedValue', async (importOriginal) => {
  const original = await importOriginal();
  return { useDebouncedValue(value, delay) {
    const delayed = original.useDebouncedValue(value, delay);
    return comparison.noDebounce ? value : delayed;
  } };
});
vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('../api/endpoints', () => ({
  materialsApi: { list: vi.fn(), stats: vi.fn(), get: vi.fn() },
  favoritesApi: { list: vi.fn() },
}));
const material = (page) => ({ id: page, title: `Материал ${page}`, type: 'lecture', subject: 'ИТиВП', author: 'Автор', description: '', tags: [], createdAt: '2026-01-01', ownerId: 1 });
function mount(staleTime) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime, retry: false, refetchOnWindowFocus: false } } });
  const view = render(<QueryClientProvider client={client}><MemoryRouter><CatalogPage /></MemoryRouter></QueryClientProvider>);
  return { ...view, client };
}
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
beforeEach(() => {
  vi.clearAllMocks(); comparison.noDebounce = false;
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  materialsApi.stats.mockResolvedValue({ total: 2, byType: { lecture: 2, presentation: 0, book: 0 } });
  materialsApi.list.mockImplementation(async ({ page }) => ({ data: [material(page)], total: 2, page, pages: 2 }));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

test('сравнение количества поисковых запросов с debounce и без него', async () => {
  async function measure(noDebounce) {
    comparison.noDebounce = noDebounce;
    const view = mount(30_000);
    await screen.findByText('Материал 1');
    materialsApi.list.mockClear();
    for (const value of ['r', 're', 'rea']) {
      fireEvent.change(screen.getByLabelText('Поиск'), { target: { value } });
      await pause(120);
    }
    await waitFor(() => expect(materialsApi.list.mock.calls.at(-1)?.[0].search).toBe('rea'), { timeout: 1500 });
    await pause(150);
    const requests = materialsApi.list.mock.calls.map(([params]) => params.search);
    view.unmount(); view.client.clear();
    return requests;
  }
  const before = await measure(true);
  const after = await measure(false);
  expect(before).toEqual(['r', 're', 'rea']);
  expect(after).toEqual(['rea']);
  console.log(`EVIDENCE_DEBOUNCE ${JSON.stringify({ before, after, intervalMs: 120, debounceMs: 400 })}`);
});

test('сравнение запросов при возврате на первую страницу с кэшем и без свежего кэша', async () => {
  async function measure(staleTime) {
    const view = mount(staleTime);
    await screen.findByText('Материал 1');
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    await screen.findByText('Материал 2');
    fireEvent.click(screen.getByRole('button', { name: '1' }));
    await screen.findByText('Материал 1');
    await pause(150);
    const pages = materialsApi.list.mock.calls.map(([params]) => params.page);
    view.unmount(); view.client.clear(); materialsApi.list.mockClear();
    return pages;
  }
  const before = await measure(0);
  const after = await measure(30_000);
  expect(before).toEqual([1, 2, 1]);
  expect(after).toEqual([1, 2]);
  console.log(`EVIDENCE_CACHE ${JSON.stringify({ before, after, staleTimeBefore: 0, staleTimeAfter: 30000 })}`);
});
