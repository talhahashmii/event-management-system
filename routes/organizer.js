const express = require('express');
const router = express.Router();

// Route: List all events (draft and published) in descending order of creation date
router.get('/organizer/events', (req, res, next) => {
  const sqlQuery = `
    SELECT * FROM events
    ORDER BY created DESC
  `;

  // fetch events from the database
  global.db.all(sqlQuery, [], (err, events) => {
    if (err) return next(err); // Pass error to error handler

    // Respond with the list of events in JSON format
    res.status(200).json({ events: events });
  });
});

// Route: Draft event creation form
router.post('/event/create-draft', (req, res, next) => {
    const organizerId = req.session.user.id; // Get organizer ID from session

    // Default values for the new draft event
    const defaultVals = {
        eventTitle: 'Untitled Event',
        desc: 'No desc provided.',
        date: new Date().toISOString().split('T')[0], // Today's date
        eventPrice: 0,
        availableTickets: 10, // Default ticket count
        status: 'draft' // Draft status
    };

    const sqlQuery = `
        INSERT INTO events (eventTitle, desc, date, eventPrice, availableTickets, status, creator)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    // Insert the draft event into the database
    global.db.run(
        sqlQuery,
        [
            defaultVals.eventTitle,
            defaultVals.desc,
            defaultVals.date,
            defaultVals.eventPrice,
            defaultVals.availableTickets,
            defaultVals.status,
            organizerId
        ],
        function (err) {
            if (err) return next(err);

            const newEventId = this.lastID; // Get the ID of the newly inserted event
            req.session.message = { type: 'success', content: 'Draft event created successfully.' };

            // Redirect to the event edit page
            res.redirect(`/organizer/event/${newEventId}/edit`);
        }
    );
});

// Route: Render the organizer dashboard, listing both draft and live events
router.get('/dashboard', (req, res, next) => {
  const organizerId = req.session.user.id;

  const sqlQueryEvents = `
      SELECT * FROM events
      WHERE creator = ?
      ORDER BY status DESC, date ASC
  `;
  const sqlQuerySettings = `
      SELECT siteTitle, siteDesc
      FROM site_settings
      WHERE orgId = ?
  `;

  // Fetch site settings for the organizer
  global.db.get(sqlQuerySettings, [organizerId], (err, settings) => {
      if (err) return next(err);

      // Fetch all events created by the organizer
      global.db.all(sqlQueryEvents, [organizerId], (err, events) => {
          if (err) return next(err);

          // Separate events into drafted and live categories
          const draftedEvents = events.filter(event => event.status === 'draft');
          const liveEvents = events.filter(event => event.status === 'published');

          // Render the dashboard page with site settings and event lists
          res.render('dashboard', {
              title: 'Organizer Dashboard',
              siteSettings: settings,
              draftedEvents,
              liveEvents
          });
      });
  });
});

// GET: Render the site settings page for the organizer
router.get('/settings', (req, res, next) => {
  const organizerId = req.session.user.id;

  const sqlQuery = `
      SELECT siteTitle, siteDesc
      FROM site_settings
      WHERE orgId = ?
  `;

  // Fetch site settings from the database
  global.db.get(sqlQuery, [organizerId], (err, settings) => {
      if (err) return next(err);

      if (!settings) {
          req.session.message = { type: 'error', content: 'Site settings not found.' };
          return res.redirect('/organizer/dashboard');
      }

      // Render the site settings page with retrieved settings
      res.render('site-settings', { title: 'Site Settings', siteSettings: settings });
  });
});

// POST: Update site settings for the organizer
router.post('/settings', (req, res, next) => {
  const organizerId = req.session.user.id;
  const { siteTitle, siteDesc } = req.body; // Extract form fields

  // Validate input fields
  if (!siteTitle || !siteDesc) {
      req.session.message = { type: 'error', content: 'All fields are required.' };
      return res.redirect('/organizer/settings');
  }

  const sqlQuery = `
      UPDATE site_settings
      SET siteTitle = ?, siteDesc = ?
      WHERE orgId = ?
  `;

  // Update site settings in the database
  global.db.run(sqlQuery, [siteTitle, siteDesc, organizerId], function (err) {
      if (err) return next(err);

      req.session.message = { type: 'success', content: 'Site settings updated successfully.' };
      res.redirect('/organizer/dashboard');
  });
});

// POST: Delete an event and its associated bookings
router.post('/event/:id/delete', (req, res, next) => {
  const { id } = req.params; // Extract event ID from request parameters

  // Delete associated bookings first
  const queryDeleteBookings = `DELETE FROM bookings WHERE eventId = ?`;
  global.db.run(queryDeleteBookings, [id], (err) => {
      if (err) return next(err);

      // Delete the event after removing bookings
      const queryDeleteEvent = `DELETE FROM events WHERE eventId = ?`;
      global.db.run(queryDeleteEvent, [id], (err) => {
          if (err) return next(err);

          req.session.message = { type: 'success', content: 'Event deleted successfully.' };
          res.redirect('/organizer/dashboard');
      });
  });
});

// POST: Publish an event
router.post('/event/:id/publish', (req, res, next) => {
  const { id } = req.params;

  const sqlQuery = `
      UPDATE events
      SET status = 'published', updated = CURRENT_TIMESTAMP
      WHERE eventId = ?
  `;

  // Update the event status to 'published'
  global.db.run(sqlQuery, [id], function (err) {
      if (err) {
          req.session.message = { type: 'error', content: 'Failed to publish event. Please try again.' };
          return res.redirect('/organizer/dashboard');
      }

      req.session.message = { type: 'success', content: 'Event published successfully.' };
      res.redirect('/organizer/dashboard');
  });
});

// GET: Fetch event analytics by event ID
router.get('/event/:id/analytics', (req, res, next) => {
  const { id } = req.params;

  const sqlQuery = `
    SELECT e.eventId, e.eventTitle, e.desc, e.date, e.created, e.eventPrice
    FROM events e
    WHERE e.eventId = ?
  `;

  // get event details from the database
  global.db.get(sqlQuery, [id], (err, event) => {
      if (err) return next(err);

      if (!event) {
          return res.status(404).json({ error: 'Event not found.' });
      }
      res.json(event); // Respond with event data in JSON format
  });
});

// GET: Render the event edit page
router.get('/event/:id/edit', (req, res, next) => {
    const { id } = req.params;
    const query = `SELECT * FROM events WHERE eventId = ?`;

    // Fetch the event details for editing
    global.db.get(query, [id], (err, event) => {
        if (err) return next(err);
        if (!event) return res.status(404).json({ error: 'Event not found.' });

        // Render the event edit page
        res.render('organizer-edit-event', {
            title: 'Edit Event',
            event,
        });
    });
});

// POST: Update event details
router.post('/event/:id', (req, res, next) => {
    const { id } = req.params;
    const { eventTitle, desc, eventPrice, availableTickets } = req.body; // Extract form fields

    // Validate input fields
    if (!eventTitle || !desc || !eventPrice || !availableTickets) {
        return res.status(400).json({ error: 'All fields are required.' });
    }

    const query = `
        UPDATE events
        SET eventTitle = ?, desc = ?, eventPrice = ?, availableTickets = ?, updated = CURRENT_TIMESTAMP
        WHERE eventId = ?
    `;

    // Update event details in the database
    global.db.run(query, [eventTitle, desc, eventPrice, availableTickets, id], function (err) {
        if (err) return next(err);

        // Redirect to the dashboard after successful update
        res.redirect('/organizer/dashboard');
    });
});

module.exports = router; // Export the router to be used in the main app
