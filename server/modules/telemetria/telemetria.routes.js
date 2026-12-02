import express from 'express';

import { getStream, getEstado } from './telemetria.controller.js';

const telemetriaRouter = express.Router();

telemetriaRouter.get('/stream', getStream);
telemetriaRouter.get('/estado', getEstado);

export default telemetriaRouter;
