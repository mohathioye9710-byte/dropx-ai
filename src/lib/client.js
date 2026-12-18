export async function request(path, data, method = data ? 'POST' : 'GET') {
  const res = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: data ? JSON.stringify(data) : undefined,
  });
  const result = await res.json().catch(() => null);
  if (!res.ok || !result)
    throw Error(
      result?.error ||
        (res.status === 401 ? 'Session expirée. Reconnecte-toi.' : 'Opération non confirmée. Réessaie.'),
    );
  return result;
}
