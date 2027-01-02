// Langues : le français est la langue d'origine ; le texte français sert de clé. Un texte sans traduction reste en français.
export type Lang = "fr" | "en" | "ar";
export const LANGS: { code: Lang; label: string }[] = [
  { code: "fr", label: "Français" },
  { code: "en", label: "English" },
  { code: "ar", label: "العربية" },
];

let current: Lang = "fr";
export const setCurrentLang = (l: Lang) => { current = l; };
export const getCurrentLang = () => current;

const EN: Record<string, string> = {
  "Accueil": "Home", "Recherche": "Search", "Mes colis": "My parcels", "Messages": "Messages", "Profil": "Profile", "Annonces": "Listings",
  "Chargement…": "Loading…", "Retour": "Back", "Retour à l'accueil": "Back to home",
  "Trouver un GP": "Find a GP", "Rechercher un voyageur": "Search for a traveler", "Envoyer un colis": "Send a parcel", "Faire une demande d'expédition": "Make a shipping request",
  "Accès rapides": "Quick access", "Rechercher un GP…": "Search for a GP…", "Rechercher un GP par nom": "Search for a GP by name", "Chercher": "Search",
  "Annonces récentes": "Recent listings", "Voir plus d'annonces": "Show more listings", "Vous voyagez bientôt ? Publier un trajet": "Travelling soon? Post a trip",
  "Mon profil": "My profile", "Paramètres": "Settings", "Administrateur": "Administrator", "GP vérifié": "Verified GP", "Vérification en cours": "Verification in progress",
  "Vérification refusée": "Verification refused", "Identité non vérifiée": "Identity not verified", "Client": "Client", "Ajouter une présentation": "Add a bio",
  "Modifier mon profil": "Edit my profile", "Voir mon profil public": "View my public profile", "Compléter mon dossier GP": "Complete my GP file",
  "Colis envoyés": "Parcels sent", "Colis livrés": "Parcels delivered", "Aucun avis": "No reviews", "Avis reçus": "Reviews received",
  "Mes favoris": "My favorites", "Modifier mes informations": "Edit my information", "Mon dossier GP": "My GP file", "Mes missions GP": "My GP missions",
  "Mes réservations": "My bookings", "Mes factures": "My invoices", "Mon historique": "My history", "Notifications": "Notifications",
  "Sécurité et confidentialité": "Security and privacy", "Aide & Support": "Help & Support", "À propos de SAMA-GP": "About SAMA-GP",
  "Espace administration": "Administration area", "Changer de compte": "Switch account", "Déconnexion": "Log out", "Se déconnecter ?": "Log out?",
  "Vous devrez saisir à nouveau votre mot de passe pour revenir.": "You will need to enter your password again to come back.", "Me déconnecter": "Log out",
  "Profil introuvable.": "Profile not found.",
  "Compte": "Account", "Adresse e-mail": "Email address", "Téléphone": "Phone", "Non renseigné": "Not provided",
  "La modification de l'adresse e-mail sera disponible prochainement.": "Changing your email address will be available soon.",
  "Activer les notifications": "Turn on notifications", "Colis": "Parcels", "Réservations": "Bookings",
  "Demandes reçues, colis livrés, demandes refusées.": "Requests received, parcels delivered, requests declined.", "Demandes acceptées par un voyageur.": "Requests accepted by a traveler.",
  "Elles s'affichent dans la cloche de l'application. Les e-mails et notifications sur le téléphone ne sont pas encore disponibles.": "They appear in the app bell. Emails and phone notifications are not available yet.",
  "Confidentialité": "Privacy", "Afficher ma ville et mon pays": "Show my city and country", "Afficher ma date d'inscription": "Show my sign-up date", "Visible sur mon profil public.": "Visible on my public profile.",
  "Votre nom, votre photo et votre présentation sont publics. Votre e-mail et votre téléphone ne le sont jamais.": "Your name, photo and bio are public. Your email and phone number never are.",
  "Sécurité": "Security", "Modifier mon mot de passe": "Change my password", "Définir un mot de passe": "Set a password", "Mot de passe actuel": "Current password", "Nouveau mot de passe": "New password", "Confirmation": "Confirmation",
  "Enregistrer le mot de passe": "Save password", "Appareils connectés": "Connected devices", "Déconnecter mes autres appareils": "Log out my other devices", "Me déconnecter de tous les appareils": "Log out of all devices",
  "Déconnecter les autres appareils ?": "Log out the other devices?", "Se déconnecter partout ?": "Log out everywhere?", "Déconnecter les autres": "Log out the others",
  "Apparence et langue": "Appearance and language", "Thème": "Theme", "Clair": "Light", "Sombre": "Dark", "Automatique": "Automatic", "Langue": "Language",
  "Réglage enregistré sur cet appareil, valable pour tous vos comptes. Certains écrans restent en français.": "Saved on this device, for all your accounts. Some screens remain in French.",
  "Bienvenue": "Welcome", "Type de compte": "Account type", "Voyageur GP": "GP traveler", "Devenir Voyageur GP": "Become a GP traveler", "Pas encore de compte ? Créer un compte": "No account yet? Create one",
  "Voyagez • Envoyez • Connectez-vous": "Travel • Send • Connect",
  "En attente de réponse": "Awaiting reply", "En attente d'un GP": "Waiting for a GP", "Propositions reçues": "Proposals received", "Acceptée": "Accepted", "Refusée": "Declined", "Annulée": "Cancelled",
  "Payée": "Paid", "Colis remis au voyageur": "Parcel handed to the traveler", "Colis récupéré par le GP": "Parcel collected by the GP", "En cours de transport": "In transit", "Arrivé à destination": "Arrived at destination",
  "Livrée": "Delivered", "Clôturée": "Closed", "Incident signalé": "Issue reported",
  "Notifications, non lues": "Notifications, unread", "Retour aux messages": "Back to messages",
};

