import express from 'express';

import lecturasRouter from '../modules/lecturas/lecturas.routes.js';
import alertasRouter from '../modules/alertas/alertas.routes.js';

// Todas las rutas de la API cuelgan de /api
const apiRouter = express.Router();

apiRouter.use('/lecturas', lecturasRouter);
apiRouter.use('/alertas', alertasRouter);

export default apiRouter;
