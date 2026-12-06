create or replace function public.activate_subscription_payment(
  p_subscription_id uuid,
  p_payment_link_id text,
  p_event_id text,
  p_payment_id text,
  p_amount_paise bigint,
  p_payload_digest text
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  s public.campaign_subscriptions%rowtype;
  v_existing uuid;
  v_valid_days integer;
  v_now timestamptz := clock_timestamp();
  v_expires timestamptz;
begin
  select * into s from public.campaign_subscriptions
    where id = p_subscription_id for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'subscription_not_found'); end if;

  select id into v_existing from public.campaign_payment_events
    where provider_event_id = p_event_id;
  if v_existing is not null then
    return jsonb_build_object('ok', true, 'duplicate', true, 'subscription_id', s.id, 'status', s.status);
  end if;

  if s.payment_reference is distinct from p_payment_link_id then
    return jsonb_build_object('ok', false, 'reason', 'payment_link_mismatch');
  end if;
  if s.amount_paid_paise <> p_amount_paise then
    return jsonb_build_object('ok', false, 'reason', 'payment_amount_mismatch');
  end if;
  if s.payment_status = 'verified' and s.status = 'active' then
    return jsonb_build_object('ok', true, 'duplicate', true, 'subscription_id', s.id, 'status', s.status);
  end if;

  select valid_days into v_valid_days from public.campaign_versions
    where id = s.campaign_version_id;
  if v_valid_days is null or v_valid_days < 1 then
    return jsonb_build_object('ok', false, 'reason', 'campaign_validity_missing');
  end if;
  v_expires := v_now + make_interval(days => v_valid_days);

  insert into public.campaign_payment_events(
    subscription_id, provider, provider_event_id, provider_payment_id,
    amount_paise, status, verified_at, payload_digest
  ) values (
    s.id, 'razorpay', p_event_id, p_payment_id,
    p_amount_paise, 'verified', v_now, p_payload_digest
  );

  update public.campaign_subscriptions set
    payment_status = 'verified',
    status = 'active',
    activated_at = v_now,
    expires_at = v_expires,
    updated_at = v_now
  where id = s.id;

  insert into public.campaign_audit_logs(
    campaign_id, subscription_id, actor_user_id, action, details
  ) values (
    s.campaign_id, s.id, null, 'subscription_payment_verified',
    jsonb_build_object('provider', 'razorpay', 'payment_link_id', p_payment_link_id, 'amount_paise', p_amount_paise)
  );

  return jsonb_build_object('ok', true, 'activated', true, 'subscription_id', s.id, 'expires_at', v_expires);
end;
$$;

revoke all on function public.activate_subscription_payment(uuid,text,text,text,bigint,text) from public, anon, authenticated;
grant execute on function public.activate_subscription_payment(uuid,text,text,text,bigint,text) to service_role;