const AR: Record<string, string> = {
  "Accueil": "الرئيسية", "Recherche": "بحث", "Mes colis": "طرودي", "Messages": "الرسائل", "Profil": "الملف", "Annonces": "الإعلانات",
  "Chargement…": "جارٍ التحميل…", "Retour": "رجوع", "Retour à l'accueil": "العودة إلى الرئيسية",
  "Trouver un GP": "ابحث عن مسافر GP", "Rechercher un voyageur": "ابحث عن مسافر", "Envoyer un colis": "أرسل طردًا", "Faire une demande d'expédition": "قدّم طلب شحن",
  "Accès rapides": "وصول سريع", "Rechercher un GP…": "ابحث عن مسافر GP…", "Rechercher un GP par nom": "ابحث عن مسافر GP بالاسم", "Chercher": "بحث",
  "Annonces récentes": "أحدث الإعلانات", "Voir plus d'annonces": "عرض المزيد من الإعلانات", "Vous voyagez bientôt ? Publier un trajet": "هل ستسافر قريبًا؟ انشر رحلتك",
  "Mon profil": "ملفي الشخصي", "Paramètres": "الإعدادات", "Administrateur": "مدير", "GP vérifié": "مسافر موثّق", "Vérification en cours": "التحقق جارٍ",
  "Vérification refusée": "تم رفض التحقق", "Identité non vérifiée": "الهوية غير موثّقة", "Client": "عميل", "Ajouter une présentation": "أضف نبذة عنك",
  "Modifier mon profil": "تعديل ملفي الشخصي", "Voir mon profil public": "عرض ملفي العام", "Compléter mon dossier GP": "أكمل ملف GP الخاص بي",
  "Colis envoyés": "الطرود المرسلة", "Colis livrés": "الطرود المسلّمة", "Aucun avis": "لا توجد تقييمات", "Avis reçus": "التقييمات المستلمة",
  "Mes favoris": "مفضلتي", "Modifier mes informations": "تعديل معلوماتي", "Mon dossier GP": "ملف GP الخاص بي", "Mes missions GP": "مهامي كمسافر GP",
  "Mes réservations": "حجوزاتي", "Mes factures": "فواتيري", "Mon historique": "سجلّي", "Notifications": "الإشعارات",
  "Sécurité et confidentialité": "الأمان والخصوصية", "Aide & Support": "المساعدة والدعم", "À propos de SAMA-GP": "حول SAMA-GP",
  "Espace administration": "فضاء الإدارة", "Changer de compte": "تغيير الحساب", "Déconnexion": "تسجيل الخروج", "Se déconnecter ?": "تسجيل الخروج؟",
  "Vous devrez saisir à nouveau votre mot de passe pour revenir.": "ستحتاج إلى إدخال كلمة المرور مرة أخرى للعودة.", "Me déconnecter": "تسجيل الخروج",
  "Profil introuvable.": "الملف الشخصي غير موجود.",
  "Compte": "الحساب", "Adresse e-mail": "البريد الإلكتروني", "Téléphone": "الهاتف", "Non renseigné": "غير مذكور",
  "La modification de l'adresse e-mail sera disponible prochainement.": "ستتوفر إمكانية تغيير البريد الإلكتروني قريبًا.",
  "Activer les notifications": "تفعيل الإشعارات", "Colis": "الطرود", "Réservations": "الحجوزات",
  "Demandes reçues, colis livrés, demandes refusées.": "الطلبات المستلمة، الطرود المسلّمة، الطلبات المرفوضة.", "Demandes acceptées par un voyageur.": "الطلبات التي قبلها مسافر.",
  "Elles s'affichent dans la cloche de l'application. Les e-mails et notifications sur le téléphone ne sont pas encore disponibles.": "تظهر في جرس التطبيق. رسائل البريد وإشعارات الهاتف غير متوفرة بعد.",
  "Confidentialité": "الخصوصية", "Afficher ma ville et mon pays": "إظهار مدينتي وبلدي", "Afficher ma date d'inscription": "إظهار تاريخ تسجيلي", "Visible sur mon profil public.": "ظاهر في ملفي العام.",
  "Votre nom, votre photo et votre présentation sont publics. Votre e-mail et votre téléphone ne le sont jamais.": "اسمك وصورتك ونبذتك عامة. بريدك الإلكتروني ورقم هاتفك لا يظهران أبدًا.",
  "Sécurité": "الأمان", "Modifier mon mot de passe": "تغيير كلمة المرور", "Définir un mot de passe": "تعيين كلمة مرور", "Mot de passe actuel": "كلمة المرور الحالية", "Nouveau mot de passe": "كلمة المرور الجديدة", "Confirmation": "التأكيد",
  "Enregistrer le mot de passe": "حفظ كلمة المرور", "Appareils connectés": "الأجهزة المتصلة", "Déconnecter mes autres appareils": "تسجيل الخروج من أجهزتي الأخرى", "Me déconnecter de tous les appareils": "تسجيل الخروج من جميع الأجهزة",
  "Déconnecter les autres appareils ?": "تسجيل الخروج من الأجهزة الأخرى؟", "Se déconnecter partout ?": "تسجيل الخروج من كل مكان؟", "Déconnecter les autres": "تسجيل خروج الأجهزة الأخرى",
  "Apparence et langue": "المظهر واللغة", "Thème": "السمة", "Clair": "فاتح", "Sombre": "داكن", "Automatique": "تلقائي", "Langue": "اللغة",
  "Réglage enregistré sur cet appareil, valable pour tous vos comptes. Certains écrans restent en français.": "يُحفظ هذا الإعداد على هذا الجهاز ويسري على جميع حساباتك. بعض الشاشات تبقى بالفرنسية.",
  "Bienvenue": "مرحبًا بك", "Type de compte": "نوع الحساب", "Voyageur GP": "مسافر GP", "Devenir Voyageur GP": "كن مسافر GP", "Pas encore de compte ? Créer un compte": "ليس لديك حساب؟ أنشئ حسابًا",
  "Voyagez • Envoyez • Connectez-vous": "سافر • أرسل • تواصل",
  "En attente de réponse": "في انتظار الرد", "En attente d'un GP": "في انتظار مسافر", "Propositions reçues": "عروض مستلمة", "Acceptée": "مقبول", "Refusée": "مرفوض", "Annulée": "ملغى",
  "Payée": "مدفوع", "Colis remis au voyageur": "تم تسليم الطرد للمسافر", "Colis récupéré par le GP": "استلم المسافر الطرد", "En cours de transport": "قيد النقل", "Arrivé à destination": "وصل إلى الوجهة",
  "Livrée": "تم التسليم", "Clôturée": "مغلق", "Incident signalé": "تم الإبلاغ عن مشكلة",
  "Notifications, non lues": "الإشعارات، غير مقروءة", "Retour aux messages": "العودة إلى الرسائل",
};
// Écrans améliorés (Mes colis, fiche voyageur, messages)
Object.assign(EN, {
  "Aucun colis pour le moment": "No parcels yet",
  "Envoyez votre premier colis : choisissez un voyageur GP, il vous répond sous 48 h.": "Send your first parcel: pick a GP traveler, they reply within 48 h.",
  "Aucun colis dans cette catégorie.": "No parcels in this category.",
  "+ Nouveau colis": "+ New parcel",
  "Suivre votre colis": "Track your parcel",
  "Tous": "All",
  "En attente": "Pending",
  "En cours": "In progress",
  "Livrés": "Delivered",
  "Livré": "Delivered",
  "Autre": "Other",
  "Retour aux résultats": "Back to results",
  "Voyageur": "Traveler",
  "Identité vérifiée": "Verified identity",
  "avis": "reviews",
  "Voir le profil": "View profile",
  "Nouveau voyageur": "New traveler",
  "disponibles": "available",
  "par kilo": "per kg",
  "par document": "per document",
  "Remise du colis": "Parcel handover",
  "Le voyageur peut ouvrir et contrôler votre colis avant de l'accepter. Les objets interdits (armes, stupéfiants, médicaments soumis à ordonnance, espèces, produits contrefaits) sont refusés.": "The traveler may open and inspect your parcel before accepting it. Prohibited items (weapons, narcotics, prescription drugs, cash, counterfeit goods) are refused.",
  "Envoyer un colis avec ce GP": "Send a parcel with this GP",
  "Ce voyageur n'a plus de kilos disponibles.": "This traveler has no kilos left.",
  "Vous décrivez votre colis, le voyageur répond sous 48 h. Le destinataire et la remise se précisent après son acceptation. SAMA-GP n'encaisse aucun paiement : le règlement se fait directement avec le voyageur.": "You describe your parcel and the traveler replies within 48 h. Recipient and handover are set after acceptance. SAMA-GP collects no payment: you pay the traveler directly.",
  "Documents": "Documents",
  "Aucune conversation pour le moment": "No conversations yet",
  "Un échange s'ouvre dès qu'une demande de colis est envoyée à un voyageur.": "A conversation opens as soon as a parcel request is sent to a traveler.",
  "Membre depuis": "Member since",
});
Object.assign(AR, {
  "Aucun colis pour le moment": "لا توجد طرود حاليًا",
  "Envoyez votre premier colis : choisissez un voyageur GP, il vous répond sous 48 h.": "أرسل أول طرد لك: اختر مسافر GP وسيردّ عليك خلال 48 ساعة.",
  "Aucun colis dans cette catégorie.": "لا توجد طرود في هذه الفئة.",
  "+ Nouveau colis": "+ طرد جديد",
  "Suivre votre colis": "تتبّع طردك",
  "Tous": "الكل",
  "En attente": "قيد الانتظار",
  "En cours": "جارٍ",
  "Livrés": "تم تسليمها",
  "Livré": "تم التسليم",
  "Autre": "أخرى",
  "Retour aux résultats": "العودة إلى النتائج",
  "Voyageur": "مسافر",
  "Identité vérifiée": "هوية موثّقة",
  "avis": "تقييمات",
  "Voir le profil": "عرض الملف",
  "Nouveau voyageur": "مسافر جديد",
  "disponibles": "متاحة",
  "par kilo": "للكيلو",
  "par document": "للوثيقة",
  "Remise du colis": "تسليم الطرد",
  "Le voyageur peut ouvrir et contrôler votre colis avant de l'accepter. Les objets interdits (armes, stupéfiants, médicaments soumis à ordonnance, espèces, produits contrefaits) sont refusés.": "يمكن للمسافر فتح طردك وفحصه قبل قبوله. الأشياء الممنوعة (الأسلحة، المخدرات، الأدوية بوصفة طبية، النقود، المنتجات المقلّدة) مرفوضة.",
  "Envoyer un colis avec ce GP": "إرسال طرد مع هذا المسافر",
  "Ce voyageur n'a plus de kilos disponibles.": "لم يعد لدى هذا المسافر كيلوغرامات متاحة.",
  "Vous décrivez votre colis, le voyageur répond sous 48 h. Le destinataire et la remise se précisent après son acceptation. SAMA-GP n'encaisse aucun paiement : le règlement se fait directement avec le voyageur.": "تصف طردك ويردّ المسافر خلال 48 ساعة. يُحدَّد المستلم والتسليم بعد القبول. SAMA-GP لا يتلقى أي مدفوعات: الدفع يتم مباشرة مع المسافر.",
  "Documents": "وثائق",
  "Aucune conversation pour le moment": "لا توجد محادثات حاليًا",
  "Un échange s'ouvre dès qu'une demande de colis est envoyée à un voyageur.": "تُفتح المحادثة فور إرسال طلب طرد إلى مسافر.",
  "Membre depuis": "عضو منذ",
});
Object.assign(EN, {
  "Mes performances": "My performance",
  "Impossible de charger vos performances pour le moment.": "Unable to load your performance right now.",
  "Pas encore de statistiques": "No statistics yet",
  "Publiez un trajet : vos chiffres apparaîtront dès les premières demandes de colis.": "Post a trip: your figures will appear with the first parcel requests.",
  "Publier un trajet": "Post a trip",
  "Aucune demande traitée": "No request handled yet",
  "Voyages publiés": "Trips posted",
  "Demandes reçues": "Requests received",
  "Colis livrés": "Parcels delivered",
  "Clients": "Clients",
  "kg livrés": "kg delivered",
  "Gains (colis livrés)": "Earnings (delivered parcels)",
  "Répartition des demandes": "Requests breakdown",
  "Refusées ou annulées": "Refused or cancelled",
  "Taux d'acceptation": "Acceptance rate",
  "Les chiffres apparaîtront dès que vous recevrez des demandes de colis.": "Figures will appear as soon as you receive parcel requests.",
});
Object.assign(AR, {
  "Mes performances": "أدائي",
  "Impossible de charger vos performances pour le moment.": "تعذّر تحميل أدائك حاليًا.",
  "Pas encore de statistiques": "لا توجد إحصائيات بعد",
  "Publiez un trajet : vos chiffres apparaîtront dès les premières demandes de colis.": "انشر رحلة: ستظهر أرقامك مع أول طلبات الطرود.",
  "Publier un trajet": "انشر رحلة",
  "Aucune demande traitée": "لا طلبات معالجة بعد",
  "Voyages publiés": "الرحلات المنشورة",
  "Demandes reçues": "الطلبات المستلمة",
  "Colis livrés": "الطرود المسلّمة",
  "Clients": "العملاء",
  "kg livrés": "كغ مسلّمة",
  "Gains (colis livrés)": "الأرباح (الطرود المسلّمة)",
  "Répartition des demandes": "توزيع الطلبات",
  "Refusées ou annulées": "مرفوضة أو ملغاة",
  "Taux d'acceptation": "نسبة القبول",
  "Les chiffres apparaîtront dès que vous recevrez des demandes de colis.": "ستظهر الأرقام فور استلامك طلبات طرود.",
});
Object.assign(EN, {
  "Annonces actives": "Active listings",
  "demandes de colis à traiter": "parcel requests to handle",
  "demande de colis à traiter": "parcel request to handle",
  "Répondez sous 48 h, sinon elle est annulée automatiquement.": "Reply within 48 h, otherwise it is cancelled automatically.",
  "Tout est à jour : aucune demande en attente.": "All up to date: no pending requests.",
  "Prochain départ": "Next departure",
  "aujourd'hui": "today",
  "demain": "tomorrow",
  "dans": "in",
  "jours": "days",
  "réservés": "booked",
});
Object.assign(AR, {
  "Annonces actives": "إعلانات نشطة",
  "demandes de colis à traiter": "طلبات طرود للمعالجة",
  "demande de colis à traiter": "طلب طرد للمعالجة",
  "Répondez sous 48 h, sinon elle est annulée automatiquement.": "ردّ خلال 48 ساعة وإلا يُلغى الطلب تلقائيًا.",
  "Tout est à jour : aucune demande en attente.": "كل شيء محدّث: لا توجد طلبات معلّقة.",
  "Prochain départ": "الرحلة القادمة",
  "aujourd'hui": "اليوم",
  "demain": "غدًا",
  "dans": "بعد",
  "jours": "أيام",
  "réservés": "محجوزة",
});
Object.assign(EN, {
  "Espace Administration": "Administration area",
  "Connexion administrateur": "Administrator login",
  "Connectez-vous avec votre compte administrateur.": "Sign in with your administrator account.",
  "Verrouillage des majuscules activé": "Caps Lock is on",
  "Valider les voyageurs GP": "Approve GP travelers",
  "Dossiers, documents et décisions": "Files, documents and decisions",
  "Historique des actions": "Action history",
  "Chaque décision est enregistrée": "Every decision is recorded",
  "Accès réservé": "Restricted access",
  "Les comptes sans droit administrateur sont refusés": "Accounts without administrator rights are refused",
});
Object.assign(AR, {
  "Espace Administration": "فضاء الإدارة",
  "Connexion administrateur": "دخول المسؤول",
  "Connectez-vous avec votre compte administrateur.": "سجّل الدخول بحساب المسؤول.",
  "Verrouillage des majuscules activé": "مفتاح الأحرف الكبيرة مفعّل",
  "Valider les voyageurs GP": "اعتماد مسافري GP",
  "Dossiers, documents et décisions": "الملفات والوثائق والقرارات",
  "Historique des actions": "سجل الإجراءات",
  "Chaque décision est enregistrée": "يتم تسجيل كل قرار",
  "Accès réservé": "دخول مقيّد",
  "Les comptes sans droit administrateur sont refusés": "تُرفض الحسابات غير المخوّلة",
});
Object.assign(EN, { "Je crée mon compte": "Create my account", "ou": "or", "Mot de passe oublié ?": "Forgot password?" });
Object.assign(AR, { "Je crée mon compte": "أنشئ حسابي", "ou": "أو", "Mot de passe oublié ?": "نسيت كلمة المرور؟" });
Object.assign(EN, {"Application verrouillée": "App locked", "Utilisez votre empreinte ou le code de votre téléphone pour continuer.": "Use your fingerprint or phone passcode to continue.", "Déverrouiller": "Unlock", "Déverrouillage impossible. Réessayez.": "Could not unlock. Try again.", "Verrouillage de l'application": "App lock", "Verrouiller avec l'empreinte": "Lock with fingerprint", "À chaque ouverture, l'empreinte ou le code du téléphone est demandé. Valable sur cet appareil uniquement.": "Your fingerprint or phone passcode is asked each time you open the app. This device only.", "Verrouillage activé sur cet appareil.": "Lock enabled on this device."});
Object.assign(AR, {"Application verrouillée": "التطبيق مقفل", "Utilisez votre empreinte ou le code de votre téléphone pour continuer.": "استخدم بصمتك أو رمز هاتفك للمتابعة.", "Déverrouiller": "فتح القفل", "Déverrouillage impossible. Réessayez.": "تعذّر فتح القفل. حاول مرة أخرى.", "Verrouillage de l'application": "قفل التطبيق", "Verrouiller avec l'empreinte": "القفل بالبصمة", "À chaque ouverture, l'empreinte ou le code du téléphone est demandé. Valable sur cet appareil uniquement.": "تُطلب بصمتك أو رمز هاتفك عند كل فتح. على هذا الجهاز فقط.", "Verrouillage activé sur cet appareil.": "تم تفعيل القفل على هذا الجهاز."});
Object.assign(EN, { "Envoyer": "Send", "Publier": "Post" });
Object.assign(AR, { "Envoyer": "إرسال", "Publier": "نشر" });
import { EXTRA_EN, EXTRA_AR } from "@/lib/i18n-extra";
for (const [k, v] of Object.entries(EXTRA_EN)) if (!(k in EN)) EN[k] = v;
for (const [k, v] of Object.entries(EXTRA_AR)) if (!(k in AR)) AR[k] = v;
const DICT: Record<Lang, Record<string, string>> = { fr: {}, en: EN, ar: AR };

