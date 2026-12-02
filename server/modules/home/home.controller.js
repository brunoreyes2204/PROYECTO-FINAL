import getHomeViewModel from './home.service.js';

export default function renderHome(req, res) {
  // Cargando el viewModel y entregando la vista
  const viewModel = getHomeViewModel();
  res.render('index', viewModel);
}
