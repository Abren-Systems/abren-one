import { beforeEach } from "vitest";
import { setActivePinia } from "pinia";

beforeEach(() => {
  // Prevent active Pinia instance from leaking across non-store component specs in the same worker.
  setActivePinia(undefined);
});
