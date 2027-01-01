import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { AreaProvider, ThemeProvider, useAccent, useTheme } from '../../theme';
import { YAY_MOODS, Yay } from '../Yay';

function Probe() {
  const { c, g } = useTheme();
  const a = useAccent();
  return <Text testID="probe">{`${c.accent}|${g.hero.colors[0]}|${a.colors[0]}`}</Text>;
}

describe('H18 bileşenleri', () => {
  it('Yay 5 ifadede çizilir; erişilebilir ad maskot adını ve ifadeyi söyler', async () => {
    await render(
      <ThemeProvider pref="dark">
        {YAY_MOODS.map((m) => (
          <Yay key={m} mood={m} size={56} />
        ))}
      </ThemeProvider>,
    );
    expect(screen.getByLabelText('Yay, mutlu')).toBeTruthy();
    expect(screen.getByLabelText('Yay, uykulu')).toBeTruthy();
    expect(screen.getAllByRole('image')).toHaveLength(5);
  });
  it('alan bağlamı vurguyu ve hero gradyanını o alanın rengine çevirir', async () => {
    await render(
      <ThemeProvider pref="dark">
        <AreaProvider area="word">
          <Probe />
        </AreaProvider>
      </ThemeProvider>,
    );
    const [accent, hero, acc] = String(screen.getByTestId('probe').props.children).split('|');
    expect(hero).toBe('#60A5FA');
    expect(acc).toBe('#60A5FA');
    expect(accent).toBe('#93C5FD');
  });
});
