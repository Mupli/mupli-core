import { getParts } from "uWebSockets.js";
import { abToString, readBody, readBodyOther } from "./json.js";
import qs from "fast-querystring";
import { Log } from "./log.js";
import { Objects } from "./objects.js";
import { ReadStream } from "fs";

export class CorsOptions {
    allowOrigin;
    allowMethods;
    allowHeaders;
    maxAge;
    exposeHeaders;
    allowCredentials;
}

export class CookieOptions {
    expires; // cookie valid until date
    domain;
    maxAge; // in seconds
    httpOnly; // it won't be visible in Javascript
    hostOnly; // the cookie should be handled by the browser to the server only to the same host/server that firstly sent it to the browser.
    sameSite; //Strict, Lax, None
    secure; // if true - it can be send only over https (mitigate man in the middle)
    /**
     * path "/" will match "/test", "/test2"...,
     * path "/*" will match only "/*"  = no matching for /xyz
     *
     * @type {string}
     */
    path;
}

export class Request {
    _req;
    _res;
    _path;
    _headers; //lazy
    _cookies; //lazy
    _pathKeys;
    _pathValues;

    _formData;
    // _paramsPart = {};

    _bodyData;
    _jsonData;
    _method;
    _query;

    constructor(req, res, path, pathKeys, pathValues) {
        this._req = req;
        this._res = res;
        this._path = path;
        this._pathKeys = pathKeys ?? [];
        this._pathValues = pathValues ?? {};

        this.headers();
        this._query = req.getQuery();
        this._method = req.getMethod();

        // if (paramsPart) {
        //     this._paramsPart = url.parse(req.url, true).query;
        // }
    }

    ip() {
        return Buffer.from(this._res.getRemoteAddressAsText()).toString();
    }

    /**
     *
     * @returns {Promise}
     */
    async body() {
        // let body = "";
        // const request = this._req;
        // request.on("data", function (data) {
        //     body += data;

        //     // Too much POST data, kill the connection!
        //     // 1e6 === 1 * Math.pow(10, 6) === 1 * 1000000 ~~~ 1MB
        //     if (body.length > 1e6) request.connection.destroy();
        // });

        // request.on("end", function () {
        //     return body;
        // });
        // return await new Promise((fulfill) =>
        //     request.on("end", () => {
        //         fulfill(body);
        //     })
        // );

        if (!this._bodyData) {
            this._bodyData = await new Promise((fulfill) => {
                readBody(
                    this._res,
                    (data) => {
                        fulfill(data);
                    },
                    (err) => { }
                );
            });
        }

        return this._bodyData;
    }

    /**
     *  form object (key is fileName)
     *  {  
     *      file2: {
                data: ArrayBuffer {
                    [Uint8Contents]: <5a 65 73 6b 61 6e 6f  74>,
                    byteLength: 20
                },
                name: 'file2',
                filename: 'some text.txt',
                type: 'text/plain'
            },
            test: 'test123',
            cdar: 'dasdasd'
        }
     * @returns {}
     */

    async form() {
        const me = this;
        if (this._formData === undefined) {
            const header = this.header("content-type");
            if (header) {
                const buffer = await readBodyOther(this._res);

                let formData = {};
                if (header.indexOf("multipart") >= 0) {
                    let data = getParts(buffer, header) ?? [];

                    data.forEach((field) => {
                        if (field.type) {
                            formData[field.name] = field;
                        } else {
                            formData[field.name] = this._normalize(abToString(field.data));
                        }
                    });
                } else {
                    const params = Buffer.from(buffer).toString("utf8");
                    formData = qs.parse(params);
                }

                this._formData = formData;
            } else {
                this._formData = null;
            }
        }
        return this._formData;
    }

    _isNumeric(value) {
        return /^\d+$/.test(value);
    }

    _normalize(value) {
        if (value == "null") return null;
        if (value == "true") return true;
        if (value == "false") return false;
        if (this._isNumeric(value)) return Number(value);
        if (typeof value === "string" || value instanceof String) {
            if (!value.match(/\S/g)) return null;
        }
        return value;
    }

