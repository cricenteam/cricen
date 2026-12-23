import { NextResponse } from 'next/server';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { authenticateLearner, setLearnerSessionCookie } from 'src/lib/middleware/learners';

export async function POST(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }
    if (website.is_available_learner_panel === false) {
      return NextResponse.json({ success: false, error: 'Learner portal is not enabled on the current subscription plan.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const identifier = body.identifier || body.enrollment_id || body.enrollment_uid || body.email;
    const password = body.password;

    if (!identifier || !password) {
      return NextResponse.json({ success: false, error: 'Enrollment ID / email and password are required.' }, { status: 400 });
    }

    const authResult = await authenticateLearner({
      identifier,
      password,
      websiteId: website.id,
      request,
    });

    const response = NextResponse.json({
      success: true,
      message: 'Signed in to Course Learner Portal.',
      learner: authResult.learner,
      token: authResult.token,
    });

    await setLearnerSessionCookie(response, authResult.token, request, website.subdomain || website.slug);
    return response;
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Authentication failed.',
        locked: Boolean(error.locked),
        remainingSeconds: error.remainingSeconds,
      },
      { status: error.status || 401 }
    );
  }
}
