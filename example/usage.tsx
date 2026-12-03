import axios from "axios";
import { createClient } from "../dist/index.js";
import { createQueryHooks } from "../dist/query.js";
import type { paths, Pet } from "./api.js";

// ---- Axios -----------------------------------------------------------------
export const api = createClient<paths>(axios.create({ baseURL: "https://example.com" }));

export async function axiosExamples() {
  const pets: Pet[] = await api.get("/pets", { params: { query: { limit: 10, status: "available" } } });
  const all = await api.get("/pets"); // options optional: no required params
  const one = await api.get("/pets/{id}", { params: { path: { id: 1 } } });
  const created = await api.post("/pets", { body: { name: "Rex" } });
  const nothing: void = await api.delete("/pets/{id}", { params: { path: { id: 1 } } });
  one.id satisfies number;
  created.name satisfies string;

  // @ts-expect-error path params are required
  await api.get("/pets/{id}");
  // @ts-expect-error unknown path
  await api.get("/nope");
  // @ts-expect-error POST is not defined for /pets/{id}
  await api.post("/pets/{id}", { params: { path: { id: 1 } } });
  // @ts-expect-error body is required and must match NewPet
  await api.post("/pets", { body: { tag: "x" } });
  // @ts-expect-error enum is checked
  await api.get("/pets", { params: { query: { status: "lost" } } });
  return { pets, all, nothing };
}

// ---- TanStack Query --------------------------------------------------------
export const $api = createQueryHooks(api);

export function PetName({ id }: { id: number }) {
  const { data } = $api.useQuery("/pets/{id}", { params: { path: { id } } }, { staleTime: 5000 });
  const names = $api.useQuery("/pets", undefined, { select: (pets) => pets.map((p) => p.name) });
  names.data satisfies string[] | undefined;

  const create = $api.useMutation("post", "/pets");
  const remove = $api.useMutation("delete", "/pets/{id}");

  return (
    <button
      onClick={() => {
        create.mutate({ body: { name: "Rex" } });
        remove.mutate({ params: { path: { id } } });
        // @ts-expect-error body required
        create.mutate();
      }}
    >
      {data?.name}
    </button>
  );
}

export const key = $api.queryKey("/pets/{id}"); // for invalidateQueries
export const opts = $api.queryOptions("/pets/{id}", { params: { path: { id: 1 } } });
