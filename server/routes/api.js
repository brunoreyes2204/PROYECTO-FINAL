import express from 'express';

import lecturasRouter from '../modules/lecturas/lecturas.routes.js';
import alertasRouter from '../modules/alertas/alertas.routes.js';
import telemetriaRouter from '../modules/telemetria/telemetria.routes.js';
import bombaRouter from '../modules/bomba/bomba.routes.js';

// Todas las rutas de la API cuelgan de /api
const apiRouter = express.Router();

apiRouter.use('/lecturas', lecturasRouter);
apiRouter.use('/alertas', alertasRouter);
apiRouter.use('/bomba', bombaRouter);
apiRouter.use('/', telemetriaRouter);

export default apiRouter;
