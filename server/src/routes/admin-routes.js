import { Router } from 'express';
import { createAdminController } from '../controllers/admin-controller.js';

export function createAdminRouter(db, dependencies) {
  const router = Router();
  const controller = createAdminController(db, dependencies);
  router.get('/overview', controller.overview);
  router.get('/sales', controller.sales);
  router.get('/users', controller.listUsers);
  router.get('/students/verification/export', controller.exportMatriculeQueue);
  router.post('/students/verification/import', controller.importMatriculeResults);
  router.patch('/students/:id/verification', controller.verifyStudent);
  router.patch('/users/:id/status', controller.updateUserStatus);
  router.get('/team', controller.listTeam);
  router.post('/team', controller.createTeamUser);
  router.patch('/team/:id', controller.updateTeamUser);
  router.get('/audit', controller.listAudit);
  return router;
}
