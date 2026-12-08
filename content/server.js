import fs from "node:fs"
import http from "node:http"
import path from "node:path"


const server = new http.Server();

server.on("request", (req, res) => {
    const method = req.method;
    const reqPath = req.url;

    const types = {
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".svg": "image/svg+xml",
        ".html": "text/html",
        ".css": "text/css"
    }

    if (method === "GET" && reqPath === "/") {
        const indexHtml = fs.createReadStream("./index.html");
        res.writeHead(200, { "content-type": types[".html"]});
        indexHtml.pipe(res);
    } else if (method === "GET" && reqPath === "/about") {
        const aboutHtml = fs.createReadStream("./about.html");
        res.writeHead(200, { "content-type": types[".html"] });
        aboutHtml.pipe(res);
    } else if(method === "GET" && reqPath === "/help"){
        const helpHtml = fs.createReadStream("./help.html");
        res.writeHead(200, { "content-type": types[".html"] });
        helpHtml.pipe(res);
    } else if (method === "GET" && reqPath.startsWith("/asset/")) {
        //.extname mengambil type file dan tanda titiknya (image.png) => .png
        const assetPath = "." + reqPath;
        const ext = path.extname(assetPath).toLowerCase();
            const contentType = types[ext];
        
        const stream = fs.createReadStream(assetPath);
        
        stream.on("open", () => {
            res.writeHead(200, { "content-type": contentType });
            fs.createReadStream(assetPath).pipe(res);
        });

        stream.on("error", (err) => {
            //ENOENT (Error NO ENTry) file tidak ditemukan
            if (err.code === "ENOENT") {
                res.writeHead(404, {"content-type": 'text/plain'});
                res.end("Gambar tidak ditemukan");
            } else {
                res.writeHead(500, { 'Content-Type': 'text/plain'});
                res.end('Terjadi kesalahan pada server');
            }
        });
    } else if (method === "GET" && reqPath === "/style.css") {
        const styleCss = fs.createReadStream("./style.css");
        res.writeHead(200, { "content-type": types[".css"] });
        styleCss.pipe(res);
    } else {
        res.writeHead(404, { "Content-Type": "text/plain" });
        res.end("404 Not Found");
    }
});

server.listen(3001);