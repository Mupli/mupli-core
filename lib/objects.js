import { klona } from "klona/json";

export class Objects {
    static structuredClone(objectToClone) {
        return klona(objectToClone);
        // const stringified = JSON.stringify(objectToClone);
        // const parsed = JSON.parse(stringified);
        // return parsed;
    }

    static requireFields(obj, fields = [], message = undefined) {
        if (!fields || fields.length == 0) throw new Error("Fields are not declared");
        fields.forEach(f => {
            Objects.requireNonNull(obj[f], message ?? "Missing field '" + f + "'")
        })
        return obj;
    }

    static requireNonNull(obj, message = "Object is null") {
        if (obj === undefined || obj === null) {
            throw new Error(message);
        }
        return obj;
    }

    static async resolvePromise(obj) {
        try {
            return obj;
        } catch (e) {
            console.error("Error", e.message);
            throw e;
        }
    }

    static sortKeys(unordered) {
        const ordered = Object.keys(unordered)
            .sort()
            .reduce((obj, key) => {
                obj[key] = unordered[key];
                return obj;
            }, {});

        return ordered;
    }
    static isEmpty(obj) {
        return !obj || obj === null || (Object.keys(obj).length === 0 && typeof obj != 'function');
    }

    static deepFreeze(o) {
        if (!Object.isFrozen(o)) {
            Object.freeze(o);
            if (o === undefined) {
                return o;
            }

            Object.getOwnPropertyNames(o).forEach(function (prop) {
                if (
                    o[prop] !== null &&
                    (typeof o[prop] === "object" ||
                        typeof o[prop] === "function") &&
                    !Object.isFrozen(o[prop])
                ) {
                    Objects.deepFreeze(o[prop]);
                }
            });
        }
        return o;
    }
    static copyShallow(data) {
        return Object.assign({}, data)
    }

    static addNewOnly(resultCol, col) {
        Object.keys(col).filter(x => !resultCol[x])
            .forEach(x => resultCol[x] = col[x]);
        return resultCol;
    }
}
