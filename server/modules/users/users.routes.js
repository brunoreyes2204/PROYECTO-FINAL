import express from 'express';

import getUsers from './users.controller.js';

const usersRouter = express.Router();

// GET "/users"
usersRouter.get('/', getUsers);

export default usersRouter;
