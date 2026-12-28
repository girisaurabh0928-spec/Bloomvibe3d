export type LocaleCode = 'en' | 'es' | 'fr' | 'pt' | 'ar' | 'hi';

export interface LocaleConfig {
  code: LocaleCode;
  shortLabel: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
  hreflang: string;
  routePrefix: string;
}

export const SUPPORTED_LOCALES: readonly LocaleConfig[] = [
  { code: 'en', shortLabel: 'EN', nativeName: 'English', dir: 'ltr', hreflang: 'en', routePrefix: '' },
  { code: 'es', shortLabel: 'ES', nativeName: 'Español', dir: 'ltr', hreflang: 'es', routePrefix: '/es' },
  { code: 'fr', shortLabel: 'FR', nativeName: 'Français', dir: 'ltr', hreflang: 'fr', routePrefix: '/fr' },
  { code: 'pt', shortLabel: 'PT', nativeName: 'Português', dir: 'ltr', hreflang: 'pt', routePrefix: '/pt' },
  { code: 'ar', shortLabel: 'AR', nativeName: 'العربية', dir: 'rtl', hreflang: 'ar', routePrefix: '/ar' },
  { code: 'hi', shortLabel: 'HI', nativeName: 'हिन्दी', dir: 'ltr', hreflang: 'hi', routePrefix: '/hi' },
] as const;

export const LOCALE_MAP: Record<LocaleCode, LocaleConfig> = {
  en: SUPPORTED_LOCALES[0],
  es: SUPPORTED_LOCALES[1],
  fr: SUPPORTED_LOCALES[2],
  pt: SUPPORTED_LOCALES[3],
  ar: SUPPORTED_LOCALES[4],
  hi: SUPPORTED_LOCALES[5],
};

export interface FaqEntry {
  question: string;
  answer: string;
}

export interface TranslationCopy {
  tabs: {
    bouquet: string;
    heartTree: string;
    newYear2027: string;
    note: string;
  };
  moods: {
    love: string;
    birthday: string;
    sorry: string;
    'miss-you': string;
    'thank-you': string;
  };
  dock: {
    placeholder: string;
    share: string;
    copied: string;
    copyAria: string;
  };
  badge: {
    live: string;
    opens: string;
  };
  footer: {
    inquire: string;
    aboutFounder: string;
  };
  seo: {
    homeTitle: string;
    homeDescription: string;
    aboutTitle: string;
    aboutDescription: string;
  };
  faq: {
    heading: string;
    subheading: string;
    items: readonly FaqEntry[];
  };
  about: {
    heading: string;
    subheading: string;
    parentsLabel: string;
    exploreStudioCta: string;
  };
  newYear: {
    chooseWishHeading: string;
    seeCode: string;
    previewGiftBox: string;
    shareTitle: string;
    sendBackBouquet: string;
    launchFinale: string;
    sendBack2027: string;
    linkCopied: string;
    presets: readonly [string, string, string, string];
  };
  careLetter: {
    privateNotePrefix: string;
    privateNoteBrand: string;
    replay: string;
    forYouFallback: string;
    salutationPrefix: string;
    salutationYou: string;
    signOff: string;
    customizeHeading: string;
    placeholder: string;
    replayReveal: string;
    defaultMessage: string;
    presets: readonly [
      { id: 'deep-care'; label: string; message: string },
      { id: 'apology'; label: string; message: string },
      { id: 'late-night'; label: string; message: string },
    ];
  };
}

