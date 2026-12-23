# -*- coding: utf-8 -*-
"""Fabrique le portail clicvia.com en TROIS langues, une adresse par langue (demande d'Ahmed, 13/10/2026) :
     index.html (français)   ar/index.html (arabe)   en/index.html (anglais)
à partir de tools/gabarit.html (l'en-tête technique et le style) et des listes ci-dessous (THEMES, SITES, TEXTES).
Usage :  python tools/construire.py        puis  node tools/test_video.mjs  et  node tools/test_portail.mjs
Ajouter un site : une ligne dans SITES (nom et description dans les 3 langues), son icône dans assets/sites/, relancer.
NE PAS modifier index.html, ar/ ni en/ à la main : ils sont réécrits ici."""
from pages_legales import CONFIDENTIALITE, CONDITIONS, MAJ
import datetime, hashlib, html, io, json, os, re

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
BASE = "https://clicvia.com/"
LANGUES = ["fr", "ar", "en"]
E = lambda s: html.escape(s, quote=True)
RTL, COURANT = ' dir="rtl"', ' aria-current="true"'  # hors des f-strings : Python 3.11 refuse « \\ » dedans

TEXTES = {
    "titre": {"fr": "Clicvia — sites pratiques pour la Tunisie : immobilier, prix de l'eau, code de la route, appels d'offres, documents",
              "ar": "Clicvia — مواقع عملية لتونس: عقارات، أسعار الماء، مجلة الطرقات، طلبات العروض، وثائق",
              "en": "Clicvia — practical websites for Tunisia: property, water prices, highway code, tenders, documents"},
    "description": {   # <= 155 caractères, sans coupe (LANGUES.LIENS, 10/12/2026)
        "fr": "Clicvia : services gratuits pour la Tunisie en français et en arabe : immobilier, prix de l'eau, calculateurs, appels d'offres, concours, documents.",
        "ar": "Clicvia: خدمات مجانية لتونس بالعربية والفرنسية: عقارات، أسعار المياه، حاسبات، طلبات العروض، المناظرات، مجلة الطرقات، وثائق جاهزة ودلائل المهنيين.",
        "en": "Clicvia: free services for Tunisia: property listings, water prices, calculators, public tenders, competitions, the highway code and documents."},
    # {n} = nombre de sites (18/11/2026 : l'aperçu de partage disait encore « 18 » alors qu'il y en avait 20)
    "og_titre": {"fr": "Clicvia : {n} services gratuits pour la Tunisie", "ar": "Clicvia: {n} خدمة مجانية لتونس", "en": "Clicvia: {n} free services for Tunisia"},
    "og_description": {
        "fr": "Annonces immobilières (logements, bureaux, usines, terrains) dans les 24 gouvernorats, prix de l'eau minérale, calculateurs (salaire, impôt, crédit), appels d'offres et concours publics, code de la route, documents prêts à remplir — en français et en arabe.",
        "ar": "إعلانات عقارية (مساكن، مكاتب، مصانع، أراضٍ) في الولايات الـ24، أسعار المياه المعدنية، حاسبات (الأجر، الضريبة، القرض)، طلبات العروض والمناظرات العمومية، مجلة الطرقات، وثائق جاهزة للتعمير — بالعربية والفرنسية.",
        "en": "Property listings (homes, offices, factories, land) in all 24 governorates, mineral water prices, calculators (salary, tax, loan), public tenders and competitions, the highway code, ready-to-fill documents — most sites in French and Arabic."},
    "h1": {"fr": "Des services gratuits pour la Tunisie", "ar": "خدمات مجانية لتونس", "en": "Free services for Tunisia"},
    # 16/12/2026 (TITRES.COURTS, § 93) : phrase sous le titre raccourcie (la langue est déjà dite par le badge du haut)
    "intro": {"fr": "Comparer, calculer, trouver, remplir : des outils simples, mis à jour automatiquement.",
              "ar": "قارن، احسب، ابحث، عمِّر: أدوات بسيطة تُحيَّن آليًا.",
              "en": "Compare, calculate, find, fill in: simple tools, updated automatically."},
    "avis_titre": {"fr": "Votre avis", "ar": "رأيك", "en": "Your opinion"},
    "avis_intro": {"fr": "Une idée, une erreur, un service qui manque ? Écrivez-nous.", "ar": "فكرة، خطأ، خدمة ناقصة؟ اكتب لنا.", "en": "An idea, a mistake, a missing service? Write to us."},
    "avis_mail": {"fr": "Votre e-mail (pour vous répondre)", "ar": "بريدك الإلكتروني (لنرد عليك)", "en": "Your e-mail (so we can reply)"},
    "avis_msg": {"fr": "Votre message", "ar": "رسالتك", "en": "Your message"},
    "avis_envoyer": {"fr": "Envoyer", "ar": "أرسل", "en": "Send"},
    "avis_ok": {"fr": "Merci ! Votre message est bien envoyé.", "ar": "شكرًا! وصلتنا رسالتك.", "en": "Thank you! Your message has been sent."},
    "avis_err": {"fr": "Écrivez un e-mail valide et un message.", "ar": "اكتب بريدًا إلكترونيًا صحيحًا ورسالة.", "en": "Please write a valid e-mail and a message."},
    "avis_panne": {"fr": "Envoi impossible pour le moment, réessayez plus tard.", "ar": "تعذّر الإرسال الآن، أعد المحاولة لاحقًا.", "en": "Sending is not possible right now, please try again later."},
    "partager": {"fr": "Partager", "ar": "شارك", "en": "Share"},
    "partager_aria": {"fr": "Partager ces sites", "ar": "شارك هذه المواقع", "en": "Share these websites"},
    "facebook": {"fr": "Suivez Clicvia sur Facebook", "ar": "تابعوا Clicvia على فيسبوك", "en": "Follow Clicvia on Facebook"},
    # 29/10/2026 (Ahmed) : lien vers le compte Instagram de l'Immobilier (vidéos des gouvernorats, robot reels), à côté de Facebook
    "instagram": {"fr": "Clicvia Immobilier sur Instagram", "ar": "Clicvia للعقارات على إنستغرام", "en": "Clicvia Real Estate on Instagram"},
    "pied": {"fr": "Sites indépendants, non officiels. Statistiques de visite anonymes, sans cookies. © 2026 — tous droits réservés.",
             "ar": "مواقع مستقلة، غير رسمية. إحصائيات زيارة مجهولة الهوية، دون ملفات تعريف الارتباط. © 2026 — جميع الحقوق محفوظة.",
             "en": "Independent, unofficial websites. Anonymous visit statistics, no cookies. © 2026 — all rights reserved."},
    "langue_aria": {"fr": "Langue", "ar": "اللغة", "en": "Language"},
    "a_propos": {"fr": "Comment fonctionne le site ?", "ar": "كيف يعمل الموقع؟", "en": "How does the site work?"},
    # 28/10/2026 (Ahmed) : petit lien discret vers son tableau de bord privé (protégé par un code, non suivi par Google)
    "prive": {"fr": "Espace privé", "ar": "فضاء خاص", "en": "Private area"},
    # 15/11/2026 (Ahmed : « ajoute un lien pour mon frère avec le site Prix des Eaux ») : lien discret sous la carte Prix des Eaux vers la page
    # PRIVÉE (code) de suivi des prix des gaufrettes, biscuits et chips ; non suivi par Google (rel=nofollow, page noindex)
    "immo_titre": {"fr": "Annonces immobilières", "ar": "إعلانات عقارية", "en": "Property listings"},
    "eau_titre": {"fr": "Prix par marque", "ar": "الأسعار حسب العلامة", "en": "Prices by brand"},
    "concours_titre": {"fr": "Concours par gouvernorat", "ar": "المناظرات حسب الولاية", "en": "Competitions by governorate"},
    "code_titre": {"fr": "Réviser", "ar": "راجع", "en": "Revise"},
    "prive_snacks": {"fr": "🔒 Espace privé des prix", "ar": "🔒 الفضاء الخاص بالأسعار", "en": "🔒 Private price area"},
    # 28/10/2026 (Ahmed) : lien vers les statistiques de visite (GoatCounter ; connexion obligatoire, rien de visible sans compte)
    "stats": {"fr": "Statistiques", "ar": "الإحصائيات", "en": "Statistics"},
    "tous": {"fr": "Tous nos services", "ar": "كل خدماتنا", "en": "All our services"},
    "liste": {"fr": "Services Clicvia", "ar": "خدمات Clicvia", "en": "Clicvia services"},
    # 18/11/2026 : refonte de l'accueil (bandeau, recherche, menu des catégories, promesses, signature du pied de page)
    "surtitre": {"fr": "{n} services pour la Tunisie · français et arabe", "ar": "{n} خدمة لتونس · بالعربية والفرنسية", "en": "{n} services for Tunisia"},
    "cherche_label": {"fr": "Rechercher un service", "ar": "ابحث عن خدمة", "en": "Search for a service"},
    "cherche_ph": {"fr": "Concours, loyer, notaire, salaire…", "ar": "مناظرة، كراء، عدل إشهاد، أجر…", "en": "Tender, rent, notary, salary…"},
    "cherche_vide": {"fr": "Aucun service ne correspond. Essayez un autre mot ou parcourez les catégories.",
                     "ar": "لا توجد خدمة مطابقة. جرّب كلمة أخرى أو تصفّح الأقسام.",
                     "en": "No service matches. Try another word or browse the categories."},
    "cherche_un": {"fr": "1 service correspond", "ar": "خدمة واحدة مطابقة", "en": "1 matching service"},
    "cherche_n": {"fr": "{n} services correspondent", "ar": "{n} خدمات مطابقة", "en": "{n} matching services"},
    "effacer": {"fr": "Effacer", "ar": "مسح", "en": "Clear"},
    "cats_aria": {"fr": "Catégories", "ar": "الأقسام", "en": "Categories"},
    "promesses": {"fr": ["Gratuit pour l'essentiel", "Mis à jour automatiquement", "Sans compte, sans cookies"],
                  "ar": ["مجاني في الأساس", "تحيين آلي", "دون حساب ودون ملفات تعريف الارتباط"],
                  "en": ["Free at the core", "Updated automatically", "No account, no cookies"]},
    "signature": {"fr": "Un besoin, un site. Des services indépendants pour la Tunisie.", "ar": "لكل حاجة موقعها. خدمات مستقلة لتونس.",
                  "en": "One need, one site. Independent services for Tunisia."},
    "accueil_aria": {"fr": "Clicvia, accueil", "ar": "Clicvia، الصفحة الرئيسية", "en": "Clicvia, home"},
    "autre_nom": {"fr": "Clicvia — services pratiques pour la Tunisie", "ar": "Clicvia — خدمات عملية لتونس", "en": "Clicvia — practical services for Tunisia"},
    # 23/11/2026 (Ahmed, « fais » pour CE.5 du cercle économique) : parcours de vie (PARCOURS ci-dessous)
    "projets": {"fr": "Vos projets", "ar": "مشاريعكم", "en": "Your plans"},
    "projets_sous": {"fr": "Un moment de vie, nos sites dans l'ordre où vous en aurez besoin.", "ar": "لكل مرحلة من حياتك، مواقعنا بالترتيب الذي ستحتاجها به.",
                     "en": "One moment in life, our sites in the order you will need them."},
    "etapes": {"fr": "{n} étapes", "ar": "{n} مراحل", "en": "{n} steps"},
}
NOM_LANGUE = [("fr", "Français", "fr"), ("ar", "العربية", "ar"), ("en", "English", "en")]
LOCALE = {"fr": "fr_FR", "ar": "ar_AR", "en": "en_US"}

