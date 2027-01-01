// Reanimated/Worklets yerel modülleri Jest'te yok; bileşen testleri için asgari mock.
jest.mock('react-native-worklets', () => ({ scheduleOnRN: (fn, ...a) => fn(...a), runOnJS: (fn) => fn }));
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  const id = (v) => v;
  const Animated = { View, createAnimatedComponent: id };
  return {
    __esModule: true,
    default: Animated,
    ...Animated,
    Easing: { out: id, in: id, inOut: id, cubic: id, quad: id },
    useSharedValue: (v) => ({ value: v }),
    useAnimatedStyle: (fn) => fn(),
    useReducedMotion: () => true,
    withTiming: id,
    withSpring: id,
    withDelay: (_d, v) => v,
    withSequence: (...v) => v[v.length - 1],
    withRepeat: id,
    cancelAnimation: () => {},
    runOnJS: (fn) => fn,
  };
});
