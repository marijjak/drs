import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// Testovi ne smeju da otvaraju pravu vezu ka serveru.
vi.stubGlobal("WebSocket", class { close() {} });

afterEach(() => {
  cleanup();
  localStorage.clear();
});