# 18/11/2026 (refonte de l'accueil, demande d'Ahmed « analyse stratégique et design ») : catégories rangées par BESOIN du visiteur et par
# ordre d'importance (le logement d'abord) ; chaque catégorie a un nom court (menu des catégories) et une phrase qui dit à quoi elle sert.
# L'ordre d'affichage est celui de SITES ci-dessous. « Prix et achats » reste une section à part (Ahmed, 15/11/2026).
THEMES = {
    "maison": {"fr": "Logement et immobilier", "ar": "السكن والعقارات", "en": "Housing and property"},
    # 21/12/2026 (Ahmed : « mets tahlil sur clicvia dans section santé ») : Tahlil, puis médecin à domicile (§ 99)
    "sante": {"fr": "Santé à domicile", "ar": "الصحة في المنزل", "en": "Health at home"},
    "travail": {"fr": "Emploi et marchés publics", "ar": "الشغل والصفقات العمومية", "en": "Jobs and public contracts"},
    "papiers": {"fr": "Papiers, démarches et justice", "ar": "الوثائق والإجراءات والعدالة", "en": "Paperwork, procedures and law"},
    "argent": {"fr": "Argent et budget", "ar": "المال والميزانية", "en": "Money and budget"},
    # 15/11/2026 (Ahmed : « on aura une section pour les sites des prix ») : Prix des Eaux + espace privé des prix des snacks + futurs sites de prix
    "prix": {"fr": "Prix et achats", "ar": "الأسعار والمشتريات", "en": "Prices and shopping"},
    "voiture": {"fr": "Permis et voiture", "ar": "الرخصة والسيارة", "en": "Driving licence and car"},
    "pros": {"fr": "Artisans, fêtes et services", "ar": "الحرفيون والأفراح والخدمات", "en": "Tradespeople, weddings and services"},
    "religion": {"fr": "Religion et patrimoine", "ar": "الدين والتراث", "en": "Religion and heritage"},
    "recherche": {"fr": "Enseignants et chercheurs", "ar": "الأساتذة والباحثون", "en": "Teachers and researchers"},
}
THEMES_COURT = {
    "maison": {"fr": "Logement", "ar": "السكن", "en": "Housing"}, "sante": {"fr": "Santé", "ar": "الصحة", "en": "Health"},
    "travail": {"fr": "Emploi", "ar": "الشغل", "en": "Jobs"},
    "papiers": {"fr": "Papiers", "ar": "الوثائق", "en": "Paperwork"}, "argent": {"fr": "Argent", "ar": "المال", "en": "Money"},
    "prix": {"fr": "Prix", "ar": "الأسعار", "en": "Prices"}, "voiture": {"fr": "Voiture", "ar": "السيارة", "en": "Car"},
    "pros": {"fr": "Artisans", "ar": "الحرفيون", "en": "Services"}, "religion": {"fr": "Religion", "ar": "الدين", "en": "Religion"},
    "recherche": {"fr": "Recherche", "ar": "البحث", "en": "Research"},
}
THEMES_SOUS = {
    "sante": {"fr": "Les analyses chez vous, sans faire la queue.", "ar": "التحاليل في دارك، بلا طابور.", "en": "Lab tests at home, no queue."},
    "maison": {"fr": "Acheter, louer, trouver le bon quartier : les annonces de toute la Tunisie.", "ar": "اشترِ، اكترِ، اختر الحي المناسب: إعلانات كل تونس.", "en": "Buy, rent, find the right neighbourhood: listings from all over Tunisia."},
    "travail": {"fr": "Concours, appels d'offres et tendances, relevés chaque jour.", "ar": "المناظرات وطلبات العروض والاتجاهات، تُجمع كل يوم.", "en": "Competitions, tenders and trends, collected every day."},
    "papiers": {"fr": "Les bons documents et les bons interlocuteurs.", "ar": "الوثائق الصحيحة والمخاطَبون المناسبون.", "en": "The right documents and the right people."},
    "argent": {"fr": "Calculer son salaire et son impôt, suivre ses comptes.", "ar": "احسب أجرك وضريبتك وتابع حساباتك.", "en": "Work out your salary and tax, keep track of your accounts."},
    "prix": {"fr": "Comparer avant d'acheter.", "ar": "قارن قبل أن تشتري.", "en": "Compare before you buy."},
    "voiture": {"fr": "Du code de la route aux annonces de véhicules.", "ar": "من مجلة الطرقات إلى إعلانات المركبات.", "en": "From the highway code to vehicle listings."},
    "pros": {"fr": "Trouver le bon professionnel près de chez vous.", "ar": "اعثر على المهني المناسب قربك.", "en": "Find the right professional near you."},
    "religion": {"fr": "Mosquées, points d'eau et le message de l'Islam.", "ar": "المساجد ونقاط الماء ورسالة الإسلام.", "en": "Mosques, water points and the message of Islam."},
    "recherche": {"fr": "Les conférences scientifiques, leurs dates limites et des données pour la recherche.", "ar": "المؤتمرات العلمية وآجالها وبيانات للبحث العلمي.", "en": "Scientific conferences, their deadlines and research data."},
}
# Mots de la recherche de l'accueil (en plus du nom et de la description de la carte) : ce que les gens tapent, en français, en arabe,
# en anglais et en tunisien. Les accents et les majuscules ne comptent pas (assets/accueil.js).
MOTS = {
    # PLATEFORMES § 99 : début (mots) (fabriqué par « plateforme mise en relation/moteur/inscrire.py » d'après services.json : ne pas modifier à la main)
    "tahlil": "tahlil analyse analyses labo laboratoire prise de sang domicile infirmier infirmière bilan sanguin nfs glycémie prélèvement à domicile تحليل تحاليل مخبر سحب الدم في المنزل ممرض tahalil blood test home nurse",
    "tbib": "tbib médecin medecin docteur généraliste à domicile visite médicale consultation à domicile urgence nuit week-end ordonnance certificat طبيب طبيب في المنزل زيارة طبيب doctor home visit",
    # PLATEFORMES § 99 : fin (mots)
    "immobilier": "appartement maison villa terrain louer location vendre vente achat loyer s+1 s+2 s+3 bureau local commerce usine annonce prix m2 quartier estimer شقة منزل أرض كراء بيع عقار dar kra flat house rent",
    "monagent": "agent immobilier chercher logement phrase tunisien dar kra appartement وكيل عقار بحث سكن",
    "concours": "concours emploi travail fonction publique recrutement poste مناظرة مناظرات انتداب شغل وظيفة job exam",
    "appels-offres": "appel offre marché public tender soumission enchère entreprise btp صفقة طلب عروض بتة مزاد",
    "tendances": "tendance google recherche trends idée projet entrepreneur اتجاهات بحث غوغل",
    "documents": "document papier attestation contrat modèle pdf formulaire demande procuration bail وثيقة وثائق عقد مطلب شهادة نموذج",
    "avocats": "avocat notaire huissier traducteur justice tribunal juriste محامي عدل إشهاد عدل منفذ مترجم محكمة lawyer",
    "outils": "salaire net brut impôt irpp crédit calcul cnss retenue auto-entrepreneur calculatrice أجر ضريبة قرض حساب salary tax loan",
    "comptes": "budget dépenses loyer compte argent rappel أموال مصاريف ميزانية حسابات money",
    "comptables": "comptable expert-comptable fiscal impôt déclaration محاسب خبير محاسب جباية accountant",
    "entreprises": "entreprise société grossiste gros fournisseur distributeur import export usine industrie btp شركة شركات تاجر جملة مزود توريد تصدير مصنع company wholesaler supplier",
    "prix-eau": "eau minérale bouteille pack prix magasin comparer stika sabrine safia ماء معدني قارورة أسعار water price",
    "hygiene": "lessive javel vaisselle nettoyage entretien ménage hygiène papier toilette couches shampoing savon dentifrice déodorant prix livraison غسيل جافال تنظيف نظافة حفاظات شامبو صابون detergent cleaning",
    "code": "code route permis examen panneau amende conduite سياقة رخصة مجلة الطرقات امتحان علامات driving licence",
    "auto-ecoles": "auto-école permis conduite moniteur مدرسة سياقة رخصة driving school",
    "voiture": "voiture vignette visite technique assurance vidange carburant essence prix سيارة معلوم الجولان فحص فني تأمين بنزين car fuel",
    "pros": "artisan plombier électricien menuisier peintre médecin dentiste pharmacie clinique professionnel حرفي سباك كهربائي نجار طبيب صيدلية plumber doctor",
    "mariage": "mariage fête salle photographe traiteur pâtisserie coiffure beauté robe عرس زواج قاعة أفراح مصور حلويات wedding",
    "mosquees": "mosquée prière salle jumua carte proche مسجد جامع مصلى صلاة mosque prayer",
    "eau": "point eau source fontaine robinet majel puits عين سبالة حنفية ماجل ماء water spring fountain",
    "prophete": "prophète vie sira sunnah hadith bukhari mohammed prophet سيرة النبي محمد حديث البخاري سنة",
    "message": "islam coran message religion découvrir musulman إسلام قرآن رسالة quran",
    "visa": "visa schengen rendez-vous rdv tls tlscontact vfs bls ambassade consulat france italie allemagne espagne canada usa londres تأشيرة فيزا موعد سفارة",
    "conferences": "conférence colloque congrès scientifique recherche comptabilité finance islamique date limite call for papers مؤتمر ندوة بحث علمي",
    "data": "données base de données recherche chercheur banque islamique banques islamiques finance islamique états financiers audit gouvernance charia esg panel excel stata thèse doctorat dataset research data islamic bank sharia بنوك إسلامية مالية إسلامية قوائم مالية حوكمة شرعية بيانات بحث",
}
# « ar » / « en » : adresse du site dans cette langue. "?" = même adresse + ?lang=xx ; "dossier" = sous-dossier xx/ ; absent = le site
# n'a pas cette langue (on ouvre alors son accueil, et la carte indique ses langues).
FR_AR = {"ar": "?"}
SITES = [
    # Plateformes de mise en relation (§ 99) : carte = site des patients seulement (§ 99.7 : jamais de lien vers les pages partenaires ni l'annuaire).
    # PLATEFORMES § 99 : début (fabriqué par « plateforme mise en relation/moteur/inscrire.py » d'après services.json : ne pas modifier à la main)
    ("sante", "tahlil", "tahlil", {"ar": "dossier"}, {"fr": "Tahlil · Analyses à domicile", "ar": "تحليل · التحاليل في المنزل", "en": "Tahlil · Lab tests at home"}, {"fr": "Un infirmier vient faire votre prise de sang chez vous et dépose les tubes à votre laboratoire.", "ar": "ممرض يأتي إلى منزلك لسحب الدم ويوصل الأنابيب إلى مخبرك.", "en": "A nurse takes your blood sample at home and drops the tubes at your lab."}),
    ("sante", "tbib", "tbib", {"ar": "dossier"}, {"fr": "Tbib · Médecin à domicile", "ar": "طبيب · طبيب في المنزل", "en": "Tbib · Doctor at home"}, {"fr": "Un médecin généraliste vient chez vous, sans attendre au cabinet.", "ar": "طبيب عام يأتي إلى منزلك، دون انتظار في العيادة.", "en": "A general practitioner visits you at home, no waiting room."}),
    # PLATEFORMES § 99 : fin
    ("voiture", "code", "code-route-tunisie", FR_AR,
     {"fr": "Code de la route Tunisie", "ar": "مجلة الطرقات تونس", "en": "Tunisia Highway Code"},
     {"fr": "Leçons, panneaux, entraînement, examen blanc et amendes.", "ar": "دروس، علامات، تمارين، امتحان تجريبي وخطايا.",
      "en": "Lessons, road signs, practice, mock exam and fines."}),
    ("voiture", "auto-ecoles", "auto-ecoles-tunisie", FR_AR,
     {"fr": "Auto-écoles Tunisie", "ar": "مدارس تعليم السياقة تونس", "en": "Driving schools Tunisia"},
     {"fr": "Trouver une auto-école près de chez vous, dans les 24 gouvernorats.", "ar": "اعثر على مدرسة تعليم سياقة قريبة منك، في الولايات الـ24.",
      "en": "Find a driving school near you, in all 24 governorates."}),
    ("voiture", "voiture", "ma-voiture-tunisie", FR_AR,
     {"fr": "Auto Moto Tunisie", "ar": "أوتو موتو تونس", "en": "Auto Moto Tunisia"},
     {"fr": "Annonces de véhicules avec avis de prix, prix du marché et du neuf, pièces et garages ; vos échéances et rappels.",
      "ar": "إعلانات المركبات مع رأي في السعر، أسعار السوق والجديد، قطع الغيار والورشات؛ مواعيدك وتذكيراتك.",
      "en": "Vehicle listings with a price opinion, market and new-car prices, parts and garages; your deadlines and reminders."}),
    ("papiers", "documents", "documents-tunisie", {"ar": "racine"},   # 16/12/2026 (§ 73) : arabe à la racine, français sous fr/
     {"fr": "Documents Tunisie", "ar": "وثائق تونس", "en": "Documents Tunisia"},
     {"fr": "Modèles prêts à remplir en PDF (français et arabe) et les étapes expliquées.", "ar": "نماذج جاهزة للتعمير بصيغة PDF (بالعربية والفرنسية) مع شرح المراحل.",
      "en": "Ready-to-fill PDF templates (French and Arabic) with the steps explained."}),
    ("papiers", "visa", "visa-tunisie", {},     # 14/12/2026 : français seulement (décision d'Ahmed)
     {"fr": "Visa Tunisie", "ar": "التأشيرة من تونس", "en": "Visa from Tunisia"},
     {"fr": "Rendez-vous TLS, VFS, BLS, documents et frais pour 7 pays, depuis la Tunisie (site non officiel).",
      "ar": "مواعيد TLS وVFS وBLS، الوثائق والمعاليم لـ7 بلدان، انطلاقًا من تونس (موقع غير رسمي).",
      "en": "TLS, VFS, BLS appointments, documents and fees for 7 countries, from Tunisia (unofficial site)."}),
    ("papiers", "avocats", "avocats-notaires-tunisie", FR_AR,
     {"fr": "Avocats et notaires Tunisie", "ar": "محامون وعدول إشهاد تونس", "en": "Lawyers and notaries Tunisia"},
     {"fr": "Avec huissiers et traducteurs, par gouvernorat.", "ar": "مع العدول المنفذين والمترجمين، حسب الولاية.",
      "en": "Lawyers, notaries, bailiffs and translators, by governorate."}),
    ("argent", "outils", "outils-pratiques-tunisie", FR_AR,
     {"fr": "Outils pratiques Tunisie", "ar": "أدوات عملية تونس", "en": "Practical tools Tunisia"},
     {"fr": "Salaire net, impôt sur le revenu, crédit, auto-entrepreneur, retenue à la source.", "ar": "الأجر الصافي، الضريبة على الدخل، القرض، المبادر الذاتي، الخصم من المورد.",
      "en": "Net salary, income tax, loan, self-employed status, withholding tax."}),
    ("argent", "comptables", "comptables-tunisie", FR_AR,
     {"fr": "Comptables Tunisie", "ar": "محاسبون تونس", "en": "Accountants Tunisia"},
     {"fr": "Experts et conseillers fiscaux, par gouvernorat.", "ar": "خبراء ومستشارون جبائيون، حسب الولاية.",
      "en": "Accountants, chartered accountants and tax advisers, by governorate."}),
    ("travail", "appels-offres", "appels-offres-tunisie", FR_AR,
     {"fr": "Appels d'offres Tunisie", "ar": "طلبات العروض تونس", "en": "Public tenders Tunisia"},
     {"fr": "Chaque jour, par métier et par gouvernorat, et les ventes aux enchères.", "ar": "كل يوم، حسب المهنة والولاية، والبيوعات بالمزاد.",
      "en": "Today's public tenders, by trade and by governorate, and auction sales."}),
    ("travail", "entreprises", "entreprises-tunisie", FR_AR,
     {"fr": "Entreprises Tunisie", "ar": "الشركات في تونس", "en": "Companies Tunisia"},
     {"fr": "Grossistes, fournisseurs, import-export et sociétés, par gouvernorat.", "ar": "تجار الجملة، المزودون، التوريد والتصدير والشركات، حسب الولاية.",
      "en": "Wholesalers, suppliers, import-export and companies, by governorate."}),
    ("travail", "tendances", "tendances-tunisie", {"ar": "dossier", "en": "dossier"},     # anglais depuis le 03/11/2026
     {"fr": "Tendances de recherche en Tunisie", "ar": "اتجاهات البحث في تونس", "en": "Search trends in Tunisia"},
     {"fr": "Ce que les Tunisiens cherchent sur Google chaque jour : recherches en hausse, nouveautés, catégories, opportunités pour les entrepreneurs.",
      "ar": "ماذا يبحث التونسيون على غوغل كل يوم: بحوث صاعدة، جديد، فئات، فرص لأصحاب المشاريع.",
      "en": "What Tunisians search on Google every day: rising searches, new topics, categories, opportunities for entrepreneurs."}),
    ("travail", "concours", "alerte-concours-tunisie", FR_AR,
     {"fr": "Alerte Concours Tunisie", "ar": "تنبيه المناظرات تونس", "en": "Competition Alert Tunisia"},
     {"fr": "Ouverts aujourd'hui, par gouvernorat et par métier : date limite, postes et lien officiel.", "ar": "المفتوحة اليوم، حسب الولاية والمهنة: آخر أجل، الخطط والرابط الرسمي.",
      "en": "All open civil-service competitions, by governorate and by trade: deadline, posts and official link."}),
    ("maison", "immobilier", "immobilier-tunis", FR_AR,
     {"fr": "Immobilier Tunisie", "ar": "عقارات تونس", "en": "Property Tunisia"},
     {"fr": "Logements, bureaux, commerces, usines et terrains à vendre ou à louer dans les 24 gouvernorats ; déposez votre annonce gratuitement.",
      "ar": "مساكن، مكاتب، محلات، مصانع وأراضٍ للبيع أو للكراء في الولايات الـ24؛ انشر إعلانك مجانًا.",
      "en": "Homes, offices, shops, factories and land for sale or rent in all 24 governorates; post your listing for free."}),
    ("maison", "monagent", "mon-agent-immobilier", FR_AR,
     {"fr": "Mon agent immobilier", "ar": "وكيلي العقاري", "en": "My property agent"},
     {"fr": "Décrivez en une phrase le bien que vous cherchez, en français, en arabe ou en tunisien : toutes les annonces de Tunisie qui correspondent.",
      "ar": "صف في جملة واحدة العقار الذي تبحث عنه، بالعربية أو الفرنسية أو التونسية: كل إعلانات تونس المطابقة.",
      "en": "Describe the property you want in one sentence, in French, Arabic or Tunisian: every matching listing in Tunisia."}),
    ("argent", "comptes", "mes-comptes-tunisie", FR_AR,
     {"fr": "Mes comptes", "ar": "حساباتي", "en": "My accounts"},
     {"fr": "Loyers, salaire, dépenses, impôt et rappels sur votre téléphone. Gratuit 3 mois.", "ar": "الكراءات، الأجر، المصاريف، الضريبة وتذكيرات على هاتفك. مجانًا لمدة 3 أشهر.",
      "en": "Rents, salary, expenses, tax and reminders on your phone. Free for 3 months."}),
    ("pros", "pros", "professionnels-tunisie", FR_AR,
     {"fr": "Professionnels Tunisie", "ar": "المهنيون تونس", "en": "Professionals Tunisia"},
     {"fr": "Artisans, garages et tous les métiers, gouvernorat par gouvernorat.", "ar": "دليل مجاني للحرفيين والمهنيين، ولاية بولاية.",
      "en": "Free directory of tradespeople and professionals, governorate by governorate."}),
    ("pros", "mariage", "mariage-tunisie", FR_AR,
     {"fr": "Mariage Tunisie", "ar": "الزواج تونس", "en": "Wedding Tunisia"},
     {"fr": "Salles des fêtes, photographes, traiteurs, pâtisseries, coiffure et beauté.", "ar": "قاعات أفراح، مصورون، ممونون، حلويات، حلاقة وتجميل.",
      "en": "Wedding halls, photographers, caterers, pastry shops, hair and beauty."}),
    ("prix", "prix-eau", "prix-eaux-tunisie", FR_AR,
     {"fr": "Prix des Eaux de Tunisie", "ar": "أسعار المياه في تونس", "en": "Water prices in Tunisia"},
     {"fr": "Les prix de l'eau minérale dans les magasins, comparés chaque jour.", "ar": "أسعار المياه المعدنية في المغازات، مقارنة كل يوم.",
      "en": "Mineral water prices in the shops, compared every day."}),
    ("prix", "hygiene", "prix-hygiene-maison", FR_AR,
     {"fr": "Prix Hygiène & Maison", "ar": "أسعار مواد التنظيف والنظافة", "en": "Cleaning & hygiene prices"},
     {"fr": "Lessive, javel, vaisselle, papier, couches, shampoing… les prix des grandes surfaces chaque jour, et la commande livrée partout en Tunisie.",
      "ar": "غسيل، جافال، أوانٍ، ورق، حفاظات، شامبو… أسعار المساحات الكبرى كل يوم، والطلب مع التوصيل إلى كامل تونس.",
      "en": "Detergent, bleach, dish soap, paper, nappies, shampoo… supermarket prices every day, and orders delivered anywhere in Tunisia."}),
    ("religion", "mosquees", "mosquees-tunisie", {"ar": "dossier", "en": "dossier", "plus": 21},
     {"fr": "Mosquées en Tunisie", "ar": "مساجد تونس", "en": "Mosques in Tunisia"},
     {"fr": "Sur une carte avec les salles de prière, la plus proche de vous, et l'histoire des plus grandes (21 langues).",
      "ar": "كل المساجد والمصليات على خريطة، الأقرب إليك، وتاريخ المساجد الكبرى (21 لغة).",
      "en": "Every mosque and prayer room on a map, the nearest one to you, and the history of the great mosques (21 languages)."}),
    ("religion", "eau", "points-eau-tunisie", {"ar": "dossier", "en": "dossier", "plus": 21},
     {"fr": "Points d'eau Tunisie", "ar": "نقاط الماء في تونس", "en": "Water Points Tunisia"},
     {"fr": "Carte des sources, fontaines, robinets publics et majels ; trouvez le plus proche, signalez-en un.", "ar": "خريطة العيون والسبّالات والحنفيات العمومية والمواجل؛ اعثر على الأقرب، وبلّغ عن نقطة.",
      "en": "Map of springs, drinking fountains, public taps and rainwater cisterns; find the nearest one, report one."}),
    ("religion", "message", "le-message", {"en": "?", "plus": 19, "sans_ar": True},
     {"fr": "The Message — الرسالة", "ar": "The Message — الرسالة", "en": "The Message — الرسالة"},
     {"fr": "Découvrir l'Islam, le Coran et son message, en 19 langues (français, anglais, espagnol…).", "ar": "اكتشف الإسلام والقرآن ورسالته، بـ19 لغة (الفرنسية، الإنجليزية، الإسبانية…).",
      "en": "Discover Islam, the Quran and its message, in 19 languages (English, French, Spanish…)."}),
    ("religion", "prophete", "prophete-clicvia", {"ar": "racine", "en": "dossier"},   # 21/12/2026 : arabe à la racine, anglais sous en/, français sous fr/ (§ 73.7)
     {"fr": "كأنك معه — Vie du Prophète ﷺ", "ar": "كأنك معه — سيرة النبي ﷺ", "en": "كأنك معه — Life of the Prophet ﷺ"},
     {"fr": "Sa vie en scènes, ses paroles mot pour mot tirées de Sahih al-Bukhari.",
      "ar": "حياته ﷺ مشهدًا مشهدًا، وكل كلمة قالها منقولة حرفيًا من صحيح البخاري.",
      "en": "His life in scenes, his words quoted verbatim from Sahih al-Bukhari."}),
    ("recherche", "conferences", "conferences-alertes", {"ar": "?", "en": "?"},
     {"fr": "Conference Radar · Radar des conférences", "ar": "رادار المؤتمرات · Conference Radar", "en": "Conference Radar"},
     {"fr": "Dates limites à venir : comptabilité, finance, finance islamique et sciences (EN, FR, AR).",
      "ar": "المؤتمرات العلمية القادمة وآخر الآجال، منها المحاسبة والمالية والمالية الإسلامية (EN، FR، AR).",
      "en": "Upcoming scientific conferences and deadlines, including accounting, finance and Islamic finance (EN, FR, AR)."}),
    # 18/12/2026 (D-021 d'Ahmed, accord de Fatma : site ouvert) : base de données de recherche, en ANGLAIS seulement. § 73.7 : site sans
    # autre langue = son adresse unique depuis les 3 pages ; la description française et arabe dit que le site est en anglais.
    ("recherche", "data", "fatma-data-platform", {"seul": "EN"},
     {"fr": "Islamic Finance Research Data", "ar": "Islamic Finance Research Data · بيانات للباحثين", "en": "Islamic Finance Research Data"},
     {"fr": "Base de données gratuite des banques islamiques : états financiers, audit, gouvernance charia et ESG, avec la page source de chaque valeur (site en anglais).",
      "ar": "قاعدة بيانات مجانية للبنوك الإسلامية: القوائم المالية والتدقيق والحوكمة الشرعية والمؤشرات البيئية والاجتماعية، مع صفحة المصدر لكل قيمة (الموقع بالإنجليزية).",
      "en": "Free database of Islamic banks: financial statements, audit, Sharia governance and ESG, with the source page of every value. Excel and Stata."}),
]
# 23/12/2026 (Ahmed : « des connaisseurs du hadith m'ont dit de ne pas publier avant d'avoir vérifié tous les hadiths ; une faute de
# frappe, une virgule ou une voyelle peut changer le sens ; c'est dangereux de publier ce que le Prophète ﷺ n'a pas dit ») : site SUSPENDU,
# retiré de l'accueil, de la recherche, du plan et des contrôles jusqu'à la vérification par des connaisseurs (PROPHETE.VERIF).
SUSPENDUS = {"prophete"}
SITES = [s for s in SITES if s[1] not in SUSPENDUS]
# ordre d'affichage = ordre des catégories (tri stable : l'ordre des sites dans une catégorie est celui de la liste)
SITES.sort(key=lambda x: list(THEMES).index(x[0]))


