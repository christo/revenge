/**
 * A decoded line of Commodore BASIC.
 */
interface BasicLine {
  /** The BASIC line number, as shown in a listing. */
  readonly lineNumber: number;
  /** Detokenised line contents, excluding the line number. */
  readonly contents: string;
}

export type {BasicLine};
