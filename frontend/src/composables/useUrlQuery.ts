import { inject, ref, watch, type Ref } from "vue";
import { routeLocationKey, routerKey } from "vue-router";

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

    const nextQuery = { ...route.query };
    if (!val || val === defaultValue) {
      delete nextQuery[key];
    } else {
      nextQuery[key] = val;
    }
    router.replace({ query: nextQuery }).catch(() => {});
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

    const nextQuery = { ...route.query };
    if (!val) {
      delete nextQuery[key];
    } else {
      nextQuery[key] = "1";
    }
    router.replace({ query: nextQuery }).catch(() => {});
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