# 21/11/2026 (Ahmed : « je veux plus de vues, surtout l'immobilier ») : Google a enregistré l'accueil du portail et y revient souvent,
# mais n'a pas encore enregistré les pages des sites. Sous certaines cartes : raccourcis vers les pages les plus utiles du site
# (liens directs pour le visiteur, et chemin pour Google). Chaque site a une adresse par langue : ar/<chemin> ; anglais = français.
# (chemin, français, arabe [, anglais]) ; titre = clé de TEXTES.
_GOUV = {"tunis": ("Tunis", "تونس"), "ariana": ("Ariana", "أريانة"), "ben-arous": ("Ben Arous", "بن عروس"), "nabeul": ("Nabeul", "نابل"),
         "sousse": ("Sousse", "سوسة"), "sfax": ("Sfax", "صفاقس"), "monastir": ("Monastir", "المنستير"), "bizerte": ("Bizerte", "بنزرت"),
         "kairouan": ("Kairouan", "القيروان"), "medenine": ("Médenine (Djerba)", "مدنين (جربة)")}
RACCOURCIS = {
    "immobilier": ("immo_titre", [(f"{g}/", *_GOUV[g]) for g in ("tunis", "ariana", "ben-arous", "nabeul", "sousse", "sfax", "monastir", "bizerte", "medenine")]
                   + [("rapports/", "Prix de l’immobilier du mois", "أسعار العقارات هذا الشهر", "This month's property prices")]),
    "prix-eau": ("eau_titre", [(f"marque/{m}/", n, n) for m, n in (("safia", "Safia"), ("sabrine", "Sabrine"), ("marwa", "Marwa"), ("aqualine", "Aqualine"),
                                                                    ("cristaline", "Cristaline"), ("melliti", "Melliti"))]
                 + [("prix-stika/", "Prix de la stika", "سعر الستيكة", "Price of a pack"), ("quelle-eau/", "Quelle eau choisir ?", "أي ماء تختار؟", "Which water to choose?")]),
    "concours": ("concours_titre", [(f"gouvernorat/{g}/", *_GOUV[g]) for g in ("tunis", "ariana", "sousse", "sfax", "nabeul", "monastir", "kairouan", "bizerte")]
                 + [("gouvernorat/national/", "Concours nationaux", "المناظرات الوطنية", "National competitions")]),
    "code": ("code_titre", [("examen/", "Examen blanc", "امتحان تجريبي", "Mock exam"), ("entrainement/", "Entraînement", "تدريب", "Practice"),
                            ("panneaux/", "Panneaux", "الإشارات", "Road signs"), ("lecons/", "Leçons", "الدروس", "Lessons"),
                            ("amendes/", "Amendes", "الخطايا", "Fines"), ("permis/", "Permis", "رخصة السياقة", "Driving licence")]),
}


