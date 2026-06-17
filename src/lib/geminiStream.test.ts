import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchGeminiStream } from './geminiStream';

describe('fetchGeminiStream', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('passes the abort signal to fetch', async () => {
    const controller = new AbortController();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ text: 'ok' }), {
        headers: { 'content-type': 'application/json' },
      })
    );

    await fetchGeminiStream('/api/test', {}, () => undefined, undefined, {
      signal: controller.signal,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/test',
      expect.objectContaining({ signal: controller.signal })
    );
  });

  it('rejects simulated typing when the signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ text: 'reponse longue' }), {
        headers: { 'content-type': 'application/json' },
      })
    );

    await expect(
      fetchGeminiStream('/api/test', {}, () => undefined, undefined, {
        signal: controller.signal,
      })
    ).rejects.toMatchObject({ name: 'AbortError' });
  });
});
