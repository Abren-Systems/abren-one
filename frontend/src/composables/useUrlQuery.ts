import { inject, ref, watch, type Ref } from "vue";
import { routeLocationKey, routerKey, type LocationQuery, type Router } from "vue-router";

const pendingQueryUpdates = new WeakMap<
  Router,
  { patch: Record<string, string | undefined>; scheduled: boolean }
>();

function scheduleQueryPatch(
  router: Router,
  getQuery: () => LocationQuery,
  key: string,
  value: string | undefined
): void {
  let state = pendingQueryUpdates.get(router);
  if (!state) {
    state = { patch: {}, scheduled: false };
    pendingQueryUpdates.set(router, state);
  }
  state.patch[key] = value;

  if (state.scheduled) return;
  state.scheduled = true;

  queueMicrotask(() => {
    const entry = pendingQueryUpdates.get(router);
    if (!entry) return;
    const patch = entry.patch;
    entry.patch = {};
    entry.scheduled = false;

    const nextQuery: Record<string, unknown> = { ...getQuery() };
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) {
        delete nextQuery[k];
      } else {
        nextQuery[k] = v;
      }
    }
    router.replace({ query: nextQuery as LocationQuery }).catch(() => {});
  });
}

/**
 * Syncs a string filter ref bidirectionally with a Vue Router URL query parameter.
 * Falls back gracefully to a plain local ref when mounted outside a Router context.
 */
export function useUrlQueryParam(key: string, defaultValue = ""): Ref<string> {
  const route = inject(routeLocationKey, null);
  const router = inject(routerKey, null);

  const initialRaw = route?.query?.[key];
  const state = ref(typeof initialRaw === "string" ? initialRaw : defaultValue);

  if (!route || !router) {
    return state;
  }

  watch(state, (val) => {
    const currentRaw = route.query[key];
    const current = typeof currentRaw === "string" ? currentRaw : defaultValue;
    if (val === current) return;
    scheduleQueryPatch(router, () => route.query, key, !val || val === defaultValue ? undefined : val);
  });

  watch(
    () => route.query[key],
    (raw) => {
      const next = typeof raw === "string" ? raw : defaultValue;
      if (state.value !== next) {
        state.value = next;
      }
    }
  );

  return state;
}

/**
 * Syncs a boolean flag ref bidirectionally with a URL query parameter ("1" when true).
 */
export function useUrlQueryFlag(key: string, defaultValue = false): Ref<boolean> {
  const route = inject(routeLocationKey, null);
  const router = inject(routerKey, null);

  const initialRaw = route?.query?.[key];
  const state = ref(initialRaw === "1" ? true : initialRaw === "0" ? false : defaultValue);

  if (!route || !router) {
    return state;
  }

  watch(state, (val) => {
    const current = route.query[key] === "1";
    if (val === current) return;
    scheduleQueryPatch(router, () => route.query, key, val ? "1" : undefined);
  });

  watch(
    () => route.query[key],
    (raw) => {
      const next = raw === "1";
      if (state.value !== next) {
        state.value = next;
      }
    }
  );

  return state;
}
