import {DisassemblyMeta} from "./asm/DisassemblyMeta.js";
import {DisassemblyMetaImpl} from "./asm/DisassemblyMetaImpl.js";
import {FileBlob} from "./FileBlob.js";

/**
 * Represents the result of sniffing a binary with a specific sniffer.
 * The calculation of a score may be annotated with diagnostic messages.
 * Yeah this is too cute, deal with it.
 * future: more structure may be stored here like expensive cached results or
 */
type Stench = {
  score: number;
  messages: string[];
}

/**
 * Abstraction for scoring relative confidence in file content categorisation.
 */
interface BlobSniffer {
  name: string;
  desc: string;
  hashTags: string[];

  /**
   * Produces a score for the given FileBlob, higher numbers indicate corresponding higher confidence
   * of a match. Component values are coefficients that multiply to produce aggregate scores. A value
   * of 1 signifies no indication of a match, less than 1 signifies unlikeliness and greater than 1
   * signifies increasing confidence. Zero is absolute certainty. Negative values must not be returned.
   *
   * @param fb the file contents to sniff
   */
  sniff(fb: FileBlob): Stench;

  /**
   * FUTURE: This smells, it's a bag of disassembly-specific detail transported from the thing that knows
   *  about the file contents and the disassembler who needs to construct the {@link DataView}. Is there
   *  a generic way to bundle this stuff? What's the common API such that ignorant intermediaries can be
   *  blissfull as they work at a non-specific altitude? Consider an inversion or use generics.
   */
  getMeta(): DisassemblyMeta;
}

const UNKNOWN_BLOB: BlobSniffer = {
  name: "unknown",
  desc: "content of no known type",
  hashTags: ["unknown"],
  getMeta(): DisassemblyMeta {
    return DisassemblyMetaImpl.NULL_DISSASSEMBLY_META;
  },
  sniff(_fb: FileBlob): Stench {
    return {score: 0, messages: []};
  },
};


/**
 * A sniffer together with the result of sniffing one file, so callers need not sniff again.
 */
type SniffResult = {
  /** The sniffer that produced the stench. */
  sniffer: BlobSniffer;
  /** The sniffer's result for the file. */
  stench: Stench;
}

/**
 * Sniffs the file once with each sniffer and returns the highest scoring one with its stench.
 * Ties go to the earlier sniffer. If no sniffer scores above zero, the result is {@link UNKNOWN_BLOB}.
 *
 * @param someSniffers candidates, in order of preference for ties
 * @param fileBlob the file contents to sniff
 */
function bestSniffer(someSniffers: BlobSniffer[], fileBlob: FileBlob): SniffResult {
  if (someSniffers.length === 0) {
    throw Error("Zero sniffs given");
  }
  const unknown: SniffResult = {sniffer: UNKNOWN_BLOB, stench: UNKNOWN_BLOB.sniff(fileBlob)};
  return someSniffers
      .map(sniffer => ({sniffer, stench: sniffer.sniff(fileBlob)}))
      .reduce((best, cur) => cur.stench.score > best.stench.score ? cur : best, unknown);
}

export {type BlobSniffer, type Stench, type SniffResult, bestSniffer, UNKNOWN_BLOB};
