import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { favoritesApi, usersApi } from '../api/endpoints';
import { renderWithProviders } from '../test/utils';
import AdminUsersPage from './AdminUsersPage';
import FavoritesPage from './FavoritesPage';

vi.mock('../auth/AuthContext', () => ({
  AuthProvider: ({ children }) => children,
  useAuth: () => ({ user: { id: 1, role: 'admin' } }),
}));

test('администратор создаёт пользователя через форму', async () => {
  const list = vi.spyOn(usersApi, 'list').mockResolvedValue({ count: 0, data: [] });
  const create = vi.spyOn(usersApi, 'create').mockResolvedValue({ email: 'new@test.io' });
  const user = userEvent.setup();
  renderWithProviders(<AdminUsersPage />);
  await user.type(await screen.findByLabelText('Email'), 'new@test.io');
  await user.type(screen.getByLabelText('Начальный пароль'), 'Password123!');
  await user.click(screen.getByRole('button', { name: 'Создать' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Учётная запись создана');
  expect(create).toHaveBeenCalledWith({ email: 'new@test.io', password: 'Password123!' }, expect.anything());
  await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
});

test('форма избранного загружает, изменяет и очищает личную заметку', async () => {
  vi.spyOn(favoritesApi, 'list').mockResolvedValue({
    data: [{ id: 12, title: 'Лекция', type: 'lecture', tags: [], createdAt: '2026-11-30T00:00:00Z', favoriteNote: 'Старая заметка' }],
  });
  const update = vi.spyOn(favoritesApi, 'updateNote').mockResolvedValue({});
  const user = userEvent.setup();
  renderWithProviders(<FavoritesPage />);
  const note = await screen.findByLabelText('Личная заметка');
  expect(note).toHaveValue('Старая заметка');
  await user.clear(note);
  await user.type(note, 'Новая заметка');
  await user.click(screen.getByRole('button', { name: 'Сохранить заметку' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Заметка сохранена');
  expect(update).toHaveBeenLastCalledWith(12, 'Новая заметка');
  await user.clear(note);
  await user.click(screen.getByRole('button', { name: 'Сохранить заметку' }));
  await waitFor(() => expect(update).toHaveBeenLastCalledWith(12, ''));
});
