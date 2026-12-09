import { createTeacherMaterialHandlers } from 'src/lib/classrooms/materialRouteHelper';

export const { GET, POST, PUT, DELETE } = createTeacherMaterialHandlers('assignments');
