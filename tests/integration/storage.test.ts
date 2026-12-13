import { describe, expect, it } from "vitest";
import { dbDriver } from "@/modules/files/storage";

describe("veritabanı depolama sürücüsü", () => {
  it("yazar, okur, üzerine yazmaz ve siler", async () => {
    const key = `test/${Date.now()}.bin`;
    const data = Buffer.from([0x25, 0x50, 0x44, 0x46, 1, 2, 3]);
    await dbDriver.put(key, data);
    expect(Buffer.compare(await dbDriver.get(key), data)).toBe(0);
    await expect(dbDriver.put(key, data)).rejects.toBeTruthy();
    await dbDriver.remove(key);
    await expect(dbDriver.get(key)).rejects.toBeTruthy();
  });
});
