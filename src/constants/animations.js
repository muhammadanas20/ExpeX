import Animated, {
  withSpring,
  withTiming,
  withSequence,
  withDelay,
  Easing,
  FadeIn,
  FadeOut,
  SlideInUp,
  SlideInDown,
  SlideInLeft,
  SlideInRight,
  BounceIn,
  BounceOut,
  LightSpeedInRight,
  LightSpeedOutLeft,
  ZoomIn,
  ZoomOut,
  FlipInEasyX,
  StretchInX,
  StretchOutX,
} from 'react-native-reanimated';

export const springConfig = {
  damping: 12,
  stiffness: 100,
  mass: 0.5,
};

export const springSlow = {
  damping: 20,
  stiffness: 80,
  mass: 1,
};

export const timingConfig = {
  duration: 300,
  easing: Easing.bezier(0.25, 0.1, 0.25, 1),
};

export const springValue = (value) => withSpring(value, springConfig);

export const springScale = (toValue = 1) => withSpring(toValue, {
  damping: 10,
  stiffness: 150,
  mass: 0.5,
});

export const springRotate = (toValue = '0deg') =>
  withSpring(toValue, {
    damping: 8,
    stiffness: 80,
    mass: 0.5,
  });

export const enterAnimations = {
  fadeIn: FadeIn.duration(400).springify(),
  fadeInUp: FadeIn.duration(500).springify().withInitialValues({ transform: [{ translateY: 20 }] }),
  slideUp: SlideInUp.springify().damping(15),
  slideDown: SlideInDown.springify().damping(15),
  slideLeft: SlideInLeft.springify().damping(15),
  slideRight: SlideInRight.springify().damping(15),
  bounce: BounceIn.springify(),
  zoom: ZoomIn.springify(),
  lightSpeed: LightSpeedInRight.springify(),
  stretchX: StretchInX.springify(),
  flip: FlipInEasyX.springify(),
};

export const exitAnimations = {
  fadeOut: FadeOut.duration(300),
  slideDown: SlideInDown.springify().damping(15),
  bounce: BounceOut,
  zoom: ZoomOut,
  lightSpeed: LightSpeedOutLeft,
  stretchX: StretchOutX,
};

export const staggeredEnter = (index, delay = 80) => ({
  entering: FadeIn.duration(400)
    .delay(index * delay)
    .springify()
    .damping(15),
});

export const staggeredSlide = (index, delay = 80) => ({
  entering: SlideInUp.duration(500)
    .delay(index * delay)
    .springify()
    .damping(15),
});
