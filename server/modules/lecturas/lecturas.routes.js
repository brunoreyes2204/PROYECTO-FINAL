import express from 'express';

import { getLecturas, getUltima, getCorridas, postLectura } from './lecturas.controller.js';

const lecturasRouter = express.Router();

lecturasRouter.get('/', getLecturas);
lecturasRouter.get('/ultima', getUltima);
lecturasRouter.get('/corridas', getCorridas);
lecturasRouter.post('/', postLectura);

export default lecturasRouter;
