import type { AxiosInstance, AxiosRequestConfig } from "axios";

export type HttpMethod = "get" | "put" | "post" | "delete" | "patch" | "head" | "options";

/** All paths in `P` that support method `M`, e.g. PathsWithMethod<paths, "get">. */
export type PathsWithMethod<P, M extends HttpMethod> = {
  [K in keyof P]: M extends keyof P[K] ? K : never;
}[keyof P];

/** The generated operation object for `path` + `method`. */
export type Operation<P, K extends keyof P, M extends HttpMethod> = M extends keyof P[K] ? P[K][M] : never;

/** The request half of an operation: `params` and `body`. */
export type RequestInput<O> = Omit<O, "response" | "errors">;

/** What the caller passes: `params` / `body` from the spec, plus any extra axios config. */
export type RequestOptions<O> = RequestInput<O> & { config?: AxiosRequestConfig };

export type ResponseOf<O> = O extends { response: infer R } ? R : unknown;

/**
 * Union of the operation's error response bodies (generated with `--include-errors`),
 * or `unknown` when the spec declares none.
 */
export type ErrorOf<O> = O extends { errors: infer E } ? E[keyof E] : unknown;

/** Error responses keyed by status code, e.g. ErrorsOf<O>[404]. */
export type ErrorsOf<O> = O extends { errors: infer E } ? E : {};

type AllOptional<T> = {} extends T ? true : false;

/** Options are optional only when the operation needs no required params or body. */
export type RequestArgs<O, Extra extends unknown[] = []> =
  AllOptional<RequestInput<O>> extends true
    ? [options?: RequestOptions<O>, ...Extra]
    : [options: RequestOptions<O>, ...Extra];

type MethodCaller<P, M extends HttpMethod> = <K extends PathsWithMethod<P, M>>(
  path: K,
  ...args: RequestArgs<Operation<P, K, M>>
) => Promise<ResponseOf<Operation<P, K, M>>>;

export interface Client<P> {
  axios: AxiosInstance;
  request<M extends HttpMethod, K extends PathsWithMethod<P, M>>(
    method: M,
    path: K,
    ...args: RequestArgs<Operation<P, K, M>>
  ): Promise<ResponseOf<Operation<P, K, M>>>;
  get: MethodCaller<P, "get">;
  post: MethodCaller<P, "post">;
  put: MethodCaller<P, "put">;
  patch: MethodCaller<P, "patch">;
  delete: MethodCaller<P, "delete">;
  head: MethodCaller<P, "head">;
  options: MethodCaller<P, "options">;
}

/** "/pets/{id}" + { id: 7 } → "/pets/7" */
export function buildUrl(path: string, pathParams?: Record<string, unknown>): string {
  return path.replace(/\{([^}]+)\}/g, (_, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined || value === null) throw new Error(`Missing path param "${name}" for ${path}`);
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed wrapper around an axios instance.
 *
 *   const api = createClient<paths>(axios.create({ baseURL: "/api" }));
 *   const pet = await api.get("/pets/{id}", { params: { path: { id: 1 } } });
 */
export function createClient<P>(axios: AxiosInstance): Client<P> {
  const request = async (method: HttpMethod, path: string, options?: any) => {
    const { params, body, config } = options ?? {};
    const res = await axios.request({
      ...config,
      method,
      url: buildUrl(path, params?.path),
      params: params?.query ?? config?.params,
      headers: params?.header ? { ...config?.headers, ...params.header } : config?.headers,
      data: body,
    });
    return res.data;
  };
  const caller = (method: HttpMethod) => (path: string, options?: any) => request(method, path, options);

  return {
    axios,
    request,
    get: caller("get"),
    post: caller("post"),
    put: caller("put"),
    patch: caller("patch"),
    delete: caller("delete"),
    head: caller("head"),
    options: caller("options"),
  } as Client<P>;
}
