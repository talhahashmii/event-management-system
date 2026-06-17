// Import the Express framework to create routes
const express = require("express");

// Create a router object to define user-related routes
const router = express.Router();

/**
 * Route to display a list of all users in the database
 */
router.get("/list-users", (req, res, next) => {
    // Define the SQL query to select all records from the 'users' table
    const sqlQuery = "SELECT * FROM users";

    // Execute the SQL query using the global database connection
    global.db.all(sqlQuery, function (err, users) {
        // Check if there was an error during the database query
        if (err) {
            // Pass the error to the next middleware for handling
            next(err);
        } else {
            // Send the list of users as a JSON response
            res.json(users);
        }
    });
});

/**
 * Route to render a form for adding a new user
 */
router.get("/add-user", (req, res) => {
    // Use the render method to display the 'add-user.ejs' template
    res.render("add-user.ejs");
});

/**
 * Route to add a new user to the database
 */
router.post("/add-user", (req, res, next) => {
    // Define the SQL query to insert a new user record into the 'users' table
    const sqlQuery = "INSERT INTO users (user_name) VALUES (?);";

    // Extract the user_name from the request body to use as a parameter in the SQL query
    const sqlParams = [req.body.user_name];

    // Execute the SQL query with the provided parameters
    global.db.run(sqlQuery, sqlParams, function (err) {
        // Check if there was an error during the query execution
        if (err) {
            // Pass the error to the next middleware for handling
            next(err);
        } else {
            // Respond with a success message and the ID of the newly inserted user
            res.send(`New user inserted with ID: ${this.lastID}`);
        }
    });
});

// Export the router object to make it available for use in other parts of the application
module.exports = router;


