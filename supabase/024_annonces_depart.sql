-- SAMA-GP – 024 : deux annonces prêtes à l'emploi dans le bandeau de l'en-tête (après 020).
-- Elles restent modifiables et supprimables dans Administration > Événements (titre, texte, lien, dates, public visé).
-- Relançable sans risque : une annonce de même titre n'est jamais créée deux fois.

insert into app_events (title, message, kind, emoji, link_url, audience, starts_at, ends_at, active)
select 'Bienvenue sur SAMA-GP', 'Envoyez vos colis entre le Maroc et le Sénégal avec un voyageur GP. Le tarif est annoncé à l''avance et réglé directement avec le voyageur.', 'info', '✈️', '/trajets', 'all', now(), now() + interval '60 days', true
where not exists (select 1 from app_events where title = 'Bienvenue sur SAMA-GP');

insert into app_events (title, message, kind, emoji, link_url, audience, starts_at, ends_at, active)
select 'Nouveau : documents à prix fixe', 'Casier judiciaire, extraits d''actes, enveloppes : un prix fixe par document, sans pesée.', 'event', '📄', '/envoyer', 'client', now(), now() + interval '60 days', true
where not exists (select 1 from app_events where title = 'Nouveau : documents à prix fixe');
