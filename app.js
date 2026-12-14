var express = require('express');
var path = require('path');
const i18n = require('i18n');
const helmet = require("helmet");
const compression = require('compression');
const config = require('./config.json');

const app = express();
const logger = require('morgan');
app.use(logger('dev')); // 'dev' format is colorized and concise

app.use(compression());

// view engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');
// app.set('view options', {
//     compileDebug: true,
//     debug: true // Force the display of compiled code in the console
// });

app.locals.predictionFormat = require('./utils/predictions/predictionFormat'); // display helpers shared by prediction views

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));

// middlewares configuration
app.use(helmet()); // helmet security configuration
app.use(
    helmet.contentSecurityPolicy({
        directives: {
            defaultSrc: ["'self'"],
            connectSrc: [
                "'self'",
                "https://www.motorsport.com/rss/f1/news/",
            ],
            styleSrc: [
                "'self'",
                "'unsafe-inline'",
                "https://cdn.jsdelivr.net",
            ],
            scriptSrc: [
                "'self'",
                "'unsafe-inline'",
                "https://ajax.googleapis.com",
                "https://cdn.jsdelivr.net/npm/apexcharts",
                "https://cdn.jsdelivr.net/npm/luxon/build/global",
            ],
            scriptSrcElem: [
                "'self'",
                "'unsafe-inline'",
                "https://cdn.jsdelivr.net/npm/luxon/build/global/luxon.min.js",
            ],
            scriptSrcAttr: ["'unsafe-inline'"],
            mediaSrc: [
                "'self'",
                "https://livetiming.formula1.com",
            ],
            imgSrc: [
                "'self'",
                "data:",
                "https://ik.imagekit.io",
                "https://pitlaneinsider-data.alwaysdata.net",
                "https://cdn-1.motorsport.com/",
                "https://cdn-2.motorsport.com/",
                "https://cdn-3.motorsport.com/",
                "https://cdn-4.motorsport.com/",
                "https://cdn-5.motorsport.com/",
                "https://cdn-6.motorsport.com/",
                "https://cdn-7.motorsport.com/",
                "https://cdn-8.motorsport.com/",
                "https://cdn-9.motorsport.com/",
                "https://*.motorsport.com",
                "https://storage.ghost.io",
                "https://*.365dm.com",
                "https://ichef.bbci.co.uk",
                "https://www.racefans.net",
            ],
        },
    })
);

// i18n configuration (language)
i18n.configure({
    locales: ['en'], // supported languages
    directory: path.join(__dirname, 'locales'), // language files directory
    defaultLocale: 'en', // default language
    queryParameter: 'lang', // language query parameter
    autoReload: true, // auto reload language files
    syncFiles: true, // sync language files
    cookie: 'lang', // cookie to store the selected language
    objectNotation: true, // object notation for language keys
});
app.use(i18n.init);

// Middleware for user language management
app.use(async (req, res, next) => {

    req.setLocale(i18n.getLocale()); // set default language to i18n
    res.locals.i18n = i18n; // set i18n to res.locals
    res.locals.currentYear = config.currentYear; // set current year to res.locals
    res.locals.currentUrl = req.originalUrl; // set current url for canonical tags

    next();
});

// Middleware for user theme management
app.use(async (req, res, next) => {
    res.locals.theme = "dark"; // set theme to dark
    next();
});

const getHomeData = require("./utils/home/getHomeData"); // call getHomeData function from utils/home/getHomeData.js
const getNewsHomePage = require("./utils/news/getNewsHomePage"); // call getNewsHomePage function from utils/news/getNewsHomePage.js
const getPredictionsSummary = require("./utils/predictions/getPredictionsSummary"); // call getPredictionsSummary function from utils/predictions/getPredictionsSummary.js

app.get("/", async (req, res) => { // home page
    try {
        var homeData = await getHomeData();
        var newsHomePage = await getNewsHomePage();
        var predictionsSummary = await getPredictionsSummary();
        res.render("home/home", { homeData: homeData.homeData, newsFront: newsHomePage, predictionsSummary: predictionsSummary });
    } catch (error) {
        res.render('security/error', { textError: 'base route, error during processing', error: error });
    }
});

const constructorsRoutes = require('./routes/constructors'); // call constructorsRoutes function from routes/constructors.js
app.use('/', constructorsRoutes);

const driversRoutes = require('./routes/drivers'); // call driversRoutes function from routes/drivers.js
app.use('/', driversRoutes);

const chassisRoutes = require('./routes/chassis'); // call chassisRoutes function from routes/chassis.js
app.use('/', chassisRoutes);

const calendarRoutes = require('./routes/calendar'); // call calendarRoutes function from routes/calendar.js
app.use('/', calendarRoutes);

const standingsRoutes = require('./routes/standings'); // call standingsRoutes function from routes/standings.js
app.use('/', standingsRoutes);

const retroReglementations = require('./routes/reglementations'); // call retroReglementations function from routes/reglementations.js
app.use('/', retroReglementations);

const retroRoutes = require('./routes/retro'); // call retroRoutes function from routes/retro.js
app.use('/', retroRoutes);

const liveRoutes = require('./routes/live'); // call liveRoutes function from routes/live.js
app.use('/', liveRoutes);

const newsRoutes = require('./routes/news'); // call newsRoutes function from routes/news.js
app.use('/', newsRoutes);

const predictionsRoutes = require('./routes/predictions'); // call predictionsRoutes function from routes/predictions.js
app.use('/', predictionsRoutes);

const aboutRoutes = require('./routes/about'); // call aboutRoutes function from routes/about.js
app.use('/', aboutRoutes);

const widgetApiRoutes = require('./routes/widgetApi'); // widget json api endpoints for scriptable
app.use('/', widgetApiRoutes);

// Middleware for handling non-existent routes
app.use((req, res, next) => {
    res.status(404).render('security/notFound');
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).send(err.stack);
});

module.exports = app;