# 23/11/2026 (Ahmed : « fais » pour la solution CE.5 du cercle économique, `cercle economique Clicvia.md` § 2 de projets-ahmed) :
# PARCOURS DE VIE sur l'accueil, partie « Vos projets » placée avant les catégories. Autre angle que les 9 catégories (règle § 42) :
# un moment de vie = nos sites dans l'ordre logique. Chaque parcours est une partie repliée (règle § 66 : titre + nombre d'étapes).
# Chaque clic est compté dans GoatCounter : événement « lien-site/portail-<site> » (assets/accueil.js, règle CE.1).
# The Message, Mosquées et Points d'eau restent hors de ces parcours (hors du cercle commercial, § 4 du document).
# (identifiant, titre, [(sous-domaine du site, ce qu'on y fait)]) ; le nom du site vient de SITES.
PARCOURS = [
    ("logement", {"fr": "J'achète ou je loue un logement", "ar": "أشتري أو أكتري مسكنًا", "en": "Buying or renting a home"}, [
        ("immobilier", {"fr": "Voir les annonces et les prix du quartier", "ar": "شاهد الإعلانات وأسعار الحي", "en": "See the listings and neighbourhood prices"}),
        ("monagent", {"fr": "Décrire en une phrase ce que vous cherchez", "ar": "صف في جملة ما تبحث عنه", "en": "Describe what you want in one sentence"}),
        ("outils", {"fr": "Calculer les mensualités du crédit", "ar": "احسب أقساط القرض", "en": "Work out the loan repayments"}),
        ("avocats", {"fr": "Trouver un notaire ou un avocat pour l'acte", "ar": "اعثر على عدل إشهاد أو محامٍ للعقد", "en": "Find a notary or a lawyer for the deed"}),
        ("pros", {"fr": "Déménagement, travaux, artisans", "ar": "النقل والأشغال والحرفيون", "en": "Moving, building work, tradespeople"}),
        ("comptes", {"fr": "Suivre le loyer et le budget", "ar": "تابع الكراء والميزانية", "en": "Keep track of rent and budget"})]),
    ("mariage", {"fr": "Je me marie", "ar": "أستعدّ للزواج", "en": "Getting married"}, [
        ("mariage", {"fr": "Salles, photographes, traiteurs, beauté", "ar": "القاعات والمصوّرون والممونون والتجميل", "en": "Halls, photographers, caterers, beauty"}),
        ("comptes", {"fr": "Tenir le budget du mariage", "ar": "تابع ميزانية الزواج", "en": "Keep the wedding budget"}),
        ("immobilier", {"fr": "Trouver votre premier logement", "ar": "اعثر على مسكنك الأول", "en": "Find your first home"}),
        ("hygiene", {"fr": "Entretien et hygiène, livrés chez vous", "ar": "جهّز البيت مع التوصيل", "en": "Stock up the home, delivered"})]),
    ("voiture", {"fr": "Je passe le permis, j'achète une voiture", "ar": "أجتاز الرخصة وأشتري سيارة", "en": "Getting a licence and a car"}, [
        ("code", {"fr": "Réviser le code et passer l'examen blanc", "ar": "راجع مجلة الطرقات واجتز الامتحان التجريبي", "en": "Revise the code and take the mock exam"}),
        ("auto-ecoles", {"fr": "Choisir une auto-école près de chez vous", "ar": "اختر مدرسة سياقة قريبة منك", "en": "Choose a driving school near you"}),
        ("outils", {"fr": "Calculer le crédit de la voiture", "ar": "احسب قرض السيارة", "en": "Work out the car loan"}),
        ("voiture", {"fr": "Vignette, visite technique, assurance : les rappels", "ar": "معلوم الجولان والفحص الفني والتأمين: التذكيرات", "en": "Road tax, roadworthiness test, insurance: reminders"})]),
    ("emploi", {"fr": "Je cherche un emploi", "ar": "أبحث عن شغل", "en": "Looking for a job"}, [
        ("concours", {"fr": "Ouverts près de chez vous", "ar": "المناظرات المفتوحة قربك", "en": "Open competitions near you"}),
        ("documents", {"fr": "Préparer la demande d'emploi et les attestations", "ar": "حضّر مطلب الشغل والشهادات", "en": "Prepare the job application and certificates"}),
        ("outils", {"fr": "Calculer le salaire net proposé", "ar": "احسب الأجر الصافي المقترح", "en": "Work out the net salary offered"})]),
    ("maison", {"fr": "La maison au quotidien", "ar": "البيت كل يوم", "en": "Everyday home"}, [
        ("hygiene", {"fr": "Comparer lessive, javel, couches… et commander", "ar": "قارن الغسيل والجافال والحفاظات… واطلب", "en": "Compare detergent, bleach, nappies… and order"}),
        ("prix-eau", {"fr": "Le prix de l'eau minérale, magasin par magasin", "ar": "سعر الماء المعدني، مغازة بمغازة", "en": "Mineral water prices, shop by shop"}),
        ("comptes", {"fr": "Suivre les dépenses du mois", "ar": "تابع مصاريف الشهر", "en": "Keep track of the month's spending"})]),
]
HORS_CERCLE = {"message", "mosquees", "eau", "prophete"}


