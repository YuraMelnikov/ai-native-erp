import { departmentCreateSchema, departmentUpdateSchema, idSchema } from '@erp/shared';
import type { FastifyPluginAsync } from 'fastify';
import { requireAccess } from '../../access/require-access.js';
import { sendError, validationIssues } from '../../errors.js';
import { createDepartment, listDepartments, updateDepartment } from '../../services/departments.js';

export const departmentRoutes: FastifyPluginAsync = async (app) => {
  app.get('/', { preHandler: requireAccess('admin', 'view') }, async () => ({
    departments: await listDepartments(app.db),
  }));

  app.post('/', { preHandler: requireAccess('admin', 'edit') }, async (request, reply) => {
    const parsed = departmentCreateSchema.safeParse(request.body);
    if (!parsed.success) {
      return sendError(reply, 400, 'validation', 'Проверьте поля формы', validationIssues(parsed.error));
    }
    const user = request.user;
    if (!user) return sendError(reply, 401, 'unauthorized', 'Требуется вход');

    const department = await createDepartment(app.db, user.id, parsed.data);
    return reply.code(201).send({ department });
  });

  app.patch('/:id', { preHandler: requireAccess('admin', 'edit') }, async (request, reply) => {
    const id = idSchema.safeParse((request.params as { id?: string }).id);
    if (!id.success) {
      return sendError(reply, 400, 'validation', 'Проверьте поля формы', [
        { path: 'id', message: 'Некорректный идентификатор' },
      ]);
    }
    const parsed = departmentUpdateSchema.safeParse(request.body);
    if (!parsed.success) {
      return sendError(reply, 400, 'validation', 'Проверьте поля формы', validationIssues(parsed.error));
    }
    const user = request.user;
    if (!user) return sendError(reply, 401, 'unauthorized', 'Требуется вход');

    const department = await updateDepartment(app.db, user.id, id.data, parsed.data);
    return reply.send({ department });
  });
};
