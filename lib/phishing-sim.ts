export type PhishingChannel = 'sms' | 'email' | 'chat'

export interface PhishingMessage {
  id: string
  channel: PhishingChannel
  senderName: string
  senderAddress: string
  subject?: string
  body: string
  link?: string
  attachment?: string
  isPhishing: boolean
  clues: string[]
  explanation: string
  lesson: string
}

export const PHISHING_CHANNEL_LABELS: Record<PhishingChannel, string> = {
  sms: 'رسالة نصية SMS',
  email: 'بريد إلكتروني',
  chat: 'محادثة',
}

export const PHISHING_ROUND_SIZE = 10
const PHISHING_PER_CLASS = PHISHING_ROUND_SIZE / 2

/**
 * Curated training messages. Every brand, number and domain here is fictional.
 * Each round draws 5 phishing + 5 legitimate messages so the learner cannot
 * simply guess the same answer for all ten.
 */
export const PHISHING_MESSAGES: PhishingMessage[] = [
  {
    id: 'p-bank',
    channel: 'sms',
    senderName: 'مصرف الواحة',
    senderAddress: '+966 55 014 8821',
    body: 'عميلنا العزيز، تم إيقاف بطاقتك مؤقتًا لعدم تحديث البيانات. حدّث بياناتك خلال 24 ساعة وإلا سيُغلق الحساب نهائيًا.',
    link: 'alwaha-verify.top/update',
    isPhishing: true,
    clues: [
      'تهديد بإغلاق الحساب لخلق الاستعجال',
      'رابط على نطاق غريب (alwaha-verify.top) لا يتبع المصرف',
      'طلب تحديث البيانات عبر رابط في رسالة',
      'اسم المُرسِل يمكن انتحاله بسهولة',
    ],
    explanation:
      'المصارف لا تطلب تحديث بياناتك أو بيانات بطاقتك عبر رابط في رسالة، والنطاق alwaha-verify.top ليس نطاق مصرف الواحة. التهديد بإغلاق الحساب وضغط الوقت علامتان واضحتان على التصيد.',
    lesson: 'لا تضغط الرابط. افتح تطبيق المصرف الرسمي أو اتصل بالرقم المكتوب على بطاقتك.',
  },
  {
    id: 'p-shipping',
    channel: 'email',
    senderName: 'شحن إكسبرس',
    senderAddress: 'no-reply@shhn-express-pay.com',
    subject: 'طلبك رقم 88421 متوقف — مطلوب 4.50 ريال',
    body: 'مرحبًا، لم نتمكن من تسليم طردك بسبب رسوم غير مدفوعة بقيمة 4.50 ريال فقط. ادفع خلال 12 ساعة لاستكمال التسليم، وإلا سيعاد الطرد إلى المستودع.',
    link: 'shhn-pay.top/fee',
    isPhishing: true,
    clues: [
      'مبلغ صغير جدًا لدفعك على الدفع بسرعة دون تفكير',
      'مهلة قصيرة (12 ساعة) للاستعجال',
      'نطاق المُرسِل shhn-express-pay.com ليس النطاق الرسمي للشركة',
      'طلب دفع عبر رابط في الرسالة',
    ],
    explanation:
      'شركات الشحن الرسمية لا تطلب رسومًا عبر روابط في البريد. نطاق المُرسِل ونطاق الرابط لا يطابقان اسم الشركة، والمبلغ الصغير مع المهلة القصيرة حيلة لدفعك للضغط دون تحقق.',
    lesson: 'تتبّع طردك من التطبيق الرسمي لشركة الشحن، ولا تدفع من روابط الرسائل.',
  },
  {
    id: 'p-otp',
    channel: 'chat',
    senderName: 'دعم تواصل',
    senderAddress: '+966 53 771 2094',
    body: 'مرحبًا! لاحظنا بلاغات على حسابك وسيُحذف خلال 24 ساعة. للاحتفاظ به أرسل لنا رمز التحقق المكوّن من 6 أرقام الذي وصلك الآن.',
    isPhishing: true,
    clues: [
      'طلب رمز التحقق (OTP): لا يطلبه أي دعم رسمي أبدًا',
      'تهديد بحذف الحساب خلال 24 ساعة',
      'المُرسِل رقم شخصي وليس حساب الدعم داخل التطبيق',
      'محادثة خاصة تطلب إجراءً عاجلًا',
    ],
    explanation:
      'رمز التحقق هو مفتاح الدخول إلى حسابك. فريق الدعم الحقيقي لا يطلب رمز التحقق إطلاقًا، والمهلة القصيرة مع التهديد بالحذف أسلوب هندسة اجتماعية شائع.',
    lesson: 'رمز التحقق مثل مفتاح بيتك: لا ترسله لأي شخص، حتى لو ادّعى أنه فريق الدعم.',
  },
  {
    id: 'p-prize',
    channel: 'email',
    senderName: 'جوائز الخليج',
    senderAddress: 'winner@prize-gulf.net',
    subject: 'مبروك! فزت بهاتف جديد في سحب المشتركين',
    body: 'عزيزي المشترك، تم اختيارك عشوائيًا للفوز بهاتف جديد لأنك مستخدم نشط. أكمل بياناتك خلال ساعة وادفع رسوم التوصيل (29 ريالًا) ببطاقتك لاستلام الجائزة.',
    link: 'prize-gulf.net/claim',
    isPhishing: true,
    clues: [
      'فوز في سحب لم تشترك فيه أصلًا',
      'طلب بيانات بطاقة لدفع «رسوم توصيل»',
      'ضغط الوقت: الإكمال خلال ساعة',
      'مُرسِل مجهول من نطاق لا تعرفه',
    ],
    explanation:
      'لا توجد جوائز مجانية مقابل رسوم أو بيانات بطاقة. هذا النوع يسمى «احتيال الجوائز» وهدفه سرقة بيانات بطاقتك أو إلزامك بمبالغ متكررة.',
    lesson: 'أي جائزة تطلب دفع رسوم أو بيانات بطاقة هي فخ. تجاهلها وأبلغ عنها.',
  },
  {
    id: 'p-job',
    channel: 'email',
    senderName: 'إدارة التوظيف — بيت الوظيفة',
    senderAddress: 'hr@bayt-wazeefa.co',
    subject: 'عرض عمل: سيرتك الذاتية اجتازت الفرز — أكمل التقديم',
    body: 'اطّلعنا على سيرتك الذاتية ووقع اختيارنا عليك لوظيفة عن بُعد براتب 12,000 ريال. قدّم خلال يومين عبر الرابط وأرفق صورة الهوية ورقم حسابك البنكي.',
    link: 'bayt-wazeefa.co/apply',
    isPhishing: true,
    clues: [
      'وظيفة لم تتقدم لها ولا تذكر اسمك',
      'طلب صورة هوية ورقم حساب بنكي قبل أي مقابلة',
      'عرض براتب مرتفع واستعجال خلال يومين',
      'نطاق يشبه اسم موقع وظائف معروفًا لكنه ليس هو',
    ],
    explanation:
      'عروض العمل الحقيقية تأتي من الشركة نفسها وبعد مقابلة، ولا تطلب صورة الهوية أو بيانات بنكية في أول رسالة. النطاق المشابه والاستعجال علامتان على التصيد الوظيفي.',
    lesson: 'تحقق من الوظيفة من الموقع الرسمي للشركة، ولا ترسل هويتك أو بياناتك البنكية قبل التأكد.',
  },
  {
    id: 'p-school',
    channel: 'chat',
    senderName: 'أكاديمية المستقبل',
    senderAddress: '+966 58 330 1147',
    body: 'عزيزي الطالب، الاشتراك في رحلة المدرسة متاح اليوم فقط. حوّل المبلغ إلى هذا الرقم وأرسل صورة التحويل، ولا تخبر معلمك — هذه عروض خاصة للمجموعة الأولى.',
    isPhishing: true,
    clues: [
      '«لا تخبر معلمك»: طلب السرّية عن الكبار علامة خطر',
      'تحويل مال إلى رقم شخصي',
      '«اليوم فقط» أسلوب استعجال',
      'المُرسِل رقم شخصي وليس حساب المدرسة الرسمي',
    ],
    explanation:
      'المدرسة لا تطلب تحويل الأموال إلى أرقام شخصية، ولا تطلب من الطالب إخفاء شيء عن معلميه أو والديه. السرّية والاستعجال حيلة شائعة لاستغلال الأطفال.',
    lesson: 'أي رسالة تطلب منك إخفاء شيء عن والديك أو معلمك — أخبر شخصًا كبيرًا تثق به فورًا.',
  },
  {
    id: 'p-hirz',
    channel: 'sms',
    senderName: 'حِرْز HIRZ',
    senderAddress: 'HIRZ',
    body: 'تنبيه أمني: محاولة دخول جديدة لحسابك في حِرْز. لإيقاف الاختراق أكّد كلمة مرورك الآن عبر الرابط.',
    link: 'hirz-secure-check.top/login',
    isPhishing: true,
    clues: [
      'يطلب كلمة المرور: حِرْز لا يطلب كلمة مرورك أبدًا',
      'الرابط على hirz-secure-check.top وليس نطاق المنصة',
      'انتحال اسم جهة موثوقة',
      'لغة تهديد تدفعك للتصرف بسرعة',
    ],
    explanation:
      'حتى لو ظهر اسم «حِرْز»، فالنطاق ليس نطاق المنصة، وحِرْز لا يطلب منك إدخال كلمة مرورك عبر روابط في الرسائل. اسم المُرسِل في SMS يمكن انتحاله بسهولة.',
    lesson: 'اذهب إلى الموقع الذي تعرفه بنفسك أو إلى التطبيق، بدلًا من الضغط على رابط في رسالة تنبيه.',
  },
  {
    id: 'p-invoice',
    channel: 'email',
    senderName: 'متجر رفوف',
    senderAddress: 'billing@rafouf-invoices.com',
    subject: 'فاتورة طلبك #4432 تحتاج تحديث طريقة الدفع',
    body: 'تعذّر خصم قيمة طلبك. لتفادي إلغاء الطلب حدّث بيانات بطاقتك من خلال الرابط خلال 6 ساعات.',
    link: 'rafouf-billing.top/card',
    isPhishing: true,
    clues: [
      'طلب بيانات بطاقة كاملة عبر رابط',
      'مهلة قصيرة (6 ساعات)',
      'نطاق المُرسِل rafouf-invoices.com وليس rafouf.sa',
      'تهديد بإلغاء الطلب',
    ],
    explanation:
      'المتجر الحقيقي يطلب تحديث البطاقة من داخل حسابه الرسمي بعد تسجيل دخولك بنفسك. اختلاف النطاق مع التهديد والمهلة القصيرة يؤكد أنه تصيد.',
    lesson: 'أدِر مدفوعاتك من التطبيق أو الموقع الرسمي للمتجر، ولا تُدخل بطاقتك في صفحة وصلتك برابط.',
  },
  {
    id: 'p-charity',
    channel: 'chat',
    senderName: 'حملة الخير',
    senderAddress: '+966 56 902 4471',
    body: 'تبرع عاجل: أسرة محتاجة تحتاج مبلغًا الليلة. أرسل أي مبلغ عبر الرابط أو حوّل إلى هذا الرقم قبل منتصف الليل — كل دقيقة تفرق.',
    link: 'khair-donate.top/urgent',
    isPhishing: true,
    clues: [
      'استعجال عاطفي شديد («الليلة»، «كل دقيقة تفرق»)',
      'لا توجد جهة رسمية معلنة',
      'رابط ورقم شخصي لاستلام المال',
      'لا توجد طريقة للتحقق من وجهة التبرع',
    ],
    explanation:
      'المحتالون يستغلون العاطفة والاستعجال في جمع التبرعات. الجهات الخيرية الموثوقة لها مواقع وقنوات رسمية معروفة، ولا تجمع التبرعات عبر روابط عشوائية.',
    lesson: 'تأكد من الجهة الخيرية عبر موقعها الرسمي أو القنوات الحكومية المعتمدة قبل التبرع.',
  },
  {
    id: 'l-otp',
    channel: 'sms',
    senderName: 'تواصل',
    senderAddress: 'Tawasul',
    body: 'رمز التحقق الخاص بك في تواصل هو 391047. لا تشاركه مع أحد. إذا لم تحاول تسجيل الدخول فتجاهل هذه الرسالة.',
    isPhishing: false,
    clues: [
      'لا يطلب منك ردًا ولا يحتوي أي رابط',
      'يحذّرك صراحة من مشاركة الرمز',
      'وصل بعدما حاولت تسجيل الدخول بنفسك',
    ],
    explanation:
      'رسالة رمز تحقق طبيعية: قصيرة، بلا رابط، وتحذّرك من مشاركة الرمز. لكن تذكّر: إن جاء بعدها شخص يطلب منك الرمز «للمساعدة» فهو محتال مهما ادّعى.',
    lesson: 'الرسالة السليمة لا تطلب منك شيئًا. لا تشارك الرمز مع أي شخص مهما كان.',
  },
  {
    id: 'l-order',
    channel: 'email',
    senderName: 'متجر رفوف',
    senderAddress: 'orders@rafouf.sa',
    subject: 'تأكيد طلبك #9087',
    body: 'شكرًا لطلبك من متجر رفوف! استلمنا طلبك وجارٍ تجهيزه. تابع حالة الشحن من صفحة «طلباتي» داخل التطبيق. لا نحتاج منك أي بيانات إضافية.',
    isPhishing: false,
    clues: [
      'تأكيد لطلب قمت به فعلًا بنفسك',
      'لا يطلب بيانات ولا دفعًا ولا رابطًا',
      'يوجّهك إلى التطبيق الرسمي',
    ],
    explanation: 'رسالة تأكيد طبيعية: تطابق طلبًا حقيقيًا، ولا تطلب أي معلومة أو دفعًا. لهذا هي سليمة.',
    lesson: 'رسائل التأكيد السليمة لا تطلب بيانات. إذا طلبت بيانات فتحقق أولًا.',
  },
  {
    id: 'l-delivery',
    channel: 'sms',
    senderName: 'شحن إكسبرس',
    senderAddress: 'ShhnExpress',
    body: 'سائقنا في الطريق إليك اليوم بين 2 و5 مساءً. لتغيير موعد التسليم افتح تطبيق شحن إكسبرس. لا تطلب الشركة أي رسوم عبر الرسائل.',
    isPhishing: false,
    clues: [
      'لا يحتوي رابطًا ولا يطلب دفعًا',
      'يحيلك إلى التطبيق الرسمي',
      'يتحدث عن طلب تعرفه',
    ],
    explanation: 'إشعار تسليم من شركة تعرفها، بلا روابط أو طلبات دفع، ويوجّهك إلى التطبيق الرسمي. رسالة سليمة.',
    lesson: 'إذا احتجت إجراءً، افتح التطبيق بنفسك بدلًا من أي رابط.',
  },
  {
    id: 'l-school',
    channel: 'email',
    senderName: 'أكاديمية المستقبل',
    senderAddress: 'info@mostaqbal.edu.sa',
    subject: 'ملخص أنشطة الأسبوع + موعد الاجتماع الدوري',
    body: 'أولياء الأمور الكرام، نرفق لكم ملخص أنشطة الأسبوع. الاجتماع الدوري يوم الخميس الساعة 5 مساءً في قاعة المدرسة. لا يحتاج هذا البريد ردًا.',
    isPhishing: false,
    clues: [
      'معلومات عن فعالية معلنة مسبقًا',
      'لا يطلب بيانات أو أموالًا أو ردًا',
      'نطاق المُرسِل رسمي ومعروف',
    ],
    explanation: 'رسالة إخبارية من المدرسة بمحتوى معلن، بلا أي طلب أو رابط غريب. رسالة سليمة.',
    lesson: 'المحتوى الإخباري وحده، دون طلب بيانات أو أموال، رسالة طبيعية.',
  },
  {
    id: 'l-appointment',
    channel: 'sms',
    senderName: 'مركز الرعاية',
    senderAddress: 'CareCenter',
    body: 'نذكّرك بموعدك يوم الثلاثاء الساعة 4:30 مساءً. للتأكيد أو تغيير الموعد اتصل على 8001234567. لا نطلب أي دفع عبر الرسائل.',
    isPhishing: false,
    clues: [
      'تذكير بموعد حجزته بنفسك',
      'رقم هاتف رسمي معلن، بلا روابط',
      'لا يطلب بيانات أو دفعًا',
    ],
    explanation: 'تذكير بموعد معروف مع رقم تواصل رسمي، دون روابط أو طلبات. رسالة سليمة.',
    lesson: 'التذكيرات السليمة تعطيك معلومة أو رقمًا رسميًا، لا رابط دفع.',
  },
  {
    id: 'l-friend',
    channel: 'chat',
    senderName: 'أحمد (زميل الصف)',
    senderAddress: '+966 50 123 4567',
    body: 'هلا! هل وصل الكتاب معك اليوم؟ أنا في البيت قبل العصر إن احتجت أي شيء.',
    isPhishing: false,
    clues: [
      'رسالة شخصية عادية بلا روابط أو طلب مال',
      'من رقم تعرفه وتتواصل معه',
      'سياق طبيعي ومفهوم',
    ],
    explanation:
      'رسالة شخصية بسيطة من رقم تعرفه، بلا روابط أو طلب مالي. لكن إن طلب منك «أحمد» لاحقًا مالًا أو رمز تحقق، فتحقق منه بمكالمة صوتية فقد تُنتحَل الحسابات.',
    lesson: 'لو طلب صديق أو قريب مالًا عبر رسالة، اتصل به صوتيًا للتأكد قبل أي تحويل.',
  },
  {
    id: 'l-receipt',
    channel: 'email',
    senderName: 'تطبيق تواصل',
    senderAddress: 'no-reply@tawasul.app',
    subject: 'إيصال تجديد اشتراكك الشهري',
    body: 'تم تجديد اشتراكك الشهري بمبلغ 19 ريالًا. الإيصال متوفر في «الإعدادات > الفواتير» داخل التطبيق. لا تحتاج إلى أي إجراء.',
    isPhishing: false,
    clues: [
      'إيصال يتوافق مع اشتراك تستخدمه',
      'لا يطلب أي إجراء أو بيانات',
      'يوجّهك إلى التطبيق نفسه',
    ],
    explanation: 'إيصال اشتراك طبيعي يطابق خدمة تستخدمها، ولا يطلب منك تسجيل دخول أو دفعًا. رسالة سليمة.',
    lesson: 'الإيصالات السليمة لا تطلب منك تسجيل الدخول عبر رابط.',
  },
  {
    id: 'l-team',
    channel: 'chat',
    senderName: 'كابتن فريق الأبطال',
    senderAddress: '+966 59 442 8103',
    body: 'يا أبطال! مباراتنا الودية يوم الجمعة الساعة 5 مساءً في غرفة الفريق المعتادة، بدون أي رسوم. جهّزوا سماعاتكم!',
    isPhishing: false,
    clues: [
      'فعالية معتادة للفريق بدون رسوم',
      'لا يطلب بيانات ولا يضغط عليك لفتح رابط',
      'نفس الغرفة التي يستخدمها الفريق دائمًا',
    ],
    explanation:
      'رسالة تنسيق لفعالية معتادة بلا أي طلب أو رابط، لذلك هي سليمة. وتذكّر: أي «جائزة مجانية» أو «شحن مجاني» في الألعاب حيلة شائعة للمحتالين.',
    lesson: 'احذر من العروض المجانية في الألعاب؛ الشحن المجاني مقابل بيانات حسابك فخ.',
  },
  {
    id: 'l-invoice',
    channel: 'email',
    senderName: 'متجر رفوف',
    senderAddress: 'billing@rafouf.sa',
    subject: 'فاتورتك الضريبية لطلب #7710 جاهزة',
    body: 'صدرت فاتورتك الضريبية لطلبك #7710. يمكنك الاطلاع عليها وتنزيلها من حسابك عبر الرابط التالي.',
    link: 'rafouf.sa/invoices/7710',
    isPhishing: false,
    clues: [
      'الرابط على نطاق المتجر الرسمي نفسه (rafouf.sa)',
      'لا يطلب كلمة مرور أو بيانات بطاقة',
      'إجراء متوقع لطلب سابق',
    ],
    explanation:
      'وجود رابط ليس دليل تصيد بحد ذاته؛ المهم هو النطاق. هنا النطاق هو نطاق المتجر الرسمي rafouf.sa، والرسالة لا تطلب أي بيانات حساسة، لذلك هي سليمة.',
    lesson: 'افحص النطاق قبل الضغط: يجب أن يطابق اسم الجهة تمامًا مثل rafouf.sa، لا rafouf-billing.top.',
  },
]

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export function createPhishingRound(): PhishingMessage[] {
  const phishing = shuffle(PHISHING_MESSAGES.filter((message) => message.isPhishing)).slice(0, PHISHING_PER_CLASS)
  const legitimate = shuffle(PHISHING_MESSAGES.filter((message) => !message.isPhishing)).slice(0, PHISHING_PER_CLASS)
  return shuffle([...phishing, ...legitimate])
}