    cookie(name) {
        if (!this._cookies) {
            const cookies = this.header("cookie") ?? "";

            // const values = cookies
            //     .split(";")
            //     .filter((par) => par.indexOf(name + "=") >= 0)
            //     .map((par) => par.replace(name + "=", ""))
            //     .map((value) => {
            //         if (value.indexOf("{") > 0) {
            //             return JSON.parse(value);
            //         }
            //         return value.trim();
            //     });

            const tmpCk = {};

            cookies
                .split(";")
                .filter((par) => par.indexOf("=") > 0)
                .map((par) => par.split("="))
                .forEach((par) => {
                    const name = par[0].trim();
                    const value = par[1];
                    if (value.indexOf("{") > 0) {
                        tmpCk[name] = JSON.parse(value);
                    } else {
                        tmpCk[name] = value.trim();
                    }
                });

            this._cookies = tmpCk;
        }
        return this._cookies[name];
    }

    headers() {
        if (!this._headers) {
            this._headers = {};
            this._req.forEach((key, value) => {
                this._headers[key] = value;
            });
        }

        return this._headers;
    }

    header(name) {
        if (!this._headers) {
            this.headers();
        }
        return this._headers[name];
    }

    async text() {
        const body = await this.body();
        // return body;
        return abToString(body);
    }

    async json() {
        if (this._jsonData === undefined) {
            const body = await this.body();
            const str = abToString(body);
            if (str) {
                try {
                    this._jsonData = JSON.parse(str);
                } catch (e) {
                    Log.warn(
                        "Error when parsing req json. Message : {}",
                        e.message
                    );
                    this._jsonData = null;
                }
            }
        }

        return this._jsonData;
    }

    _params;

    /**
     *  query param
     * @param {*} paramName 
     * @param {*} defaultValue 
     * @returns 
     */
    param(paramName, defaultValue = undefined) {
        this._initParams();
        return this._params[paramName] ?? defaultValue;
    }

    params() {
        this._initParams();
        return { ...this._params };
    }

    _initParams() {
        if (this._params === undefined) {
            this._params = qs.parse(this._query) ?? {};
        }

        return this._params;
    }

    pathParam(key) {
        return this._pathValues[this._pathKeys.indexOf(key)];
    }

    path() {
        return this._path;
    }

    host() {
        return this.header("host");
        // return req.headers.host;
    }

    /**
     * uppercased safe
     *
     * @param {string} method
     * @returns
     */
    is(method) {
        this._method = this._method ?? this._req.getMethod();
        return this._method === method.toLowerCase();
    }
}

export class Response {


    /**
     * @type {import("uWebSockets.js").HttpResponse}
     */
    _res;
    _req;
    /**
      * @type {TemplatedApp}
      */
    _app;

    _statusCode;

    _content;
    /**@type {ReadStream} */
    _stream;

    _headerUsed = false;
    _headers = {};
    _cookiesUsed = false;
    _cookies = {};


    constructor(app, res, req) {
        this._app = app;
        this._res = res;
        this._req = req;
    }

    static from(x) {
        const c = new Response(x._app, x._res, x._req);
        c._statusCode = x._statusCode;
        c._content = x._content;
        c._stream = x._stream;
        c._headerUsed = x._headerUsed;
        c._headers = x._headers;
        c._cookiesUsed = x._cookiesUsed;
        c._cookies = x._cookies;
        return c;
    }

    ok() {
        return this.status(200);
    }

    badRequest() {
        return this.status(400);
    }

    notFound() {
        return this.status(404);
    }

    status(statusCode) {
        let r;
        if (this._headers["Content-Type"]) {
            r = Response.from(this)
        } else {
            r = this.contentType("plain/text");
        }
        r._statusCode = statusCode;
        return r;
    }

