import { DEPOSIT, DEPOSIT_DAY, INSTALLMENTS, LAST_DAY } from './rules';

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

/** 포차에 늘어난 장식의 단계. 갚을 때마다 하나씩 오른다. */
export type DecorTier = 0 | 1 | 2;

/** 마지막 날의 몫은 장식을 늘리지 않는다. 그 결과는 엔딩에서 드러난다. */
export const decorTier = (repaid: number) =>
  INSTALLMENTS.filter(({ day }) => day < LAST_DAY && dueBy(day) <= repaid)
    .length as DecorTier;

/** 마지막 날에 밀린 몫을 따라잡아도 장식은 아침 그대로다. */
export const earnedDecor = ({
  day,
  repaid,
  morning,
}: {
  readonly day: number;
  readonly repaid: number;
  readonly morning: { readonly repaid: number };
}) => decorTier(day === LAST_DAY ? morning.repaid : repaid);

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