def parcours(l):
    """Partie « Vos projets » de l'accueil : un <details> replié par parcours (titre + nombre d'étapes), liste numérotée de liens."""
    T = lambda k: TEXTES[k][l]
    site = {x[1]: x for x in SITES}
    blocs = []
    for pid, titre, etapes in PARCOURS:
        lis = []
        for sous, quoi in etapes:
            if sous not in site or sous in HORS_CERCLE:
                raise SystemExit(f"parcours {pid} : site inconnu ou hors du cercle : {sous}")
            _, _, _, regle, nom, _ = site[sous]
            lis.append(f'<li><a href="{adresse(sous, regle, l)}" data-lien="portail-{sous}"><strong>{E(nom[l])}</strong><span>{E(insecable(l, quoi[l]))}</span></a></li>')
        blocs.append(f'<details class="parcours" id="parcours-{pid}"><summary><span class="p-titre">{E(insecable(l, titre[l]))}</span>'
                     f'<span class="p-nb">{E(T("etapes").format(n=len(etapes)))}</span></summary><ol>{"".join(lis)}</ol></details>')
    return (f'<section class="cat projets" id="projets" aria-labelledby="t-projets"><div class="cat-tete"><h2 class="theme" id="t-projets">{E(T("projets"))}</h2>'
            f'<p class="cat-sous">{E(T("projets_sous"))}</p></div>\n<div class="parcours-liste">' + "\n".join(blocs) + "</div></section>")


def raccourcis(sous, l):
    if sous not in RACCOURCIS:
        return ""
    T = lambda k: TEXTES[k][l]
    cle, liste = RACCOURCIS[sous]
    base = f"https://{sous}.clicvia.com/" + ("ar/" if l == "ar" else "")
    def nom(x):
        return x[2] if l == "ar" else (x[3] if l == "en" and len(x) > 3 else x[1])
    liens = [f'<a href="{base}{x[0]}">{E(nom(x))}</a>' for x in liste]
    return (f'<nav class="raccourcis" aria-label="{E(T(cle))}"><span>{E(T(cle))} :</span> '
            + '<span class="r-sep" aria-hidden="true"> · </span>'.join(liens) + "</nav>")


def adresse(sous, regle, l):
    u = f"https://{sous}.clicvia.com/"
    r = regle.get(l)
    if regle.get("seul_ar"):            # site en arabe seulement (prophete.clicvia.com, 21/12/2026) : même adresse dans les 3 langues
        return u
    if regle.get("ar") == "racine":     # Documents : l'arabe est à la racine, le français (et l'anglais) sous fr/ (§ 73, même langue que la page)
        return u if l == "ar" else u + ("en/" if l == "en" and regle.get("en") == "dossier" else "fr/")
    return u if l == "fr" or not r else (u + l + "/" if r == "dossier" else u + "?lang=" + l)


def langues_du_site(regle):
    """Petite étiquette de la carte, sur la page anglaise seulement : dans quelles langues est le site."""
    if regle.get("plus"):
        return f"{regle['plus']} languages"
    if regle.get("seul"):     # site dans une seule langue (FATMA Research Data : anglais)
        return regle["seul"]
    return " · ".join(x for x, ok in (("EN", regle.get("en")), ("FR", True), ("AR", regle.get("ar"))) if ok)


def lire(p):
    return io.open(os.path.join(RACINE, p), encoding="utf-8", newline="").read()


VERSIONS = {}


def versionner(html):
    """§ 89 (15/12/2026) : chaque fichier local de /assets/ reçoit ?v=<empreinte de son contenu> (comme visa : v_css / v_js). Un fichier
    changé = une nouvelle adresse, donc le navigateur peut le garder longtemps (cache long de Cloudflare sur les adresses avec ?v=)."""
    def v(m):
        chemin = m.group(2)
        if chemin not in VERSIONS:
            f = os.path.join(RACINE, chemin.lstrip("/"))
            VERSIONS[chemin] = hashlib.sha1(open(f, "rb").read()).hexdigest()[:10] if os.path.isfile(f) else None
        return m.group(1) + chemin + (f"?v={VERSIONS[chemin]}" if VERSIONS[chemin] else "")
    return re.sub(r'((?:src|href|poster)="|url\()(/assets/[^"?)#\s]+)(?:\?v=[0-9a-f]+)?', v, html)


def ecrire(p, t):
    if p.endswith(".html"):
        t = versionner(t)
    os.makedirs(os.path.dirname(os.path.join(RACINE, p)) or RACINE, exist_ok=True)
    io.open(os.path.join(RACINE, p), "w", encoding="utf-8", newline="\n").write(t)


def titre_seo(t, maxi=60):
    """SEO (08/11/2026, plan d'Ahmed pour tous les sites) ; LANGUES.LIENS (10/12/2026) : titre <= 60 caractères (70 en arabe), jamais de « … » :
    coupe au dernier séparateur (« : », « — », « (») avant la limite, sinon au dernier mot entier."""
    if len(t) <= maxi:
        return t
    for sep in (" : ", ": ", " — ", " (", " – ", " | "):
        i = t.rfind(sep, 0, maxi)
        if i >= 25:
            return t[:i].rstrip(" ,;:—-")
    return t[:maxi + 1].rsplit(" ", 1)[0].rstrip(" ,;:—-(")


def desc_seo(d, maxi=155):
    """Description <= 155 caractères (LANGUES.LIENS, 10/12/2026 ; 165 avant) : fin de la dernière phrase entière si possible,
    sinon dernier morceau de phrase entier (« , »), jamais de « … »."""
    if len(d) <= maxi:
        return d
    coupe = d[:maxi + 1]
    i = max(coupe.rfind(". "), coupe.rfind("۔ "), coupe.rfind("。"))
    if i >= 60:
        return coupe[:i + 1]
    j = max(coupe.rfind(", "), coupe.rfind("، "), coupe.rfind(" ; "), coupe.rfind(" — "))
    if j >= 60:
        return coupe[:j].rstrip(" ,;:—-(،") + "."
    return d[:maxi].rsplit(" ", 1)[0].rstrip(" ,;:—-(،") + "."


