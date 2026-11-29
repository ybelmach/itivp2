import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { renderWithProviders } from '../test/utils';
import { materialsApi } from '../api/endpoints';
import MaterialFormPage from './MaterialFormPage';

vi.mock('../api/client', async (importOriginal) => ({
  ...(await importOriginal()),
  refreshSession: vi.fn(() => Promise.reject(new Error('no session'))),
}));

test('после выбора большого файла можно переключиться на ссылку и сохранить материал', async () => {
  const create = vi.spyOn(materialsApi, 'create').mockResolvedValue({ id: 1 });
  const user = userEvent.setup();
  renderWithProviders(<MaterialFormPage />, { route: '/materials/new' });
  await user.type(screen.getByLabelText('Название *'), 'Учебный материал');
  await user.type(screen.getByLabelText('Предмет *'), 'Информатика');
  await user.type(screen.getByLabelText('Автор *'), 'Автор');
  await user.selectOptions(screen.getByLabelText('Источник материала *'), 'file');
  const largeFile = new File([new Uint8Array(15 * 1024 * 1024 + 1)], 'large.pdf', { type: 'application/pdf' });
  await user.upload(screen.getByLabelText(/Файл PDF/), largeFile);
  await user.selectOptions(screen.getByLabelText('Источник материала *'), 'link');
  await user.type(screen.getByLabelText('Ссылка на файл *'), 'https://example.com/test.pdf');
  await user.click(screen.getByRole('button', { name: 'Сохранить' }));
  await waitFor(() => expect(create).toHaveBeenCalledWith(expect.objectContaining({ fileUrl: 'https://example.com/test.pdf' })));
  create.mockRestore();
});