export interface PhishingGrade {
  score: number
  total: number
  percent: number
  bestStreak: number
  band: string
  bandNote: string
  bandTone: 'safe' | 'low' | 'medium' | 'high'
  missedPhishing: number
  falseAlarms: number
}

export function bestPhishingStreak(round: PhishingMessage[], choices: Record<string, boolean>): number {
  let current = 0
  let best = 0
  for (const message of round) {
    if (choices[message.id] === message.isPhishing) {
      current += 1
      best = Math.max(best, current)
    } else {
      current = 0
    }
  }
  return best
}

export function gradePhishingRound(round: PhishingMessage[], choices: Record<string, boolean>): PhishingGrade {
  let score = 0
  let missedPhishing = 0
  let falseAlarms = 0

  for (const message of round) {
    const choice = choices[message.id]
    if (choice === message.isPhishing) {
      score += 1
    } else if (message.isPhishing) {
      missedPhishing += 1
    } else {
      falseAlarms += 1
    }
  }

  const total = round.length
  const percent = total > 0 ? Math.round((score / total) * 100) : 0

  let band = 'تحتاج إلى تدريب'
  let bandNote = 'لا بأس! راجع أسباب كل رسالة ثم جرّب جولة جديدة؛ التصيد يُكتشف بالتدريب.'
  let bandTone: PhishingGrade['bandTone'] = 'high'
  if (score >= 9) {
    band = 'عين يقظة'
    bandNote = 'ممتاز! لديك حس أمني قوي في اكتشاف رسائل التصيد. حافظ عليه.'
    bandTone = 'safe'
  } else if (score >= 7) {
    band = 'جيد جدًا'
    bandNote = 'نتيجة قوية. ركّز على تفاصيل النطاقات والروابط لتصل إلى العلامة الكاملة.'
    bandTone = 'low'
  } else if (score >= 5) {
    band = 'في الطريق'
    bandNote = 'أساس جيد، لكن بعض الحيل خدعتك. أعد قراءة أسباب الرسائل التي أخطأت فيها.'
    bandTone = 'medium'
  }

  return {
    score,
    total,
    percent,
    bestStreak: bestPhishingStreak(round, choices),
    band,
    bandNote,
    bandTone,
    missedPhishing,
    falseAlarms,
  }
}