// Traduit un texte français dans la langue active (inchangé s'il n'a pas de traduction).
export function tr(fr: string): string {
  return DICT[current][fr] ?? fr;
}

// Traduction d'un texte déjà affiché (utilisée par le traducteur automatique de l'écran). Renvoie null si inconnu.
// Textes à nombres (« 1 sur 3 », « Résultats (4) »…) : modèles traduits avec leurs valeurs.
const PATTERNS: { re: RegExp; en: string; ar: string }[] = [
  { re: /^(\d+) sur (\d+)$/, en: "$1 of $2", ar: "$1 من $2" },
  { re: /^Résultats \((\d+)\)$/, en: "Results ($1)", ar: "النتائج ($1)" },
  { re: /^Soumis le (.+)$/, en: "Submitted on $1", ar: "قُدِّم في $1" },
  { re: /^Arrivée prévue : (.+)$/, en: "Expected arrival: $1", ar: "الوصول المتوقع: $1" },
  { re: /^Départ : (.+)$/, en: "Departure: $1", ar: "المغادرة: $1" },
  { re: /^Valeur déclarée \((FCFA|DH), maximum ([\d\s\u202f\u00a0]+ ?(?:FCFA|DH))\)$/, en: "Declared value ($1, maximum $2)", ar: "القيمة المصرّح بها ($1، الحد الأقصى $2)" },
  { re: /^Diapositive (\d+)$/, en: "Slide $1", ar: "الشريحة $1" },
  { re: /^Étape (\d+) sur (\d+)$/, en: "Step $1 of $2", ar: "المرحلة $1 من $2" },
];
export function lookup(fr: string): string | null {
  const d = DICT[current][fr];
  if (d) return d;
  if (current === "fr") return null;
  for (const p of PATTERNS) if (p.re.test(fr)) return fr.replace(p.re, current === "en" ? p.en : p.ar);
  return null;
}

// Locale des dates selon la langue choisie (fr-FR, en-GB, ar-MA).
export const loc = () => (({ fr: "fr-FR", en: "en-GB", ar: "ar-MA" }) as const)[current];
