// This function ensures that only authenticated users can access certain routes by verifying the session data.
function checkAuthentication(req, res, next) {
  if (!req.session || !req.session.user) {
      // If the session or user object is missing, return a 401 Unauthorized status
      return res.status(401).json({ error: 'Unauthorized access' });
  }
  next(); // Proceed to the next middleware or route handler if the user is authenticated
}


// This function restricts access to routes that require the user to have an organizer role.
function checkOrganizerRole(req, res, next) {
  if (req.session.user.userRole !== 'organizer') {
      // If the user's role is not organizer, return a 403 Forbidden status
      return res.status(403).json({ error: 'You do not have access' });
  }
  next(); // Proceed to the next middleware or route handler if the user has the organizer role
}

// This function restricts access to routes that require the user to have an attendee role.
function checkAttendeeRole(req, res, next) {
  if (req.session.user.userRole !== 'attendee') {
      // If the user's role is not attendee, return a 403 Forbidden status
      return res.status(403).json({ error: 'You do not have access' });
  }
  next(); // Proceed to the next middleware or route handler if the user has the attendee role
}

// Export the middleware functions for use in other parts of the application
module.exports = {
  checkAuthentication,
  checkOrganizerRole,
  checkAttendeeRole,
};

