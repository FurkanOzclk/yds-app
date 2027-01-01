// OTOMATİK KOPYA: design/tokens.ts — burada düzenlemeyin, `npm run content` yeniler.
// YDS Hazırlık — tasarım belirteçleri. Kararlı adlar; değişirse design/README.md'de not düşülür.
// Tüm sayılar dp. DİKKAT: bu dosyanın veri blokları design/gen-tokens.js ile tokens.json'dan üretilir.
import { Platform, PixelRatio, type TextStyle, type ViewStyle } from 'react-native';

export type ThemeName = 'light' | 'dark';
export type SizeClass = 'compact' | 'medium' | 'expanded';
export type Level = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export interface ColorTokens {
  bg: string; surface: string; surfaceAlt: string; border: string;
  text: string; textMuted: string; textOnAccent: string;
  accent: string; accentSoft: string;
  /** ikinci vurgu (turkuaz): dolgu/simge; üzerine koyu metin */
  accent2: string; accent2Soft: string;
  correct: string; correctSoft: string; wrong: string; wrongSoft: string;
  warning: string; warningSoft: string; streak: string;
  /** XP altını: dolgu/simge; metin için xpText */
  xp: string; xpSoft: string; xpText: string;
  /** canlı seviye rengi: dolgu, çubuk, simge */
  level: Record<Level, string>;
  /** AA kontrastlı seviye metin rengi (açık zeminde çip metni) */
  levelText: Record<Level, string>;
}

export const colors: Record<ThemeName, ColorTokens> = {
  "light": {
    "bg": "#F5F5F7",
    "surface": "#FFFFFF",
    "surfaceAlt": "#EDEDF1",
    "border": "#E3E3E8",
    "text": "#0B0B0F",
    "textMuted": "#62626D",
    "textOnAccent": "#FFFFFF",
    "accent": "#7C3AED",
    "accentSoft": "#F1EBFE",
    "accent2": "#0891B2",
    "accent2Soft": "#E0F6FA",
    "correct": "#047857",
    "correctSoft": "#E3F6EE",
    "wrong": "#C81E1E",
    "wrongSoft": "#FDECEC",
    "warning": "#92400E",
    "warningSoft": "#FEF3C7",
    "streak": "#EA580C",
    "xp": "#0891B2",
    "xpSoft": "#E0F6FA",
    "xpText": "#0E7490",
    "level": {
      "A1": "#10B981",
      "A2": "#06B6D4",
      "B1": "#3B82F6",
      "B2": "#8B5CF6",
      "C1": "#EC4899",
      "C2": "#F97316"
    },
    "levelText": {
      "A1": "#047857",
      "A2": "#0E7490",
      "B1": "#1D4ED8",
      "B2": "#6D28D9",
      "C1": "#BE185D",
      "C2": "#C2410C"
    }
  },
  "dark": {
    "bg": "#08080A",
    "surface": "#131316",
    "surfaceAlt": "#1C1C21",
    "border": "#26262C",
    "text": "#F4F4F6",
    "textMuted": "#8B8B96",
    "textOnAccent": "#08080A",
    "accent": "#A78BFA",
    "accentSoft": "#1F1A2E",
    "accent2": "#22D3EE",
    "accent2Soft": "#0E2A31",
    "correct": "#6EE7B7",
    "correctSoft": "#0F2A22",
    "wrong": "#FF8A8A",
    "wrongSoft": "#2E1517",
    "warning": "#FCD34D",
    "warningSoft": "#2B2410",
    "streak": "#FB923C",
    "xp": "#67E8F9",
    "xpSoft": "#0E2A31",
    "xpText": "#67E8F9",
    "level": {
      "A1": "#6EE7B7",
      "A2": "#67E8F9",
      "B1": "#93C5FD",
      "B2": "#C4B5FD",
      "C1": "#F9A8D4",
      "C2": "#FDBA74"
    },
    "levelText": {
      "A1": "#6EE7B7",
      "A2": "#67E8F9",
      "B1": "#93C5FD",
      "B2": "#C4B5FD",
      "C1": "#F9A8D4",
      "C2": "#FDBA74"
    }
  }
};

