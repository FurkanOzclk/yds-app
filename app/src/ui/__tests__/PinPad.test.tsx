import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { PinPad } from '../PinPad';

describe('PinPad', () => {
  it('4 hane girilince doğrular; yanlışsa hata gösterir ve sıfırlar', async () => {
    const check = jest.fn(async (pin: string) => pin === '1234');
    await render(<PinPad onComplete={check} />);
    for (const d of ['9', '9', '9', '9']) await fireEvent.press(screen.getByLabelText(d));
    await waitFor(() => expect(check).toHaveBeenCalledWith('9999'));
    expect(await screen.findByText('PIN yanlış, tekrar dene')).toBeTruthy();
    expect(screen.getByLabelText('0 hane girildi')).toBeTruthy();

    for (const d of ['1', '2', '3', '4']) await fireEvent.press(screen.getByLabelText(d));
    await waitFor(() => expect(check).toHaveBeenLastCalledWith('1234'));
  });

  it('sil tuşu son haneyi siler', async () => {
    await render(<PinPad onComplete={() => true} />);
    await fireEvent.press(screen.getByLabelText('5'));
    await fireEvent.press(screen.getByLabelText('6'));
    await fireEvent.press(screen.getByLabelText('Sil'));
    expect(screen.getByLabelText('1 hane girildi')).toBeTruthy();
  });
});
