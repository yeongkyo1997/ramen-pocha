import { DEPOSIT, DEPOSIT_DAY, INSTALLMENTS } from './rules';

export type Ending = 'unpaid' | 'paid' | 'shop';

const sum = (installments: typeof INSTALLMENTS) =>
  installments.reduce((total, { amount }) => total + amount, 0);

export const owed = (repaid: number) => sum(INSTALLMENTS) - repaid;

const dueBy = (day: number) =>
  sum(INSTALLMENTS.filter((installment) => installment.day <= day));

export const dueOn = (day: number, repaid: number) =>
  INSTALLMENTS.some((installment) => installment.day === day)
    ? Math.max(0, dueBy(day) - repaid)
    : 0;

/** `settled`는 `day`의 마감 정산을 지났는지다. */
export const nextPayday = (day: number, settled: boolean) =>
  INSTALLMENTS.find((installment) =>
    settled ? installment.day > day : installment.day >= day,
  )?.day;

export const extraGuests = (repaid: number) =>
  INSTALLMENTS.reduce(
    (total, { day, extraGuests }) =>
      dueBy(day) <= repaid ? total + extraGuests : total,
    0,
  );

export const depositShown = (day: number, settled: boolean) =>
  settled ? day >= DEPOSIT_DAY : day > DEPOSIT_DAY;

export const endingOf = ({
  money,
  repaid,
}: {
  readonly money: number;
  readonly repaid: number;
}): Ending => {
  if (owed(repaid) > 0) return 'unpaid';
  return money >= DEPOSIT ? 'shop' : 'paid';
};