export interface Gradient { colors: [string, string]; start: { x: number; y: number }; end: { x: number; y: number }; /** gradyan üstündeki metin rengi */ text: string }
export type GradientName = 'hero' | 'warm' | 'success' | 'xp' | 'celebration';
/** expo-linear-gradient'e ver. Yalnızca halka/ilerleme çizgisi, birincil düğme, küçük vurgular; büyük yüzeyler gradyanla doldurulmaz. Metin: gradients[theme][name].text */
export const gradients: Record<ThemeName, Record<GradientName, Gradient>> = {
  "light": {
    "hero": {
      "colors": [
        "#7C3AED",
        "#2563EB"
      ],
      "start": {
        "x": 0,
        "y": 0
      },
      "end": {
        "x": 1,
        "y": 1
      },
      "text": "#FFFFFF"
    },
    "warm": {
      "colors": [
        "#C2410C",
        "#BE185D"
      ],
      "start": {
        "x": 0,
        "y": 0
      },
      "end": {
        "x": 1,
        "y": 1
      },
      "text": "#FFFFFF"
    },
    "success": {
      "colors": [
        "#047857",
        "#0E7490"
      ],
      "start": {
        "x": 0,
        "y": 0
      },
      "end": {
        "x": 1,
        "y": 1
      },
      "text": "#FFFFFF"
    },
    "xp": {
      "colors": [
        "#0E7490",
        "#6D28D9"
      ],
      "start": {
        "x": 0,
        "y": 0
      },
      "end": {
        "x": 1,
        "y": 1
      },
      "text": "#FFFFFF"
    },
    "celebration": {
      "colors": [
        "#6D28D9",
        "#BE185D"
      ],
      "start": {
        "x": 0,
        "y": 0
      },
      "end": {
        "x": 1,
        "y": 1
      },
      "text": "#FFFFFF"
    }
  },
  "dark": {
    "hero": {
      "colors": [
        "#A78BFA",
        "#22D3EE"
      ],
      "start": {
        "x": 0,
        "y": 0
      },
      "end": {
        "x": 1,
        "y": 1
      },
      "text": "#08080A"
    },
    "warm": {
      "colors": [
        "#FB923C",
        "#F472B6"
      ],
      "start": {
        "x": 0,
        "y": 0
      },
      "end": {
        "x": 1,
        "y": 1
      },
      "text": "#08080A"
    },
    "success": {
      "colors": [
        "#6EE7B7",
        "#22D3EE"
      ],
      "start": {
        "x": 0,
        "y": 0
      },
      "end": {
        "x": 1,
        "y": 1
      },
      "text": "#08080A"
    },
    "xp": {
      "colors": [
        "#67E8F9",
        "#A78BFA"
      ],
      "start": {
        "x": 0,
        "y": 0
      },
      "end": {
        "x": 1,
        "y": 1
      },
      "text": "#08080A"
    },
    "celebration": {
      "colors": [
        "#A78BFA",
        "#F472B6"
      ],
      "start": {
        "x": 0,
        "y": 0
      },
      "end": {
        "x": 1,
        "y": 1
      },
      "text": "#08080A"
    }
  }
};
/** @deprecated v3: gradients[theme][name].text kullan. Geriye uyum için açık tema değerleri. */
export const onGradient = { text: '#FFFFFF', textOnXp: '#FFFFFF', textMuted: 'rgba(255,255,255,0.85)', track: 'rgba(255,255,255,0.25)' } as const;

/** Varsayılan tema (Ayarlar > Tema "sistem" seçilmediyse). */
export const defaultTheme: ThemeName = "dark";

export interface DepthTokens { cardTop: string; cardBottom: string; highlight: string; hairline: string; glow: string; shadow: string; scrim: string }
/** Katmanlı derinlik: kart = cardTop→cardBottom dikey dolgu + 1 dp hairline kenar + üstte 1 dp highlight + yumuşak gölge. scrim: yüzen sekme çubuğu/ray zemini (blur ile). */
export const depth: Record<ThemeName, DepthTokens> = {
  "light": {
    "cardTop": "#FFFFFF",
    "cardBottom": "#FCFCFD",
    "highlight": "rgba(255,255,255,1)",
    "hairline": "rgba(10,10,15,0.06)",
    "glow": "rgba(124,58,237,0.10)",
    "shadow": "rgba(10,10,15,0.12)",
    "scrim": "rgba(255,255,255,0.82)"
  },
  "dark": {
    "cardTop": "#16161A",
    "cardBottom": "#111114",
    "highlight": "rgba(255,255,255,0.06)",
    "hairline": "rgba(255,255,255,0.07)",
    "glow": "rgba(139,92,246,0.18)",
    "shadow": "rgba(0,0,0,0.8)",
    "scrim": "rgba(24,24,28,0.82)"
  }
};

