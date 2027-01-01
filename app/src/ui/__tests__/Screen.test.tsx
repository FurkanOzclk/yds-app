import { render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TabInsetContext } from '../../theme';
import { Screen } from '../kit';

// Tab S8 Ultra (edge-to-edge): görev çubuğu alt güvenli alan olarak 56 dp bildirir.
const metrics = { frame: { x: 0, y: 0, width: 1480, height: 924 }, insets: { top: 24, left: 0, right: 0, bottom: 56 } };

const paddingBottom = () =>
  StyleSheet.flatten(screen.getByTestId('screen-scroll').props.contentContainerStyle).paddingBottom as number;

describe('Screen alt güvenli alan', () => {
  it('ray modunda (sekme dolgusu yok) içerik görev çubuğunun altında kalmaz', async () => {
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <Screen>
          <Text>x</Text>
        </Screen>
      </SafeAreaProvider>,
    );
    expect(paddingBottom()).toBeGreaterThanOrEqual(56);
  });
  it('yüzen sekme çubuğu varken onun dolgusu kullanılır (çift sayılmaz)', async () => {
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <TabInsetContext.Provider value={150}>
          <Screen>
            <Text>x</Text>
          </Screen>
        </TabInsetContext.Provider>
      </SafeAreaProvider>,
    );
    expect(paddingBottom()).toBeLessThan(150 + 56 + 17);
    expect(paddingBottom()).toBeGreaterThanOrEqual(150);
  });
});
