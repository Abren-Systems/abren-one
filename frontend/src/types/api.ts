import type { components, operations } from "./openapi";

export type ApiSchema<K extends keyof components["schemas"]> = components["schemas"][K];

export type ApiQuery<K extends keyof operations> = operations[K] extends {
  parameters: { query?: infer Q };
}
  ? NonNullable<Q>
  : never;

export type ApiResponse<
  K extends keyof operations,
  Status extends number = 200,
> = operations[K] extends {
  responses: Record<Status, { content: { "application/json": infer R } }>;
}
  ? R
  : never;

export type WithNumericFields<T, K extends keyof T> = Omit<T, K> & {
  [P in K]: T[P] extends string | undefined
    ? string | number | undefined
    : T[P] extends string | null | undefined
      ? string | number | null | undefined
      : T[P] | number;
};
