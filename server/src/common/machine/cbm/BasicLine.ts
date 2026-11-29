/**
 * A decoded line of Commodore BASIC.
 */
interface BasicLine {
  /** The BASIC line number, as shown in a listing. */
  readonly lineNumber: number;
  /** Detokenised line contents, excluding the line number. */
  readonly contents: string;
  /** Tokenised line contents as stored in memory, excluding the line number and terminator. */
  readonly tokens: readonly number[];
}

export type {BasicLine};