export const game = {
  "xp": {
    "reviewCard": 2,
    "newCard": 5,
    "quizCorrect": 3,
    "questionCorrect": 4,
    "grammarExerciseSet": 30,
    "mockExamFinish": 100,
    "mockExamPerCorrect": 2,
    "dailyPlanComplete": 50,
    "wordOfDay": 10,
    "comboBonus": {
      "3": 1,
      "5": 2,
      "10": 3
    }
  },
  "level": {
    "formula": "cumulativeXpForLevel(L) = 50*L*(L-1)",
    "max": 30
  },
  "dailyXpGoalDefault": 150,
  "streak": {
    "countsIfDailyXpAtLeast": 50,
    "freezePerWeek": 1,
    "freezeMaxStored": 1,
    "freezeRefill": "Pazartesi"
  },
  "combo": {
    "minToShow": 3,
    "resetsOnWrong": true,
    "penalty": "yok"
  }
} as const;
export const celebration = {
  "confetti": {
    "durationMs": 1800,
    "particles": 28,
    "colors": [
      "#A78BFA",
      "#22D3EE",
      "#F472B6",
      "#FB923C",
      "#F4F4F6"
    ],
    "fallEasing": "Easing.out(Easing.cubic)",
    "spread": "yatay ±60°"
  },
  "cardFlip": {
    "durationMs": 320,
    "easing": "Easing.inOut(Easing.cubic)"
  },
  "correctGlow": {
    "durationMs": 400,
    "fromOpacity": 0,
    "toOpacity": 0.45,
    "easing": "Easing.out(Easing.quad)"
  },
  "popSpring": {
    "damping": 12,
    "stiffness": 140,
    "mass": 1
  },
  "xpFloat": {
    "durationMs": 700,
    "riseDp": 28,
    "easing": "Easing.out(Easing.cubic)"
  },
  "ringFill": {
    "durationMs": 600,
    "easing": "Easing.out(Easing.cubic)"
  },
  "haptics": {
    "correct": "impact Light",
    "wrong": "yok (sessiz)",
    "comboMilestone": "notification Success",
    "levelUp": "notification Success",
    "dayComplete": "notification Success"
  },
  "reducedMotion": "konfeti ve yay animasyonları kapanır; sayılar ve halka anında güncellenir"
} as const;

/** Toplam XP'den seviye: cumulativeXpForLevel(L) = 50*L*(L-1). */
export const cumulativeXpForLevel = (level: number) => 50 * level * (level - 1);
export function levelForXp(xp: number) {
  let l = 1;
  while (l < game.level.max && xp >= cumulativeXpForLevel(l + 1)) l++;
  const from = cumulativeXpForLevel(l), to = cumulativeXpForLevel(l + 1);
  return { level: l, into: xp - from, needed: to - from, fraction: l >= game.level.max ? 1 : (xp - from) / (to - from) };
}
/** Kombo bonusu: art arda doğru sayısı -> o cevap için ekstra XP. */
export function comboBonus(streakCount: number) {
  const b = game.xp.comboBonus;
  return streakCount >= 10 ? b[10] : streakCount >= 5 ? b[5] : streakCount >= 3 ? b[3] : 0;
}

export const fontFamily = Platform.select({ ios: 'System', android: 'Roboto', default: 'System' }) as string;

