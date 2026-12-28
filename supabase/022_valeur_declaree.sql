-- SAMA-GP – 022 : valeur déclarée du colis en DH (départ Casablanca) ou en FCFA (départ Dakar), plus en euros.
-- Plafond équivalent à l'ancien maximum de 150 € : 1 500 DH ou 100 000 FCFA. Une valeur de 0 est acceptée (ex. documents).
-- Les demandes déjà enregistrées gardent leur devise d'origine (EUR).

alter table shipment_requests add column if not exists declared_currency text not null default 'EUR';

-- Supprime l'ancien contrôle « <= 150 » sur la valeur déclarée (nom quelconque), puis le remplace.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'shipment_requests'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%declared_value_eur%'
  loop
    execute format('alter table shipment_requests drop constraint %I', c.conname);
  end loop;
end $$;
alter table shipment_requests add constraint shipment_requests_declared_ck check (declared_value_eur >= 0 and declared_value_eur <= 10000000);

-- La devise et le plafond dépendent de la ville de départ (pas du client) : posés par le serveur.
create or replace function set_declared_currency() returns trigger language plpgsql as $$
begin
  new.declared_currency := case when new.from_city = 'Casablanca' then 'MAD' else 'XOF' end;
  if new.declared_value_eur is null or new.declared_value_eur < 0 then
    raise exception 'Indiquez la valeur déclarée';
  end if;
  if new.declared_currency = 'MAD' and new.declared_value_eur > 1500 then raise exception 'Valeur déclarée maximale : 1 500 DH'; end if;
  if new.declared_currency = 'XOF' and new.declared_value_eur > 100000 then raise exception 'Valeur déclarée maximale : 100 000 FCFA'; end if;
  return new;
end;
$$;
drop trigger if exists trg_declared_currency on shipment_requests;
create trigger trg_declared_currency before insert on shipment_requests
  for each row execute function set_declared_currency();

-- check_parcel : le plafond précis est contrôlé par le déclencheur ci-dessus (selon la devise).
create or replace function check_parcel(p_weight numeric, p_description text, p_declared numeric, p_details jsonb, p_contact jsonb, p_max_date date)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_type text := nullif(trim(p_details ->> 'parcel_type'), '');
  v_qty int;
  v_dim text := nullif(trim(p_details ->> 'dimensions'), '');
  v_ins text := nullif(trim(p_details ->> 'instructions'), '');
  v_date date;
begin
  if p_weight is null or p_weight <= 0 or p_weight > 50 then raise exception 'Poids invalide (50 kg maximum)'; end if;
  if p_declared is null or p_declared < 0 or p_declared > 100000 then raise exception 'Valeur déclarée invalide'; end if;
  if p_description is null or length(trim(p_description)) < 3 or length(p_description) > 500 then
    raise exception 'Décrivez le contenu du colis (3 à 500 caractères)';
  end if;
  if v_type is null or v_type not in ('vetements','alimentaire','electronique','cosmetique','documents','autre') then
    raise exception 'Type de colis invalide';
  end if;
  begin v_qty := coalesce((p_details ->> 'quantity')::int, 1); exception when others then raise exception 'Quantité invalide'; end;
  if v_qty < 1 or v_qty > 100 then raise exception 'Quantité invalide (1 à 100)'; end if;
  if v_dim is not null and length(v_dim) > 60 then raise exception 'Dimensions trop longues'; end if;
  if v_ins is not null and length(v_ins) > 300 then raise exception 'Instructions trop longues (300 caractères maximum)'; end if;
  begin v_date := nullif(p_details ->> 'desired_date', '')::date; exception when others then raise exception 'Date souhaitée invalide'; end;
  if v_date is not null and (v_date < current_date or (p_max_date is not null and v_date > p_max_date)) then
    raise exception 'La date souhaitée doit être comprise entre aujourd''hui et la date du vol';
  end if;
  if p_contact is not null and p_contact <> '{}'::jsonb then perform check_contact(p_contact); end if;
end;
$$;
revoke execute on function check_parcel(numeric, text, numeric, jsonb, jsonb, date) from public, anon, authenticated;
