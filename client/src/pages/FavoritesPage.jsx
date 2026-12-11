import { useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { favoritesApi } from '../api/endpoints';
import { Link } from 'react-router';
import { getErrorMessage } from '../api/client';
import { useFavorites } from '../hooks/useFavorites';
import MaterialCard from '../components/MaterialCard';
import { EmptyState, ErrorMessage, SkeletonList } from '../components/States';

function FavoriteNote({ material }) {
  const queryClient = useQueryClient();
  const update = useMutation({
    mutationFn: (note) => favoritesApi.updateNote(material.id, note),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['favorites'] }),
  });

  return (
    <form className="card favorite-note" onSubmit={(event) => {
      event.preventDefault();
      update.mutate(new FormData(event.currentTarget).get('note'));
    }}>
      <label>Личная заметка
        <textarea className="input" name="note" maxLength={500} defaultValue={material.favoriteNote ?? ''} />
      </label>
      <button className="btn btn-sm" disabled={update.isPending}>Сохранить заметку</button>
      {update.isSuccess && <p role="status">Заметка сохранена</p>}
      {update.error && <ErrorMessage message={getErrorMessage(update.error)} />}
    </form>
  );
}

export default function FavoritesPage() {
  const favorites = useFavorites();
  const { mutate } = favorites.toggle;
  const toggle = useCallback((id, favorite) => mutate({ id, favorite }), [mutate]);

  return (
    <section>
      <h1>Избранное</h1>
      {favorites.isPending && <SkeletonList count={3} />}
      {favorites.isError && <ErrorMessage message={getErrorMessage(favorites.error)} onRetry={favorites.refetch} />}
      {favorites.toggle.error && <ErrorMessage message={getErrorMessage(favorites.toggle.error)} />}
      {favorites.data?.data.length === 0 && (
        <EmptyState title="В избранном пока ничего нет">
          <p className="muted">Отмечайте материалы звёздочкой в <Link to="/">каталоге</Link>.</p>
        </EmptyState>
      )}
      {favorites.data?.data.length > 0 && (
        <div className="grid">
          {favorites.data.data.map((m) => (
            <div className="favorite-entry" key={m.id}>
              <MaterialCard material={m} isFavorite onToggleFavorite={toggle} />
              <FavoriteNote material={m} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
