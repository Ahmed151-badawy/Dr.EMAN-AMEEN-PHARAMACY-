export interface ChartScale {
  /** Height of the zero line, in percent from the bottom */
  zero: number;
  bar: (value: number) => { bottom: string; height: string };
}

/** Places bars above and below one zero line, so a loss hangs down instead of looking like nothing. */
export function chartScale(values: number[]): ChartScale {
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const span = Math.max(high - low, 100);
  const percent = (v: number) => (v / span) * 100;
  const zero = percent(-low);
  return {
    zero,
    bar: (value) => ({ bottom: `${zero + percent(Math.min(value, 0))}%`, height: `${percent(Math.abs(value))}%` }),
  };
}
