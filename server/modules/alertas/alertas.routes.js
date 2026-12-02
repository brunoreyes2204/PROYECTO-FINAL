import express from 'express';

import getAlertas from './alertas.controller.js';

const alertasRouter = express.Router();

alertasRouter.get('/', getAlertas);

export default alertasRouter;