    /**
     *
     * @link https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Set-Cookie
     * @param {*} key
     * @param {*} value
     * @param {CookieOptions} options
     */
    cookie(key, value, options = {}) {
        let r = Response.from(this);
        r._cookiesUsed = true;
        let cookieValue = [];

        cookieValue.push(key + "=" + value);

        if (options.domain) cookieValue.push("Domain=" + options.domain);
        if (options.path) cookieValue.push("Path=" + options.path);
        if (options.expires) {
            cookieValue.push(
                "Expires=" + new Date(options.expires).toISOString()
            );
        }
        if (options.maxAge) cookieValue.push("Max-Age=" + options.maxAge);
        if (options.sameSite) cookieValue.push("SameSite=" + options.sameSite);
        if (options.hostOnly) cookieValue.push("HostOnly");
        if (options.httpOnly) cookieValue.push("HttpOnly");
        if (options.secure) cookieValue.push("Secure");

        r._cookies[key] = cookieValue.join(";") + ";";
        return r;
    }

    header(key, value) {
        var r = Response.from(this);
        r._headerUsed = true;
        r._headers[key] = value;
        return r;
    }
    contentEncoding(contentEncoding) {
        return this.header("content-encoding", contentEncoding);
    }

    /**
     * 
     * @param {*} contentType 
     * @returns {Response}
     */
    contentType(contentType) {
        return this.header("Content-Type", contentType ?? "text/html");
    }

    json(content) {
        const res = this.contentType("text/json");
        res._content = JSON.stringify(content);
        return res;
    }

    text(content) {
        const res = this.contentType("text/html");
        res._content = "" + content;
        return res;
    }

    body(content) {
        return this.write(content);
    }

    /**
     * 
     * @param {*} content 
     * @returns {Response} 
     */
    write(content) {
        const r = Response.from(this)
        r._content = content;
        return r;
    }

    /**
     * fileDataBuffer = fs.readFileSync(fileName)
     * stream = fs.createReadStream(fileName)
     *
     * @param {ReadStream |  bytes} fileDataBuffer
     * @returns
     */
    stream(fileDataBuffer) {
        if (fileDataBuffer.buffer) {

            const videoFile = fileDataBuffer.buffer.slice(
                fileDataBuffer.byteOffset,
                fileDataBuffer.byteOffset + fileDataBuffer.byteLength
            );

            // const totalSize = videoFile.byteLength;

            return this.write(videoFile);
        } else {
            this._stream = fileDataBuffer;
        }

        //TODO FOR Async
        // https://github.com/uNetworking/uWebSockets.js/blob/master/examples/VideoStreamer.js
    }

    redirectTo(url) {
        // if (url.indexOf("/") == 0) {
        //     url = "http://"+this._req.getHeader("host") + url;

        // }

        return this.status("302")
            .contentType("text/html")
            .header("Location", url);
    }

    end() {
        //_res.aboterd is set in core in OnAborted by me
        !this._res.aborted &&
            this._res.cork(() => {
                const me = this;
                me._res.writeStatus("" + (this._statusCode ?? 200));

                if (me._headerUsed) {
                    Object.keys(this._headers).forEach((key) => {
                        const value = me._headers[key];
                        me._res.writeHeader(key, value);
                    });
                }

                if (me._cookiesUsed) {
                    Object.values(this._cookies).forEach((cookieString) => {
                        me._res.writeHeader("Set-Cookie", cookieString);
                    });
                }
                me._res.end(this._content);
            });
    }

    declarative() {
        var me = this;

        var res = new DeclarativeResponse();
        // res.writeStatus("" + (this._statusCode ?? 200));

        // if (me._statusCode) {
        //     res.writeStatus(me._statusCode);
        // }
        if (me._headerUsed) {
            Object.keys(this._headers).forEach((key) => {
                const value = me._headers[key];
                res.writeHeader(key, value);
            });
        }

        if (me._cookiesUsed) {
            Object.values(this._cookies).forEach((cookieString) => {
                res.writeHeader("Set-Cookie", cookieString);
            });
        }

        // var instructions = res.instructions;
        // var length = Buffer.byteLength(this._content);

        // const bytes = this._content;
        // instructions.push(0, length & 0xff, (length >> 8) & 0xff, ...bytes);


        var full = this._req.getUrl();
        var host = this._req.getHeader("host");
        // console.log(full);
        this._app.domain(host.split(":")[0]).get(full,
            // new Uint8Array(instructions).buffer
            res.end(this._content)
        );

        return this;
    }
}

