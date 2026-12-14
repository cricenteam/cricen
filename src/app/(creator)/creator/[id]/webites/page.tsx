'use client';
import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import LoadingScreen from 'src/component/common/LoadingScreen';

export default function CreatorWebitesRedirectPage() {
  const params: any = useParams();
  const router = useRouter();
  const creatorId = params?.id;

  useEffect(() => {
    if (creatorId) {
      router.replace(`/creator/${creatorId}/workspace`);
    }
  }, [creatorId, router]);

  return <LoadingScreen fullScreen={false} size="sm" label="Redirecting to workspace..." />;
}
