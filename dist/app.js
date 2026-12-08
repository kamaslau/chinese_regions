// External
import Koa from 'koa';
import Router from '@koa/router';
import fs from 'fs-extra';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
// Local
import { consoleInit, consoleStart, briefLog, readPackageMeta } from './utils.js';
import { fetchSource, parseRawHTML } from './processor.js';
import { writeArtifacts } from './artifacts.js';
import { router as apiRouter } from './routers/index.js';
const isDev = process.env.NODE_ENV !== 'production';
const fileName = fileURLToPath(import.meta.url);
const dirName = dirname(fileName);
const projectRoot = resolve(dirName, '..');
const serverPort = Number(process.env.PORT ?? 3000);
const packageVersion = readPackageMeta().version ?? '0.0.0';
// Emit bootstrap information
consoleInit();
const app = new Koa();
// Request log
app.use(briefLog);
// Fallback error handler
app.on('error', (error, ctx) => {
    console.error('server error: ', error);
    if (ctx !== undefined) {
        ctx.status = typeof error.status === 'number' ? error.status : 500;
        ctx.body = { content: error.message };
    }
});
// Preload the dataset into app.context
const emptyDataset = { province: [], city: [], county: [] };
let dataset = emptyDataset;
try {
    dataset = (await fs.readJSON(join(projectRoot, 'out', 'all.min.json')));
}
catch (error) {
    console.error(error);
}
// Always publish a dataset (empty on failure) so the routers keep answering
// with an empty list instead of throwing on an undefined context property.
app.context.dataset = dataset;
if (dataset.province.length === 0) {
    console.warn('Dataset not loaded into app.context.dataset');
}
else if (isDev) {
    console.log('Dataset loaded into app.context.dataset: ', `${dataset.province.length} provinces\n`, `${dataset.city.length} cities\n`, `${dataset.county.length} counties`);
}
// Create the router instance
const router = new Router();
app.use(router.routes()).use(router.allowedMethods());
// Category
router.get('/', async (ctx) => {
    ctx.body = {
        api: `http://localhost:${serverPort}/api`,
        parse: `http://localhost:${serverPort}/parse`
    };
});
// API(RESTful)
router.use(apiRouter.routes(), apiRouter.allowedMethods());
/** Read one of the static datasets (Hong Kong, Macao, Taiwan). */
const readStaticRegions = async (name) => {
    const absolutePath = join(dirName, 'static', `${name}.json`);
    const data = await fs.readJSON(absolutePath);
    return data;
};
// Parse the source page and regenerate the dataset files
router.get('/parse', async (ctx) => {
    let url;
    let errorMessage;
    if (typeof process.env.SOURCE_URL !== 'string' || process.env.SOURCE_URL.length === 0) {
        errorMessage = 'SOURCE_URL 未配置';
    }
    else {
        try {
            url = new URL(process.env.SOURCE_URL);
        }
        catch {
            errorMessage = 'SOURCE_URL 不符合 URL 格式';
        }
    }
    if (typeof errorMessage === 'string') {
        ctx.status = 400;
        ctx.body = { message: errorMessage, figureURL: 'https://http.cat/400' };
        return;
    }
    // Request the source page
    const rawData = await fetchSource(url);
    if (typeof rawData !== 'string' || rawData.length === 0) {
        ctx.status = 400;
        ctx.body = { data: rawData, figureURL: 'https://http.cat/400' };
        return;
    }
    else if (isDev) {
        console.log('Source fetched');
    }
    // Parse the mainland dataset
    const parsed = parseRawHTML(rawData);
    // Parse the datasets of the special administrative regions and Taiwan.
    // A failure here must abort the run: writing a partially merged dataset
    // would silently drop those regions from the published package.
    const staticNames = ['macau', 'hongkong', 'taiwan'];
    try {
        const statics = await Promise.all(staticNames.map((name) => readStaticRegions(name)));
        statics.forEach((data, index) => {
            const name = staticNames[index];
            console.log(`${name} contains: `, `${data.province?.length ?? 0} provinces`, `${data.city?.length ?? 0} cities`, `${data.county?.length ?? 0} counties`);
            if (data.province?.length)
                parsed.province.push(...data.province);
            if (data.city?.length)
                parsed.city.push(...data.city);
            if (data.county?.length)
                parsed.county.push(...data.county);
        });
    }
    catch (error) {
        console.error(error);
        ctx.status = 500;
        ctx.body = { message: '静态数据集读取失败，未写入任何文件', detail: String(error) };
        return;
    }
    // Publish the dataset to app.context
    app.context.dataset = parsed;
    // Write the full document and the layered per-province / per-city files
    const manifest = writeArtifacts(parsed, {
        dir: join(projectRoot, 'out'),
        version: packageVersion,
        source: process.env.SOURCE_URL ?? ''
    });
    ctx.status = 200;
    ctx.body = {
        dataset: parsed,
        files: {
            all: manifest.all,
            province: manifest.province,
            city: manifest.city.length,
            county: manifest.county.length,
            total: manifest.files.length
        }
    };
});
app.listen(serverPort);
// Emit startup information
consoleStart();
