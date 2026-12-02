import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { tokens } from '../theme/tokens';
import { Screen } from './components';
import { Skeleton, SkeletonRegion } from './Skeleton';

/** A form screen while the data it edits is loading: the back bar, a title, and labelled fields of the form's own height. */
export function FormSkeleton({ fields = 3 }: { fields?: number }) {
  const { t } = useTranslation();
  return <Screen onBack={() => undefined}>
    <SkeletonRegion label={t('state.loading')} style={{ gap: tokens.spacing[3] }}>
      <Skeleton width={160} height={28} />
      {Array.from({ length: fields }, (_, index) => <View key={index} style={{ gap: tokens.spacing[1] }}><Skeleton width={72} height={16} /><Skeleton width="100%" height={tokens.touch.minimum} /></View>)}
    </SkeletonRegion>
  </Screen>;
}
