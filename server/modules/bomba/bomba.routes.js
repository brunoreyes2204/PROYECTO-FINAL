import express from 'express';

import postBomba from './bomba.controller.js';

const bombaRouter = express.Router();

bombaRouter.post('/', postBomba);

export default bombaRouter;
