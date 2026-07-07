import { BootConfig } from "./ctx.js";
import { Objects } from "./objects.js";

// class MupliModule {
//     moduleName;

//     constructor(config = { routerPrefix: undefined, moduleName: undefined }) { }

//     async init(appName) { }
//     routes({ appName }) { }
//     services({ appName }, ctx) { }
// }

export class NamespaceDataHolder {
    _data = {}

    getDataFor(module, config) {
        const moduleName = module._nsName ?? module.moduleName;
        const namespace = config.namespace ?? "root";

        if (!this._data[namespace]) {
            this._data[namespace] = {};
        }

        if (!this._data[namespace][moduleName]) {
            if (!config) {
                throw new Error("No Config for creation new namespace !!!")
            }
            this._data[namespace][moduleName] = new NamespaceContext(namespace);
        }

        return this._data[namespace][moduleName];
    }
}

export class MupliModuleBuilder {
    _moduleName;
    _servicesFn;
    _contextFn;
    _routesFn;
    _init;
    constructor(moduleName) {
        Objects.requireNonNull(moduleName, "moduleName cannot be null");
        this._moduleName = moduleName;
    }

    static define(moduleName) {
        return new MupliModuleBuilder(moduleName)
    }

    /**
     * 
     * @param {array} modules 
     * @returns {MupliModuleBuilder}
     */
    useModules(modules) {
        this._modules = modules;
        return this;
    }


    /**
     * 
     * @param {string} absolutePath 
     * @returns  {MupliModuleBuilder}
     */
    appPath(absolutePath) {
        this._appPath = absolutePath;
        return this;
    }

    /**
     * 
     * @param {functi} fn 
     * @returns  {MupliModuleBuilder}
     */
    services(fn) {
        this._servicesFn = (ctx, services) => fn(ctx, services);
        return this
    }


    /**
     * 
     * @param {fn} fn 
     * @returns  {MupliModuleBuilder}
     */
    routes(fn) {
        this._routesFnFn = fn;
        return this
    }

    build() {
        let m = {
            moduleName: this._moduleName,
            modules: this._modules ?? [],

            namespace: "root", // optional as default is  "root" if not added it uses the moduleName 
            // _nsName = "page"

            init: this._init,
            services: this._servicesFn,
            routes: this._routesFn,
            context: this._contextFn,
        };

        if (this._appPath) {
            m.appPath = this._appPath;
        }
        // m.appPath = path.dirname(fileURLToPath(import.meta.url)) + this._srcPath.replace(".");

        return m;
    }

    /**
     * 
     * @param {} fn 
     * @returns 
     */
    init(fn = function ({ appName }, ctx) { }) {
        this._servicesFn = fn;
        return this
    }

}

export class NamespaceContext extends BootConfig {

    _name;
    _nameSpaceData = {};

    constructor(name) {
        super();
        this._name = name;

        // Object.assign(this, initData);
    }

    put(key, value) {
        this._nameSpaceData[key] = value;
    }

    has(key) {
        return !Objects.isEmpty(this._nameSpaceData[key])
    }

    from(key, defaultValue = () => ({})) {
        if (this._nameSpaceData[key]) {
            return this._nameSpaceData[key];
        }
        if (this[key]) {
            return this[key];
        }

        this._nameSpaceData[key] = defaultValue();
        return this._nameSpaceData[key];
    }

    clear(key) {
        if (this._nameSpaceData[key])
            if (!delete this._nameSpaceData[key]) throw new Error("Didn't delete key: " + key);
    }
}


