import { product } from "../../../../product.config";
import { addUpload, uploads, UploadShape } from "@/product/records";
import { showUpload } from "@/product/show";
import { api, form } from "@/server/api";
import { Oops } from "@/server/errors";

export const GET = api(({ ws }) => ({ uploads: uploads(ws).map(showUpload) }));
export const POST = api(async ({ ws, req }) => {
  const f = await form(req), file = f.get("file"), about = f.get("about");
  if (!(file instanceof File) || !file.size) throw new Oops(400, "Choose a file first.");
  if (file.size > product.uploads.maxMb * 1e6) throw new Oops(413, `That file is over ${product.uploads.maxMb} MB. Export fewer months at a time.`);
  let given: unknown; try { given = JSON.parse(String(about)); } catch { throw new Oops(400, "Choose the columns first."); }
  const u = await addUpload(ws, { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) }, UploadShape.parse(given));
  ws.record("upload.added", u.file_name);
  return { upload: showUpload(u) };
});