def tete_page(l, gabarit, titre, description, og_titre, og_description, url_de, ld):
    """En-tête technique (meta, CSP, GoatCounter, scripts) commun à l'accueil et à « Comment fonctionne le site ? »."""
    url = url_de(l)
    titre, description = titre_seo(titre, 70 if l == "ar" else 60), desc_seo(description)
    tete, _, _ = gabarit.partition("<body>")
    hreflang = "".join(f'<link rel="alternate" hreflang="{x}" href="{url_de(x)}">\n' for x in LANGUES) \
        + f'<link rel="alternate" hreflang="x-default" href="{url_de("fr")}">\n'
    rempl = [
        (r'<html lang="fr" translate="no">', f'<html lang="{l}"{RTL if l == "ar" else ""} translate="no">'),
        # LANGUES.LIENS (10/12/2026) : Bing lit d'abord content-language et <html lang> (hreflang n'est pour lui qu'un indice faible)
        (r'<meta charset="utf-8">', f'<meta charset="utf-8">\n<meta http-equiv="content-language" content="{l}">'),
        (r"<title>.*?</title>", f"<title>{E(titre)}</title>"),
        (r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{E(description)}">'),
        (r'<link rel="canonical" href="[^"]*">\n(?:<link rel="alternate"[^\n]*\n)*', f'<link rel="canonical" href="{url}">\n' + hreflang),
        (r'<script type="application/ld\+json">.*?</script>', '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + "</script>"),
        (r'<meta property="og:title" content="[^"]*">', f'<meta property="og:title" content="{E(og_titre)}">'),
        (r'<meta property="og:description" content="[^"]*">', f'<meta property="og:description" content="{E(og_description)}">'),
        (r'<meta property="og:url" content="[^"]*">', f'<meta property="og:url" content="{url}">'),
        (r'<meta property="og:locale" content="[^"]*">(?:<meta property="og:locale:alternate" content="[^"]*">)*',
         f'<meta property="og:locale" content="{LOCALE[l]}">' + "".join(f'<meta property="og:locale:alternate" content="{LOCALE[x]}">' for x in LANGUES if x != l)),
        (r'<meta name="twitter:title" content="[^"]*">', f'<meta name="twitter:title" content="{E(og_titre)}">'),
        (r'<link rel="icon" href="assets/logo.svg"', '<link rel="icon" href="/assets/logo.svg"'),
        (r'<link rel="icon" href="favicon.ico"', '<link rel="icon" href="/favicon.ico"'),
        (r'<link rel="apple-touch-icon" href="assets/', '<link rel="apple-touch-icon" href="/assets/'),
        (r'<script defer src="/assets/portail.js"></script>', '<script defer src="/assets/portail.js"></script>\n<script defer src="/assets/langue.js"></script>\n<script defer src="/assets/accueil.js"></script>'),
    ]
    for motif, par in rempl:
        tete, n = re.subn(motif, lambda m, par=par: par, tete, count=1, flags=re.S)
        if n != 1:
            raise SystemExit(f"gabarit : motif introuvable : {motif[:60]}")
    if l == "ar":   # § 89 : la page arabe précharge la police arabe (celle du 1er écran), pas Figtree
        tete = tete.replace('href="/assets/polices/figtree-latin.woff2" as="font"', 'href="/assets/polices/noto-kufi-arabic-arabic.woff2" as="font"')
    return tete


SVG_FB = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-8h2.7l.4-3.1h-3.1V7.9c0-.9.3-1.5 1.6-1.5h1.7V3.6c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.1v2.3H7.7V13h2.7v8h3.1z"/></svg>'
SVG_IG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 7.3a4.7 4.7 0 1 0 0 9.4 4.7 4.7 0 0 0 0-9.4zm0 7.7a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm6-7.9a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0zM12 2.2c-2.7 0-3 0-4.1.1-1 .1-1.8.2-2.4.5-.7.3-1.2.6-1.8 1.2S2.8 5.2 2.6 5.9c-.3.6-.4 1.4-.5 2.4C2 9.4 2 9.7 2 12.4s0 3 .1 4.1c.1 1 .2 1.8.5 2.4.3.7.6 1.2 1.2 1.8s1.1.9 1.8 1.2c.6.3 1.4.4 2.4.5 1.1.1 1.4.1 4.1.1s3 0 4.1-.1c1-.1 1.8-.2 2.4-.5.7-.3 1.2-.6 1.8-1.2s.9-1.1 1.2-1.8c.3-.6.4-1.4.5-2.4.1-1.1.1-1.4.1-4.1s0-3-.1-4.1c-.1-1-.2-1.8-.5-2.4-.3-.7-.6-1.2-1.2-1.8s-1.1-.9-1.8-1.2c-.6-.3-1.4-.4-2.4-.5C15 2.2 14.7 2.2 12 2.2zm0 1.8c2.6 0 2.9 0 4 .1.9 0 1.5.2 1.8.3.5.2.8.4 1.1.7.3.3.6.7.7 1.1.1.3.3.9.3 1.8.1 1 .1 1.4.1 4s0 2.9-.1 4c0 .9-.2 1.5-.3 1.8-.2.5-.4.8-.7 1.1-.3.3-.7.6-1.1.7-.3.1-.9.3-1.8.3-1 .1-1.4.1-4 .1s-2.9 0-4-.1c-.9 0-1.5-.2-1.8-.3-.5-.2-.8-.4-1.1-.7-.3-.3-.6-.7-.7-1.1-.1-.3-.3-.9-.3-1.8-.1-1-.1-1.4-.1-4s0-2.9.1-4c0-.9.2-1.5.3-1.8.2-.5.4-.8.7-1.1.3-.3.7-.6 1.1-.7.3-.1.9-.3 1.8-.3 1-.1 1.4-.1 4-.1z"/></svg>'
SVG_LOUPE = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>'
SVG_PARTAGER = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>'


def accueil(l):
    return "/" if l == "fr" else "/" + l + "/"


def barre(l, chemin_de):
    """Barre du haut commune (18/11/2026) : logo Clicvia (retour à l'accueil) et choix de la langue (une adresse par langue)."""
    T = lambda k: TEXTES[k][l]
    # LANGUES.LIENS (10/12/2026) : les liens vers les AUTRES langues portent hreflang + rel="alternate" (lisibles sans script par Bing)
    choix = "".join(f'<a href="{chemin_de(x)}" lang="{code}"' + ("" if x == l else f' hreflang="{x}" rel="alternate"')
                    + f' data-langue="{x}"{COURANT if x == l else ""}>{nom}</a>' for x, nom, code in NOM_LANGUE)
    return (f'<div class="barre"><a class="logo" href="{accueil(l)}" aria-label="{E(T("accueil_aria"))}"><img src="/assets/logo.svg" alt="" width="36" height="36">'
            f'<span lang="en" dir="ltr">Clicvia</span></a>\n  <nav class="langues" aria-label="{E(T("langue_aria"))}">{choix}</nav></div>')


def pied(l):
    """Pied de page commun : signature Clicvia, Facebook, Instagram, lien « Comment fonctionne le site ? » (règle commune § 44), mentions."""
    T = lambda k: TEXTES[k][l]
    return f'''<footer class="pied"><div class="pied-in">
<div class="pied-marque"><img src="/assets/logo.svg" alt="" width="32" height="32" loading="lazy"><p><strong lang="en" dir="ltr">Clicvia</strong> {E(T("signature"))}</p></div>
<p class="suivre"><a href="https://www.facebook.com/1327283777142447" target="_blank" rel="noopener">{SVG_FB} {E(T("facebook"))}</a> <a class="ig" href="https://www.instagram.com/immobilier.clicvia/" target="_blank" rel="noopener">{SVG_IG} {E(T("instagram"))}</a></p>
<p class="pied-liens"><a href="{chemin_a_propos(l)}">{E(T("a_propos"))}</a> · <a href="{chemin_page(l, "confidentialite")}">{E(CONFIDENTIALITE[l]["nom"])}</a> · <a href="{chemin_page(l, "conditions")}">{E(CONDITIONS[l]["nom"])}</a> · <a href="{accueil(l)}">{E(T("tous"))}</a> · <a class="prive" href="/tableau-bord/" rel="nofollow">{E(T("prive"))}</a> · <a class="stats" href="https://prix-eaux-tunisie.goatcounter.com/" rel="nofollow noopener" target="_blank">{E(T("stats"))}</a></p>
<p class="mentions">{E(T("pied"))}</p>
</div></footer>
</body>
</html>
'''


def chemin_a_propos(l):
    return "/a-propos/" if l == "fr" else "/" + l + "/a-propos/"


def chemin_page(l, slug):
    return "/" + slug + "/" if l == "fr" else "/" + l + "/" + slug + "/"


def page(l, gabarit, jour):
    """Accueil (refonte du 18/11/2026) : barre (logo + langues), bandeau (titre, recherche instantanée, Partager, promesses),
    menu des catégories qui reste en haut de l'écran, puis une section par catégorie avec ses cartes (grille de 1 à 3 colonnes)."""
    T = lambda k: TEXTES[k][l]
    n = len(SITES)
    url_de = lambda x: BASE if x == "fr" else BASE + x + "/"
    liste = [{"@type": "ListItem", "position": i + 1, "name": nom[l], "description": desc[l], "url": adresse(sous, regle, l)}
             for i, (_, sous, _, regle, nom, desc) in enumerate(SITES)]
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "Organization", "@id": BASE + "#organisation", "name": "Clicvia", "url": BASE, "logo": BASE + "og-image-v2.jpg",
         "sameAs": ["https://www.facebook.com/1327283777142447", "https://www.instagram.com/immobilier.clicvia/"], "areaServed": "TN"},
        {"@type": "WebSite", "@id": BASE + "#site", "name": "Clicvia", "alternateName": T("autre_nom"), "url": BASE, "inLanguage": LANGUES,
         "publisher": {"@id": BASE + "#organisation"}},
        {"@type": "ItemList", "name": T("liste"), "numberOfItems": n, "itemListElement": liste}]}
    tete = tete_page(l, gabarit, T("titre"), T("description"), T("og_titre").format(n=n), T("og_description"), url_de, ld)
    themes = [th for th in THEMES if any(x[0] == th for x in SITES)]
    promesses = "".join(f"<li>{E(p)}</li>" for p in T("promesses"))
    menu = "".join(f'<a href="#{th}">{E(THEMES_COURT[th][l])}</a>' for th in themes)
    corps = [f'''<section class="hero">
  {barre(l, accueil)}
  <div class="hero-in">
  <div class="hero-txt">
  <p class="surtitre"><span class="pastille" aria-hidden="true"></span>{E(T("surtitre").format(n=n))}</p>
  <h1>{E(T("h1"))}</h1>
  <p class="intro">{E(T("intro"))}</p>
  <form class="cherche" role="search" hidden data-un="{E(T("cherche_un"))}" data-n="{E(T("cherche_n"))}"><label class="cache" for="cherche">{E(T("cherche_label"))}</label>{SVG_LOUPE}<input id="cherche" type="search" autocomplete="off" enterkeyhint="search" placeholder="{E(T("cherche_ph"))}"><button class="effacer" type="button" hidden>{E(T("effacer"))}</button></form>
  <p class="cherche-etat" role="status" aria-live="polite"></p>
  <div class="actions" data-theme-place><button class="partager" type="button" data-partager-video aria-label="{E(T("partager_aria"))}">{SVG_PARTAGER}{E(T("partager"))}</button>
  <ul class="promesses">{promesses}</ul></div>
  </div>
  <div class="motif" aria-hidden="true"><i class="case"><s></s><s></s></i><i class="case"><s></s><s></s></i><i class="case"><s></s><s></s></i><i class="case"><s></s><s></s></i><i class="case or"><s></s><s></s></i><i class="case"><s></s><s></s></i><i class="case"><s></s><s></s></i><i class="case"><s></s><s></s></i><i class="case"><s></s><s></s></i></div>
  </div>
</section>
<nav class="cats" aria-label="{E(T("cats_aria"))}"><div class="cats-in">{menu}</div></nav>

<main class="grille">
<p class="cherche-vide" hidden>{E(T("cherche_vide"))}</p>''']
    # 21/12/2026 (Ahmed) : partie « Vos projets » RETIRÉE de l'accueil (« les visiteurs ne veulent pas lire, ils vont à l'essentiel ») ;
    # parcours(l) reste écrite pour mémoire, plus appelée.
    for k, th in enumerate(themes):
        corps.append(f'<section class="cat" id="{th}" aria-labelledby="t-{th}"><div class="cat-tete"><h2 class="theme" id="t-{th}">{E(THEMES[th][l])}</h2>'
                     f'<p class="cat-sous">{E(THEMES_SOUS[th][l])}</p></div>\n<div class="cartes">')
        prive = ""
        for t2, sous, icone, regle, nom, desc in SITES:
            if t2 != th:
                continue
            etiquette = f' <small class="langues-site">{E(langues_du_site(regle))}</small>' if l == "en" else ""
            charge = "eager" if k == 0 else "lazy"
            corps.append(f'  <a class="site" href="{adresse(sous, regle, l)}" data-mots="{E(MOTS.get(sous, ""))}"><img class="ic" src="/assets/sites/{icone}.svg" alt="" width="48" height="48" loading="{charge}">\n'
                         f'    <span class="txt"><h3>{E(nom[l])}{etiquette}</h3><p>{E(desc[l])}</p></span><span class="fl" aria-hidden="true">{"←" if l == "ar" else "→"}</span></a>')
            prive += raccourcis(sous, l)
            if sous == "prix-eau":
                prive += f'<a class="lien-prive" href="/tableau-bord/prix-snacks/" rel="nofollow">{E(T("prive_snacks"))}</a>'
        corps.append("</div>" + prive + "</section>")
    # § 86.5 (20/12/2026, règle générale d'Ahmed) : « Votre avis » -> service d'e-mails Clicvia -> contact@clicvia.com (Formspree en secours) ; assets/accueil.js
    corps.append(f'''<section class="avis" id="avis"><details><summary>{E(T("avis_titre"))}</summary>
<form class="avis-form" id="form-avis" data-ok="{E(T("avis_ok"))}" data-err="{E(T("avis_err"))}" data-panne="{E(T("avis_panne"))}" novalidate>
<p>{E(T("avis_intro"))}</p>
<label>{E(T("avis_mail"))}<input name="email" type="email" autocomplete="email" required maxlength="120"></label>
<label>{E(T("avis_msg"))}<textarea name="message" rows="4" required maxlength="4000"></textarea></label>
<input type="text" name="_gotcha" class="piege" tabindex="-1" autocomplete="off" aria-hidden="true">
<p class="avis-etat" role="status" hidden></p>
<button type="submit">{E(T("avis_envoyer"))}</button>
</form></details></section>''')
    corps.append("</main>\n\n" + pied(l))
    return tete + "<body>\n" + "\n".join(corps)