type TypeStep = { fontSize: number; lineHeight: number; fontWeight: TextStyle['fontWeight']; letterSpacing: number };
/** numeralXL/numeralL: büyük rakamlar (geri sayım, seri, XP) — fontVariant: ['tabular-nums'] ile. caption: BÜYÜK HARF etiket. */
export const typography: Record<'display' | 'title' | 'heading' | 'body' | 'reading' | 'label' | 'caption' | 'word' | 'numeralXL' | 'numeralL', TypeStep> = {
  "display": {
    "fontSize": 34,
    "lineHeight": 40,
    "fontWeight": "600",
    "letterSpacing": -0.9
  },
  "title": {
    "fontSize": 22,
    "lineHeight": 28,
    "fontWeight": "600",
    "letterSpacing": -0.4
  },
  "heading": {
    "fontSize": 17,
    "lineHeight": 22,
    "fontWeight": "600",
    "letterSpacing": -0.2
  },
  "body": {
    "fontSize": 16,
    "lineHeight": 24,
    "fontWeight": "400",
    "letterSpacing": 0
  },
  "reading": {
    "fontSize": 18,
    "lineHeight": 30,
    "fontWeight": "400",
    "letterSpacing": 0
  },
  "label": {
    "fontSize": 13,
    "lineHeight": 18,
    "fontWeight": "500",
    "letterSpacing": 0
  },
  "caption": {
    "fontSize": 11,
    "lineHeight": 14,
    "fontWeight": "500",
    "letterSpacing": 1
  },
  "word": {
    "fontSize": 40,
    "lineHeight": 44,
    "fontWeight": "600",
    "letterSpacing": -1.5
  },
  "numeralXL": {
    "fontSize": 72,
    "lineHeight": 72,
    "fontWeight": "600",
    "letterSpacing": -3.5
  },
  "numeralL": {
    "fontSize": 34,
    "lineHeight": 38,
    "fontWeight": "600",
    "letterSpacing": -1.2
  }
};
/** Text bileşenine verilir: sistem ölçeği 1,6'ya kadar büyür, ötesi sınırlanır. */
export const maxFontSizeMultiplier = 1.6;

export const space = {
  "xs": 4,
  "sm": 8,
  "md": 12,
  "lg": 16,
  "xl": 24,
  "xxl": 32,
  "xxxl": 48
} as const;
export const gutter: Record<SizeClass, number> = {
  "compact": 16,
  "medium": 24,
  "expanded": 32
};
export const radius = {
  "sm": 10,
  "md": 14,
  "lg": 20,
  "xl": 28,
  "xxl": 32,
  "pill": 999
} as const;

const sh=(o:number,r:number,y:number,e:number):ViewStyle=>({ shadowColor:'#000', shadowOpacity:o, shadowRadius:r, shadowOffset:{width:0,height:y}, elevation:e });
/** Açık temada gölge; koyu temada gölge zayıf görünür, derinliği depth.dark (hairline + highlight) verir. */
export const elevation: Record<0 | 1 | 2 | 3, ViewStyle> = { 0: {}, 1: sh(0.05,2,1,1), 2: sh(0.10,16,8,4), 3: sh(0.18,28,16,10) };

export const motion = {
  "instant": 100,
  "fast": 160,
  "base": 240,
  "slow": 360,
  "flip": 320
} as const;

export const breakpoints = {
  "compact": 0,
  "medium": 600,
  "expanded": 840
} as const;
export const layout = {
  "readingMaxWidth": 680,
  "touchTargetMin": 48,
  "navRailWidth": 76,
  "tabBarHeight": 62,
  "listPaneWidth": 360,
  "tabBarFloatingInset": 24,
  "tabBarFloatingBottom": 16,
  "tileGap": 10,
  "tileRadius": 24
} as const;

/** Pencere genişliğinden (dp) boyut sınıfı. useWindowDimensions().width ile çağır. */
export function sizeClassFor(width: number): SizeClass {
  if (width >= breakpoints.expanded) return 'expanded';
  if (width >= breakpoints.medium) return 'medium';
  return 'compact';
}

/** Gezinme: compact → alt sekme çubuğu; medium dikey → alt çubuk, medium yatay ve expanded → yan ray. */
export function navModeFor(width: number, height: number): 'tabBar' | 'rail' {
  const sc = sizeClassFor(width);
  if (sc === 'expanded') return 'rail';
  if (sc === 'medium' && width > height) return 'rail';
  return 'tabBar';
}

