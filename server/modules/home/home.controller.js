import getHomeViewModel from './home.service.js';

export default async function renderHome(req, res) {
  // Cargando el viewModel y entregando la vista
  const viewModel = await getHomeViewModel();
  res.render('index', viewModel);
}
