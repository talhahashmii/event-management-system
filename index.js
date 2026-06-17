/**
* index.js
* This is your main app entry point
*/

// Set up express, bodyparser and EJS
const session = require('express-session'); // Import the express-session package for session management
const express = require('express'); // Import the express framework to build the application
const { checkAuthentication, checkOrganizerRole, checkAttendeeRole } = require('./middleware/auth'); // Import custom middleware functions for authentication and role-based access
const eventOrgRoutes = require('./routes/organizer'); // Import routes for the organizer module
const authenticationRoutes = require('./routes/auth'); // Import routes for authentication
const attendRoutes = require('./routes/attendee'); // Import routes for attendees
const app = express(); // Create an instance of the express application
const serverPort = 3000; // Define the port on which the application will run
var requestParser = require("body-parser"); // Import body-parser to parse incoming request bodies


app.use(
    session({
        secret: 'your_secure_secret_key', // The secret used to sign the session ID
        resave: false, // Ensures the session is not saved if it hasn't been modified
        saveUninitialized: false, // Ensures uninitialized sessions are not saved
        cookie: {
        secure: false, // When set to true, ensures cookies are only sent over HTTPS
        httpOnly: true, // Prevents client-side scripts from accessing cookies
        maxAge: 1000 * 60 *60, // Sets the expiration time for the session cookie (1 hour)
        },
    })
);

app.use((req, res, next) => {
    res.locals.message = req.session.message || null; // Sets a local variable `message` for templates from the session
    delete req.session.message; // Clears the session message after it has been used
    next(); // Proceeds to the next middleware
});

app.use(requestParser.urlencoded({ extended: true })); // Parses incoming requests with URL-encoded payloads
app.set('view engine', 'ejs'); // Sets the view engine for rendering templates to EJS
app.use(express.static(__dirname + '/public')); // Serves static files (CSS, images, JavaScript) from the `public` directory
// Middleware for parsing JSON and URL-encoded data
app.use(express.json()); // Parses incoming requests with JSON payloads
app.use(requestParser.urlencoded({ extended: true })); // Parses incoming URL-encoded payloads again (repeated)


// Set up SQLite
// Items in the global namespace are accessible throught out the node application
const sqlite3 = require('sqlite3').verbose(); // Enables SQLite with verbose mode for additional logging
global.db = new sqlite3.Database('./database.db',function(err){ // Opens a SQLite database and assigns it to the global namespace
    if(err){
        process.exit(1); // Terminates the application if the database connection fails
    } else {
        global.db.run("PRAGMA foreign_keys=ON"); // Ensures SQLite enforces foreign key constraints
    }
});

// Handle requests to the home page 
app.get('/', (req, res) => {
    res.render('index', { title: 'Main Home Page', error: null }); // Renders the 'index' EJS template with a title and no error message
});


// Add all the route handlers in usersRoutes to the app under the path /users
const usersRoutes = require('./routes/users'); // Imports user-related routes
app.use('/users', usersRoutes); // Registers user routes under the `/users` path


// Make the web application listen for HTTP requests
app.listen(serverPort, () => {
    console.log(`serverPort ${serverPort}`) 
})


// Organizer routes: Requires authentication and organizer userRole
app.use('/organizer', checkAuthentication, checkOrganizerRole, eventOrgRoutes); // Registers routes for organizers under `/organizer`

// Attendee routes: Requires authentication and attendee userRole
app.use('/attendee', checkAuthentication, checkAttendeeRole, attendRoutes); // Registers routes for attendees under `/attendee`

// Register all other routes
// const authenticationRoutes = require('./routes/auth');
app.use(authenticationRoutes); // Registers general authentication routes

// const eventOrgRoutes = require('./routes/organizer');
app.use(eventOrgRoutes); // Registers organizer routes (duplicated)

// const attendRoutes = require('./routes/attendee');
app.use(attendRoutes); // Registers attendee routes (duplicated)
app.use('/logout', checkAuthentication, authenticationRoutes); // Registers logout routes under `/logout`