# Page « Comment fonctionne le site ? » (règle commune § 44, Ahmed, 25/10/2026) : à mettre à jour à CHAQUE modification visible
# du portail, dans le même envoi. Le test FONCTIONS de tools/test_portail.mjs vérifie que chaque fonction y est expliquée.
# Chaque section : (titre, [phrases ou lignes]) ; une ligne qui commence par « - » devient un point de liste.
A_PROPOS = {
    "fr": {
        "titre": "Comment fonctionne le site ? — Clicvia",
        "description": "Comment fonctionne Clicvia : un portail gratuit qui rassemble nos services pour la Tunisie, en trois langues. D'où viennent les informations, vos données, les mises à jour automatiques.",
        "intro": "Clicvia est un portail : une seule page qui rassemble {n} sites gratuits pour la Tunisie. Voici comment il marche.",
        "sections": [
            ("À quoi sert Clicvia ?", [
                "Il vous montre tous nos services en un coup d'œil, rangés selon votre besoin : logement, emploi et marchés publics, papiers, argent, prix et achats, voiture, artisans, religion, enseignants et chercheurs.",
                "Touchez une carte pour ouvrir le site. Chaque carte donne le nom du site et ce qu'il fait."]),
            ("Comment s'en servir", [
                "- Les cartes des sites : une carte par site, rangées par catégorie. Elle ouvre le site dans votre langue quand il l'a.",
                "- La recherche : tapez ce que vous cherchez en haut de la page (par exemple « concours », « loyer », « notaire », en français, en arabe ou en tunisien) ; seules les cartes qui correspondent restent affichées.",
                "- Le menu des catégories : sous le bandeau, les boutons Logement, Emploi, Papiers, Argent, Prix… mènent directement à la catégorie. Il reste en haut de l'écran pendant que vous descendez.",
                "- Trois langues : les boutons Français, العربية et English en haut de la page. Chaque langue a sa propre adresse (clicvia.com/ar/ et clicvia.com/en/).",
                "- Sur la page en anglais, une petite étiquette sur chaque carte dit dans quelles langues est le site.",
                "- Sous certaines cartes, des raccourcis ouvrent directement les pages les plus utiles : les annonces immobilières d'un gouvernorat et les prix du mois, le prix d'une marque d'eau, les concours d'un gouvernorat, l'examen blanc ou les panneaux du code de la route.",
                "- « Votre avis » : en bas de l'accueil, un petit formulaire envoie votre message par e-mail à l'équipe Clicvia (contact@clicvia.com) ; nous répondons à l'adresse que vous donnez.",
                "- Le bouton « Partager » envoie à vos proches le lien de notre vidéo de présentation et l'adresse du portail (menu de partage du téléphone, sinon WhatsApp).",
                "- La vidéo de présentation : un lien en bas de la page ouvre une courte vidéo qui montre nos services ; en dessous, les vidéos de chaque site (présentation, vidéo pour les professionnels, vidéos Instagram de l'Immobilier).",
                "- La page Facebook Clicvia : le bouton « Suivez Clicvia sur Facebook » en bas de page. Nos pages y sont publiées automatiquement chaque jour.",
                "- Le compte Instagram de Clicvia Immobilier : le bouton « Clicvia Immobilier sur Instagram » à côté. Chaque jour, deux courtes vidéos y présentent automatiquement les annonces d'un gouvernorat ; le lien du profil mène aux annonces du gouvernorat de la vidéo."]),
            ("D'où viennent les informations ?", [
                "Chaque site relève lui-même ses informations (sources officielles, sites des magasins, données libres) et écrit sa source et sa date sur ses pages.",
                "Le portail ne fait que présenter les sites. Les assistants et les programmeurs trouvent la liste de nos données ouvertes dans le fichier donnees.json."]),
            ("Gratuit ou payant ?", [
                "Le portail est gratuit, sans compte et sans inscription.",
                "La plupart de nos services sont gratuits. Certains sites proposent en plus une partie payante (un « Pass »). Elle est toujours indiquée clairement sur le site concerné."]),
            ("Vos données", [
                "Le portail ne vous demande rien : ni nom, ni téléphone, ni e-mail ; seul « Votre avis », si vous l'utilisez, demande votre e-mail pour vous répondre.",
                "Les statistiques de visite sont anonymes, sans cookies (GoatCounter). Elles comptent seulement les pages vues et les clics sur les boutons.",
                "Dans la section « Prix et achats », sous la carte Prix des Eaux, le lien « Espace privé des prix » ouvre une page privée de suivi des prix, protégée par un code."]),
            ("Mises à jour automatiques", [
                "La liste des sites, les trois langues, le plan du site et cette page sont fabriqués automatiquement.",
                "Quand une page change, les moteurs de recherche sont prévenus automatiquement. Chaque site met à jour ses propres données tout seul."]),
            ("Un site indépendant", [
                "Clicvia et ses sites sont indépendants et non officiels : ils ne dépendent d'aucune administration ni d'aucune entreprise citée."]),
        ]},
    "ar": {
        "titre": "كيف يعمل الموقع؟ — Clicvia",
        "description": "كيف يعمل Clicvia: بوابة مجانية تجمع خدماتنا لتونس بثلاث لغات. من أين تأتي المعلومات، معطياتك، والتحيين الآلي.",
        "intro": "Clicvia بوابة: صفحة واحدة تجمع {n} موقعًا مجانيًا لتونس. إليك كيف تعمل.",
        "sections": [
            ("ما فائدة Clicvia؟", [
                "تعرض لك كل خدماتنا بنظرة واحدة، مرتّبة حسب حاجتك: السكن، الشغل والصفقات العمومية، الوثائق، المال، الأسعار والمشتريات، السيارة، الحرفيون، الدين، الأساتذة والباحثون.",
                "اضغط على بطاقة لفتح الموقع. كل بطاقة تذكر اسم الموقع وما يقدّمه."]),
            ("كيف تستعملها", [
                "- بطاقات المواقع: بطاقة لكل موقع، مرتّبة حسب القسم. تفتح الموقع بلغتك إن وُجدت.",
                "- البحث: اكتب ما تبحث عنه في أعلى الصفحة (مثلًا «مناظرة»، «كراء»، «عدل إشهاد»، بالعربية أو الفرنسية أو التونسية)؛ تبقى فقط البطاقات المطابقة.",
                "- قائمة الأقسام: تحت الشريط، أزرار السكن، الشغل، الوثائق، المال، الأسعار… توصلك مباشرة إلى القسم. وتبقى في أعلى الشاشة وأنت تنزل.",
                "- ثلاث لغات: أزرار Français و العربية و English في أعلى الصفحة. لكل لغة عنوانها (clicvia.com/ar/ و clicvia.com/en/).",
                "- في الصفحة الإنجليزية، تُبيّن علامة صغيرة على كل بطاقة لغات الموقع.",
                "- تحت بعض البطاقات، روابط مختصرة تفتح مباشرة أهم الصفحات: الإعلانات العقارية لولاية وأسعار الشهر، سعر علامة ماء، مناظرات ولاية، الامتحان التجريبي أو إشارات قانون الطرقات.",
                "- «رأيك»: في أسفل الصفحة الرئيسية استمارة صغيرة ترسل رسالتك بالبريد الإلكتروني إلى فريق Clicvia (contact@clicvia.com)؛ نرد على العنوان الذي تكتبه.",
                "- زر «شارك» يرسل إلى أقاربك رابط الفيديو التقديمي وعنوان البوابة (قائمة المشاركة في الهاتف، وإلا واتساب).",
                "- الفيديو التقديمي: رابط أسفل الصفحة يفتح فيديو قصيرًا يعرض خدماتنا؛ وتحته فيديوهات كل موقع.",
                "- صفحة Clicvia على فيسبوك: زر «تابعوا Clicvia على فيسبوك» أسفل الصفحة. تُنشر فيها صفحاتنا آليًا كل يوم.",
                "- حساب Clicvia للعقارات على إنستغرام: الزر بجانبه. كل يوم، فيديوهان قصيران يقدّمان آليًا إعلانات ولاية؛ ورابط الحساب يوصل إلى إعلانات ولاية الفيديو."]),
            ("من أين تأتي المعلومات؟", [
                "كل موقع يجمع معلوماته بنفسه (مصادر رسمية، مواقع المغازات، معطيات حرّة) ويكتب مصدرها وتاريخها في صفحاته.",
                "البوابة تعرض المواقع فقط. يجد المساعدون والمبرمجون قائمة معطياتنا المفتوحة في الملف donnees.json."]),
            ("مجاني أم بمقابل؟", [
                "البوابة مجانية، دون حساب ودون تسجيل.",
                "أغلب خدماتنا مجانية. بعض المواقع تقترح جزءًا بمقابل (Pass)، ويكون مذكورًا بوضوح في الموقع المعني."]),
            ("معطياتك", [
                "البوابة لا تطلب منك شيئًا: لا اسم ولا هاتف ولا بريد إلكتروني؛ فقط «رأيك»، إن استعملته، يطلب بريدك الإلكتروني لنرد عليك.",
                "إحصائيات الزيارة مجهولة الهوية ودون ملفات تعريف الارتباط (GoatCounter). تحسب فقط الصفحات المزارة والنقرات على الأزرار.",
                "في قسم «الأسعار والمشتريات»، تحت بطاقة أسعار المياه، يفتح رابط «الفضاء الخاص بالأسعار» صفحة خاصة لمتابعة الأسعار، محمية برمز."]),
            ("تحيين آلي", [
                "قائمة المواقع واللغات الثلاث وخريطة الموقع وهذه الصفحة تُصنع آليًا.",
                "عندما تتغيّر صفحة، تُعلَم محركات البحث آليًا. وكل موقع يحيّن معطياته بنفسه."]),
            ("موقع مستقل", [
                "Clicvia ومواقعها مستقلة وغير رسمية: لا تتبع أي إدارة ولا أي مؤسسة مذكورة."]),
        ]},
    "en": {
        "titre": "How does the site work? — Clicvia",
        "description": "How Clicvia works: a free portal that brings together our services for Tunisia, in three languages. Where the information comes from, your data, automatic updates.",
        "intro": "Clicvia is a portal: one page that brings together {n} free websites for Tunisia. Here is how it works.",
        "sections": [
            ("What is Clicvia for?", [
                "It shows all our services at a glance, sorted by need: housing, jobs and public contracts, paperwork, money, prices and shopping, car, tradespeople, religion, teachers and researchers.",
                "Tap a card to open the website. Each card gives the website's name and what it does."]),
            ("How to use it", [
                "- Website cards: one card per website, sorted by category. It opens the website in your language when it has it.",
                "- Search: type what you need at the top of the page (for example “tender”, “rent”, “notary”, in English, French or Arabic); only the matching cards stay on screen.",
                "- The category menu: below the banner, the Housing, Jobs, Paperwork, Money, Prices… buttons take you straight to the category. It stays at the top of the screen as you scroll.",
                "- Three languages: the Français, العربية and English buttons at the top of the page. Each language has its own address (clicvia.com/ar/ and clicvia.com/en/).",
                "- On the English page, a small label on each card says which languages the website is in.",
                "- Below some cards, shortcuts open the most useful pages directly: the property listings of a governorate and this month's prices, the price of a water brand, the competitions of a governorate, the mock exam or the road signs.",
                "- “Your opinion”: at the bottom of the home page, a small form sends your message by e-mail to the Clicvia team (contact@clicvia.com); we reply to the address you give.",
                "- The “Share” button sends your friends the link to our presentation video and the portal's address (your phone's share menu, otherwise WhatsApp).",
                "- The presentation video: a link at the bottom of the page opens a short video showing our services; below it, the videos of each site.",
                "- The Clicvia Facebook page: the “Follow Clicvia on Facebook” button at the bottom. Our pages are posted there automatically every day.",
                "- The Clicvia Real Estate Instagram account: the button next to it. Every day, two short videos automatically present the listings of one governorate; the profile link leads to the listings of the video's governorate."]),
            ("Where does the information come from?", [
                "Each website collects its own information (official sources, shop websites, open data) and writes its source and date on its pages.",
                "The portal only presents the websites. Assistants and programmers will find the list of our open data in the donnees.json file."]),
            ("Free or paid?", [
                "The portal is free, with no account and no sign-up.",
                "Most of our services are free. Some websites also offer a paid part (a “Pass”), always clearly shown on the website concerned."]),
            ("Your data", [
                "The portal asks you for nothing: no name, no phone number, no e-mail; only “Your opinion”, if you use it, asks for your e-mail so we can reply.",
                "Visit statistics are anonymous, with no cookies (GoatCounter). They only count pages viewed and button clicks.",
                "In the “Prices and shopping” section, under the Water prices card, the “Private price area” link opens a private price-tracking page, protected by a code."]),
            ("Automatic updates", [
                "The list of websites, the three languages, the sitemap and this page are built automatically.",
                "When a page changes, search engines are notified automatically. Each website updates its own data by itself."]),
            ("An independent website", [
                "Clicvia and its websites are independent and unofficial: they do not depend on any administration or on any company mentioned."]),
        ]},
}