export class WSRequest {
    _message;

    constructor(message) {
        this._message = message;
    }
    async json() {
        return this._message;
    }
    /**
     * 
     * @returns @
     */
    async body() {
        return this._message;
    }
    async text() {
        return this._message;
    }
}

export class WSService {
    _client; // local WS

    /* global client (can be send for all instances)
    * if we want to publish to for all instances
    */
    _ws;
    _appName;

    constructor(client, ws, appName) {
        this._client = client;
        this._ws = ws;
        this._appName = appName;
    }

    subscribeTo(...topics) {
        topics.forEach((t) => {
            Log.warn("Connected to topic " + t);
            this._client.subscribe(t);
        });
    }

    // this for all other - not current user
    publishToOthers(event, object) {
        this._ws.publish(event, JSON.stringify(object), false);
    }


    publishToAll(event, object) {
        const data = JSON.stringify(object);
        this._ws.publish(event, data, false);
        this._client.send(data);
    }


    // send to current user. 
    returnMsg(object) {
        this._client.send(JSON.stringify(object));
    }
}

export class WSResponse {
    _client; // local WS

    /* global client (can be send for all instances)
    * if we want to publish to for all instances
    */
    _ws;

    _appName;

    constructor(client, ws, appName) {
        this._client = client;
        this._ws = ws;
        this._appName = appName;
    }

    json(content) {
        this.text(JSON.stringify(content));
        return this;
    }

    text(content) {
        this._content = "" + content;
        return this;
    }

    write(content) {
        this._content = content;
        return this;
    }


    // this for all other - not current user
    publishToOthers(event, object) {
        this._ws.publish(event, JSON.stringify(object), false);
    }


    publishToAll(event, object) {
        const data = JSON.stringify(object);
        this._ws.publish(event, data, false);
        this._client.send(data);
    }

    async end() {
        // "/" + this._appName + this._to +" "
        await this._client.send(this._content);
        return;
    }
}

const MAX_U8 = Math.pow(2, 8) - 1;
const MAX_U16 = Math.pow(2, 16) - 1;
const textEncoder = new TextEncoder();

const toUint8Array = (value) => {
    if (value === undefined) return new Uint8Array(0);
    else if (typeof value === 'string') return textEncoder.encode(value);
    else if (value instanceof ArrayBuffer) return new Uint8Array(value);
    else return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
};


class DeclarativeResponse {
    constructor() {
        this.instructions = [];
    }

    // Append instruction and 1-byte length values
    _appendInstruction(opcode, ...values) {
        this.instructions.push(opcode);
        values.forEach(value => {
            const uint8Array = toUint8Array(value);
            if (uint8Array.byteLength > MAX_U8) throw new RangeError('Data length exceeds ' + MAX_U8);
            this.instructions.push(uint8Array.byteLength, ...uint8Array);
        });
    }

    // Append instruction and 2-byte length value
    _appendInstructionWithLength(opcode, value) {
        const uint8Array = toUint8Array(value);
        if (uint8Array.byteLength > MAX_U16) throw new RangeError('Data length exceeds ' + MAX_U16);
        this.instructions.push(opcode, uint8Array.byteLength & 0xff, (uint8Array.byteLength >> 8) & 0xff, ...uint8Array);
    }

    writeHeader(key, value) { return this._appendInstruction(1, key, value), this; }
    writeBody() { return this.instructions.push(2), this; }
    writeQueryValue(key) { return this._appendInstruction(3, key), this; }
    writeHeaderValue(key) { return this._appendInstruction(4, key), this; }
    write(value) { return this._appendInstructionWithLength(5, value), this; }
    writeParameterValue(key) { return this._appendInstruction(6, key), this; }
    writeStatus(status) { return this._appendInstruction(7, status), this; }

    end(value) {
        this._appendInstructionWithLength(0, value);
        return new Uint8Array(this.instructions).buffer;
    }

}
