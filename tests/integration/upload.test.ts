import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { loadPrincipal, type Principal } from "@/lib/authz";
import { purgeExpiredData } from "@/modules/maintenance/retention.service";
import { formFile, formFiles, putChunk, startUpload } from "@/modules/files/upload.service";
import { CHUNK_BYTES, UPLOAD_REF } from "@/modules/files/upload.shared";
import { streamBody } from "@/lib/route";
import { cleanupUsers, makeUser, uid } from "./helpers";

const DATA = Buffer.alloc(CHUNK_BYTES * 2 + 1234, 7);
DATA.write("%PDF-1.4");
const ip = `test-${uid()}`;
const users: string[] = [];
let a: Principal, b: Principal;

const part = (i: number) => DATA.subarray(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES);
const form = (id: string) => { const fd = new FormData(); fd.append("f", UPLOAD_REF + id); return fd; };
async function uploaded(p: Principal | null) {
  const { id } = await startUpload(p, { name: "büyük.pdf", size: DATA.length }, { ip });
  for (const i of [2, 0, 1]) await putChunk(p, id, String(i), part(i));
  return id;
}

beforeAll(async () => {
  const [ua, ub] = [await makeUser(), await makeUser()];
  users.push(ua.id, ub.id);
  a = (await loadPrincipal(ua.id))!;
  b = (await loadPrincipal(ub.id))!;
});
afterAll(async () => { await db.rateLimitBucket.deleteMany({ where: { key: `upload:ip:${ip}` } }); await cleanupUsers(users); });

describe("parçalı yükleme", () => {
  it("parçalar sırası karışık gelse de dosya aynen birleşir ve yalnız bir kez kullanılır", async () => {
    const id = await uploaded(a);
    const f = await formFile(a, form(id), "f");
    expect(f?.name).toBe("büyük.pdf");
    expect(f?.data.equals(DATA)).toBe(true);
    await expect(formFile(a, form(id), "f")).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await db.uploadChunk.count({ where: { uploadId: id } })).toBe(0);
  });

  it("başkasının yüklemesine parça eklenemez, dosyası kullanılamaz", async () => {
    const id = await uploaded(a);
    for (const other of [b, null]) {
      await expect(putChunk(other, id, "0", part(0))).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(formFile(other, form(id), "f")).rejects.toMatchObject({ code: "NOT_FOUND" });
    }
  });

  it("ziyaretçi transkript boyutuna kadar yükler, fazlası ve yanlış boyutlu parça reddedilir", async () => {
    expect((await formFile(null, form(await uploaded(null)), "f"))?.data.length).toBe(DATA.length);
    await expect(startUpload(null, { name: "x.pdf", size: 10 * 1024 * 1024 + 1 }, { ip })).rejects.toMatchObject({ code: "VALIDATION" });
    const { id } = await startUpload(null, { name: "x.pdf", size: DATA.length }, { ip });
    await expect(putChunk(null, id, "0", part(2))).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(putChunk(null, id, "3", part(0))).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(putChunk(null, id, "-1", part(0))).rejects.toThrow();
  });

  it("eksik yüklenen dosya kabul edilmez", async () => {
    const { id } = await startUpload(a, { name: "x.pdf", size: DATA.length }, { ip });
    await putChunk(a, id, "0", part(0));
    await expect(formFile(a, form(id), "f")).rejects.toMatchObject({ code: "VALIDATION" });
  });

  it("süresi dolan yükleme kullanılamaz ve temizlenir", async () => {
    const id = await uploaded(a);
    await db.pendingUpload.update({ where: { id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await expect(formFile(a, form(id), "f")).rejects.toMatchObject({ code: "NOT_FOUND" });
    await purgeExpiredData();
    expect(await db.pendingUpload.count({ where: { id } })).toBe(0);
  });

  it("küçük dosya formla doğrudan gelir; boş alan yok sayılır", async () => {
    const fd = new FormData();
    fd.append("f", new File(["abc"], "k.txt"));
    fd.append("f", new File([], ""));
    expect((await formFiles(a, fd, "f")).map((f) => [f.name, f.data.toString()])).toEqual([["k.txt", "abc"]]);
  });

  it("akış yanıtı içeriği bozmaz", async () => {
    expect(Buffer.from(await new Response(streamBody(DATA)).arrayBuffer()).equals(DATA)).toBe(true);
    expect((await new Response(streamBody(new Uint8Array())).arrayBuffer()).byteLength).toBe(0);
  });
});
