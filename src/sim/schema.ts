/**
 * 밖에서 읽은 값이 T인지 확인한다. `same`은 T를 받아 T를 돌려주므로,
 * 타입에 필드나 갈래가 늘면 옛 타입의 스키마를 그 자리에 쓸 수 없다.
 */
export type Schema<T> = {
  readonly is: (value: unknown) => value is T;
  readonly same: (value: T) => T;
};

type Check = { readonly is: (value: unknown) => boolean };
type Shape<T> = { readonly [K in keyof T]-?: Schema<T[K]> };

const schema = <T>(test: (value: unknown) => boolean): Schema<T> => ({
  is: (value): value is T => test(value),
  same: (value) => value,
});

export const isRecord = (
  value: unknown,
): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const number = schema<number>(Number.isFinite);
export const boolean = schema<boolean>((value) => typeof value === 'boolean');

export const nullable = <T>(inner: Schema<T>) =>
  schema<T | null>((value) => value === null || inner.is(value));

export const array = <T>(inner: Schema<T>) =>
  schema<readonly T[]>(
    (value) => Array.isArray(value) && value.every(inner.is),
  );

export function tuple<T extends readonly unknown[]>(
  ...items: { readonly [K in keyof T]: Schema<T[K]> }
): Schema<Readonly<T>> {
  const checks: readonly Check[] = items;
  return schema(
    (value) =>
      Array.isArray(value) &&
      value.length === checks.length &&
      checks.every((check, index) => check.is(value[index])),
  );
}

export function object<T extends object>(shape: Shape<T>): Schema<T> {
  const checks: Readonly<Record<string, Check>> = shape;
  return schema(
    (value) =>
      isRecord(value) &&
      Object.entries(checks).every(([key, check]) => check.is(value[key])),
  );
}

/** 문자열 갈래. 표에 모든 갈래를 적어야 타입이 맞는다. */
export const words = <T extends string>(table: Readonly<Record<T, true>>) =>
  schema<T>(
    (value) => typeof value === 'string' && Object.hasOwn(table, value),
  );

export const numbers = <T extends number>(table: Readonly<Record<T, true>>) =>
  schema<T>(
    (value) => typeof value === 'number' && Object.hasOwn(table, value),
  );

/** `key` 값으로 갈리는 유니온. 갈래마다 스키마를 하나씩 적는다. */
export function tagged<T, K extends keyof T & string>(
  key: K,
  variants: {
    readonly [V in T[K] & string]: Schema<Extract<T, Readonly<Record<K, V>>>>;
  },
): Schema<T> {
  const checks: Readonly<Record<string, Check>> = variants;
  return schema((value) => {
    if (!isRecord(value)) return false;
    const tag = value[key];
    if (typeof tag !== 'string' || !Object.hasOwn(checks, tag)) return false;
    return checks[tag]?.is(value) ?? false;
  });
}
