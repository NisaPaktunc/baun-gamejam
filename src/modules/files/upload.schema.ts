import { z } from "zod";

export const startUploadSchema = z.object({ name: z.string().min(1).max(255), size: z.number().int().positive() });
export const chunkIndexSchema = z.coerce.number().int().min(0).max(1000);