export type AreaName = 'word' | 'grammar' | 'reading' | 'question' | 'game' | 'quest' | 'progress';
export type GameModeName = 'match' | 'speed' | 'hunt' | 'listen';
/** solid/gradient: ikon rozeti, halka, ilerleme, alan düğmesi. text: AA metin. soft: rozet/çip zemini. onSolid: gradyan üstü metin/ikon (AA). */
export interface FamilyColor { solid: string; gradient: [string, string]; text: string; soft: string; onSolid: string }
/** H18 canlı yön: her alanın kendi rengi. areaColors[theme].word.gradient → LinearGradient colors. */
export const areaColors: Record<ThemeName, Record<AreaName, FamilyColor>> = {
  "dark": {
    "word": {
      "solid": "#60A5FA",
      "gradient": [
        "#60A5FA",
        "#22D3EE"
      ],
      "text": "#93C5FD",
      "soft": "#0F1E3A",
      "onSolid": "#08080A"
    },
    "grammar": {
      "solid": "#A78BFA",
      "gradient": [
        "#A78BFA",
        "#F472B6"
      ],
      "text": "#C4B5FD",
      "soft": "#1F1A35",
      "onSolid": "#08080A"
    },
    "reading": {
      "solid": "#2DD4BF",
      "gradient": [
        "#2DD4BF",
        "#4ADE80"
      ],
      "text": "#5EEAD4",
      "soft": "#0D2A27",
      "onSolid": "#08080A"
    },
    "question": {
      "solid": "#FB7185",
      "gradient": [
        "#FB7185",
        "#FB923C"
      ],
      "text": "#FDA4AF",
      "soft": "#2E1419",
      "onSolid": "#08080A"
    },
    "game": {
      "solid": "#E879F9",
      "gradient": [
        "#E879F9",
        "#818CF8"
      ],
      "text": "#F0ABFC",
      "soft": "#2A1430",
      "onSolid": "#08080A"
    },
    "quest": {
      "solid": "#FCD34D",
      "gradient": [
        "#FCD34D",
        "#FB923C"
      ],
      "text": "#FCD34D",
      "soft": "#2B2410",
      "onSolid": "#08080A"
    },
    "progress": {
      "solid": "#22D3EE",
      "gradient": [
        "#22D3EE",
        "#A78BFA"
      ],
      "text": "#67E8F9",
      "soft": "#0E2A31",
      "onSolid": "#08080A"
    }
  },
  "light": {
    "word": {
      "solid": "#2563EB",
      "gradient": [
        "#2563EB",
        "#0E7490"
      ],
      "text": "#1D4ED8",
      "soft": "#E8F0FE",
      "onSolid": "#FFFFFF"
    },
    "grammar": {
      "solid": "#7C3AED",
      "gradient": [
        "#7C3AED",
        "#BE185D"
      ],
      "text": "#6D28D9",
      "soft": "#F3EEFF",
      "onSolid": "#FFFFFF"
    },
    "reading": {
      "solid": "#0F766E",
      "gradient": [
        "#0F766E",
        "#15803D"
      ],
      "text": "#0F766E",
      "soft": "#E3F8F4",
      "onSolid": "#FFFFFF"
    },
    "question": {
      "solid": "#E11D48",
      "gradient": [
        "#E11D48",
        "#C2410C"
      ],
      "text": "#BE123C",
      "soft": "#FFEDEF",
      "onSolid": "#FFFFFF"
    },
    "game": {
      "solid": "#A21CAF",
      "gradient": [
        "#A21CAF",
        "#4F46E5"
      ],
      "text": "#A21CAF",
      "soft": "#FBEAFE",
      "onSolid": "#FFFFFF"
    },
    "quest": {
      "solid": "#B45309",
      "gradient": [
        "#B45309",
        "#C2410C"
      ],
      "text": "#B45309",
      "soft": "#FEF6DC",
      "onSolid": "#FFFFFF"
    },
    "progress": {
      "solid": "#0E7490",
      "gradient": [
        "#0E7490",
        "#6D28D9"
      ],
      "text": "#0E7490",
      "soft": "#E0F6FA",
      "onSolid": "#FFFFFF"
    }
  }
};
/** Her mini oyunun rengi; areaColors ile aynı yapı. */
export const gameModeColors: Record<ThemeName, Record<GameModeName, FamilyColor>> = {
  "dark": {
    "match": {
      "solid": "#F472B6",
      "gradient": [
        "#F472B6",
        "#A78BFA"
      ],
      "text": "#F9A8D4",
      "soft": "#2E1424",
      "onSolid": "#08080A"
    },
    "speed": {
      "solid": "#FB923C",
      "gradient": [
        "#FB923C",
        "#F43F5E"
      ],
      "text": "#FDBA74",
      "soft": "#2E1A10",
      "onSolid": "#08080A"
    },
    "hunt": {
      "solid": "#A3E635",
      "gradient": [
        "#A3E635",
        "#34D399"
      ],
      "text": "#BEF264",
      "soft": "#1C2810",
      "onSolid": "#08080A"
    },
    "listen": {
      "solid": "#38BDF8",
      "gradient": [
        "#38BDF8",
        "#818CF8"
      ],
      "text": "#7DD3FC",
      "soft": "#0C2536",
      "onSolid": "#08080A"
    }
  },
  "light": {
    "match": {
      "solid": "#BE185D",
      "gradient": [
        "#BE185D",
        "#7C3AED"
      ],
      "text": "#BE185D",
      "soft": "#FDECF5",
      "onSolid": "#FFFFFF"
    },
    "speed": {
      "solid": "#C2410C",
      "gradient": [
        "#C2410C",
        "#E11D48"
      ],
      "text": "#C2410C",
      "soft": "#FFF0E5",
      "onSolid": "#FFFFFF"
    },
    "hunt": {
      "solid": "#4D7C0F",
      "gradient": [
        "#4D7C0F",
        "#047857"
      ],
      "text": "#3F6212",
      "soft": "#EEF9DD",
      "onSolid": "#FFFFFF"
    },
    "listen": {
      "solid": "#0369A1",
      "gradient": [
        "#0369A1",
        "#4F46E5"
      ],
      "text": "#0369A1",
      "soft": "#E3F3FD",
      "onSolid": "#FFFFFF"
    }
  }
};
/** Sınava giden yol ve çok renkli halkalar için sıra. */
export const roadAreas: AreaName[] = ['word', 'grammar', 'reading', 'question', 'quest', 'progress'];
/** H18 hareket ön ayarları (Reanimated). reduceMotion açıkken yalnızca opaklık (120 ms). */
export const funMotion = {
  "press": {
    "scale": 0.96,
    "spring": {
      "damping": 15,
      "stiffness": 400
    }
  },
  "pop": {
    "from": 0.6,
    "spring": {
      "damping": 10,
      "stiffness": 220
    }
  },
  "stagger": {
    "delay": 60,
    "duration": 280,
    "translateY": 12
  },
  "countUp": {
    "duration": 900,
    "easing": "out-cubic"
  },
  "screen": {
    "push": {
      "duration": 320,
      "translateX": 24
    },
    "modal": {
      "duration": 360,
      "translateY": 40
    }
  },
  "mascot": {
    "blink": {
      "duration": 120,
      "intervalMin": 3000,
      "intervalMax": 6000
    },
    "bounce": {
      "translateY": -8,
      "spring": {
        "damping": 12,
        "stiffness": 260
      }
    },
    "sway": {
      "degrees": 4,
      "period": 2400,
      "stopAfter": 10000
    }
  },
  "shake": {
    "translateX": 6,
    "cycles": 3,
    "duration": 240
  },
  "confetti": {
    "duration": 1400,
    "pieces": 40
  },
  "ringFill": {
    "duration": 800,
    "easing": "out-cubic"
  }
} as const;

/** Maskot "Yay": gövde, kol/ayak gradyanları ve kutlama yıldızları. SVG kaynakları design/mascot/svg/. */
export const mascot = {
  "name": "Yay",
  "dark": {
    "body": [
      "#60A5FA",
      "#A78BFA"
    ],
    "limb": [
      "#FB7185",
      "#FCD34D"
    ],
    "blush": "#F472B6",
    "spark": [
      "#FCD34D",
      "#22D3EE",
      "#F472B6"
    ]
  },
  "light": {
    "body": [
      "#3B82F6",
      "#8B5CF6"
    ],
    "limb": [
      "#F43F5E",
      "#F59E0B"
    ],
    "blush": "#EC4899",
    "spark": [
      "#F59E0B",
      "#06B6D4",
      "#EC4899"
    ]
  }
} as const;

export const fontScale = () => PixelRatio.getFontScale();
