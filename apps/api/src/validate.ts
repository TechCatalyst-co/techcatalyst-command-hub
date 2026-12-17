import { HTTPException } from "hono/http-exception";
import type { z } from "zod";

/** Parses input with a zod schema or throws a 400 listing the problems. */
export function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const message = result.error.issues
      .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
      .join("; ");
    throw new HTTPException(400, { message: `invalid_request: ${message}` });
  }
  return result.data;
}

export async function jsonBody(req: { json: () => Promise<unknown> }): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new HTTPException(400, { message: "invalid_request: body must be JSON" });
  }
}
