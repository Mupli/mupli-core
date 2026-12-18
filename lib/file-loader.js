import fs from "fs";
import path from "path";
import { Log } from "./log.js";


// {
//     appName: 'test',
//     module: 'page',
//     name: 'test',
//     suffix: 'html',
//     fileName: 'test.html',
//     route: 'test',
//     filePath: 'test.html',
//     moduleFilePath: 'page/test.html'
//   }

export class FileDetails {
    // appName;
    // module;
    name;

    suffix;
    fileName;
    route; //  /page/some/someView or /api/some/some

    filePath;
    moduleFilePath;

    constructor({
        appName,
        module,
        name,

        suffix,
        fileName,

        route,
        filePath,
        moduleFilePath,
    }) {
        // this.appName = appName;
        // this.module = module;
        this.name = name;

        this.suffix = suffix;
        this.fileName = fileName;
        this.route = route;

        this.filePath = filePath;
        this.moduleFilePath = moduleFilePath;
    }

    is(suffix) {
        return this.suffix == suffix;
    }
}

class FileLoaderCache {
    cache = new Map()
    hits = 0;
    set(x, y) { this.cache.set(x, y) }
    get(x) {
        this.hits++;
        return this.cache.get(x)
    }
    has(x) { return this.cache.has(x) }
    clear() {
        // Log.info("Clear cache file loader cache ", {
        // hits: this.hits,
        // cacheSize: this.cache.size
        // });
        return this.cache.clear()
    }
}

export const fileLoaderCache = new FileLoaderCache();

function isDir(name) {
    const dotIdx = name.lastIndexOf(".");
    return dotIdx >= 1 && dotIdx + 6 >= name.length && name.length - (dotIdx + 1) >= 2;
}


function walkSync(rootPath, currentDirPath, callback, ignorePath = []) {
    const dirPath = path.resolve(rootPath + "/" + currentDirPath);
    // if (_dirCache[dirPath]) {
    //     for (k, v = _cacheFilePathCheck) {
    //         if (k.indexOf(dirPath) == 0)
    //             callback(k, v);
    //     }
    //     return;
    // }

    fs.readdirSync(dirPath).forEach(
        function (name) {
            var filePath = path.join(currentDirPath, name);

            const p = rootPath + "/" + filePath;
            // var stat = fs.statSync(p);

            // if (stat.isFile()) {
            if (isDir(name)) {
                if (!fileLoaderCache.has(p)) {
                    var stat = fs.statSync(p);
                    if (!stat.isFile()) {
                        walkSync(rootPath, filePath, callback);
                        return;
                    }
                    fileLoaderCache.set(p, stat);
                }
                callback(p, fileLoaderCache.get(p));
                // callback(p, stat);
            } else
            // if (stat.isDirectory()) 
            {
                if (ignorePath.indexOf("/" + filePath) === -1 && !name.startsWith("."))
                    walkSync(rootPath, filePath, callback);
            }
        }
    );

}

/**
 * Get fast files in path.
 * @param {*} rootPath 
 * @param {*} currentDirPath 
 * @param {*} callback 
 * @param {*} ignorePath  // TODO
 */
function findRootFilesSync(rootPath, currentDirPath, callback, ignorePath = []) {
    fs.readdirSync(path.resolve(rootPath + "/" + currentDirPath)).forEach(
        function (name) {
            // check if name is a file

            if (isDir(name)) {
                const filePath = path.join(currentDirPath, name);
                callback(rootPath + "/" + filePath);
            }
        }
    );
}


export class FileLoader {
    /**
     * @param {*} appName
     * @param {*} moduleName
     * @returns  {FileDetails}
     */
    static getFilesModule(appName, moduleName, ignorePaths = []) {
        const dir = appName + "/" + moduleName;
        const fullDirectory = "./app/" + dir;

        return FileLoader.getAllFiles(fullDirectory, ignorePaths);
    }

    /**
     *
     * @param {*} directory
     * @returns  {FileDetails}
     */

