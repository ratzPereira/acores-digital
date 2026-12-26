import { azoresDay } from "./calendar.ts";

/** O preço fixa-se para um mês. Passado esse mês, já não sabemos se ainda vale. */
export const fuelIsCurrent = (validFrom: string, now: number) => azoresDay(now).slice(0, 7) === validFrom.slice(0, 7);

/** "dezembro de 2026" */
export const monthName = (day: string) => new Intl.DateTimeFormat("pt-PT", { month: "long", year: "numeric", timeZone: "UTC" }).format(Date.parse(`${day}T00:00:00Z`));

/** "1,834 €": no combustível contam as três casas. */
export const euros = (v: number) => `${v.toFixed(3).replace(".", ",")} €`;

/** "296 203 000" */
export const phone = (digits: string) => digits.replace(/(\d{3})(?=\d)/g, "$1 ");
