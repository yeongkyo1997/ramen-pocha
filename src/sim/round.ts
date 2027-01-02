export const withoutFloatError = (value: number) =>
  Math.round(value * 1e6) / 1e6;
