insert into public.disciplines (code, name)
values ('UCE-I', 'UCE I'), ('UCE-II', 'UCE II'), ('UCE-III', 'UCE III')
on conflict (code) do nothing;
