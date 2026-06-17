const express = require('express');
const bcrypt = require('bcrypt'); // Import bcrypt for password hashing
const router = express.Router();

// Route: Render the user registration page
router.get('/add-user', (req, res) => {
    res.render('add-user', { title: 'Register' });
});

// Route: Handle user registration
router.post('/add-user', async (req, res, next) => {
    const { uName, userEmail, userPassword, userRole } = req.body; // Extract form fields from the request body
    //if all fields are not provided, return an error message
    if (!uName || !userEmail || !userPassword || !userRole) {
        req.session.message = { type: 'error', content: 'All fields are required.' };
        return res.redirect('/add-user');
    }

    const normalizedUsername = uName.toLowerCase(); // Normalize the username to lowercase for consistency
    try {
        // Check if the username already exists in the database
        const sqlCheckUser = `SELECT uName FROM users WHERE uName = ?`;
        global.db.get(sqlCheckUser, [normalizedUsername], async (err, event) => {
            if (err) return next(err); // Pass error to the error handler

            if (event) {
                req.session.message = { type: 'error', content: 'Username already exists. Please choose a different uName.' };
                return res.redirect('/add-user');
            }

            // Hash the password before storing it
            const hashedPassword = await bcrypt.hash(userPassword, 10);
            const sqlInsertUser = `
                INSERT INTO users (uName, userEmail, userPassword, userRole)
                VALUES (?, ?, ?, ?)
            `;

            // Insert the new user into the database
            global.db.run(sqlInsertUser, [normalizedUsername, userEmail, hashedPassword, userRole], function (err) {
                if (err) return next(err); // Pass error to the error handler

                // If the userRole is 'organizer', insert default site settings
                if (userRole === 'organizer') {
                    const userId = this.lastID; // Retrieve the last inserted user ID

                    const sqlInsertSettings = `
                        INSERT INTO site_settings (orgId, siteTitle, siteDesc)
                        VALUES (?, 'Default Site Name', 'Default Site Description')
                    `;
                    global.db.run(sqlInsertSettings, [userId], (err) => {
                        if (err) return next(err); // Pass error to the error handler

                        req.session.message = { type: 'success', content: 'Account created successfully. You can now log in.' };
                        res.redirect('/'); // Redirect to the homepage after successful registration
                    });
                } else {
                    // For non-organizer users, directly redirect after successful registration
                    req.session.message = { type: 'success', content: 'Account created successfully. You can now log in.' };
                    res.redirect('/');
                }
            });
        });
    } catch (error) {
        next(error); // Pass unexpected errors to the error handler
    }
});

// Route: Handle user login
router.post('/login', async (req, res, next) => {
    const { userEmail, userPassword } = req.body; // Extract login credentials from the request body

    // Check if both email and password are provided
    if (!userEmail || !userPassword) {
        req.session.message = { type: 'error', content: 'All fields are required.' };
        return res.redirect('/');
    }

    try {
        // Query the database for a user with the provided email
        const sqlQuery = `SELECT * FROM users WHERE userEmail = ?`;
        global.db.get(sqlQuery, [userEmail], async (err, user) => {
            if (err) return next(err); // Pass error to the error handler

            if (!user) {
                req.session.message = { type: 'error', content: 'Invalid credentials.' };
                return res.redirect('/');
            }

            // check provided password against the hashed password in the database
            const isValidPassword = await bcrypt.compare(userPassword, user.userPassword);
            if (!isValidPassword) {
                req.session.message = { type: 'error', content: 'Invalid credentials.' };
                return res.redirect('/');
            }

            // Save user information in the session for authentication
            req.session.user = {
                id: user.userId,
                uName: user.uName,
                userRole: user.userRole,
            };

            req.session.message = { type: 'success', content: 'Login successful!' };

            // Redirect the user based on their role
            if (user.userRole === 'organizer') {
                return res.redirect('/organizer/dashboard');
            } else if (user.userRole === 'attendee') {
                return res.redirect('/attendee/home');
            } else {
                req.session.message = { type: 'error', content: 'Invalid userRole.' };
                return res.redirect('/');
            }
        });
    } catch (error) {
        next(error); // Pass unexpected errors to the error handler
    }
});

// Route: Handle user logout
router.post('/logout', (req, res) => {
    // Destroy the user session to log them out
    req.session.destroy((err) => {
        if (err) {
            return res.status(500).send('Error logging out.');
        }
        res.redirect('/'); // Redirect to the homepage after successful logout
    });
});

module.exports = router; // Export the router to be used in the main app
