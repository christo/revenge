import {expect} from "chai";
import {fileProblem} from "../../src/ui/DropZone.tsx";

const TYPES = ["prg", "d64"];
const MAX_SIZE_MB = 1;
const BYTES_PER_MB = 1024 * 1024;

const fileOf = (name: string, size: number) => new File([new Uint8Array(size)], name);

describe("fileProblem", () => {
  it("accepts a listed extension within the size limit", () => {
    expect(fileProblem(fileOf("game.prg", 10), TYPES, MAX_SIZE_MB)).to.equal(undefined);
  });
  it("matches extensions case-insensitively", () => {
    expect(fileProblem(fileOf("GAME.D64", 10), TYPES, MAX_SIZE_MB)).to.equal(undefined);
  });
  it("rejects an unlisted extension", () => {
    expect(fileProblem(fileOf("notes.txt", 10), TYPES, MAX_SIZE_MB)).to.contain("unsupported");
  });
  it("rejects a file without an extension", () => {
    expect(fileProblem(fileOf("prg", 10), TYPES, MAX_SIZE_MB)).to.contain("unsupported");
  });
  it("rejects a file over the size limit", () => {
    expect(fileProblem(fileOf("big.prg", MAX_SIZE_MB * BYTES_PER_MB + 1), TYPES, MAX_SIZE_MB)).to.contain("larger");
  });
});
