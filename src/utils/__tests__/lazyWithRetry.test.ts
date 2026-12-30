import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isChunkLoadError } from '../lazyWithRetry';

describe('lazyWithRetry / isChunkLoadError', () => {
  it('Chrome / Edge / Firefox dinamik modül hatalarını yakalar', () => {
    assert.equal(
      isChunkLoadError(
        new TypeError(
          'Failed to fetch dynamically imported module: https://tamamlayici-egitim.vercel.app/assets/StudentHomePanel-Ch73V-Wt.js'
        )
      ),
      true
    );
    assert.equal(
      isChunkLoadError(new TypeError('error loading dynamically imported module: /assets/RahlePanel.js')),
      true
    );
  });

  it('Safari / iOS WebKit modül betiği hatalarını yakalar', () => {
    assert.equal(isChunkLoadError(new TypeError('Importing a module script failed.')), true);
    assert.equal(isChunkLoadError(new TypeError('Failed to load module script')), true);
  });

  it('ChunkLoadError adını ve CSS preload hatalarını yakalar', () => {
    const err = new Error('Loading chunk 42 failed.');
    err.name = 'ChunkLoadError';
    assert.equal(isChunkLoadError(err), true);
    assert.equal(isChunkLoadError(new Error('Unable to preload CSS for /assets/app.css')), true);
  });

  it('gerçek uygulama hatalarını yanlışlıkla chunk hatası saymaz', () => {
    assert.equal(isChunkLoadError(new TypeError("Cannot read properties of undefined (reading 'id')")), false);
    assert.equal(isChunkLoadError(new ReferenceError('foo is not defined')), false);
    assert.equal(isChunkLoadError(new Error('Missing or insufficient permissions.')), false);
    assert.equal(isChunkLoadError(null), false);
  });
});
