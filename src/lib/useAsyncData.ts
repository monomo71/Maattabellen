import { useEffect, useState } from 'react';

export function useAsyncData<T>(loader: () => Promise<T>, fallback: T, dependencies: unknown[] = []) {
  const [data, setData] = useState<T>(fallback);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);

    loader()
      .then((value) => {
        if (active) {
          setData(value);
          setError(null);
        }
      })
      .catch((unknownError) => {
        if (active) {
          setData(fallback);
          setError(unknownError instanceof Error ? unknownError.message : 'Onbekende API-fout.');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, dependencies);

  return { data, loading, error };
}

