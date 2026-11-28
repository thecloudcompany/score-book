import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Colors, Font } from '@/constants/theme';

interface Tab<K extends string> { key: K; label: string }

// Flat tabs: the active one is ink with a court underline. No pills.
export function UnderlineTabs<K extends string>({ tabs, active, onChange }: { tabs: Tab<K>[]; active: K; onChange: (key: K) => void }) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {tabs.map((tab) => {
        const on = tab.key === active;
        return (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, on && styles.tabOn]}
            onPress={() => onChange(tab.key)}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            <Text style={[styles.label, on && styles.labelOn]}>{tab.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: Colors.border },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: 'transparent', marginBottom: -1 },
  tabOn: { borderBottomColor: Colors.primary },
  label: { fontFamily: Font.semibold, fontSize: 15, color: Colors.textMuted },
  labelOn: { color: Colors.text },
});
