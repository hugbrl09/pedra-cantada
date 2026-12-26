import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// O jsdom pode não implementar <dialog> modal.
const dialog = window.HTMLDialogElement?.prototype;
if (dialog && !dialog.showModal) {
  dialog.showModal = function showModal() {
    this.open = true;
  };
  dialog.close = function close() {
    this.open = false;
  };
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});
