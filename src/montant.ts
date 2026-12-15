/**
 * An amount as atelier stores it (integer cents) and as a person reads it.
 *
 * Both are returned to the model. The cents are the value; the text is there
 * so the model copies a figure instead of dividing by 100 itself. No float is
 * involved: atelier's first rule is that no language model computes a price.
 */
export interface Montant {
  centimes: number;
  texte: string;
}

export function montant(centimes: number): Montant {
  if (!Number.isSafeInteger(centimes)) {
    throw new RangeError(`Not a whole number of cents: ${centimes}`);
  }
  const signe = centimes < 0 ? "-" : "";
  const absolu = Math.abs(centimes);
  const euros = Math.trunc(absolu / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const reste = (absolu % 100).toString().padStart(2, "0");
  return { centimes, texte: `${signe}${euros},${reste} €` };
}
