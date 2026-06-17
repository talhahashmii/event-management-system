const express = require('express');
const router = express.Router();

// Route: View all published events
router.get('/attendee/events', (req, res, next) => {
  // SQL query to select all published events, ordered by date in ascending order
  const query = `
    SELECT * FROM events
    WHERE status = 'published'
    ORDER BY date ASC
  `;


  global.db.all(query, [], (err, events) => {
    if (err) return next(err); // Pass any error to the next middleware

    // Respond with the list of published events in JSON format
    res.status(200).json({ events: events });
  });
});

// Route: Book tickets for an event
router.post('/book/:eventId', (req, res, next) => {
    const { eventId } = req.params; // Extract event ID from the request parameters
    const { tickets } = req.body;   // Extract number of tickets from the request body
    const userId = req.session.user.id; // Get the user ID from the session

    // Validate the ticket count input
    if (!tickets || tickets <= 0) {
        req.session.message = { type: 'error', content: 'Please specify a valid number of tickets.' };
        return res.redirect(`/attendee/event/${eventId}`);
    }

    // Ensure the user is logged in
    if (!userId) {
        req.session.message = { type: 'error', content: 'User not logged in. Please log in and try again.' };
        return res.redirect(`/attendee/event/${eventId}`);
    }

    // Begin a database transaction for booking tickets
    global.db.serialize(() => {
        global.db.run('BEGIN TRANSACTION');
        
        // Check if enough tickets are available for the event
        const queryCheck = `
            SELECT availableTickets
            FROM events
            WHERE eventId = ?
        `;

        global.db.get(queryCheck, [eventId], (err, event) => {
            if (err || !event || event.availableTickets < tickets) {
                global.db.run('ROLLBACK'); // Roll back transaction on error or insufficient tickets
                req.session.message = { type: 'error', content: 'Failed to book tickets. Please try again later.' };
                return res.redirect(`/attendee/event/${eventId}`);
            }

            // Update the event to reduce available tickets
            const queryUpdate = `
                UPDATE events
                SET availableTickets = availableTickets - ?
                WHERE eventId = ?
            `;

            global.db.run(queryUpdate, [tickets, eventId], (err) => {
                if (err) {
                    global.db.run('ROLLBACK'); // Roll back transaction if update fails
                    req.session.message = { type: 'error', content: 'Failed to book tickets. Please try again later.' };
                    return res.redirect(`/attendee/event/${eventId}`);
                }

                // Insert a new booking record
                const queryInsert = `
                    INSERT INTO bookings (eventId, userId, tickets)
                    VALUES (?, ?, ?)
                `;

                global.db.run(queryInsert, [eventId, userId, tickets], (err) => {
                    if (err) {
                        global.db.run('ROLLBACK'); // Roll back transaction if insertion fails
                        req.session.message = { type: 'error', content: 'Failed to book tickets. Please try again later.' };
                        return res.redirect(`/attendee/event/${eventId}`);
                    }

                    global.db.run('COMMIT'); // Commit the transaction on success
                    req.session.message = { type: 'success', content: 'Tickets booked successfully!' };
                    res.redirect(`/attendee/event/${eventId}`);
                });
            });
        });
    });
});

// Route: Render the attendee home page with a list of published events
router.get('/attendee/home', (req, res, next) => {
  const query = `
      SELECT * FROM events
      WHERE status = 'published'
      ORDER BY date ASC
  `;

  // render the attendee home page with events
  global.db.all(query, [], (err, events) => {
      if (err) return next(err); // Handle errors

      res.render('attendee-home', {
          title: 'Attendee Home',
          attendeeName: req.session.user.uName, // Display the user's name
          events: events
      });
  });
});

// Route: Render the event page for a specific event
router.get('/event/:eventId', (req, res, next) => {
  const { eventId } = req.params; // Extract event ID from the request parameters

  const query = `
      SELECT * FROM events
      WHERE eventId = ? AND status = 'published'
  `;
    // Fetch the event details from the database
  global.db.get(query, [eventId], (err, event) => {
      if (err) return next(err); // Pass errors to the next middleware

      if (!event) {
          // Respond with a 404 status if the event is not found
          return res.status(404).json({ error: 'Event not found.' });
      }

      // Render the event page with the event details
      res.render('attendee-event', { 
          title: 'Attendee Event Page', 
          event 
      });
  });
});

module.exports = router; // Export the router to be used in the main app
