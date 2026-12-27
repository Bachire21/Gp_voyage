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
  "Sécurité et confidentialité": "Security and privacy", "Aide & Support": "Help & Support", "À propos de GP Voyage": "About GP Voyage",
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
  "Sécurité et confidentialité": "الأمان والخصوصية", "Aide & Support": "المساعدة والدعم", "À propos de GP Voyage": "حول GP Voyage",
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
const DICT: Record<Lang, Record<string, string>> = { fr: {}, en: EN, ar: AR };

// Traduit un texte français dans la langue active (inchangé s'il n'a pas de traduction).
export function tr(fr: string): string {
  return DICT[current][fr] ?? fr;
}
