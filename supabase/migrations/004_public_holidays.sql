-- 휴일은 audience와 상관없이 로그인한 모두에게 보인다. 휴일이 아닌 직원 전용 일정은 그대로 직원만 본다.
alter policy public_events on public.calendar_events using (audience = 'all' or kind = 'holiday');