    static getAllFiles(directory, ignorePaths = []) {
        const files = [];
        if (this.exist(directory))
            walkSync(
                directory,
                "",
                (file, stat) => {
                    if (stat.isFile()) files.push(file);
                },
                ignorePaths
            );

        return files.map((filePath) => {
            const innerFilePath = filePath.replace(directory, "");
            return FileLoader.getFileDef(directory, innerFilePath);
        });
    }

    /**
     *
     * @param {string} directory
     * @returns  {FileDetails[]}
     */
    static getRootFilesInPath(directory, ignorePaths = []) {
        const files = [];
        if (this.exist(directory))
            findRootFilesSync(
                directory,
                "",
                (file) => files.push(file),
                ignorePaths
            );

        return files.map((filePath) => {
            const innerFilePath = filePath.replace(directory, "");
            return FileLoader.getFileDef(directory, innerFilePath);
        });
    }

    /**
     *
     * @param {*} filePath
     * @returns {FileDetails}
     */
    static getModuleFile(appName, moduleName, fileName) {
        const dir = appName + "/" + moduleName;
        const fullDirectory = "./app/" + dir;
        return FileLoader.getFileDef(fullDirectory, fileName);
    }

    static getFileDef(filePath, requestedFileName) {
        const fsplitted = requestedFileName.split("/");
        const fileName = fsplitted[fsplitted.length - 1];
        const fileNameSplitted = fileName.split(".");

        const route = requestedFileName.split(".");

        const fd = new FileDetails({
            // appName: appName,
            // module: moduleName,
            name: fileNameSplitted[0],
            suffix:
                fileNameSplitted.length == 1
                    ? undefined
                    : fileNameSplitted[fileNameSplitted.length - 1],
            fileName: fileName,
            route: route[0],
            filePath: path.join(filePath, requestedFileName),
            moduleFilePath: requestedFileName,
        });
        return fd;
    }

    static getDirNames(rootPath) {
        let dirs = [];
        fs.readdirSync(path.resolve(rootPath)).forEach(function (name) {
            var stat = fs.statSync(rootPath + "/" + name);
            if (stat.isDirectory()) {
                dirs.push(name);
            }
        });
        return dirs;
    }

    // static config(name) {
    //     return Config.get({appName:"default"}, name);
    // }


    /**
     *
     * @param {FileDetails} fd
     */
    static load(fd) {
        return fs.readFileSync(fd.filePath, "utf8");
    }

    static write(filePath, data) {
        return fs.writeFileSync(filePath, data);
    }

    /**
     * 
     * @param {FileDetails} fd 
     * @returns {Promise<Buffer>}
     */
    static async loadAsync(fd) {
        return fs.promises.readFile(fd.filePath, "utf8");
    }
    static readFile(filePath) {
        return fs.readFileSync(filePath, "utf8");
    }

    static exist(path) {
        return fs.existsSync(path);
    }

    /**
     * NOTE Danger: "import" result is cached by nodejs so if you modify "module" object on any level.
     * It will affect other invocations. - STUPID as fuck | but fast it doesn't import file again.
     *
     * @param {FileDetails} fd
     * @returns
     */
    static async asObject(fd) {
        if (fd && fd.suffix == "js") {
            try {
                // console.time(fd.filePath.padStart(120));
                const filePath = path.resolve(fd.filePath);
                const module = await import(filePath);
                // console.timeEnd(fd.filePath.padStart(120));
                return module;
            } catch (e) {
                Log.error("Error when loading {}", JSON.stringify(fd));
                Log.error("Error can be in some import..");
                Log.error("If error file missing try NODE_DEBUG=esm");
                Log.error(e);
            }
        }

        return {};
    }

    static async getFunctions(fd) {
        const obj = await FileLoader.asObject(fd);

        const methods = Object.keys(obj);

        const fn = {};

        for (let index = 0; index < methods.length; index++) {
            const methodName = methods[index];

            const v = obj[methodName];

            if (typeof v === "function" && !/^\s*class\s+/.test(v.toString())) {
                fn[methodName] = obj[methodName];
            }
        }

        return fn;
    }
}
