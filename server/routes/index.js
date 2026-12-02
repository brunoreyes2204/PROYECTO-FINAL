import express from 'express';

const indexRouter = express.Router();

/* GET pagina principal */
indexRouter.get('/', (req, res) => {
  res.render('index', { title: 'Monitor de bomba de agua' });
});

export default indexRouter;