export const TRANSLATIONS: Record<LocaleCode, TranslationCopy> = {
  en: {
    tabs: {
      bouquet: 'Bouquet',
      heartTree: 'Heart Tree',
      newYear2027: '2027',
      note: 'Note',
    },
    moods: {
      love: 'rose bouquet',
      birthday: 'heart tree',
      sorry: 'midnight note',
      'miss-you': 'miss you',
      'thank-you': 'thank you',
    },
    dock: {
      placeholder: "Recipient's name...",
      share: 'Share Link',
      copied: 'Copied',
      copyAria: 'Copy personalized share link',
    },
    badge: {
      live: 'live',
      opens: 'opens',
    },
    footer: {
      inquire: 'Want a custom interactive site? Inquire ($39 / ₹2,999)',
      aboutFounder: 'About Founder',
    },
    seo: {
      homeTitle: 'BloomVibe3D — Living 3D Rose Bouquet, Heart Tree & Digital Letters',
      homeDescription:
        'Send an interactive 3D rose bouquet, blooming birthday heart tree, 2027 waterfront fireworks, or velvet care letter with ?to=Name and zero signup.',
      aboutTitle: 'About & Founder — Saurabh Giri | BloomVibe3D',
      aboutDescription:
        'Meet Saurabh Giri (born March 28, 2009), Sanskrit student at Central Sanskrit University from Raebareli, Uttar Pradesh, India, and the founder of BloomVibe3D.',
    },
    faq: {
      heading: 'Frequently asked questions',
      subheading: 'Everything you need to know about crafting and sharing living 3D moments.',
      items: [
        {
          question: 'Is BloomVibe3D free to use without signing up?',
          answer:
            'Yes. Every 3D bouquet, blooming heart tree, velvet care letter, and 2027 fireworks show is completely free with zero account creation or login required.',
        },
        {
          question: "How do I personalize a gift with someone's name (?to=Name)?",
          answer:
            'Type their name into the recipient box below any scene and tap Share Link or Copy. Your custom link adds ?to=Name so their name appears right inside the 3D keepsake.',
        },
        {
          question: 'What are the four interactive experiences included in BloomVibe3D?',
          answer:
            'You can switch instantly between the 360° studio-lit 3D Rose Bouquet, the Blooming Heart Tree for birthdays, the Waterfront 2027 Fireworks Show, and the auto-opening Velvet Midnight Care Letter.',
        },
        {
          question: 'Does it work smoothly on both mobile phones and desktop browsers?',
          answer:
            'Yes. Hardware-adaptive resolution scaling, offscreen WebGL pausing, and touch-safe scrolling keep animations fluid across iOS, Android, and desktop.',
        },
        {
          question: 'Are shared recipient names and private notes stored on a server?',
          answer:
            'No personal message data is saved to a database. Names and notes live inside your share link with built-in XSS, external link, and profanity sanitization.',
        },
      ],
    },
    about: {
      heading: 'About BloomVibe3D & Founder',
      subheading: 'Classical Sanskrit clarity meets quiet, tactile 3D engineering.',
      parentsLabel: 'Parents',
      exploreStudioCta: 'Explore Interactive 3D Studio',
    },
    newYear: {
      chooseWishHeading: 'Choose a wish',
      seeCode: 'See Code',
      previewGiftBox: 'Preview Gift Box',
      shareTitle: 'Happy New Year 2027',
      sendBackBouquet: '🌹 Send a Free 3D Bouquet Back',
      launchFinale: 'Launch Finale',
      sendBack2027: 'Send Back 2027',
      linkCopied: 'Link Copied!',
      presets: [
        "here's to 2027",
        'new energy, same favorite people',
        'wishing you a quiet, golden 2027',
        "cheers to what's next ✨",
      ],
    },
    careLetter: {
      privateNotePrefix: 'private note · for',
      privateNoteBrand: 'private note · bloomvibe',
      replay: 'Replay',
      forYouFallback: 'For You',
      salutationPrefix: 'Dear',
      salutationYou: 'you',
      signOff: '— always yours',
      customizeHeading: 'Customize Letter',
      placeholder: 'Write something honest, tender, or reassuring...',
      replayReveal: 'Replay Reveal',
      defaultMessage:
        "Just a quiet reminder that you don't have to carry the weight of the world alone. You mean more to me than words could ever hold—take a deep breath, I'm always in your corner.",
      presets: [
        {
          id: 'deep-care',
          label: 'Deep Care',
          message:
            "Just a quiet reminder that you don't have to carry the weight of the world alone. You mean more to me than words could ever hold—take a deep breath, I'm always in your corner.",
        },
        {
          id: 'apology',
          label: 'Apology / Mending',
          message:
            "I messed up, and I hate that things feel distant between us. You mean way too much to me—whenever you're ready, I'm here to listen with an open heart.",
        },
        {
          id: 'late-night',
          label: 'Late-Night Thought',
          message:
            "It's late, the room is quiet, and I couldn't stop thinking about you. I hope your mind feels softer tonight and you know how deeply you're loved.",
        },
      ],
    },
  },
  es: {
    tabs: {
      bouquet: 'Ramo',
      heartTree: 'Árbol',
      newYear2027: '2027',
      note: 'Carta',
    },
    moods: {
      love: 'ramo de rosas',
      birthday: 'árbol corazón',
      sorry: 'nota nocturna',
      'miss-you': 'te extraño',
      'thank-you': 'gracias',
    },
    dock: {
      placeholder: 'Nombre del destinatario...',
      share: 'Compartir enlace',
      copied: 'Copiado',
      copyAria: 'Copiar enlace personalizado',
    },
    badge: {
      live: 'en vivo',
      opens: 'aperturas',
    },
    footer: {
      inquire: '¿Quieres una web interactiva? Consultar ($39 / ₹2,999)',
      aboutFounder: 'Acerca de y Fundador',
    },
    seo: {
      homeTitle: 'BloomVibe3D — Ramo de Rosas 3D, Árbol de Corazón y Cartas Digitales',
      homeDescription:
        'Envía un ramo de rosas 3D interactivo, árbol de corazón de cumpleaños, fuegos artificiales 2027 o una carta digital personalizada sin registro.',
      aboutTitle: 'Acerca de y Fundador — Saurabh Giri | BloomVibe3D',
      aboutDescription:
        'Conoce a Saurabh Giri, estudiante de sánscrito en Central Sanskrit University y fundador de BloomVibe3D desde Raebareli, Uttar Pradesh, India.',
    },
    faq: {
      heading: 'Preguntas frecuentes',
      subheading: 'Todo lo que necesitas saber para crear y enviar momentos 3D vivos.',
      items: [
        {
          question: '¿BloomVibe3D es completamente gratis y sin registro?',
          answer:
            'Sí. Todos los ramos 3D, el árbol de corazones, la carta digital y los fuegos artificiales 2027 son 100 % gratuitos y no requieren crear cuenta.',
        },
        {
          question: '¿Cómo personalizo el regalo con el nombre de alguien (?to=Name)?',
          answer:
            'Escribe su nombre en el campo debajo de la escena y pulsa Compartir enlace o Copiar. El enlace incluirá ?to=Name automáticamente.',
        },
        {
          question: '¿Qué experiencias interactivas incluye BloomVibe3D?',
          answer:
            'Incluye el Ramo de Rosas 3D giratorio de 360°, el Árbol de Corazones para cumpleaños, el espectáculo 2027 y la Carta Nocturna con sello dorado.',
        },
        {
          question: '¿Funciona fluido en teléfonos móviles y computadoras?',
          answer:
            'Sí. La resolución adaptativa por hardware y la pausa inteligente de escenas garantizan 60 FPS en iPhone, Android y escritorio.',
        },
        {
          question: '¿Se guardan mis notas o nombres en algún servidor?',
          answer:
            'No almacenamos mensajes personales en bases de datos. Todo viaja de forma segura y sanitizada dentro de tu enlace compartido.',
        },
      ],
    },
    about: {
      heading: 'Sobre BloomVibe3D y su Fundador',
      subheading: 'Sabiduría clásica sánscrita y diseño web 3D contemporáneo.',
      parentsLabel: 'Padres',
      exploreStudioCta: 'Explorar estudio 3D interactivo',
    },
    newYear: {
      chooseWishHeading: 'Elige un deseo',
      seeCode: 'Ver Código',
      previewGiftBox: 'Vista Previa',
      shareTitle: 'Feliz Año Nuevo 2027',
      sendBackBouquet: '🌹 Enviar un Ramo 3D Gratis',
      launchFinale: 'Gran Final',
      sendBack2027: 'Devolver 2027',
      linkCopied: '¡Enlace copiado!',
      presets: [
        'brindemos por el 2027',
        'nueva energía, las mismas personas favoritas',
        'te deseo un 2027 sereno y dorado',
        'por todo lo hermoso que viene ✨',
      ],
    },
    careLetter: {
      privateNotePrefix: 'nota privada · para',
      privateNoteBrand: 'nota privada · bloomvibe',
      replay: 'Repetir',
      forYouFallback: 'Para Ti',
      salutationPrefix: 'Querida',
      salutationYou: 'ti',
      signOff: '— siempre contigo',
      customizeHeading: 'Personalizar Carta',
      placeholder: 'Escribe algo sincero, tierno o reconfortante...',
      replayReveal: 'Repetir Apertura',
      defaultMessage:
        'Solo un pequeño recordatorio de que no tienes que cargar con todo a solas. Significas más para mí de lo que dicen las palabras—respira hondo, siempre estoy de tu lado.',
      presets: [
        {
          id: 'deep-care',
          label: 'Cariño Profundo',
          message:
            'Solo un pequeño recordatorio de que no tienes que cargar con todo a solas. Significas más para mí de lo que dicen las palabras—respira hondo, siempre estoy de tu lado.',
        },
        {
          id: 'apology',
          label: 'Disculpa / Reconciliación',
          message:
            'Me equivoqué y detesto sentir distancia entre nosotros. Valoro muchísimo lo nuestro; cuando estés listo, aquí estoy para escucharte con el corazón abierto.',
        },
        {
          id: 'late-night',
          label: 'Pensamiento Nocturno',
          message:
            'Es tarde, todo está en silencio y no dejo de pensar en ti. Deseo que esta noche tu mente descanse en paz y sepas cuánto te quiero.',
        },
      ],
    },
  },
  fr: {
    tabs: {
      bouquet: 'Bouquet',
      heartTree: 'Arbre Cœur',
      newYear2027: '2027',
      note: 'Lettre',
    },
    moods: {
      love: 'bouquet de roses',
      birthday: 'arbre cœur',
      sorry: 'note de minuit',
      'miss-you': 'tu me manques',
      'thank-you': 'merci',
    },
    dock: {
      placeholder: 'Prénom du destinataire...',
      share: 'Partager le lien',
      copied: 'Copié',
      copyAria: 'Copier le lien personnalisé',
    },
    badge: {
      live: 'en ligne',
      opens: 'ouvertures',
    },
    footer: {
      inquire: 'Un site interactif sur mesure ? Demander ($39 / ₹2,999)',
      aboutFounder: 'À propos & Fondateur',
    },
    seo: {
      homeTitle: 'BloomVibe3D — Bouquet de Roses 3D, Arbre Cœur et Lettres Digitales',
      homeDescription:
        'Offrez un bouquet de roses 3D interactif, un arbre cœur d’anniversaire, un feu d’artifice 2027 ou une lettre digitale personnalisée sans inscription.',
      aboutTitle: 'À propos & Fondateur — Saurabh Giri | BloomVibe3D',
      aboutDescription:
        'Découvrez Saurabh Giri, étudiant en sanskrit à Central Sanskrit University et fondateur de BloomVibe3D à Raebareli, Uttar Pradesh, Inde.',
    },
    faq: {
      heading: 'Questions fréquentes',
      subheading: 'L’essentiel pour personnaliser et partager vos attentions 3D.',
      items: [
        {
          question: 'BloomVibe3D est-il entièrement gratuit sans création de compte ?',
          answer:
            'Oui. Chaque bouquet 3D, arbre cœur, lettre de minuit et spectacle 2027 est 100 % gratuit, sans aucune inscription.',
        },
        {
          question: 'Comment personnaliser un cadeau avec un prénom (?to=Name) ?',
          answer:
            'Saisissez le prénom dans le champ sous la scène puis cliquez sur Partager le lien. Le paramètre ?to=Name est ajouté automatiquement.',
        },
        {
          question: 'Quelles sont les quatre expériences 3D disponibles ?',
          answer:
            'Vous profitez du Bouquet de Roses 3D à 360°, de l’Arbre Cœur d’anniversaire, du Feu d’artifice 2027 et de la Lettre au sceau doré.',
        },
        {
          question: 'L’expérience est-elle fluide sur mobile et ordinateur ?',
          answer:
            'Oui. La mise à l’échelle adaptative et la mise en veille des onglets inactifs assurent une fluidité constante sur iOS, Android et desktop.',
        },
        {
          question: 'Mes messages personnalisés sont-ils enregistrés sur un serveur ?',
          answer:
            'Non. Les prénoms et mots doux restent uniquement dans le lien partagé avec filtrage automatique contre les liens et scripts indésirables.',
        },
      ],
    },
    about: {
      heading: 'À propos de BloomVibe3D & du Fondateur',
      subheading: 'Allier la clarté du sanskrit classique au web 3D interactif.',
      parentsLabel: 'Parents',
      exploreStudioCta: 'Découvrir le studio 3D interactif',
    },
    newYear: {
      chooseWishHeading: 'Choisissez un vœu',
      seeCode: 'Voir le Code',
      previewGiftBox: 'Aperçu Cadeau',
      shareTitle: 'Bonne Année 2027',
      sendBackBouquet: '🌹 Offrir un Bouquet 3D',
      launchFinale: 'Lancer le Final',
      sendBack2027: 'Renvoyer 2027',
      linkCopied: 'Lien copié !',
      presets: [
        'à une merveilleuse année 2027',
        'nouvelle énergie, mêmes personnes chères',
        'je te souhaite un 2027 doux et doré',
        'à tout ce qui nous attend ✨',
      ],
    },
    careLetter: {
      privateNotePrefix: 'mot privé · pour',
      privateNoteBrand: 'mot privé · bloomvibe',
      replay: 'Rejouer',
      forYouFallback: 'Pour Toi',
      salutationPrefix: 'Chère',
      salutationYou: 'toi',
      signOff: '— toujours à toi',
      customizeHeading: 'Personnaliser la Lettre',
      placeholder: 'Écrivez un mot sincère, tendre ou apaisant...',
      replayReveal: 'Rejouer l’Ouverture',
      defaultMessage:
        'Juste un doux rappel que tu n’as pas à tout porter seul(e). Tu comptes plus que les mots ne peuvent le dire—respire doucement, je reste toujours à tes côtés.',
      presets: [
        {
          id: 'deep-care',
          label: 'Tendresse',
          message:
            'Juste un doux rappel que tu n’as pas à tout porter seul(e). Tu comptes plus que les mots ne peuvent le dire—respire doucement, je reste toujours à tes côtés.',
        },
        {
          id: 'apology',
          label: 'Pardon / Apaisement',
          message:
            'J’ai fait une erreur et cette distance me pèse. Tu comptes infiniment pour moi—quand tu seras prêt(e), je suis là pour t’écouter à cœur ouvert.',
        },
        {
          id: 'late-night',
          label: 'Pensée de Minuit',
          message:
            'Il est tard, la nuit est calme et je n’arrête pas de penser à toi. J’espère que ton cœur est léger ce soir et que tu sais combien je t’aime.',
        },
      ],
    },
  },
  pt: {
    tabs: {
      bouquet: 'Buquê',
      heartTree: 'Árvore',
      newYear2027: '2027',
      note: 'Carta',
    },
    moods: {
      love: 'buquê de rosas',
      birthday: 'árvore coração',
      sorry: 'nota da meia-noite',
      'miss-you': 'saudades',
      'thank-you': 'obrigado',
    },
    dock: {
      placeholder: 'Nome do destinatário...',
      share: 'Compartilhar link',
      copied: 'Copiado',
      copyAria: 'Copiar link personalizado',
    },
    badge: {
      live: 'ao vivo',
      opens: 'aberturas',
    },
    footer: {
      inquire: 'Quer um site interativo personalizado? Consultar ($39 / ₹2,999)',
      aboutFounder: 'Sobre e Fundador',
    },
    seo: {
      homeTitle: 'BloomVibe3D — Buquê de Rosas 3D, Árvore de Coração e Cartas Digitais',
      homeDescription:
        'Envie um buquê de rosas 3D interativo, árvore de coração de aniversário, fogos 2027 ou carta digital personalizada sem cadastro.',
      aboutTitle: 'Sobre e Fundador — Saurabh Giri | BloomVibe3D',
      aboutDescription:
        'Conheça Saurabh Giri, estudante de sânscrito na Central Sanskrit University e fundador do BloomVibe3D em Raebareli, Uttar Pradesh, Índia.',
    },
    faq: {
      heading: 'Perguntas frequentes',
      subheading: 'Tudo sobre como criar e enviar presentes 3D personalizados.',
      items: [
        {
          question: 'O BloomVibe3D é gratuito e dispensa cadastro?',
          answer:
            'Sim. Todos os buquês 3D, a árvore de coração, a carta digital e os fogos de 2027 são gratuitos e funcionam sem login.',
        },
        {
          question: 'Como personalizo o presente com o nome da pessoa (?to=Name)?',
          answer:
            'Digite o nome no campo abaixo da cena e toque em Compartilhar link ou Copiar. O parâmetro ?to=Name é adicionado automaticamente.',
        },
        {
          question: 'Quais são as 4 experiências interativas incluídas?',
          answer:
            'O site traz o Buquê de Rosas 3D 360°, a Árvore de Coração de aniversário, o Show de Fogos 2027 e a Carta de Veludo com abertura automática.',
        },
        {
          question: 'Funciona bem no celular e no computador?',
          answer:
            'Sim. O controle adaptativo de DPI e pausa automática de abas inativas mantém a experiência leve e fluida em iOS, Android e desktop.',
        },
        {
          question: 'Meus recados e nomes ficam salvos em algum banco de dados?',
          answer:
            'Não. Todo o conteúdo fica apenas na URL compartilhada com proteção automática contra XSS, links suspeitos e palavras impróprias.',
        },
      ],
    },
    about: {
      heading: 'Sobre o BloomVibe3D e Fundador',
      subheading: 'Unindo a sabedoria clássica do sânscrito ao design web 3D.',
      parentsLabel: 'Pais',
      exploreStudioCta: 'Explorar estúdio 3D interativo',
    },
    newYear: {
      chooseWishHeading: 'Escolha um desejo',
      seeCode: 'Ver Código',
      previewGiftBox: 'Prévia do Presente',
      shareTitle: 'Feliz Ano Novo 2027',
      sendBackBouquet: '🌹 Enviar Buquê 3D Grátis',
      launchFinale: 'Lançar Final',
      sendBack2027: 'Enviar 2027',
      linkCopied: 'Link copiado!',
      presets: [
        'um brinde a 2027',
        'nova energia, as mesmas pessoas favoritas',
        'desejo a você um 2027 tranquilo e dourado',
        'viva ao que vem pela frente ✨',
      ],
    },
    careLetter: {
      privateNotePrefix: 'nota privada · para',
      privateNoteBrand: 'nota privada · bloomvibe',
      replay: 'Repetir',
      forYouFallback: 'Para Você',
      salutationPrefix: 'Querida',
      salutationYou: 'você',
      signOff: '— sempre seu',
      customizeHeading: 'Personalizar Carta',
      placeholder: 'Escreva algo sincero, carinhoso ou acolhedor...',
      replayReveal: 'Rever Abertura',
      defaultMessage:
        'Apenas um lembrete tranquilo de que você não precisa carregar o mundo sozinho. Você significa muito mais do que palavras dizem—respire fundo, estou sempre ao seu lado.',
      presets: [
        {
          id: 'deep-care',
          label: 'Carinho Profundo',
          message:
            'Apenas um lembrete tranquilo de que você não precisa carregar o mundo sozinho. Você significa muito mais do que palavras dizem—respire fundo, estou sempre ao seu lado.',
        },
        {
          id: 'apology',
          label: 'Desculpa / Reconciliar',
          message:
            'Eu errei e não gosto de sentir distância entre nós. Você é essencial para mim—quando quiser conversar, estarei aqui de coração aberto.',
        },
        {
          id: 'late-night',
          label: 'Pensamento Noturno',
          message:
            'Já é tarde, tudo está em silêncio e não parei de pensar em você. Que sua noite seja serena e você sinta o quanto é amado(a).',
        },
      ],
    },
  },
  ar: {
    tabs: {
      bouquet: 'باقة',
      heartTree: 'شجرة القلب',
      newYear2027: '2027',
      note: 'رسالة',
    },
    moods: {
      love: 'باقة ورد',
      birthday: 'شجرة القلب',
      sorry: 'رسالة منتصف الليل',
      'miss-you': 'أشتاق إليك',
      'thank-you': 'شكراً لك',
    },
    dock: {
      placeholder: 'اسم المستلم...',
      share: 'مشاركة الرابط',
      copied: 'تم النسخ',
      copyAria: 'نسخ الرابط المخصص',
    },
    badge: {
      live: 'مباشر',
      opens: 'مشاهدة',
    },
    footer: {
      inquire: 'هل تريد موقعاً تفاعلياً مخصصاً؟ تواصل معنا ($39 / ₹2,999)',
      aboutFounder: 'عن المنصة والمؤسس',
    },
    seo: {
      homeTitle: 'BloomVibe3D — باقة ورد ثلاثية الأبعاد وشجرة القلب ورسائل رقمية',
      homeDescription:
        'أرسل باقة ورد ثلاثية الأبعاد تفاعلية أو شجرة قلب لعيد الميلاد أو ألعاباً نارية 2027 أو رسالة رقمية فاخرة مخصصة مجاناً وبدون تسجيل.',
      aboutTitle: 'عن المنصة والمؤسس — Saurabh Giri | BloomVibe3D',
      aboutDescription:
        'تعرّف على Saurabh Giri، طالب اللغة السنسكريتية في Central Sanskrit University ومؤسس BloomVibe3D من رايباريلي، أوتار براديش، الهند.',
    },
    faq: {
      heading: 'الأسئلة الشائعة',
      subheading: 'كل ما تحتاج معرفته حول إنشاء ومشاركة الهدايا ثلاثية الأبعاد.',
      items: [
        {
          question: 'هل استخدام BloomVibe3D مجاني تماماً وبدون تسجيل حساب؟',
          answer:
            'نعم. جميع الباقات ثلاثية الأبعاد وشجرة القلب والرسالة المخملية وعرض 2027 مجانية بالكامل ولا تتطلب أي تسجيل دخول.',
        },
        {
          question: 'كيف أخصص الهدية باسم الشخص (?to=Name)؟',
          answer:
            'اكتب الاسم في خانة المستلم أسفل المشهد ثم اضغط مشاركة الرابط أو نسخ، وسيتم إضافة ?to=Name تلقائياً في الرابط.',
        },
        {
          question: 'ما هي التجارب التفاعلية الأربع المتوفرة في الموقع؟',
          answer:
            'يضم الموقع باقة الورد ثلاثية الأبعاد 360°، وشجرة القلب لأعياد الميلاد، وألعاب 2027 النارية، ورسالة العناية المخملية ذات الفتح التلقائي.',
        },
        {
          question: 'هل يعمل الموقع بسلاسة على الهواتف الذكية والكمبيوتر؟',
          answer:
            'نعم، بفضل الضبط التكيفي للدقة وإيقاف مشاهد التبويبات غير النشطة، يعمل الموقع بسلاسة 60 إطاراً في الثانية على iOS وAndroid والكمبيوتر.',
        },
        {
          question: 'هل يتم تخزين الأسماء أو الرسائل الخاصة على خادم خارجي؟',
          answer:
            'لا يتم حفظ أي رسالة شخصية في قاعدة بيانات. تبقى البيانات داخل الرابط المرسل مع حماية تلقائية من الروابط الضارة والمحتوى غير اللائق.',
        },
      ],
    },
    about: {
      heading: 'عن BloomVibe3D والمؤسس',
      subheading: 'جسر يجمع بين حكمة السنسكريتية الكلاسيكية وتصميم الويب ثلاثي الأبعاد.',
      parentsLabel: 'الوالدان',
      exploreStudioCta: 'استكشف الاستوديو التفاعلي ثلاثي الأبعاد',
    },
    newYear: {
      chooseWishHeading: 'اختر أمنية',
      seeCode: 'عرض الكود',
      previewGiftBox: 'معاينة الهدية',
      shareTitle: 'عام سعيد 2027',
      sendBackBouquet: '🌹 أرسل باقة ثلاثية الأبعاد مجاناً',
      launchFinale: 'إطلاق الختام',
      sendBack2027: 'أرسل تهنئة 2027',
      linkCopied: 'تم نسخ الرابط!',
      presets: [
        'نحتفل بعام 2027 الجميل',
        'طاقة جديدة مع أحب الناس إلى قلوبنا',
        'أتمنى لك عام 2027 هادئاً ومذهّباً',
        'نحو كل ما هو أجمل قادم ✨',
      ],
    },
    careLetter: {
      privateNotePrefix: 'رسالة خاصة · إلى',
      privateNoteBrand: 'رسالة خاصة · bloomvibe',
      replay: 'إعادة',
      forYouFallback: 'إليك',
      salutationPrefix: 'عزيزي',
      salutationYou: 'أنت',
      signOff: '— لك دائماً',
      customizeHeading: 'تخصيص الرسالة',
      placeholder: 'اكتب شيئاً صادقاً ولطيفاً ومطمئناً...',
      replayReveal: 'إعادة فتح الرسالة',
      defaultMessage:
        'مجرد تذكير هادئ بأنك لست مضطراً لحمل ثقل العالم وحدك. أنت تعني لي أكثر مما تتسع له الكلمات—خذ نفساً عميقاً، فأنا دائماً بجانبك.',
      presets: [
        {
          id: 'deep-care',
          label: 'اهتمام صادق',
          message:
            'مجرد تذكير هادئ بأنك لست مضطراً لحمل ثقل العالم وحدك. أنت تعني لي أكثر مما تتسع له الكلمات—خذ نفساً عميقاً، فأنا دائماً بجانبك.',
        },
        {
          id: 'apology',
          label: 'اعتذار وتقارب',
          message:
            'لقد أخطأت ولا أحب أن يسود البعد بيننا. مكانتك في قلبي أكبر من أي خلاف—متى ما كنت مستعداً، أنا هنا لأسمعك بقلب مفتوح.',
        },
        {
          id: 'late-night',
          label: 'همسة منتصف الليل',
          message:
            'الوقت متأخر والهدوء يملأ المكان ولم أتوقف عن التفكير فيك. أتمنى لقلبك السكينة هذه الليلة وأن تشعر بعمق محبتي.',
        },
      ],
    },
  },
  hi: {
    tabs: {
      bouquet: 'बुके',
      heartTree: 'हार्ट ट्री',
      newYear2027: '2027',
      note: 'पत्र',
    },
    moods: {
      love: 'रोज़ बुके',
      birthday: 'हार्ट ट्री',
      sorry: 'मिडनाइट नोट',
      'miss-you': 'मिस यू',
      'thank-you': 'धन्यवाद',
    },
    dock: {
      placeholder: 'प्राप्तकर्ता का नाम...',
      share: 'लिंक शेयर करें',
      copied: 'कॉपी हो गया',
      copyAria: 'पर्सनलाइज़्ड लिंक कॉपी करें',
    },
    badge: {
      live: 'लाइव',
      opens: 'ओपन',
    },
    footer: {
      inquire: 'कस्टम इंटरैक्टिव साइट बनवानी है? संपर्क करें ($39 / ₹2,999)',
      aboutFounder: 'परिचय और संस्थापक',
    },
    seo: {
      homeTitle: 'BloomVibe3D — 3D रोज़ बुके, हार्ट ट्री और डिजिटल लेटर भेजें',
      homeDescription:
        'बिना साइन-अप के इंटरैक्टिव 3D गुलाब का बुके, बर्थडे हार्ट ट्री, 2027 आतिशबाज़ी और कस्टम नाम (?to=Name) वाला डिजिटल केयर लेटर एक टैप में भेजें।',
      aboutTitle: 'परिचय और संस्थापक — सौरभ गिरी (Saurabh Giri) | BloomVibe3D',
      aboutDescription:
        'सेंट्रल संस्कृत यूनिवर्सिटी के संस्कृत छात्र और रायबरेली, उत्तर प्रदेश निवासी BloomVibe3D के संस्थापक सौरभ गिरी के बारे में जानें।',
    },
    faq: {
      heading: 'अक्सर पूछे जाने वाले प्रश्न',
      subheading: '3D बुके और डिजिटल पत्र बनाने व साझा करने से जुड़ी ज़रूरी जानकारी।',
      items: [
        {
          question: 'क्या BloomVibe3D पूरी तरह मुफ्त है और इसमें साइन-अप की ज़रूरत नहीं है?',
          answer:
            'हाँ। हर 3D बुके, ब्लूमिंग हार्ट ट्री, मिडनाइट केयर लेटर और 2027 आतिशबाज़ी शो पूरी तरह मुफ्त है और इसके लिए कोई लॉगिन नहीं चाहिए।',
        },
        {
          question: 'किसी के नाम (?to=Name) के साथ बुके को कैसे पर्सनलाइज़ करें?',
          answer:
            'सीन के नीचे बने नाम बॉक्स में प्राप्तकर्ता का नाम लिखें और शेयर लिंक या कॉपी दबाएँ। लिंक में ?to=Name अपने आप जुड़ जाता है।',
        },
        {
          question: 'BloomVibe3D में कौन-से 4 इंटरैक्टिव अनुभव शामिल हैं?',
          answer:
            'इसमें 360° 3D रोज़ बुके, जन्मदिन के लिए ब्लूमिंग हार्ट ट्री, 2027 वॉटरफ्रंट आतिशबाज़ी और अपने आप खुलने वाला वेलवेट केयर लेटर शामिल हैं।',
        },
        {
          question: 'क्या यह मोबाइल और डेस्कटॉप दोनों पर स्मूथ चलता है?',
          answer:
            'हाँ। हार्डवेयर-अनुकूल रेज़ोल्यूशन और स्मार्ट वेबजीएल पॉज़ के कारण यह iPhone, Android और कंप्यूटर पर बिना रुकावट चलता है।',
        },
        {
          question: 'क्या मेरे द्वारा लिखे गए नाम या संदेश किसी सर्वर पर सेव होते हैं?',
          answer:
            'नहीं। कोई भी निजी संदेश डेटाबेस में सेव नहीं होता—सब कुछ सुरक्षित और फ़िल्टर्ड रूप में सिर्फ़ आपके शेयर किए गए लिंक में रहता है।',
        },
      ],
    },
    about: {
      heading: 'BloomVibe3D और संस्थापक परिचय',
      subheading: 'शास्त्रीय संस्कृत ज्ञान और आधुनिक 3D वेब इंजीनियरिंग का संगम।',
      parentsLabel: 'माता-पिता',
      exploreStudioCta: 'इंटरैक्टिव 3D स्टूडियो देखें',
    },
    newYear: {
      chooseWishHeading: 'एक शुभकामना चुनें',
      seeCode: 'कोड देखें',
      previewGiftBox: 'गिफ़्ट बॉक्स प्रीव्यू',
      shareTitle: 'नव वर्ष 2027 की शुभकामनाएँ',
      sendBackBouquet: '🌹 मुफ्त 3D बुके वापस भेजें',
      launchFinale: 'ग्रैंड फ़िनाले चलाएँ',
      sendBack2027: '2027 भेजें',
      linkCopied: 'लिंक कॉपी हो गया!',
      presets: [
        'नए साल 2027 की हार्दिक शुभकामनाएँ',
        'नई ऊर्जा, वही अपने ख़ास लोग',
        'आपको शांत और सुनहरे 2027 की शुभकामना',
        'आने वाले सुंदर कल के नाम ✨',
      ],
    },
    careLetter: {
      privateNotePrefix: 'निजी पत्र · के लिए',
      privateNoteBrand: 'निजी पत्र · bloomvibe',
      replay: 'दोबारा देखें',
      forYouFallback: 'आपके लिए',
      salutationPrefix: 'प्रिय',
      salutationYou: 'आप',
      signOff: '— सदैव आपका',
      customizeHeading: 'पत्र कस्टमाइज़ करें',
      placeholder: 'कोई सच्ची, स्नेहपूर्ण या सुकून देने वाली बात लिखें...',
      replayReveal: 'दोबारा खोलें',
      defaultMessage:
        'बस एक शांत-सी याद दिलाने के लिए कि आपको दुनिया का सारा बोझ अकेले नहीं उठाना है। आप मेरे लिए शब्दों से कहीं बढ़कर हैं—गहरी साँस लें, मैं हमेशा आपके साथ हूँ।',
      presets: [
        {
          id: 'deep-care',
          label: 'गहरा स्नेह',
          message:
            'बस एक शांत-सी याद दिलाने के लिए कि आपको दुनिया का सारा बोझ अकेले नहीं उठाना है। आप मेरे लिए शब्दों से कहीं बढ़कर हैं—गहरी साँस लें, मैं हमेशा आपके साथ हूँ।',
        },
        {
          id: 'apology',
          label: 'माफ़ी / सुलह',
          message:
            'मुझसे गलती हुई और हमारे बीच की यह दूरी मुझे अच्छी नहीं लगती। आप मेरे लिए बहुत अनमोल हैं—जब भी मन हो, मैं खुले दिल से आपकी बात सुनने के लिए तैयार हूँ।',
        },
        {
          id: 'late-night',
          label: 'रात का ख़याल',
          message:
            'रात काफ़ी हो गई है, चारों ओर शांति है और मुझे आपकी बहुत याद आ रही थी। आशा है आज आपका मन हल्का होगा और आप जानेंगे कि आपसे कितना प्यार है।',
        },
      ],
    },
  },
};

