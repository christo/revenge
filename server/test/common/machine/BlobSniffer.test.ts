import {expect} from "chai";
import {bestSniffer, BlobSniffer, UNKNOWN_BLOB} from "../../../src/common/machine/BlobSniffer.js";
import {FileBlob} from "../../../src/common/machine/FileBlob.js";
import {Mos6502} from "../../../src/common/machine/mos6502.js";

const FB = FileBlob.fromBytes("test", [1, 2, 3], Mos6502.ENDIANNESS);

/** Makes a sniffer with a fixed score that records how many times it was asked to sniff. */
const mkSniffer = (name: string, score: number) => {
  const sniffer = {
    ...UNKNOWN_BLOB,
    name,
    sniffCount: 0,
    sniff(_fb: FileBlob) {
      sniffer.sniffCount++;
      return {score, messages: [`${name} sniffed`]};
    },
  };
  return sniffer;
};

describe("bestSniffer", () => {
  it("sniffs each sniffer exactly once", () => {
    const sniffers = [mkSniffer("a", 1), mkSniffer("b", 3), mkSniffer("c", 2)];
    bestSniffer(sniffers, FB);
    expect(sniffers.map(s => s.sniffCount)).to.deep.equal([1, 1, 1]);
  });
  it("returns the highest scoring sniffer with its stench", () => {
    const best = mkSniffer("b", 3);
    const result = bestSniffer([mkSniffer("a", 1), best, mkSniffer("c", 2)], FB);
    expect(result.sniffer).to.equal(best);
    expect(result.stench).to.deep.equal({score: 3, messages: ["b sniffed"]});
  });
  it("gives ties to the earlier sniffer", () => {
    const first = mkSniffer("first", 2);
    expect(bestSniffer([first, mkSniffer("second", 2)], FB).sniffer).to.equal(first);
  });
  it("returns the unknown sniffer when nothing scores above zero", () => {
    expect(bestSniffer([mkSniffer("zero", 0)], FB).sniffer).to.equal(UNKNOWN_BLOB);
  });
  it("rejects an empty list", () => {
    const none: BlobSniffer[] = [];
    expect(() => bestSniffer(none, FB)).to.throw("Zero sniffs given");
  });
});
