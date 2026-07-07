import { BootConfig } from "./ctx.js";

export interface MupliModuleConfig {
  appName: string;
  namespace?: string;
  build?: string;
  appPath?: string;
  [key: string]: unknown;
}

export type MupliModuleServices = Record<string, unknown>;
export type MupliRouteHandler = (ctx: Record<string, unknown>) => unknown | Promise<unknown>;
export type MupliRoutes = Record<string, MupliRouteHandler>;

export interface MupliModule {
  moduleName: string;
  modules?: string[];
  namespace?: string;
  appPath?: string;
  init?: (
    appName: string,
    config: MupliModuleConfig,
    nsData: NamespaceContext
  ) => unknown | Promise<unknown>;
  services?: (
    config: MupliModuleConfig,
    servicesCtx: MupliModuleServices,
    nsData: NamespaceContext
  ) => MupliModuleServices | Promise<MupliModuleServices>;
  routes?: (
    config: MupliModuleConfig,
    servicesCtx: MupliModuleServices,
    nsData: NamespaceContext
  ) => MupliRoutes | Promise<MupliRoutes>;
  context?: (
    appName: string,
    ctx: Record<string, unknown>,
    nsData: NamespaceContext
  ) => Record<string, unknown>;
}

export class NamespaceDataHolder {
  getDataFor(
    module: { _nsName?: string; moduleName: string },
    config: { namespace?: string }
  ): NamespaceContext;
}

export class MupliModuleBuilder {
  constructor(moduleName: string);
  static define(moduleName: string): MupliModuleBuilder;
  useModules(modules: string[]): MupliModuleBuilder;
  appPath(absolutePath: string): MupliModuleBuilder;
  services(
    fn: (
      config: MupliModuleConfig,
      services: MupliModuleServices
    ) => MupliModuleServices | Promise<MupliModuleServices>
  ): MupliModuleBuilder;
  routes(
    fn: (
      config: MupliModuleConfig,
      servicesCtx: MupliModuleServices,
      nsData: NamespaceContext
    ) => MupliRoutes | Promise<MupliRoutes>
  ): MupliModuleBuilder;
  init(
    fn?: (
      config: { appName: string },
      ctx: Record<string, unknown>
    ) => unknown | Promise<unknown>
  ): MupliModuleBuilder;
  build(): MupliModule;
}

export class NamespaceContext extends BootConfig {
  constructor(name: string);
  put(key: string, value: unknown): void;
  has(key: string): boolean;
  from<T = Record<string, unknown>>(key: string, defaultValue?: () => T): T;
  clear(key: string): void;
}