export const FOUNDER_PROFILE = {
  name: 'Saurabh Giri',
  monogram: 'SG',
  birthDateIso: '2009-03-28',
  badge:
    '17 (Born March 28, 2009) · Brahmin · Sanskrit Student (Central Sanskrit University) & Founder, BloomVibe3D',
  parents: 'Son of Mrs. Rajkumari Giri & Mr. Ramesh Giri',
  location: 'Aadhar Tiwari ka Purva, Sudamapur, Raebareli, Uttar Pradesh, India',
  university: 'Central Sanskrit University',
  bio:
    'Saurabh Giri (born March 28, 2009), son of Mrs. Rajkumari Giri and Mr. Ramesh Giri from a Brahmin family, is a Sanskrit student at Central Sanskrit University (CSU) and the independent web developer & founder behind BloomVibe3D. Hailing from Aadhar Tiwari ka Purva, Sudamapur in Raebareli, Uttar Pradesh, India, Saurabh bridges classical Sanskrit wisdom with modern interactive 3D web design—creating BloomVibe3D so anyone worldwide can send living 3D bouquets, blooming heart trees, and heartfelt care letters in one tap, completely free.',
} as const;

const LOCALE_PREFIX_REGEX = /^\/(es|fr|pt|ar|hi)(?=\/|$)/i;
const SEARCH_CRAWLER_REGEX =
  /googlebot|adsbot-google|mediapartners-google|bingbot|slurp|duckduckbot|baiduspider|yandexbot|yandeximages|applebot|facebot|ia_archiver|twitterbot|linkedinbot|pinterestbot|semrushbot|ahrefsbot|crawler|spider/i;

