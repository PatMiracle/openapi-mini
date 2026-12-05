// Type-level tests for `--include-errors` (types from example/api-errors.d.ts).
import axios, { isAxiosError } from "axios";
import { createClient, type ErrorOf, type ErrorsOf, type Operation } from "../dist/index.js";
import { createQueryHooks } from "../dist/query.js";
import type { Error as ApiErr, paths, ValidationError } from "./api-errors.js";

const api = createClient<paths>(axios.create({ baseURL: "https://example.com" }));
const $api = createQueryHooks(api);

type GetPet = Operation<paths, "/pets/{id}", "get">;
type CreatePet = Operation<paths, "/pets", "post">;
type ListPets = Operation<paths, "/pets", "get">;

// Errors are keyed by status code; their union is ErrorOf.
export const notFound: ErrorsOf<GetPet>[404] = { message: "gone" };
export const fallback: ErrorsOf<GetPet>["default"] = { message: "boom" };
export const getErr: ErrorOf<GetPet> = { message: "x" } satisfies ApiErr;
export const createErr: ErrorOf<CreatePet> = { message: "bad", fields: { name: "required" } } satisfies ValidationError;
// No error responses declared → unknown.
export const listErr: unknown extends ErrorOf<ListPets> ? true : false = true;

export async function clientWithErrors() {
  // `errors` is never part of the request options.
  const all = await api.get("/pets");
  const one = await api.get("/pets/{id}", { params: { path: { id: 1 } } });
  one.id satisfies number;
  // @ts-expect-error errors is not a request option
  await api.get("/pets/{id}", { params: { path: { id: 1 } }, errors: {} });
  // @ts-expect-error path params are still required
  await api.get("/pets/{id}");

  try {
    await api.post("/pets", { body: { name: "Rex" } });
  } catch (err) {
    if (isAxiosError<ErrorOf<CreatePet>>(err) && err.response) err.response.data.fields satisfies Record<string, string>;
  }
  return all;
}

export function PetWithErrors({ id }: { id: number }) {
  const { error } = $api.useQuery("/pets/{id}", { params: { path: { id } } });
  error?.response?.data.message satisfies string | undefined;

  const create = $api.useMutation("post", "/pets", {
    onError: (e) => e.response?.data.fields satisfies Record<string, string> | undefined,
  });
  create.error?.response?.data satisfies ValidationError | undefined;

  // @ts-expect-error body required
  create.mutate();
  return null;
}
