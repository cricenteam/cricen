import { NextResponse } from 'next/server';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { getCreatorTrialState } from 'src/lib/packages/trialService';

export async function GET(request: any) {
    try {
        const creator = await getCreatorSession(request);
        if (!creator?.id) {
            return NextResponse.json({ success: true, creator: null });
        }
        const trialState = await getCreatorTrialState(Number(creator.id)).catch(() => ({
            hasUsedTrial: false,
            isEligibleForTrial: true,
        }));
        return NextResponse.json({
            success: true,
            creator: {
                id: creator.id,
                name: creator.name,
                email: creator.email,
                has_used_trial: Boolean(trialState.hasUsedTrial),
            },
        });
    } catch {
        return NextResponse.json({ success: true, creator: null });
    }
}