export function detectLocaleFromPathname(pathname: string): LocaleCode {
  const match = pathname.trim().match(LOCALE_PREFIX_REGEX);
  if (!match) return 'en';
  const candidate = match[1].toLowerCase() as LocaleCode;
  return candidate in LOCALE_MAP ? candidate : 'en';
}

export function parseBrowserLanguageTag(tag: string | undefined | null): LocaleCode | null {
  if (!tag || typeof tag !== 'string') return null;
  const normalized = tag.trim().toLowerCase();
  if (!normalized) return null;
  const base = normalized.split(/[-_]/)[0];
  if (
    base === 'en' ||
    base === 'es' ||
    base === 'fr' ||
    base === 'pt' ||
    base === 'ar' ||
    base === 'hi'
  ) {
    return base;
  }
  return null;
}

export interface BrowserLocaleOptions {
  pathname?: string;
  languages?: readonly string[];
  language?: string;
  userAgent?: string;
}

/**
 * Safely auto-detects the visitor's preferred browser language without forcing
 * any URL redirects. Explicit /es, /fr, /pt, /ar, /hi routes take precedence so
 * crawlers and shared localized links always preserve exact route languages.
 * Search engine crawlers on non-prefixed paths cleanly receive 'en'.
 */
export function detectBrowserLocale(options: BrowserLocaleOptions = {}): LocaleCode {
  const pathname =
    options.pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
  const explicitPathLocale = detectLocaleFromPathname(pathname);
  if (explicitPathLocale !== 'en') {
    return explicitPathLocale;
  }

  const ua = options.userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  if (SEARCH_CRAWLER_REGEX.test(ua)) {
    return 'en';
  }

  const preferredTag =
    options.languages?.[0] ??
    options.language ??
    (typeof navigator !== 'undefined'
      ? navigator.languages?.[0] || navigator.language
      : '');
  return parseBrowserLanguageTag(preferredTag) ?? 'en';
}

export function stripLocalePrefix(pathname: string): string {
  const cleaned = pathname.replace(LOCALE_PREFIX_REGEX, '').replace(/\/+$/, '');
  return cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
}

export const ABOUT_ROUTE = '/about';

export function isAboutRoute(pathname: string): boolean {
  return stripLocalePrefix(pathname).toLowerCase() === ABOUT_ROUTE;
}

export function buildLocalizedPath(routePath: string, locale: LocaleCode): string {
  const baseRoute = stripLocalePrefix(routePath) || '/';
  const normalizedBase = baseRoute === '' ? '/' : baseRoute;
  if (locale === 'en') {
    return normalizedBase;
  }
  return normalizedBase === '/' ? `/${locale}` : `/${locale}${normalizedBase}`;
}
