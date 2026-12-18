import { Config } from "./config.js";
import { CoreUtils } from "./coreUtils.js";
import { Ctx, EventService } from "./ctx.js";
import { FileDetails, FileLoader } from "./file-loader.js";
import { CookieOptions, CorsOptions, Request, Response } from "./http.js";
import { Log, Logger } from "./log.js";
import { MupliModuleBuilder, MupliModuleDefinition } from "./module.js";
import { Objects } from "./objects.js";
import { MupliRouter } from "./router.js";

export interface MupliAppDefinition {
  hosts: string[];
  modules: string[];
  arch?: string;
  tags?: string[];
}

export class Mupli {
  logger: Logger;
  build: string;
  apps: Record<string, MupliAppDefinition>;
  appPath: string;
  overridePort?: string;

  constructor(apps: Record<string, MupliAppDefinition>, appPath: string);

  static init(appPath?: string): Mupli;


  /**
   * possible values  ["INFO", "WARN", "ERROR"]
   * @param {string[]} loggerConfig  
   */
  loggerLevel(loggerConfig): Mupli;
  hostNamesToAppCalculation(): void;
  loadApp(nameOrObject: string | Mupli): Mupli;
  loadDefaultModules(): Mupli;
  registerModuleArray(modules: Array<MupliModuleDefinition | (() => MupliModuleDefinition)>): Mupli;
  registerModule(module: MupliModuleDefinition | (() => MupliModuleDefinition)): Mupli;
  listen(port: number): Promise<void>;
  filterAppsByTags(): void;
}

export class MupliNoActionException extends Error {
  constructor(message: string);
}

export {
  Config,
  CookieOptions,
  CoreUtils,
  CorsOptions,
  Ctx,
  FileDetails,
  FileLoader,
  Logger,
  Log,
  MupliModuleBuilder,
  MupliRouter,
  Objects,
  Request,
  Response,
  EventService,
};
