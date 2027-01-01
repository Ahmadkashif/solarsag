import { dropUpload } from "@/product/records";
import { api } from "@/server/api";

export const DELETE = api(({ ws, params }) => { const u = dropUpload(ws, params.id!); ws.record("upload.deleted", u.file_name); });
