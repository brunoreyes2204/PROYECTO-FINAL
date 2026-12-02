import express from 'express';

// Accion que vamos a enrutar
import renderHome from './home.controller.js';

const homeRouter = express.Router();

// GET "/"
homeRouter.get('/', renderHome);

export default homeRouter;
