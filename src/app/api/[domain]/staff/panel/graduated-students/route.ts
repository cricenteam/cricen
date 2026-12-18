import {
  handleStudentExitsDelete,
  handleStudentExitsGet,
  handleStudentExitsPost,
  handleStudentExitsPut,
} from 'src/lib/database/studentExitsService';

export const dynamic = 'force-dynamic';

export async function GET(request: any, context: any) {
  return handleStudentExitsGet(request, context, 'graduated');
}

export async function POST(request: any, context: any) {
  return handleStudentExitsPost(request, context, 'graduated');
}

export async function PUT(request: any, context: any) {
  return handleStudentExitsPut(request, context, 'graduated');
}

export async function DELETE(request: any, context: any) {
  return handleStudentExitsDelete(request, context, 'graduated');
}
