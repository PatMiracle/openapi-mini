import {
  useMutation,
  useQuery,
  type QueryFunction,
  type UseMutationOptions,
  type UseMutationResult,
  type UseQueryOptions,
  type UseQueryResult,
} from "@tanstack/react-query";
import type { AxiosError } from "axios";
import type {
  Client,
  ErrorOf,
  HttpMethod,
  Operation,
  PathsWithMethod,
  RequestArgs,
  RequestInput,
  RequestOptions,
  ResponseOf,
} from "./client.js";

type Get<P> = PathsWithMethod<P, "get">;
type GetOp<P, K extends Get<P>> = Operation<P, K, "get">;

export type ApiQueryKey<K = string> = readonly [prefix: string, path: K, params: unknown];

/** Axios error whose `response.data` is the operation's error body (unknown unless generated with --include-errors). */
export type ApiError<O> = AxiosError<ErrorOf<O>>;

/** TanStack options minus the parts we fill in (queryKey / queryFn). */
export type ApiQueryOptions<TRes, TData = TRes, TError = AxiosError> = Omit<
  UseQueryOptions<TRes, TError, TData, ApiQueryKey>,
  "queryKey" | "queryFn"
>;

/** Variables for `mutate()`: may be omitted when the operation needs nothing. */
export type MutationVars<O> = {} extends RequestInput<O> ? RequestOptions<O> | void : RequestOptions<O>;

export type ApiMutationOptions<O> = Omit<
  UseMutationOptions<ResponseOf<O>, ApiError<O>, MutationVars<O>>,
  "mutationFn"
>;

export interface QueryHooks<P> {
  /** Stable key for a GET request; use it with queryClient.invalidateQueries. Pass only a path to match every variant. */
  queryKey<K extends Get<P>>(path: K, options?: RequestOptions<GetOp<P, K>>): ApiQueryKey<K>;

  /** Ready-made { queryKey, queryFn } for useSuspenseQuery, prefetchQuery, fetchQuery, useQueries… */
  queryOptions<K extends Get<P>>(
    path: K,
    ...args: RequestArgs<GetOp<P, K>>
  ): {
    queryKey: ApiQueryKey<K>;
    queryFn: QueryFunction<ResponseOf<GetOp<P, K>>, ApiQueryKey<K>>;
  };

  /** useQuery for a GET path: api.useQuery("/pets/{id}", { params: { path: { id } } }, { enabled }) */
  useQuery<K extends Get<P>, TData = ResponseOf<GetOp<P, K>>>(
    path: K,
    ...args: RequestArgs<
      GetOp<P, K>,
      [queryOptions?: ApiQueryOptions<ResponseOf<GetOp<P, K>>, TData, ApiError<GetOp<P, K>>>]
    >
  ): UseQueryResult<TData, ApiError<GetOp<P, K>>>;

  /** useMutation for any method: api.useMutation("post", "/pets").mutate({ body }) */
  useMutation<M extends HttpMethod, K extends PathsWithMethod<P, M>>(
    method: M,
    path: K,
    options?: ApiMutationOptions<Operation<P, K, M>>,
  ): UseMutationResult<ResponseOf<Operation<P, K, M>>, ApiError<Operation<P, K, M>>, MutationVars<Operation<P, K, M>>>;
}

/**
 *   const api = createClient<paths>(axios.create({ baseURL: "/api" }));
 *   const $api = createQueryHooks(api);
 *   const { data } = $api.useQuery("/pets/{id}", { params: { path: { id: 1 } } });
 */
export function createQueryHooks<P>(client: Client<P>, keyPrefix = "api"): QueryHooks<P> {
  const c = client as Client<any>;

  const queryKey = (path: string, options?: any) => [keyPrefix, path, options?.params ?? {}] as const;

  const queryOptions = (path: string, options?: any) => ({
    queryKey: queryKey(path, options),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      c.request("get", path, { ...options, config: { ...options?.config, signal } }),
  });

  return {
    queryKey,
    queryOptions,
    useQuery: (path: string, options?: any, tanstackOptions?: any) =>
      useQuery({ ...tanstackOptions, ...queryOptions(path, options) }),
    useMutation: (method: HttpMethod, path: string, tanstackOptions?: any) =>
      useMutation({
        ...tanstackOptions,
        mutationFn: (vars: any) => c.request(method, path, vars ?? undefined),
      }),
  } as unknown as QueryHooks<P>;
}
