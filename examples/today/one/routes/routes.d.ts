// deno-lint-ignore-file
/* eslint-disable */
// biome-ignore: needed import
import type { OneRouter } from 'one'

declare module 'one' {
  export namespace OneRouter {
    export interface __routes<T extends string = string> extends Record<string, unknown> {
      StaticRoutes:
        | `/`
        | `/week`
      DynamicRoutes: `/task/${OneRouter.SingleRoutePart<T>}`
      DynamicRouteTemplate: `/task/[id]`
      IsTyped: true
      RouteTypes: {
        "/task/[id]": RouteInfo<{ "id": string }, "/task/[id]">
      }
    }
  }
}

type RouteInfo<Params extends object, Path extends string> = {
  Params: Params
  LoaderProps: import('one').LoaderProps<Params, OneRouter.LoaderSearchParams<Path>>
}