def insecable(l, t):
    """Espace insécable avant « ? ! : ; » (français) et entre un nombre et le mot qui suit (règle commune § 30)."""
    t = re.sub(r"(\d) (?=\w)", "\\1\u00a0", t)
    return re.sub(r" ([?!:;»])", "\u00a0\\1", re.sub(r"« ", "«\u00a0", t)) if l == "fr" else t


def page_a_propos(l, gabarit, A=None, slug="a-propos", type_ld="AboutPage"):
    """Page de texte du portail : « Comment fonctionne le site ? » ; aussi Confidentialité et Conditions (17/11/2026, pages_legales.py)."""
    T = lambda k: TEXTES[k][l]
    A = A or A_PROPOS[l]
    nom = A.get("nom") or T("a_propos")
    url_de = lambda x: BASE + ("" if x == "fr" else x + "/") + slug + "/"
    ld = {"@context": "https://schema.org", "@type": type_ld, "name": nom, "url": url_de(l), "inLanguage": l,
          "isPartOf": {"@type": "WebSite", "name": "Clicvia", "url": BASE}}
    tete = tete_page(l, gabarit, A["titre"], A["description"], A["titre"], A["description"], url_de, ld)
    I = lambda t: E(insecable(l, t))
    corps = [f'''<section class="hero hero-court">
  {barre(l, lambda x: chemin_page(x, slug))}
  <div class="hero-in"><div class="hero-txt">
  <h1>{I(nom)}</h1>
  <p class="intro">{I(A["intro"].format(n=len(SITES)))}</p>
</div></div></section>

<main class="a-propos">''']
    for titre, lignes in A["sections"]:
        corps.append(f'<section class="ap-carte"><h2>{I(titre)}</h2>')
        liste = []
        for ligne in lignes + [""]:
            if ligne.startswith("- "):
                liste.append(f"<li>{I(ligne[2:])}</li>")
                continue
            if liste:
                corps.append("<ul>" + "".join(liste) + "</ul>")
                liste = []
            if ligne:
                corps.append(f"<p>{I(ligne)}</p>")
        corps.append("</section>")
    if A.get("maj"):
        corps.append(f'<p class="ap-maj">{E(A["maj"])}</p>')
    corps.append(f'<p class="ap-retour"><a href="{"/" if l == "fr" else "/" + l + "/"}">{"→" if l == "ar" else "←"} {E(T("tous"))}</a></p>')
    corps.append("</main>\n\n" + pied(l))
    return tete + "<body>\n" + "\n".join(corps)


# 29/10/2026 (Ahmed : « Vidéo de présentation doit donner une page avec les liens des présentations de chaque site, ainsi que les
# autres vidéos de chaque site ») : sous la vidéo du portail, la liste des vidéos de CHAQUE site (page video/ de chaque site, et
# video-pro/ des annuaires pour les professionnels) + les vidéos Instagram de l'Immobilier. Nouveau site avec une vidéo : l'ajouter ici.
# La page video/index.html est fabriquée par l'outil vidéo ; ce bloc y est (re)mis à chaque construction, entre deux repères.
VIDEOS = {
    "code": ["video/"], "auto-ecoles": ["video/", "video-pro/"], "voiture": ["video/"], "documents": ["video/"],
    "avocats": ["video/", "video-pro/"], "outils": ["video/"], "comptables": ["video/", "video-pro/"], "appels-offres": ["video/"],
    "pros": ["video/", "video-pro/"], "immobilier": ["video/", "instagram"], "mariage": ["video/", "video-pro/"],
    "prix-eau": ["video/"], "hygiene": ["video/"], "eau": ["video/"], "mosquees": ["video/"], "conferences": ["video/"],
    "concours": ["video/"], "tendances": ["video/"], "comptes": ["video/"], "visa": ["video/"],   # 02/12/2026 : vidéos de présentation faites (visa : 14/12)
}
VIDEO_LIBELLES = {
    "video/": "Présentation · فيديو تقديمي",
    "video-pro/": "Pour les professionnels · للمهنيين",
    "instagram": "Vidéos des gouvernorats (Instagram) · فيديوهات الولايات",
}
DEBUT_VIDEOS, FIN_VIDEOS = "<!-- liste des vidéos des sites (construire.py) -->", "<!-- fin de la liste des vidéos des sites -->"


def videos_des_sites():
    f = "video/index.html"
    if not os.path.exists(f):
        return 0
    h = lire(f)
    if DEBUT_VIDEOS in h:
        # 21/12/2026 : retirer aussi le saut de ligne ajouté avec le bloc (sinon une ligne vide de plus à chaque construction)
        h = h[:h.index(DEBUT_VIDEOS)] + h[h.index(FIN_VIDEOS) + len(FIN_VIDEOS):].removeprefix("\n")
    cartes, n = [], 0
    for th, sous, icone, regle, nom, desc in SITES:
        if sous not in VIDEOS:
            continue
        liens = []
        for v in VIDEOS[sous]:
            url = "https://www.instagram.com/immobilier.clicvia/" if v == "instagram" else f"https://{sous}.clicvia.com/{v}"
            liens.append(f'<a href="{url}"' + (' target="_blank" rel="noopener"' if v == "instagram" else "") + f'>▶ {E(VIDEO_LIBELLES[v])}</a>')
            n += 1
        cartes.append(f'<div class="vs-carte"><img src="/assets/sites/{icone}.svg" alt="" width="40" height="40" loading="lazy">'
                      f'<div><p class="vs-nom">{E(nom["fr"])} · <span lang="ar" dir="rtl">{E(nom["ar"])}</span></p>{"".join(liens)}</div></div>')
    bloc = (DEBUT_VIDEOS + '\n<section class="videos-sites" id="videos-sites"><style>'
            '.videos-sites{max-width:640px;margin:34px auto 0;padding:0 16px}.videos-sites h2{font-size:21px;margin:0 0 4px}'
            '.vs-sous{color:var(--doux,#5b6475);margin:0 0 14px}.vs-carte{display:flex;gap:14px;align-items:flex-start;background:#fff;'
            'border:1px solid #e3e7ef;border-radius:16px;padding:14px;margin:0 0 10px}.vs-carte img{flex:none;border-radius:10px}'
            '.vs-nom{font-weight:700;margin:0 0 6px}.vs-carte a{display:inline-block;margin:0 10px 6px 0;padding:7px 12px;border-radius:999px;'
            'background:#eef2f9;color:#1d3a6e;font-weight:600;font-size:14.5px;text-decoration:none}.vs-carte a:hover{background:#dfe7f5}</style>'
            '<h2>Les vidéos de chaque site · فيديوهات كل موقع</h2>'
            '<p class="vs-sous">Touchez une vidéo pour la regarder · المس فيديو لمشاهدته</p>' + "".join(cartes) + '</section>\n' + FIN_VIDEOS)
    i = h.index("</main>")
    ecrire(f, h[:i] + bloc + "\n" + h[i:])
    return n


def main():
    jour = datetime.date.today().isoformat()
    gabarit = lire("tools/gabarit.html")
    for l in LANGUES:
        ecrire("index.html" if l == "fr" else l + "/index.html", page(l, gabarit, jour))
        ecrire(chemin_a_propos(l).strip("/") + "/index.html", page_a_propos(l, gabarit))
        for slug, D in (("confidentialite", CONFIDENTIALITE), ("conditions", CONDITIONS)):   # 17/11/2026, règle commune § 58
            ecrire(chemin_page(l, slug).strip("/") + "/index.html", page_a_propos(l, gabarit, dict(D[l], maj=MAJ[l]), slug, "WebPage"))
    liens = "".join(f'<xhtml:link rel="alternate" hreflang="{x}" href="{BASE if x == "fr" else BASE + x + "/"}"/>' for x in LANGUES) \
        + f'<xhtml:link rel="alternate" hreflang="x-default" href="{BASE}"/>'
    liens_de = lambda slug: "".join(f'<xhtml:link rel="alternate" hreflang="{x}" href="{BASE}{chemin_page(x, slug)[1:]}"/>' for x in LANGUES) \
        + f'<xhtml:link rel="alternate" hreflang="x-default" href="{BASE}{chemin_page("fr", slug)[1:]}"/>'
    ecrire("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'
           + "".join(f'<url><loc>{BASE if l == "fr" else BASE + l + "/"}</loc><lastmod>{jour}</lastmod>{liens}</url>\n' for l in LANGUES)
           # LANGUES.LIENS (10/12/2026) : chaque page de texte a aussi ses xhtml:link (mêmes adresses que les <link hreflang> de son <head>)
           + "".join(f'<url><loc>{BASE}{chemin_page(l, x)[1:]}</loc><lastmod>{jour}</lastmod>{liens_de(x)}</url>\n' for x in ("a-propos", "confidentialite", "conditions") for l in LANGUES)
           + f'  <url><loc>{BASE}video/</loc></url>\n</urlset>\n')
    # plan Google du 25/11/2026 (B.2) : date du dernier VRAI changement de chaque page (empreinte du contenu gardée dans
    # donnees/lastmod.json, outil commun tools/lastmod.py) au lieu de la date du jour ; chaque adresse a sa date ; noindex = hors du plan
    import sys
    sys.path.insert(0, ICI)
    import lastmod
    ecrire("sitemap.xml", lastmod.honnete(lire("sitemap.xml"), RACINE, BASE, "donnees/lastmod.json"))
    # llms.txt : présentation du portail et de ses sites pour les assistants IA (référencement sur les IA, 13/10/2026)
    ia = ["# Clicvia — services pratiques gratuits pour la Tunisie", "", "> " + TEXTES["description"]["fr"], "",
          f"Portail de {len(SITES)} sites gratuits et indépendants (non officiels), en français et en arabe pour la plupart ; adresse : {BASE} (aussi {BASE}ar/ et {BASE}en/).",
          "Chaque site a son propre fichier llms.txt à sa racine (exemple : https://concours.clicvia.com/llms.txt).",
          f"Données fraîches au format JSON (concours ouverts, appels d'offres, prix de l'eau, conférences, mosquées, points d'eau) : index dans {BASE}donnees.json", ""]
    theme = None
    for th, sous, _, regle, nom, desc in SITES:
        if th != theme:
            theme = th
            ia += ["## " + THEMES[th]["fr"], ""]
        ia.append(f"- [{nom['fr']}](https://{sous}.clicvia.com/) : {desc['fr']}")
        if all(x[0] != th for x in SITES[SITES.index((th, sous, _, regle, nom, desc)) + 1:]):
            ia.append("")
    ia += ["## À savoir", "", "- Les données (prix, concours, appels d'offres, annonces) sont relevées automatiquement ; la date de mise à jour et la source officielle sont écrites sur les pages.",
           "- Pour citer : le nom du site et le lien de la page utilisée.",
           "- Les assistants IA qui répondent à une question en citant leur source sont les bienvenus ; l'aspiration du contenu pour entraîner un modèle n'est pas autorisée (voir robots.txt).", ""]
    ecrire("llms.txt", chr(10).join(ia))
    nv = videos_des_sites()
    print(f"page vidéo : {nv} vidéos des sites listées sous la vidéo du portail")
    print(f"portail : {len(LANGUES)} accueils + {len(LANGUES)} pages « Comment fonctionne le site ? » ({', '.join(LANGUES)}), {len(SITES)} sites, plan du site à jour")


if __name__ == "__main__":
    main()
