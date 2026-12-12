import { View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { OutlineButton } from '@/components/ui';
import { colors } from '@/theme';

/** The card a list shows when it has nothing in it (same look as Home with no courses, design 02b). */
export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: IconName;
  title: string;
  body: string;
  action?: { label: string; icon?: IconName; onPress: () => void };
}) {
  return (
    <View style={{ alignItems: 'center', gap: 10, paddingTop: 22, paddingHorizontal: 20, paddingBottom: 20, borderRadius: 20, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderSoft }}>
      <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={24} color={colors.primary} />
      </View>
      <Txt size={19} weight={700} align="center">
        {title}
      </Txt>
      <Txt size={14} lh={1.5} color={colors.body} align="center">
        {body}
      </Txt>
      {action ? <OutlineButton label={action.label} icon={action.icon} height={46} onPress={action.onPress} style={{ alignSelf: 'stretch', marginTop: 4 }} /> : null}
    </View>
  );
}
